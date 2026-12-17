/* 빌더스튜디오랩 — 방문·이탈 추적 (가벼운 이벤트 기록)
   ────────────────────────────────────────────────────────────────
   목적: 유입 → 퍼널 4단계 → 카톡 클릭 → 신청 완료까지 어디서 빠지는지
   보기 위한 최소한의 기록만 남깁니다. 화면·동작은 건드리지 않습니다.

   보내는 곳: 상담 폼(assets/app.js)·퍼널(funnel.html)이 쓰는 것과 같은
   Apps Script 웹앱(…/exec) 하나입니다. 새 서버·새 시트를 만들지 않습니다.

   상담접수 시트 보호: 모든 추적 요청에는 `eventType: "track"`이 붙습니다.
   Apps Script doPost는 이 값이 "track"인 요청을 **시트에 쓰지 않고** 바로
   돌려보내야 합니다(README 「방문·이탈 추적」 절 참고). 그렇지 않으면
   빈 상담 행이 쌓입니다.

   이벤트
   · page_view    페이지 진입 — src·utm_source·page·referrer·sessionId
   · funnel_step  퍼널 1~4단계 진입·이동 — step
   · funnel_drop  미완료 상태로 화면을 떠남 — step(마지막 도달 단계), reason
   · kakao_click  카카오톡 채널(pf.kakao.com/_NuxbDX) 링크·버튼 클릭 — href·label
   · lead_submit  상담·퍼널 신청 완료 — form (개인정보는 보내지 않습니다)

   전송: navigator.sendBeacon 우선, 안 되면 fetch(keepalive, no-cors).
   응답을 기다리지 않고, 실패하면 조용히 버립니다. */
(function () {
  "use strict";

  /* 상담 폼·퍼널과 같은 Apps Script 웹앱 주소 */
  var ENDPOINT = "https://script.google.com/macros/s/AKfycbwgVc_1su78VtToJaSlklBRM04ZcsIUftq6K_cLYjlFWM8D8hI0Isw4N9wCqSqu_ls5Gg/exec";
  var TRACK_TYPE = "track";
  var KEY_SID = "bsl_track_sid";
  var KAKAO_HOST = "pf.kakao.com";

  function noop() {}

  function qs(name) {
    try {
      var m = new RegExp("[?&]" + name + "=([^&#]*)").exec(location.search);
      if (!m) return "";
      return decodeURIComponent(m[1].replace(/\+/g, " ")).trim().slice(0, 60);
    } catch (err) {
      return "";
    }
  }

  /* 탭 단위 세션 ID — 새로고침·같은 탭 안 이동은 같은 값,
     새 탭·새 방문은 새 값. 저장이 막혀 있으면 메모리 값만 씁니다. */
  var memorySid = "";

  function sessionId() {
    if (memorySid) return memorySid;
    var sid = "";
    try { sid = sessionStorage.getItem(KEY_SID) || ""; } catch (err) { sid = ""; }
    if (!sid) {
      sid = "t" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
      try { sessionStorage.setItem(KEY_SID, sid); } catch (err) { /* 저장 불가 시 무시 */ }
    }
    memorySid = sid;
    return sid;
  }

  function pageName() {
    var path = location.pathname || "/";
    var file = path.substring(path.lastIndexOf("/") + 1);
    return file || "index.html";
  }

  function beacon(body) {
    try {
      if (!navigator.sendBeacon) return false;
      /* text/plain Blob이라 CORS 프리플라이트 없이 그대로 전송됩니다. */
      var blob = new Blob([body], { type: "text/plain;charset=utf-8" });
      return navigator.sendBeacon(ENDPOINT, blob) === true;
    } catch (err) {
      return false;
    }
  }

  function keepaliveFetch(body) {
    try {
      fetch(ENDPOINT, {
        method: "POST",
        mode: "no-cors",
        keepalive: true,
        cache: "no-store",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: body
      }).catch(noop);
    } catch (err) { /* 추적 실패는 사용자에게 알리지 않습니다. */ }
  }

  function send(payload) {
    var body;
    try { body = JSON.stringify(payload); } catch (err) { return; }
    if (beacon(body)) return;
    keepaliveFetch(body);
  }

  /* ── 퍼널 상태 ─────────────────────────────────────────────── */
  var funnel = { active: false, step: 0, done: false, dropSent: false };
  var startedAt = Date.now();

  function base(event, data) {
    var out = {
      eventType: TRACK_TYPE,
      event: event,
      sessionId: sessionId(),
      page: pageName(),
      path: location.pathname,
      referrer: document.referrer || "",
      src: qs("src") || "",
      utm_source: qs("utm_source"),
      utm_medium: qs("utm_medium"),
      utm_campaign: qs("utm_campaign"),
      ts: new Date().toISOString()
    };
    if (data) {
      for (var k in data) {
        if (Object.prototype.hasOwnProperty.call(data, k) && data[k] !== undefined && data[k] !== null) {
          out[k] = data[k];
        }
      }
    }
    return out;
  }

  function track(event, data) {
    if (!event) return;
    if (event === "funnel_step") {
      funnel.active = true;
      var n = Number(data && data.step) || 0;
      if (n > funnel.step) funnel.step = n;
    } else if (event === "lead_submit") {
      funnel.done = true;
    }
    send(base(event, data));
  }

  /* ── 퍼널 이탈 ─────────────────────────────────────────────── */
  function drop(reason) {
    if (!funnel.active || funnel.done || funnel.dropSent) return;
    if (funnel.step <= 0) return;
    funnel.dropSent = true;
    send(base("funnel_drop", {
      step: funnel.step,
      reason: reason,
      dwellMs: Date.now() - startedAt,
      maxStep: 4
    }));
  }

  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "hidden") drop("visibilitychange");
  });
  window.addEventListener("pagehide", function () { drop("pagehide"); });

  /* ── 카카오톡 채널 클릭 ────────────────────────────────────── */
  document.addEventListener("click", function (e) {
    var el = e.target;
    while (el && el.tagName !== "A") { el = el.parentNode; }
    if (!el || !el.getAttribute) return;
    var href = el.getAttribute("href") || "";
    if (href.indexOf(KAKAO_HOST) === -1) return;
    track("kakao_click", {
      href: href.slice(0, 120),
      label: (el.textContent || "").replace(/\s+/g, " ").trim().slice(0, 40),
      target: el.id || ""
    });
  }, true);

  /* ── index.html 상담 폼 완료 감지 ─────────────────────────────
     assets/app.js의 성공 처리(setStatus("ok"))를 그대로 지켜보기만 하고,
     폼 코드는 건드리지 않습니다. 연락처·이름은 보내지 않습니다. */
  (function watchConsult() {
    var statusEl = document.getElementById("consultStatus");
    if (!statusEl || typeof MutationObserver !== "function") return;
    var sent = false;
    var observer = new MutationObserver(function () {
      if (sent) return;
      if (statusEl.getAttribute("data-state") !== "ok") return;
      sent = true;
      observer.disconnect();
      track("lead_submit", { form: "consult", product: (document.getElementById("cf-product") || {}).value || "" });
    });
    observer.observe(statusEl, { attributes: true, attributeFilter: ["data-state"] });
  })();

  window.bslTrack = {
    event: track,
    sessionId: sessionId,
    pageName: pageName
  };

  /* 페이지 진입 기록 — 가장 먼저 한 번. */
  track("page_view", { viewport: (window.innerWidth || 0) + "x" + (window.innerHeight || 0) });

  /* 퍼널 스크립트가 defer 스크립트보다 먼저 돌 때를 대비한 대기열 비우기. */
  try {
    var queue = window.__bslTrackQueue;
    if (queue && queue.length) {
      for (var i = 0; i < queue.length; i++) {
        if (queue[i] && queue[i][0]) track(queue[i][0], queue[i][1]);
      }
      window.__bslTrackQueue = [];
    }
  } catch (err) { /* 대기열 처리 실패는 무시 */ }
})();
