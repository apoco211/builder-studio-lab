/* =========================================================================
   어반에스비(urban-sb.co.kr) 유입 구분 — 1) ?ref=bsl 30일 쿠키 저장·조회
                                     2) 유입 전용 코드(ref_source / ref_code)
   -------------------------------------------------------------------------
   · 주소에 ?ref=bsl 로 들어오면 쿠키 usb_ref=bsl 을 30일간 저장합니다.
     (path=/; Max-Age=2592000; SameSite=Lax)
   · 저장된 값은 새로고침·재방문·다른 내부 페이지 이동 뒤에도 유지되며,
     상담 폼 payload 의 ref_source(유입 소스) / ref_code(유입 전용 코드)로 전달됩니다.
   · 새 유입 경로를 추가하려면 REF_CODES 에 한 줄만 추가하세요.
       예) bsl: 'USB-BSL'   →  https://urban-sb.co.kr/?ref=bsl
   ========================================================================= */
(function () {
  'use strict';

  var COOKIE_NAME = 'usb_ref';
  var MAX_AGE_DAYS = 30;
  var MAX_AGE_SEC = MAX_AGE_DAYS * 24 * 60 * 60;
  var REF_CODES = {
    bsl: 'USB-BSL' // ?ref=bsl 경유 유입 전용 코드
  };

  function normalize(value) {
    var v = String(value || '').toLowerCase().replace(/[^a-z0-9_-]/g, '');
    return v.slice(0, 24);
  }

  function readCookie(name) {
    var parts = document.cookie ? document.cookie.split('; ') : [];
    for (var i = 0; i < parts.length; i++) {
      var idx = parts[i].indexOf('=');
      if (idx < 0) continue;
      if (parts[i].slice(0, idx) === name) {
        try { return decodeURIComponent(parts[i].slice(idx + 1)); } catch (e) { return ''; }
      }
    }
    return '';
  }

  function writeCookie(name, value, maxAgeSec) {
    document.cookie = name + '=' + encodeURIComponent(value)
      + '; path=/; Max-Age=' + maxAgeSec + '; SameSite=Lax';
  }

  function codeFor(source) {
    if (!source) return '';
    return REF_CODES[source] || ('USB-' + source.toUpperCase());
  }

  var fromUrl = '';
  try {
    fromUrl = normalize(new URLSearchParams(window.location.search).get('ref'));
  } catch (e) { fromUrl = ''; }

  if (fromUrl) writeCookie(COOKIE_NAME, fromUrl, MAX_AGE_SEC);

  var source = fromUrl || normalize(readCookie(COOKIE_NAME));

  window.UrbanSbRef = {
    cookieName: COOKIE_NAME,
    maxAgeDays: MAX_AGE_DAYS,
    source: source,           // 예: 'bsl' · 유입 없음이면 ''
    code: codeFor(source),    // 예: 'USB-BSL' · 유입 없음이면 ''
    codes: REF_CODES
  };
})();
