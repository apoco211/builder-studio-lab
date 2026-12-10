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
          '<span class="card__monogram">' + esc(item.monogram || "◆") + "</span>" +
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
