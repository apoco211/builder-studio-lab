/**
 * 빌더스튜디오랩 AEO·GEO 진단기 — 무료 백엔드 (Google Apps Script)
 *
 * 배포 3줄 안내
 * 1) script.google.com → [새 프로젝트] → 이 파일 내용을 전부 붙여넣고 저장
 * 2) [배포] → [새 배포] → 유형 선택 '웹 앱'
 *    - 실행 계정: 나
 *    - 액세스 권한: 모든 사용자
 *    → [배포] → 나온 웹 앱 URL(https://script.google.com/macros/s/.../exec) 복사
 * 3) geo-check.html 상단 CONFIG.APPS_SCRIPT_ENDPOINT 에 그 URL을 붙여넣거나,
 *    geo-check.html?endpoint=https://script.google.com/macros/s/.../exec 로 열면
 *    1순위 조회 경로로 바로 사용됩니다. (비어 있으면 geo-check.html이 브라우저 직접 조회로 자동 전환)
 *
 * 요청: GET  ?url=https://example.com/
 * 응답(JSON):
 *   {
 *     ok: true|false,
 *     url: "https://example.com/",
 *     homeHtml: "<!DOCTYPE html>...",
 *     robotsTxt: "User-agent: ...",
 *     llmsTxt: "# ...",
 *     sitemapXml: "<?xml ...",          // 앱 v2는 쓰지 않지만 호환용으로 계속 내려줍니다
 *     statuses: { homeHtml: 200, robotsTxt: 404, llmsTxt: 200, sitemapXml: 200 },
 *     cached: true|false,               // 캐시에서 바로 응답했는지
 *     error: ""
 *   }
 *
 * ── 300명 동시 접속 대비 (OT 라이브 시연용) ─────────────────────────
 * 1) 캐시(CacheService, 8분): 같은 주소는 한 번만 외부로 가져오고, 그 응답을 8분 동안 캐시에
 *    넣어 다음 요청은 UrlFetchApp 호출 없이 즉시 돌려줍니다. (캐시 응답 보통 0.1~0.5초)
 *    ※ CacheService 한 값은 100KB 제한이라, 응답 JSON이 9만 자를 넘으면 캐시에 넣지 않고
 *      그대로 응답합니다(큰 페이지는 캐시 생략).
 * 2) 호출 제한: 10분 창에 600건(300명 × 2회)까지 허용하고, 넘으면 fetch는 하지 않고
 *    { ok:false, busy:true, error:"지금 진단 요청이 많아요. 1~2분 뒤 다시 시도해 주세요." }를 돌려줍니다.
 *    (카운터는 CacheService라 모든 인스턴스가 같은 값을 봅니다.)
 * 3) 첫 요청(캐시 미스)은 4개 주소를 UrlFetchApp.fetchAll 로 병렬 조회합니다(1~3초).
 *    프론트는 endpoint 응답이 15초 안에 없거나 실패하면 브라우저 직접 조회로 자동 전환합니다.
 * 4) Apps Script 무료 할당량(UrlFetch 20,000회/일) 안에서 300명 × 4회 = 1,200회여도 여유가 큽니다.
 *
 * 보안: http/https 주소만, localhost·사설 IP·내부 도메인은 차단(간단 SSRF 방어).
 * 비용: Google 계정 무료 한도 안에서 동작합니다(별도 서버·비용 없음).
 */

var MAX_HTML_CHARS = 600 * 1024;
var MAX_TEXT_CHARS = 120 * 1024;
var CACHE_TTL_SECONDS = 480;        // 8분: 같은 주소 재요청은 캐시로 즉시 응답
var CACHE_MAX_CHARS = 90000;        // CacheService 값 크기 제한(100KB) 안전선
var RATE_WINDOW_SECONDS = 600;      // 10분 창
var RATE_MAX_REQUESTS = 600;        // 10분에 600건(300명 × 2회)까지 허용
var USER_AGENT = 'Mozilla/5.0 (compatible; BuilderStudioLab-GeoCheck/2.0; +https://apoco211.github.io/builder-studio-lab/geo-check.html)';

function doGet(e) {
  var raw = (e && e.parameter && e.parameter.url) || '';
  var url = normalizeUrl_(raw);
  if (!url) {
    return json_({
      ok: false, url: raw, homeHtml: null, robotsTxt: null, llmsTxt: null, sitemapXml: null,
      statuses: {}, cached: false, error: 'url 파라미터가 올바르지 않습니다. http 또는 https 주소만 진단할 수 있습니다.'
    });
  }
  var guard = checkPublicUrl_(url);
  if (guard) {
    return json_({
      ok: false, url: url, homeHtml: null, robotsTxt: null, llmsTxt: null, sitemapXml: null,
      statuses: {}, cached: false, error: guard
    });
  }

  // 300명 동시 접속 대비 ① 호출 제한(10분에 600건)
  if (!rateLimitAllow_()) {
    return json_({
      ok: false, busy: true, url: url, homeHtml: null, robotsTxt: null, llmsTxt: null, sitemapXml: null,
      statuses: {}, cached: false, error: '지금 진단 요청이 많아요. 1~2분 뒤 다시 시도해 주세요.'
    });
  }

  // 300명 동시 접속 대비 ② 캐시(8분): 같은 주소는 외부로 다시 가져오지 않습니다.
  var cacheKey = 'geo:v2:' + hash_(url);
  var cache = null;
  try { cache = CacheService.getScriptCache(); } catch (err) { cache = null; }
  if (cache) {
    try {
      var hit = cache.get(cacheKey);
      if (hit) return jsonText_(hit.replace('"cached":false', '"cached":true'));
    } catch (err2) {}
  }

  var base = dirOf_(url);
  var targets = [
    { key: 'homeHtml', url: url, max: MAX_HTML_CHARS },
    { key: 'robotsTxt', url: base + 'robots.txt', max: MAX_TEXT_CHARS },
    { key: 'llmsTxt', url: base + 'llms.txt', max: MAX_TEXT_CHARS },
    { key: 'sitemapXml', url: base + 'sitemap.xml', max: MAX_TEXT_CHARS }
  ];

  var out = {
    ok: false, url: url,
    homeHtml: null, robotsTxt: null, llmsTxt: null, sitemapXml: null,
    statuses: {}, cached: false, error: ''
  };

  var requests = targets.map(function (t) { return buildRequest_(t.url); });
  var responses = null;
  try {
    // 4개 주소를 병렬로 한 번에 가져옵니다(응답 순서는 요청 순서와 같음).
    responses = UrlFetchApp.fetchAll(requests);
  } catch (err) {
    responses = null;
  }

  for (var i = 0; i < targets.length; i++) {
    var t = targets[i];
    var r = null;
    if (responses && responses[i]) r = readResponse_(responses[i], t.max);
    // fetchAll이 통째로 실패했거나 해당 응답이 비었으면 하나씩 재시도합니다.
    if (!r) r = fetchOne_(t.url, t.max);
    out.statuses[t.key] = r.status;
    if (r.text !== null) out[t.key] = r.text;
  }

  var homeCode = out.statuses.homeHtml;
  if (homeCode >= 200 && homeCode < 300) {
    out.ok = true;
  } else if (homeCode === 0) {
    out.error = '홈페이지에 연결하지 못했습니다. 주소를 확인해 주세요.';
  } else {
    out.error = '홈페이지가 응답하지 않았습니다 (HTTP ' + homeCode + ').';
  }

  var text = JSON.stringify(out);
  // 성공 응답이 캐시 크기 안이면 8분 캐시에 저장합니다.
  if (cache && out.ok && text.length <= CACHE_MAX_CHARS) {
    try { cache.put(cacheKey, text, CACHE_TTL_SECONDS); } catch (err3) {}
  }
  return jsonText_(text);
}

/* ── 300명 동시 접속 대비: 호출 제한 카운터 ─────────────────── */

function rateLimitAllow_() {
  try {
    var cache = CacheService.getScriptCache();
    var nowSec = Math.floor(Date.now() / 1000);
    var bucket = Math.floor(nowSec / RATE_WINDOW_SECONDS);
    var key = 'geo:rate:' + bucket;
    var n = Number(cache.get(key) || 0);
    if (n >= RATE_MAX_REQUESTS) return false;
    var remain = RATE_WINDOW_SECONDS - (nowSec % RATE_WINDOW_SECONDS);
    cache.put(key, String(n + 1), Math.max(1, remain));
    return true;
  } catch (err) {
    // 캐시 서비스가 잠시 장애여도 진단 자체는 막지 않습니다.
    return true;
  }
}

/* ── 주소 정리·차단 ─────────────────────────────────────────── */
/* 참고: Apps Script V8 런타임에는 브라우저의 URL / URLSearchParams 가 없습니다.
   그래서 http/https 주소를 아래 parseUrl_ 로 직접 풀어 씁니다. */

function parseUrl_(raw) {
  var s = String(raw || '').trim();
  if (!s) return null;
  if (/[\s\\<>"']/.test(s)) return null; // 공백·역슬래시·제어문자 우회 차단
  var m = s.match(/^(https?):\/\/([^\/?#]+)([^?#]*)(\?[^#]*)?(#.*)?$/i);
  if (!m) return null;
  var scheme = m[1].toLowerCase();
  var authority = m[2];
  var at = authority.lastIndexOf('@');
  if (at >= 0) authority = authority.slice(at + 1); // user:pass@ 는 버림
  var path = m[3] || '/';
  if (path.charAt(0) !== '/') path = '/' + path;
  var query = m[4] || '';

  var host = authority;
  var port = '';
  var isIpv6 = false;
  if (authority.charAt(0) === '[') {
    var close = authority.indexOf(']');
    if (close < 0) return null;
    host = authority.slice(1, close);
    isIpv6 = true;
    var rest = authority.slice(close + 1);
    if (rest) {
      if (rest.charAt(0) !== ':') return null;
      port = rest.slice(1);
    }
  } else {
    var ci = authority.lastIndexOf(':');
    if (ci >= 0) {
      host = authority.slice(0, ci);
      port = authority.slice(ci + 1);
    }
  }
  host = host.toLowerCase();
  if (!host) return null;
  if (port && !/^\d{1,5}$/.test(port)) return null;
  if (!isIpv6 && !/^[a-z0-9.-]+$/.test(host)) return null; // 영문·숫자·점·하이픈 도메인만
  return { scheme: scheme, host: host, port: port, path: path, query: query, isIpv6: isIpv6 };
}

function normalizeUrl_(raw) {
  var s = String(raw || '').trim();
  if (!s) return null;
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(s)) {
    if (/^[a-z][a-z0-9+.-]*:/i.test(s)) return null; // http/https 외 스킴(javascript: 등)은 거부
    s = 'https://' + s;
  }
  var u = parseUrl_(s);
  if (!u) return null;
  return u.scheme + '://' + (u.isIpv6 ? '[' + u.host + ']' : u.host) + (u.port ? ':' + u.port : '') + u.path + u.query;
}

function originOf_(u) {
  return u.scheme + '://' + (u.isIpv6 ? '[' + u.host + ']' : u.host) + (u.port ? ':' + u.port : '');
}

function dirOf_(href) {
  var u = parseUrl_(href);
  if (!u) return '';
  var dir = u.path || '/';
  if (dir.charAt(dir.length - 1) !== '/') dir = dir.replace(/[^/]*$/, '');
  if (!dir) dir = '/';
  return originOf_(u) + dir;
}

function isPrivateIPv4_(host) {
  var m = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!m) return false;
  var a = Number(m[1]);
  var b = Number(m[2]);
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 198 && (b === 18 || b === 19)) return true;
  if (a >= 224) return true;
  return false;
}

function checkPublicUrl_(href) {
  var u = parseUrl_(href);
  if (!u) return '주소를 읽지 못했습니다. http 또는 https 주소만 진단할 수 있습니다.';
  var host = u.host;
  if (host === 'localhost' || host.slice(-10) === '.localhost' || host.slice(-6) === '.local' ||
      host.slice(-9) === '.internal' || host.slice(-10) === '.home.arpa') {
    return '내부 주소(localhost 등)는 진단할 수 없습니다.';
  }
  if (host === 'metadata.google.internal' || host === 'metadata' || host === 'instance-data') {
    return '내부 주소는 진단할 수 없습니다.';
  }
  if (u.isIpv6) {
    if (host === '::1' || host === '::' || host.indexOf('fe80') === 0 ||
        host.indexOf('fc') === 0 || host.indexOf('fd') === 0 || host.indexOf('::ffff:') === 0) {
      return '내부(사설) IP 주소는 진단할 수 없습니다.';
    }
  } else if (/^[0-9.]+$/.test(host) || /^0x/i.test(host)) {
    // 숫자 IP 표기(예: 2130706433, 0x7f.0.0.1)는 허용하지 않습니다.
    if (!/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.test(host) || isPrivateIPv4_(host)) {
      return 'IP 주소로는 진단할 수 없습니다. 도메인 주소를 넣어 주세요.';
    }
  }
  return '';
}

/* ── 가져오기 ───────────────────────────────────────────────── */

function buildRequest_(url) {
  return {
    url: url,
    method: 'get',
    followRedirects: true,
    muteHttpExceptions: true,
    validateHttpsCertificates: true,
    headers: {
      'User-Agent': USER_AGENT,
      'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,text/plain;q=0.8,*/*;q=0.5',
      'Accept-Language': 'ko-KR,ko;q=0.9,en;q=0.6'
    }
  };
}

function readResponse_(res, maxChars) {
  var code = res.getResponseCode();
  if (code < 200 || code >= 300) {
    return { status: code, text: null };
  }
  var text = res.getContentText() || '';
  if (text.length > maxChars) text = text.slice(0, maxChars);
  return { status: code, text: text };
}

function fetchOne_(url, maxChars) {
  try {
    var res = UrlFetchApp.fetch(url, buildRequest_(url));
    return readResponse_(res, maxChars);
  } catch (err) {
    return { status: 0, text: null, error: String(err) };
  }
}

function hash_(s) {
  // CacheService 키 길이(250자) 제한을 피하려고 짧은 해시로 바꿉니다.
  var h = 5381;
  var str = String(s || '');
  for (var i = 0; i < str.length; i++) h = ((h * 33) + str.charCodeAt(i)) >>> 0;
  return h.toString(36) + '.' + str.length.toString(36);
}

function jsonText_(text) {
  return ContentService.createTextOutput(text).setMimeType(ContentService.MimeType.JSON);
}

function json_(obj) {
  return jsonText_(JSON.stringify(obj));
}
