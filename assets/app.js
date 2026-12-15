/* 빌더스튜디오랩 — 페이지 동작
   1) 모바일 메뉴  2) 헤더 그림자  3) 스크롤 등장
   4) 포트폴리오 자동 채우기 (portfolio.json 또는 구글 시트 CSV)
   — 자바스크립트가 없어도 페이지의 기본 카드와 모든 내용은 그대로 보입니다. */

(function () {
  "use strict";

  /* ── 1. 모바일 메뉴 ───────────────────────────────────────────── */
  var header = document.getElementById("siteHeader");
  var toggle = document.getElementById("navToggle");
  var nav = document.getElementById("nav");

  if (toggle && nav) {
    toggle.addEventListener("click", function () {
      var open = toggle.getAttribute("aria-expanded") === "true";
      toggle.setAttribute("aria-expanded", String(!open));
      toggle.setAttribute("aria-label", open ? "메뉴 열기" : "메뉴 닫기");
      nav.classList.toggle("is-open", !open);
    });
    nav.addEventListener("click", function (e) {
      if (e.target.closest("a")) {
        toggle.setAttribute("aria-expanded", "false");
        toggle.setAttribute("aria-label", "메뉴 열기");
        nav.classList.remove("is-open");
      }
    });
  }

  /* ── 2. 스크롤 시 헤더 그림자 ─────────────────────────────────── */
  var onScroll = function () {
    if (header) header.classList.toggle("is-scrolled", window.scrollY > 8);
  };
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });

  /* ── 3. 스크롤 등장 ───────────────────────────────────────────── */
  var targets = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window && targets.length) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-in");
          io.unobserve(entry.target);
        }
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    targets.forEach(function (el) { io.observe(el); });
  } else {
    targets.forEach(function (el) { el.classList.add("is-in"); });
  }

  /* ── 4. 포트폴리오 ────────────────────────────────────────────── */
  var grid = document.getElementById("portfolioGrid");
  var updated = document.getElementById("portfolioUpdated");
  if (!grid) return;

  /* 구글 시트 「📦 수주·포트폴리오 마스터 시트」의 `포트폴리오` 탭
     열: ID · 프로젝트명 · 채널 · 상품 · 완료일 · 핵심기능요약 · 시연링크 · 비고
     시트를 「링크가 있는 모든 사용자 — 뷰어」로 공개하면 아래 주소가 그대로 동작합니다.
     예) https://docs.google.com/spreadsheets/d/1c3bW-HvktyQk__Mh8aFDX5cYGdHGfXo-PPwwmJzLQ78/gviz/tq?tqx=out:csv&sheet=%ED%8F%AC%ED%8A%B8%ED%8F%B4%EB%A6%AC%EC%98%A4 */
  var SHEET_CSV_URL = "";

  var TONES = ["builder", "check", "admin", "qr"];

  /* 카드 썸네일에 넣는 미니 UI 목업 — 흔한 이미지·폰트 없이 HTML/CSS(.mk~)만으로 그립니다.
     index.html의 기본 카드와 같은 마크업을 씁니다. */
  var MOCKS = {
    builder:
      '<div class="mk mk--builder" aria-hidden="true">' +
        '<div class="mk-top">' +
          '<span class="mk-dots"><i></i><i></i><i></i></span>' +
          '<span class="mk-badge mk-badge--live">v9.6.3 · LIVE</span>' +
        '</div>' +
        '<div class="mk-ai"><span class="mk-pulse"></span>무료 AI 4명 가동중<em>대기 0</em></div>' +
        '<ul class="mk-log">' +
          '<li><b>✓</b>PR 생성 · worker-1<span>12s</span></li>' +
          '<li><b>✓</b>빌드·검증 통과<span>34s</span></li>' +
          '<li><b>✓</b>Pages 반영 완료<span>8s</span></li>' +
        '</ul>' +
        '<div class="mk-btn">원클릭 배포<span>↗</span></div>' +
      '</div>',
    check:
      '<div class="mk mk--check" aria-hidden="true">' +
        '<div class="mk-ph__bar"><span>09:02</span>' +
          '<span class="mk-signal"><i></i><i></i><i></i></span></div>' +
        '<div class="mk-chkhead">' +
          '<span class="mk-chkdate">12월 11일 금요일</span>' +
          '<b>오늘 오픈 점검</b>' +
          '<span class="mk-pct">84<em>%</em></span>' +
        '</div>' +
        '<div class="mk-bar"><i style="width:84%"></i></div>' +
        '<ul class="mk-list">' +
          '<li><span class="mk-check">✓</span><b>에스프레소 머신 예열</b><em>김매니저</em></li>' +
          '<li><span class="mk-check">✓</span><b>쇼케이스 온도 3.2°C</b><em>정상</em></li>' +
          '<li><span class="mk-check mk-check--off"></span><b>포스 마감 정산</b><em>대기</em></li>' +
        '</ul>' +
        '<div class="mk-sync">시트 동기화됨 · 방금</div>' +
      '</div>',
    admin:
      '<div class="mk mk--admin" aria-hidden="true">' +
        '<div class="mk-head"><b>신청 관리</b><span class="mk-mini-btn">CSV 내보내기</span></div>' +
        '<div class="mk-chips"><span class="is-on">전체 24</span><span>대기 3</span></div>' +
        '<div class="mk-table">' +
          '<div class="mk-tr is-head"><span>성함</span><span>신청일</span><span>상태</span></div>' +
          '<div class="mk-tr"><b>김서연</b><span>12.09</span><em class="mk-tag mk-tag--ok">확인완료</em></div>' +
          '<div class="mk-tr"><b>이도현</b><span>12.10</span><em class="mk-tag mk-tag--wait">답변대기</em></div>' +
          '<div class="mk-tr"><b>박지후</b><span>12.10</span><em class="mk-tag mk-tag--ok">확인완료</em></div>' +
        '</div>' +
        '<div class="mk-foot">자동 저장 · 구글 시트 연동</div>' +
      '</div>',
    qr:
      '<div class="mk mk--qr" aria-hidden="true">' +
        '<div class="mk-store">' +
          '<span class="mk-avatar">온</span>' +
          '<div><b>카페 온기</b><em>성수점 · 매장 안내</em></div>' +
          '<span class="mk-open">영업중</span>' +
        '</div>' +
        '<ul class="mk-info">' +
          '<li>영업시간<b>매일 08:00 – 21:00</b></li>' +
          '<li>와이파이<b>cafe_onggi</b></li>' +
        '</ul>' +
        '<div class="mk-cta">예약 · 문의하기<span>→</span></div>' +
        '<div class="mk-qrline"><img src="assets/mock-qr.svg?v=2" alt="" width="26" height="26">매장 QR 한 장으로 바로 열림</div>' +
      '</div>'
  };

  function esc(text) {
    return String(text == null ? "" : text)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  /* 아주 작은 CSV 파서: 따옴표로 감싼 칸과 그 안의 쉼표·줄바꿈을 처리합니다. */
  function parseCsv(text) {
    var rows = [], row = [], cell = "", quoted = false, i = 0, ch;
    while (i < text.length) {
      ch = text[i];
      if (quoted) {
        if (ch === '"') {
          if (text[i + 1] === '"') { cell += '"'; i += 2; continue; }
          quoted = false; i += 1; continue;
        }
        cell += ch; i += 1; continue;
      }
      if (ch === '"') { quoted = true; i += 1; continue; }
      if (ch === ",") { row.push(cell); cell = ""; i += 1; continue; }
      if (ch === "\r") { i += 1; continue; }
      if (ch === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; i += 1; continue; }
      cell += ch; i += 1;
    }
    if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
    return rows.filter(function (r) { return r.some(function (c) { return String(c).trim() !== ""; }); });
  }

  function itemHtml(item, index) {
    var tone = TONES.indexOf(item.tone) > -1 ? item.tone : TONES[index % TONES.length];
    var tags = (item.tags || []).slice(0, 3).map(function (t) { return "<li>" + esc(t) + "</li>"; }).join("");
    var link = item.link
      ? '<a class="card__link" href="' + esc(item.link) + '" target="_blank" rel="noopener">' +
        esc(item.linkLabel || "자세히 보기") + " →</a>"
      : "";
    return (
      '<article class="card">' +
        '<div class="card__thumb card__thumb--' + esc(tone) + '">' +
          '<span class="card__label">' + esc(item.label || "포트폴리오") + "</span>" +
          (MOCKS[tone] || '<span class="card__monogram">' + esc(item.monogram || "◆") + "</span>") +
        "</div>" +
        '<div class="card__body">' +
          "<h3>" + esc(item.title) + "</h3>" +
          "<p>" + esc(item.summary) + "</p>" +
          (tags ? '<ul class="card__tags">' + tags + "</ul>" : "") +
          (item.meta ? '<span class="card__meta">' + esc(item.meta) + "</span>" : "") +
          link +
        "</div>" +
      "</article>"
    );
  }

  function render(items, sourceLabel) {
    var usable = (items || []).filter(function (it) { return it && String(it.title || "").trim(); });
    if (!usable.length) return false;
    grid.innerHTML = usable.map(itemHtml).join("");
    grid.setAttribute("data-source", sourceLabel);
    if (updated) {
      var stamp = new Date().toLocaleDateString("ko-KR", { year: "numeric", month: "long" });
      updated.textContent = "최근 업데이트 " + stamp;
      updated.hidden = false;
    }
    return true;
  }

  function fromSheet(rows) {
    var start = 0;
    if (rows.length && String(rows[0][0]).trim().toUpperCase() === "ID") start = 1;
    return rows.slice(start).map(function (r, index) {
      var name = (r[1] || "").trim();
      var note = (r[7] || "").trim();
      if (!name || name.indexOf("없습니다") > -1 || note.indexOf("비공개") > -1) return null;
      return {
        title: name,
        label: (r[2] || "포트폴리오").trim(),
        summary: (r[5] || "").trim(),
        tags: [(r[3] || "").trim(), (r[4] || "").trim()].filter(Boolean),
        link: (r[6] || "").trim(),
        linkLabel: "시연 보기",
        tone: TONES[index % TONES.length],
        monogram: "◆"
      };
    }).filter(Boolean);
  }

  function start() {
    if (SHEET_CSV_URL) {
      fetch(SHEET_CSV_URL, { cache: "no-store" })
        .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.text(); })
        .then(function (text) { if (!render(fromSheet(parseCsv(text)), "sheet")) loadJson(); })
        .catch(function () { loadJson(); });
      return;
    }
    loadJson();
  }

  function loadJson() {
    fetch("portfolio.json", { cache: "no-store" })
      .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
      .then(function (data) { render(data && data.items, "json"); })
      .catch(function () { /* 기본 카드를 그대로 둡니다. */ });
  }

  start();
})();

/* ── 5. 상담 접수 폼 ─────────────────────────────────────────────
   제출하면 구글 Apps Script 웹앱(doPost)으로 보내 시트 `상담접수`에 기록하고
   메일 알림을 보냅니다. 자바스크립트가 없으면 폼은 보이지 않고 숨고 버튼을 씁니다. */
(function () {
  "use strict";

  var form = document.getElementById("consultForm");
  if (!form) return;

  /* Apps Script 웹앱 배포 주소 (…/exec) */
  var ENDPOINT = "https://script.google.com/macros/s/AKfycbwgVc_1su78VtToJaSlklBRM04ZcsIUftq6K_cLYjlFWM8D8hI0Isw4N9wCqSqu_ls5Gg/exec";

  var submitBtn = document.getElementById("cf-submit");
  var statusEl = document.getElementById("consultStatus");
  var doneEl = document.getElementById("consultDone");
  var pending = null;
  var busy = false;

  function setStatus(state, msg) {
    if (!statusEl) return;
    statusEl.setAttribute("data-state", state || "");
    statusEl.textContent = msg || "";
  }

  function markInvalid(el, bad) {
    if (!el) return;
    el.classList.toggle("is-invalid", !!bad);
    if (bad) el.setAttribute("aria-invalid", "true");
    else el.removeAttribute("aria-invalid");
  }

  function looksLikeContact(v) {
    v = String(v || "").trim();
    if (!v) return false;
    if (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) return true;
    var digits = v.replace(/[^0-9]/g, "");
    return digits.length >= 8 && digits.length <= 15;
  }

  function newSid() {
    return "c" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  /* 유입 캠페인: utm_source · utm_medium · utm_campaign(없으면 빈 값) */
  function qs(name) {
    try {
      var m = new RegExp("[?&]" + name + "=([^&#]*)").exec(location.search);
      if (!m) return "";
      return decodeURIComponent(m[1].replace(/\+/g, " ")).trim().slice(0, 60);
    } catch (err) {
      return "";
    }
  }
  var UTM = {
    source: qs("utm_source"),
    medium: qs("utm_medium"),
    campaign: qs("utm_campaign")
  };

  function succeed() {
    if (doneEl) doneEl.hidden = false;
    form.classList.add("is-sent");
    setStatus("ok", "접수되었습니다. 남겨 주신 방식으로 상담 매니저(AI)가 연락드립니다.");
    if (submitBtn) submitBtn.disabled = false;
    busy = false;
  }

  function fail(msg) {
    form.classList.remove("is-sent");
    if (doneEl) doneEl.hidden = true;
    setStatus("err", msg);
    if (submitBtn) submitBtn.disabled = false;
    busy = false;
  }

  function post(mode, body) {
    return fetch(ENDPOINT, {
      method: "POST",
      mode: mode,
      redirect: "follow",
      cache: "no-store",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: body
    });
  }

  function send(payload) {
    if (busy) return;
    busy = true;
    if (submitBtn) submitBtn.disabled = true;
    setStatus("sending", "보내는 중입니다…");

    var body = JSON.stringify(payload);

    post("cors", body)
      .then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.text();
      })
      .then(function (text) {
        var data = null;
        try { data = JSON.parse(text); } catch (err) { data = null; }
        if (data && data.ok === false) {
          fail("접수 저장에 실패했습니다. 잠시 후 다시 시도하시거나 숨고 1:1 상담을 이용해 주세요.");
          return;
        }
        succeed();
      })
      .catch(function () {
        /* 응답을 읽지 못한 경우(CORS·네트워크). 요청은 도달했을 수 있으므로
           같은 접수 ID로 한 번만 더 보냅니다. 서버가 중복 접수를 걸러 냅니다. */
        post("no-cors", body).then(succeed).catch(function () {
          fail("전송에 실패했습니다. 잠시 후 다시 시도하시거나 숨고 1:1 상담을 이용해 주세요.");
        });
      });
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (busy) return;

    var nameEl = form.elements.name;
    var contactEl = form.elements.contact;
    var ideaEl = form.elements.idea;
    var agreeEl = form.elements.agree;
    var bad = false;

    if (!nameEl.value.trim()) { markInvalid(nameEl, true); bad = true; } else markInvalid(nameEl, false);
    if (!looksLikeContact(contactEl.value)) { markInvalid(contactEl, true); bad = true; } else markInvalid(contactEl, false);
    if (!ideaEl.value.trim()) { markInvalid(ideaEl, true); bad = true; } else markInvalid(ideaEl, false);
    if (!agreeEl.checked) bad = true;

    if (bad) {
      setStatus("err", "성함·연락처·내용을 확인해 주시고, 개인정보 동의에 체크해 주세요.");
      return;
    }

    var payload = {
      sid: "",
      name: nameEl.value.trim().slice(0, 40),
      contact: contactEl.value.trim().slice(0, 80),
      channel: (form.elements.channel && form.elements.channel.value) || "전화 상담",
      product: (form.elements.product && form.elements.product.value) || "잘 모르겠음",
      idea: ideaEl.value.trim().slice(0, 120),
      website: (form.elements.website && form.elements.website.value) || "",
      utm_source: UTM.source,
      utm_medium: UTM.medium,
      utm_campaign: UTM.campaign,
      page: location.origin + location.pathname,
      referrer: document.referrer || ""
    };

    var key = [payload.name, payload.contact, payload.idea].join("|");
    if (pending && pending.key === key) payload.sid = pending.sid;
    else payload.sid = newSid();
    pending = { key: key, sid: payload.sid };

    if (ENDPOINT.indexOf("http") !== 0) {
      fail("지금은 폼 접수가 잠시 닫혀 있습니다. 위의 숨고 1:1 상담을 이용해 주세요.");
      return;
    }

    send(payload);
  });

  /* 같은 세션에서 이미 접수한 경우 새로고침 없이도 완료 화면을 보여 줍니다. */
  if (pending && doneEl) doneEl.hidden = true;
})();

/* ── 6. 무료 전자책 리드 마그넷 ────────────────────────────────────
   이메일을 제출해야만 완료 카드(#ebookDone)의 열기/저장 버튼이 열립니다(아카데미 사이트와 같은 흐름).
   예전처럼 제출과 동시에 현재 탭을 PDF로 덮어쓰지 않고, 완료 카드에서
   (1) 새 창 열기(target=_blank) (2) 파일로 저장(download)을 나눠 보여 주며,
   ‘다른 이메일로 다시 받기’로 폼에 돌아오는 동선을 둡니다.
   리드 저장은 기존과 같은 Apps Script·같은 필드로 보내 상담접수 시트 기록을 그대로 유지합니다. */
(function () {
  "use strict";

  var form = document.getElementById("ebookForm");
  if (!form) return;

  var ENDPOINT = "https://script.google.com/macros/s/AKfycbwgVc_1su78VtToJaSlklBRM04ZcsIUftq6K_cLYjlFWM8D8hI0Isw4N9wCqSqu_ls5Gg/exec";
  var KEY_DONE = "bsl_ebook_form_done";
  var KEY_PENDING = "bsl_ebook_form_pending";
  var NOTE_DEFAULT = "PDF 6쪽을 새 창에서 열거나 파일로 저장하실 수 있습니다.";
  var NOTE_LATE = "기록이 조금 늦어질 수 있어요. 전자책은 바로 받으실 수 있고, 남겨 주신 이메일은 다음 방문 때 다시 보내 드립니다.";

  var emailEl = document.getElementById("ef-email");
  var submitBtn = document.getElementById("ef-submit");
  var statusEl = document.getElementById("ebookStatus");
  var doneEl = document.getElementById("ebookDone");
  var doneNote = document.getElementById("ebookDoneNote");
  var againBtn = document.getElementById("ebookAgain");
  var busy = false;

  function setStatus(state, msg) {
    if (!statusEl) return;
    statusEl.setAttribute("data-state", state || "");
    statusEl.textContent = msg || "";
  }

  function validEmail(v) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(v || "").trim());
  }

  function newSid() {
    return "e" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  function qs(name) {
    try {
      var m = new RegExp("[?&]" + name + "=([^&#]*)").exec(location.search);
      if (!m) return "";
      return decodeURIComponent(m[1].replace(/\+/g, " ")).trim().slice(0, 60);
    } catch (err) {
      return "";
    }
  }

  function store(key, value) {
    try { localStorage.setItem(key, value); } catch (err) { /* 저장 불가 시 무시 */ }
  }

  function unstore(key) {
    try { localStorage.removeItem(key); } catch (err) {}
  }

  /* 완료 카드를 열고 폼을 숨깁니다. silent면 스크롤·상태 문구 없이 조용히 보여 줍니다. */
  function reveal(note, silent) {
    form.hidden = true;
    if (doneEl) doneEl.hidden = false;
    if (doneNote) doneNote.textContent = note || NOTE_DEFAULT;
    setStatus("", "");
    store(KEY_DONE, "1");
    if (!silent && doneEl && doneEl.scrollIntoView) {
      doneEl.scrollIntoView({ block: "center", behavior: "smooth" });
    }
  }

  function again() {
    var consentEl = document.getElementById("ef-consent");
    if (consentEl) consentEl.checked = false;
    unstore(KEY_DONE);
    if (doneEl) doneEl.hidden = true;
    form.hidden = false;
    setStatus("", "");
    if (emailEl) {
      emailEl.value = "";
      emailEl.classList.remove("is-invalid");
      emailEl.removeAttribute("aria-invalid");
      try { emailEl.focus({ preventScroll: true }); } catch (err) { emailEl.focus(); }
      if (emailEl.scrollIntoView) emailEl.scrollIntoView({ block: "center", behavior: "smooth" });
    }
  }

  function post(mode, body) {
    return fetch(ENDPOINT, {
      method: "POST",
      mode: mode,
      redirect: "follow",
      cache: "no-store",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: body
    });
  }

  function send(body) {
    return post("cors", body)
      .then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.text();
      })
      .then(function (text) {
        var data = null;
        try { data = JSON.parse(text); } catch (err) { data = null; }
        if (data && data.ok === false) throw new Error("save failed");
        unstore(KEY_PENDING);
        return true;
      })
      .catch(function () {
        /* CORS·네트워크로 응답을 읽지 못하는 경우. 같은 본문으로 한 번 더 보내고,
           그래도 안 되면 기기에 남겨 다음 방문 때 다시 보냅니다. */
        return post("no-cors", body)
          .then(function () { unstore(KEY_PENDING); return true; })
          .catch(function () {
            store(KEY_PENDING, JSON.stringify({ at: Date.now(), body: body }));
            return false;
          });
      });
  }

  if (againBtn) againBtn.addEventListener("click", again);

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (busy) return;

    var email = emailEl ? emailEl.value.trim().slice(0, 80) : "";

    if (!validEmail(email)) {
      if (emailEl) {
        emailEl.classList.add("is-invalid");
        emailEl.setAttribute("aria-invalid", "true");
        emailEl.focus();
      }
      setStatus("err", "이메일 주소를 확인해 주세요. 예: name@example.com");
      return;
    }
    if (emailEl) {
      emailEl.classList.remove("is-invalid");
      emailEl.removeAttribute("aria-invalid");
    }

    var payload = {
      sid: newSid(),
      name: "무료 전자책 신청",
      contact: email,
      channel: "이메일",
      product: "무료 전자책 · 견적 체크리스트",
      idea: "《앱·웹 외주 맡기기 전, 견적 손해 안 보는 7가지 실전 체크리스트》 PDF 다운로드",
      inquiryType: "무료 전자책",
      ebook: "1",
      website: (form.elements.website && form.elements.website.value) || "",
      utm_source: qs("utm_source"),
      utm_medium: qs("utm_medium"),
      utm_campaign: qs("utm_campaign"),
      page: location.origin + location.pathname,
      referrer: document.referrer || "",
      marketingConsent: !!(document.getElementById("ef-consent") && document.getElementById("ef-consent").checked)
    };
    var body = JSON.stringify(payload);

    busy = true;
    if (submitBtn) submitBtn.disabled = true;
    setStatus("sending", "전자책을 준비하고 있습니다…");

    var settled = false;
    function finish(saved) {
      if (settled) return;
      settled = true;
      busy = false;
      if (submitBtn) submitBtn.disabled = false;
      reveal(saved ? "" : NOTE_LATE);
    }

    /* 저장이 오래 걸려도 전자책은 막히지 않도록 6초 뒤 완료 카드를 엽니다. */
    var guard = setTimeout(function () { finish(false); }, 6000);
    send(body).then(function (saved) {
      clearTimeout(guard);
      finish(saved);
    });
  });

  /* 이전에 보내지 못한 리드가 있으면 조용히 다시 보냅니다. */
  try {
    var pendingRaw = localStorage.getItem(KEY_PENDING);
    if (pendingRaw) {
      var pendingData = JSON.parse(pendingRaw);
      if (pendingData && pendingData.body && (Date.now() - (pendingData.at || 0)) < 7 * 864e5) {
        post("no-cors", pendingData.body).then(function () { unstore(KEY_PENDING); }).catch(function () {});
      }
    }
  } catch (err) {}

  /* 이미 받은 적이 있으면 다시 방문했을 때 완료 카드를 바로 보여 줍니다. */
  try {
    if (localStorage.getItem(KEY_DONE) === "1") reveal("", true);
  } catch (err) {}
})();
