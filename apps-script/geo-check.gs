/**
 * 빌더스튜디오랩 AEO·GEO 점검기 — 0원 백엔드 (Google Apps Script)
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
 *     sitemapXml: "<?xml ...",
 *     statuses: { homeHtml: 200, robotsTxt: 404, llmsTxt: 200, sitemapXml: 200 },
 *     error: ""
 *   }
 *
 * 보안: http/https 주소만, localhost·사설 IP·내부 도메인은 차단(간단 SSRF 방어).
 * 비용: Google 계정 무료 한도 안에서 동작합니다(별도 서버·결제 없음).
 */

var MAX_HTML_CHARS = 600 * 1024;
var MAX_TEXT_CHARS = 120 * 1024;
var USER_AGENT = 'Mozilla/5.0 (compatible; BuilderStudioLab-GeoCheck/1.0; +https://apoco211.github.io/builder-studio-lab/geo-check.html)';

function doGet(e) {
  var raw = (e && e.parameter && e.parameter.url) || '';
  var url = normalizeUrl_(raw);
  if (!url) {
    return json_({
      ok: false, url: raw, homeHtml: null, robotsTxt: null, llmsTxt: null, sitemapXml: null,
      statuses: {}, error: 'url 파라미터가 올바르지 않습니다. http 또는 https 주소만 점검할 수 있습니다.'
    });
  }
  var guard = checkPublicUrl_(url);
  if (guard) {
    return json_({
      ok: false, url: url, homeHtml: null, robotsTxt: null, llmsTxt: null, sitemapXml: null,
      statuses: {}, error: guard
    });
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
    statuses: {}, error: ''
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
  return json_(out);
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
  if (!u) return '주소를 읽지 못했습니다. http 또는 https 주소만 점검할 수 있습니다.';
  var host = u.host;
  if (host === 'localhost' || host.slice(-10) === '.localhost' || host.slice(-6) === '.local' ||
      host.slice(-9) === '.internal' || host.slice(-10) === '.home.arpa') {
    return '내부 주소(localhost 등)는 점검할 수 없습니다.';
  }
  if (host === 'metadata.google.internal' || host === 'metadata' || host === 'instance-data') {
    return '내부 주소는 점검할 수 없습니다.';
  }
  if (u.isIpv6) {
    if (host === '::1' || host === '::' || host.indexOf('fe80') === 0 ||
        host.indexOf('fc') === 0 || host.indexOf('fd') === 0 || host.indexOf('::ffff:') === 0) {
      return '내부(사설) IP 주소는 점검할 수 없습니다.';
    }
  } else if (/^[0-9.]+$/.test(host) || /^0x/i.test(host)) {
    // 숫자 IP 표기(예: 2130706433, 0x7f.0.0.1)는 허용하지 않습니다.
    if (!/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.test(host) || isPrivateIPv4_(host)) {
      return 'IP 주소로는 점검할 수 없습니다. 도메인 주소를 넣어 주세요.';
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

function json_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
