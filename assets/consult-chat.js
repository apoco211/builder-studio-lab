/*!
 * consult-chat.js — 공통 상담 채팅 + 전화 요청 위젯 v1.0.0
 * ------------------------------------------------------------------
 * 빌더스튜디오랩 상담 채팅 위젯에 붙는 공용 엔진입니다.
 * 사이트마다 다른 것은 설정 객체(window.CONSULT_CHAT 또는 <script data-*>) 하나뿐입니다.
 *
 * 붙이는 법
 *   1) <script src="assets/consult-chat.config.js"></script>
 *      <script src="assets/consult-chat.js" defer></script>
 *   2) 설정 파일 없이 한 줄로:
 *      <script src="assets/consult-chat.js"
 *              data-config="/js/consult-chat.config.js"></script>
 *      (data-config 를 쓰면 위젯이 그 주소의 설정 파일을 먼저 읽고 시작합니다)
 *   3) 간단 설정만 필요하면 data-* 로:
 *      <script src="consult-chat.js" data-brand="어반에스비" data-endpoint="https://…/exec"></script>
 *
 * 흐름: ① 빠른 질문·키워드 자동 응답 → ② 채팅 문의 접수(이름·연락처) → ③ 전화 상담 요청(번호·희망 시간)
 * 전송: 기존 Apps Script 웹앱(doPost) → 시트 `상담접수` + 알림 메일. 새 서버가 필요 없습니다.
 *
 * 의존성 없음. ES5 문법만 씁니다(구형 PHP 사이트 호환). 외부 라이브러리·쿠키·추적 없음.
 */
(function () {
  "use strict";

  if (window.__ccwLoaded) return;
  window.__ccwLoaded = true;

  var VERSION = "1.0.0";

  var SCRIPT = document.currentScript || (function () {
    var all = document.getElementsByTagName("script");
    return all[all.length - 1];
  })();

  /* ── 0. 기본 설정 ─────────────────────────────────────────────── */
  var DEFAULTS = {
    brand: "상담",
    title: "",
    greeting: "안녕하세요. 궁금하신 점을 바로 답해 드릴게요.",
    subTitle: "",
    endpoint: "",
    source: "",
    channelChat: "채팅 문의",
    channelCallback: "전화요청",
    productChat: "채팅 상담",
    productCallback: "전화 상담",
    consentText: "입력하신 정보는 상담 응대에만 사용하고, 상담이 끝나면 파기하는 데 동의합니다.",
    footerNote: "",
    noMatch: "남겨 주신 내용은 담당자가 확인하고 답변드릴게요. 연락처를 남겨 주시면 더 정확하고 빠르게 안내드릴 수 있어요.",
    contactPrompt: "아래에서 연락처를 남겨 주시면 상담 매니저(AI)가 이어서 답변드려요.",
    openLabel: "상담하기",
    fallback: null,
    kakao: null,
    faq: [],
    keywords: [],
    callback: {
      title: "전화 상담 요청",
      intro: "전화번호와 통화 가능한 시간대를 남겨 주세요. 확인하는 대로 전화드립니다.",
      notice: "남겨 주신 시간대에 담당자가 전화드립니다.",
      slots: ["지금 바로", "오전 (9~12시)", "오후 (12~18시)", "저녁 (18~21시)"],
      nameRequired: false,
      hoursNote: ""
    },
    theme: {}
  };

  /* ── 1. 작은 도우미 ───────────────────────────────────────────── */
  function h(tag, cls, text) {
    var el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text != null) el.textContent = String(text);
    return el;
  }

  function merge(base, over) {
    var out = {}, k;
    for (k in base) if (Object.prototype.hasOwnProperty.call(base, k)) out[k] = base[k];
    if (!over) return out;
    for (k in over) {
      if (!Object.prototype.hasOwnProperty.call(over, k)) continue;
      var v = over[k];
      if (v && typeof v === "object" && !isArray(v) && out[k] && typeof out[k] === "object") {
        out[k] = merge(out[k], v);
      } else if (v !== undefined && v !== null && v !== "") {
        out[k] = v;
      }
    }
    return out;
  }

  function isArray(v) {
    return Object.prototype.toString.call(v) === "[object Array]";
  }

  function trim(s) { return String(s == null ? "" : s).replace(/^\s+|\s+$/g, ""); }

  function digits(s) { return String(s || "").replace(/[^0-9]/g, ""); }

  function looksLikeContact(v) {
    v = trim(v);
    if (!v) return false;
    if (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) return true;
    var d = digits(v);
    return d.length >= 8 && d.length <= 15;
  }

  function looksLikeEmail(v) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trim(v));
  }

  function findContact(text) {
    var t = String(text || "");
    var mail = /[^\s@]+@[^\s@]+\.[^\s@]{2,}/.exec(t);
    if (mail) return mail[0];
    var ph = /(0\d{1,2})[-\s.]?(\d{3,4})[-\s.]?(\d{4})/.exec(t);
    if (ph) return ph[1] + "-" + ph[2] + "-" + ph[3];
    return "";
  }

  function newSid() {
    return "w" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  function qs(name) {
    try {
      var m = new RegExp("[?&]" + name + "=([^&#]*)").exec(location.search);
      if (!m) return "";
      return decodeURIComponent(m[1].replace(/\+/g, " ")).replace(/^\s+|\s+$/g, "").slice(0, 60);
    } catch (e) { return ""; }
  }

  function readAttr(name) {
    return SCRIPT && SCRIPT.getAttribute ? SCRIPT.getAttribute("data-" + name) : null;
  }

  function readJsonAttr(name) {
    var raw = readAttr(name);
    if (!raw) return null;
    try { return JSON.parse(raw); } catch (e) { return null; }
  }

  /* 설정: window.CONSULT_CHAT → <script data-*> 순서로 덮어씀 */
  function resolveConfig() {
    var cfg = merge(DEFAULTS, window.CONSULT_CHAT || {});
    var map = {
      brand: "brand", title: "title", greeting: "greeting", subtitle: "subTitle",
      endpoint: "endpoint", source: "source", "open-label": "openLabel",
      "channel-chat": "channelChat", "channel-callback": "channelCallback",
      "product-chat": "productChat", "product-callback": "productCallback",
      "consent-text": "consentText", "footer-note": "footerNote",
      "callback-notice": "callbackNotice"
    };
    for (var attr in map) {
      if (!Object.prototype.hasOwnProperty.call(map, attr)) continue;
      var v = readAttr(attr);
      if (v) cfg[map[attr]] = v;
    }
    if (readAttr("callback-notice")) cfg.callback.notice = readAttr("callback-notice");
    var faq = readJsonAttr("faq");
    if (faq && isArray(faq) && faq.length) cfg.faq = faq;
    var slots = readJsonAttr("slots");
    if (slots && isArray(slots) && slots.length) cfg.callback.slots = slots;
    var accent = readAttr("accent");
    if (accent) {
      cfg.theme = merge(cfg.theme || {}, { accent: accent });
      var ink = readAttr("ink");
      if (ink) cfg.theme.ink = ink;
    }
    if (!cfg.title) cfg.title = cfg.brand + " 상담";
    if (!cfg.endpoint && window.CONSULT_CHAT_ENDPOINT) cfg.endpoint = window.CONSULT_CHAT_ENDPOINT;
    return cfg;
  }

  /* 위젯 CSS를 스스로 불러옵니다(스크립트 옆 같은 이름의 .css). */
  function injectCss() {
    var href = readAttr("css");
    if (!href && SCRIPT && SCRIPT.src) href = SCRIPT.src.replace(/\.js(\?|#|$)/, ".css$1");
    if (!href) return;
    var links = document.getElementsByTagName("link");
    for (var i = 0; i < links.length; i++) {
      if (links[i].getAttribute("href") === href) return;
    }
    var link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = href;
    link.setAttribute("data-ccw", "css");
    (document.head || document.documentElement).appendChild(link);
  }

  function themeCss(cfg) {
    var t = cfg.theme || {}, out = [];
    if (t.accent) out.push("--ccw-accent:" + t.accent);
    if (t.ink) out.push("--ccw-ink:" + t.ink);
    if (t.accentInk) out.push("--ccw-accent-ink:" + t.accentInk);
    if (t.panel) out.push("--ccw-panel:" + t.panel);
    return out.join(";");
  }

  /* ── 2. 위젯 본체 ─────────────────────────────────────────────── */
  var cfg, root, panel, logEl, chipsEl, inputEl, launcherEl, closeEl, footEl, kakaoEl;
  var state = {
    open: false,
    started: false,
    busy: false,
    lastUser: "",
    topic: "",
    lastSubmitAt: 0
  };

  function init() {
    cfg = resolveConfig();
    injectCss();
    build();
    bind();
    window.ConsultChat = {
      version: VERSION,
      open: function () { setOpen(true); },
      close: function () { setOpen(false); },
      toggle: function () { setOpen(!state.open); },
      config: cfg
    };
  }

  function build() {
    root = h("div", "ccw");
    root.setAttribute("data-ccw-version", VERSION);
    var style = themeCss(cfg);
    if (style) root.setAttribute("style", style);

    launcherEl = h("button", "ccw-launcher");
    launcherEl.type = "button";
    launcherEl.setAttribute("aria-expanded", "false");
    launcherEl.setAttribute("aria-controls", "ccw-panel");
    launcherEl.setAttribute("aria-label", cfg.title + " 열기");
    var icon = h("span", "ccw-launcher-icon");
    icon.setAttribute("aria-hidden", "true");
    icon.innerHTML = chatIcon();
    var label = h("span", "ccw-launcher-label", cfg.openLabel);
    launcherEl.appendChild(icon);
    launcherEl.appendChild(label);

    panel = h("section", "ccw-panel");
    panel.id = "ccw-panel";
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-modal", "false");
    panel.setAttribute("aria-label", cfg.title);

    var head = h("header", "ccw-head");
    var avatar = h("span", "ccw-avatar");
    avatar.setAttribute("aria-hidden", "true");
    avatar.innerHTML = chatIcon();
    var headTxt = h("div", "ccw-head-txt");
    var brand = h("strong", "ccw-brand", cfg.brand);
    headTxt.appendChild(brand);
    if (cfg.subTitle) headTxt.appendChild(h("span", "ccw-sub", cfg.subTitle));
    closeEl = h("button", "ccw-close");
    closeEl.type = "button";
    closeEl.setAttribute("aria-label", "상담 창 닫기");
    closeEl.innerHTML = "&times;";
    head.appendChild(avatar);
    head.appendChild(headTxt);
    head.appendChild(closeEl);

    logEl = h("div", "ccw-log");
    logEl.setAttribute("role", "log");
    logEl.setAttribute("aria-live", "polite");
    logEl.setAttribute("aria-relevant", "additions");

    chipsEl = h("div", "ccw-chips");
    chipsEl.setAttribute("role", "group");
    chipsEl.setAttribute("aria-label", "빠른 질문");

    var form = h("form", "ccw-composer");
    var lb = h("label", "ccw-sr", "메시지 입력");
    lb.setAttribute("for", "ccw-input");
    inputEl = h("input", "ccw-input");
    inputEl.id = "ccw-input";
    inputEl.type = "text";
    inputEl.maxLength = 500;
    inputEl.setAttribute("autocomplete", "off");
    inputEl.setAttribute("placeholder", "궁금한 점을 적어 주세요");
    var sendBtn = h("button", "ccw-send");
    sendBtn.type = "submit";
    sendBtn.setAttribute("aria-label", "보내기");
    sendBtn.innerHTML = "<svg viewBox='0 0 20 20' width='18' height='18' aria-hidden='true'><path d='M4 10h11M11 5l5 5-5 5' fill='none' stroke='currentColor' stroke-width='1.9' stroke-linecap='round' stroke-linejoin='round'/></svg>";
    form.appendChild(lb);
    form.appendChild(inputEl);
    form.appendChild(sendBtn);
    form.addEventListener("submit", onSubmitText);

    footEl = h("p", "ccw-foot", cfg.footerNote || "");
    if (!cfg.footerNote) footEl.setAttribute("hidden", "");

    kakaoEl = buildKakao();

    panel.appendChild(head);
    panel.appendChild(logEl);
    panel.appendChild(chipsEl);
    if (kakaoEl) panel.appendChild(kakaoEl);
    panel.appendChild(form);
    panel.appendChild(footEl);
    panel.setAttribute("hidden", "");

    root.appendChild(panel);
    root.appendChild(launcherEl);
    (document.body || document.documentElement).appendChild(root);
  }

  function chatIcon() {
    return "<svg viewBox='0 0 24 24' width='22' height='22' aria-hidden='true'><path d='M4.6 12.3c0-3.9 3.3-7 7.4-7s7.4 3.1 7.4 7-3.3 7-7.4 7c-.9 0-1.8-.1-2.6-.4l-3.5 1.3 1-3c-.1.0-2.3-1.9-2.3-4.9z' fill='none' stroke='currentColor' stroke-width='1.7' stroke-linejoin='round'/><circle cx='9.3' cy='12.2' r='1' fill='currentColor'/><circle cx='12' cy='12.2' r='1' fill='currentColor'/><circle cx='14.7' cy='12.2' r='1' fill='currentColor'/></svg>";
  }

  function kakaoIcon() {
    return "<svg viewBox='0 0 24 24' width='18' height='18' aria-hidden='true'><path d='M12 4.2c-4.4 0-8 2.9-8 6.4 0 2.2 1.3 4.1 3.3 5.3-.2.7-.7 2-.8 2.3-.1.4.2.5.5.3.4-.2 2-1.3 2.4-1.6.8.2 1.7.3 2.6.3 4.4 0 8-2.9 8-6.4s-3.6-6.6-8-6.6Z' fill='currentColor'/></svg>";
  }

  /* 카카오톡 채널 연결부: 설정(cfg.kakao)이 있을 때만 그립니다. */
  function buildKakao() {
    if (!cfg.kakao || (!cfg.kakao.chat && !cfg.kakao.home)) return null;
    var box = h("div", "ccw-kakao");
    if (cfg.kakao.chat) {
      var a = document.createElement("a");
      a.className = "ccw-kakao-btn";
      a.href = cfg.kakao.chat;
      a.target = "_blank";
      a.rel = "noopener";
      a.innerHTML = kakaoIcon();
      a.appendChild(h("span", "ccw-kakao-label", cfg.kakao.label || "카카오톡 1:1 채팅"));
      if (cfg.kakao.brand) a.setAttribute("aria-label", cfg.kakao.brand + " " + (cfg.kakao.label || "카카오톡 1:1 채팅"));
      box.appendChild(a);
    }
    if (cfg.kakao.home) {
      var home = document.createElement("a");
      home.className = "ccw-kakao-home";
      home.href = cfg.kakao.home;
      home.target = "_blank";
      home.rel = "noopener";
      home.textContent = cfg.kakao.homeLabel || "채널 홈";
      box.appendChild(home);
    }
    return box;
  }

  function bind() {
    launcherEl.addEventListener("click", function () { setOpen(!state.open); });
    closeEl.addEventListener("click", function () { setOpen(false); });
    /* 본문 어디에 두어도 되는 '채팅으로 묻기' 버튼: <button data-consult-chat-open> */
    document.addEventListener("click", function (e) {
      var node = e.target;
      while (node && node !== document) {
        if (node.getAttribute && node.getAttribute("data-consult-chat-open") !== null) {
          e.preventDefault();
          setOpen(true);
          return;
        }
        node = node.parentNode;
      }
    });
    document.addEventListener("keydown", function (e) {
      if (!state.open) return;
      if (e.key === "Escape" || e.keyCode === 27) setOpen(false);
    });
  }

  function setOpen(open) {
    state.open = !!open;
    if (root) root.setAttribute("data-open", open ? "true" : "false");
    if (open) {
      panel.removeAttribute("hidden");
      launcherEl.setAttribute("aria-expanded", "true");
      if (!state.started) {
        state.started = true;
        renderHome();
      }
      if (window.innerWidth > 560) {
        try { inputEl.focus({ preventScroll: true }); } catch (e) { inputEl.focus(); }
      }
      scrollLog();
    } else {
      panel.setAttribute("hidden", "");
      launcherEl.setAttribute("aria-expanded", "false");
      launcherEl.focus({ preventScroll: true });
    }
  }

  /* ── 3. 대화 그리기 ───────────────────────────────────────────── */
  function scrollLog() {
    if (logEl) logEl.scrollTop = logEl.scrollHeight;
  }

  function linkify(el, text) {
    var re = /(https?:\/\/[^\s<)]+)/g, last = 0, m;
    while ((m = re.exec(text))) {
      if (m.index > last) el.appendChild(document.createTextNode(text.slice(last, m.index)));
      var a = document.createElement("a");
      a.href = m[1];
      a.target = "_blank";
      a.rel = "noopener";
      a.textContent = m[1].replace(/^https?:\/\//, "");
      el.appendChild(a);
      last = m.index + m[1].length;
    }
    if (last < text.length) el.appendChild(document.createTextNode(text.slice(last)));
  }

  function addBubble(who, text) {
    var row = h("div", "ccw-msg ccw-msg--" + who);
    var bubble = h("div", "ccw-bubble");
    bubble.className = "ccw-bubble";
    linkify(bubble, String(text));
    row.appendChild(bubble);
    logEl.appendChild(row);
    scrollLog();
    return row;
  }

  function addBot(text) { return addBubble("bot", text); }
  function addUser(text) { return addBubble("user", text); }

  function addMeta(text) {
    var p = h("p", "ccw-meta", text);
    logEl.appendChild(p);
    scrollLog();
    return p;
  }

  function typing() {
    var row = h("div", "ccw-msg ccw-msg--bot ccw-typing");
    row.innerHTML = "<span class='ccw-dot'></span><span class='ccw-dot'></span><span class='ccw-dot'></span>";
    row.setAttribute("aria-hidden", "true");
    logEl.appendChild(row);
    scrollLog();
    return row;
  }

  function botSay(text, delay) {
    var t = typing();
    window.setTimeout(function () {
      if (t.parentNode) t.parentNode.removeChild(t);
      addBot(text);
      scrollLog();
    }, delay || 260);
  }

  function setChips(items) {
    while (chipsEl.firstChild) chipsEl.removeChild(chipsEl.firstChild);
    if (!items || !items.length) {
      chipsEl.setAttribute("hidden", "");
      return;
    }
    chipsEl.removeAttribute("hidden");
    for (var i = 0; i < items.length; i++) {
      (function (item) {
        var b = h("button", "ccw-chip", item.label);
        b.type = "button";
        if (item.tone) b.className += " ccw-chip--" + item.tone;
        b.addEventListener("click", function () { onChip(item); });
        chipsEl.appendChild(b);
      })(items[i]);
    }
    scrollLog();
  }

  function clearCards() {
    var cards = logEl.getElementsByClassName("ccw-card");
    for (var i = cards.length - 1; i >= 0; i--) {
      if (cards[i].parentNode) cards[i].parentNode.removeChild(cards[i]);
    }
  }

  function homeChips() {
    var out = [], i;
    for (i = 0; i < cfg.faq.length && i < 5; i++) {
      out.push({ label: cfg.faq[i].q, act: "faq", index: i });
    }
    out.push({ label: "📞 전화 상담 요청", act: "callback", tone: "call" });
    return out;
  }

  function renderHome() {
    addBot(cfg.greeting);
    setChips(homeChips());
  }

  function onChip(item) {
    if (item.act === "faq") return onFaq(cfg.faq[item.index]);
    if (item.act === "callback") return openCallbackCard();
    if (item.act === "contact") return openContactCard();
    if (item.act === "home") {
      setChips(homeChips());
      botSay("다른 궁금한 점을 골라 주세요. 직접 적으셔도 됩니다.");
      return;
    }
    if (item.act === "focus") {
      try { inputEl.focus(); } catch (e) {}
      return;
    }
    if (item.act === "close") { setOpen(false); return; }
  }

  function onFaq(faq) {
    addUser(faq.q);
    state.lastUser = faq.q;
    state.topic = faq.tag || faq.q.slice(0, 12);
    botSay(faq.a);
    setChips([
      { label: "연락처 남기고 상담 받기", act: "contact", tone: "primary" },
      { label: "📞 전화 상담 요청", act: "callback", tone: "call" },
      { label: "다른 질문 보기", act: "home" }
    ]);
  }

  function onSubmitText(e) {
    e.preventDefault();
    var text = trim(inputEl.value);
    if (!text) return;
    if (state.busy) return;
    inputEl.value = "";
    addUser(text);
    state.lastUser = text;

    var found = findContact(text);
    var hit = matchKeyword(text);
    if (hit) {
      state.topic = state.topic || hit.tag || "";
      botSay(hit.a);
    } else {
      botSay(cfg.noMatch);
    }

    if (found) {
      botSay("연락처를 확인했어요. 이 번호(주소)로 답변드릴게요.");
      openContactCard(found);
      return;
    }
    setChips([
      { label: "연락처 남기고 답변 받기", act: "contact", tone: "primary" },
      { label: "📞 전화 상담 요청", act: "callback", tone: "call" }
    ]);
    botSay(cfg.contactPrompt, 520);
  }

  function matchKeyword(text) {
    var t = String(text || "").toLowerCase().replace(/\s+/g, "");
    if (!t) return null;
    var best = null, bestScore = 0, i, j;
    for (i = 0; i < cfg.faq.length; i++) {
      var f = cfg.faq[i];
      var words = [f.q].concat(f.keys || []);
      for (j = 0; j < words.length; j++) {
        var w = String(words[j] || "").toLowerCase().replace(/\s+/g, "");
        if (w.length >= 2 && t.indexOf(w) > -1 && w.length > bestScore) {
          bestScore = w.length;
          best = f;
        }
      }
    }
    for (i = 0; i < cfg.keywords.length; i++) {
      var k = cfg.keywords[i];
      var list = k.k || [];
      for (j = 0; j < list.length; j++) {
        var kw = String(list[j] || "").toLowerCase().replace(/\s+/g, "");
        if (kw.length >= 2 && t.indexOf(kw) > -1 && kw.length > bestScore) {
          bestScore = kw.length;
          best = { a: k.a, tag: k.tag || "", q: k.tag || "" };
        }
      }
    }
    return best;
  }

  /* ── 4. 접수 카드(채팅 문의 / 전화 요청) ──────────────────────── */
  function wrapCard() {
    clearCards();
    var card = h("form", "ccw-card");
    card.setAttribute("novalidate", "novalidate");
    logEl.appendChild(card);
    scrollLog();
    return card;
  }

  function field(card, id, labelText, opts) {
    opts = opts || {};
    var wrap = h("div", "ccw-field");
    var lab = h("label", "ccw-label", labelText);
    lab.setAttribute("for", id);
    if (opts.hint) {
      var small = h("small", "ccw-hint", opts.hint);
      lab.appendChild(document.createTextNode(" "));
      lab.appendChild(small);
    }
    var input = document.createElement(opts.textarea ? "textarea" : "input");
    input.className = "ccw-input-field";
    input.id = id;
    input.name = opts.name || id;
    input.setAttribute("autocomplete", opts.autocomplete || "off");
    if (opts.textarea) {
      input.rows = 2;
      input.maxLength = opts.maxLength || 300;
    } else {
      input.type = opts.type || "text";
      input.maxLength = opts.maxLength || 80;
      if (opts.inputmode) input.setAttribute("inputmode", opts.inputmode);
    }
    if (opts.placeholder) input.setAttribute("placeholder", opts.placeholder);
    if (opts.value) input.value = opts.value;
    wrap.appendChild(lab);
    wrap.appendChild(input);
    card.appendChild(wrap);
    return input;
  }

  function honeypot(card) {
    var hp = document.createElement("input");
    hp.type = "text";
    hp.name = "website";
    hp.className = "ccw-hp";
    hp.tabIndex = -1;
    hp.setAttribute("autocomplete", "off");
    hp.setAttribute("aria-hidden", "true");
    card.appendChild(hp);
    return hp;
  }

  function consentRow(card) {
    var lab = h("label", "ccw-consent");
    var box = document.createElement("input");
    box.type = "checkbox";
    box.className = "ccw-consent-box";
    lab.appendChild(box);
    lab.appendChild(h("span", "", cfg.consentText));
    card.appendChild(lab);
    return box;
  }

  function cardFoot(card, buttonText) {
    var btn = h("button", "ccw-card-submit", buttonText);
    btn.type = "submit";
    var status = h("p", "ccw-card-status", "");
    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");
    card.appendChild(btn);
    card.appendChild(status);
    return { btn: btn, status: status };
  }

  function setStatus(el, kind, msg) {
    el.setAttribute("data-state", kind || "");
    el.textContent = msg || "";
  }

  function markInvalid(input, bad) {
    if (!input) return;
    if (bad) input.className = "ccw-input-field is-invalid";
    else input.className = "ccw-input-field";
  }

  function openContactCard(prefillContact) {
    setChips([]);
    addBot("이름과 연락처만 남겨 주세요. 남긴 내용과 함께 상담 매니저(AI)에게 바로 전달됩니다.");
    var card = wrapCard();
    card.setAttribute("data-kind", "contact");

    var name = field(card, "ccw-name", "성함", { placeholder: "홍길동", autocomplete: "name", maxLength: 40 });
    var contact = field(card, "ccw-contact", "연락처", {
      hint: "전화번호 또는 이메일",
      placeholder: "010-0000-0000 또는 name@example.com",
      inputmode: "text",
      maxLength: 80,
      value: prefillContact || ""
    });
    var note = field(card, "ccw-note", "하고 싶은 말", {
      hint: "선택",
      textarea: true,
      maxLength: 300,
      value: state.lastUser || ""
    });
    var hp = honeypot(card);
    var agree = consentRow(card);
    var f = cardFoot(card, "상담 접수하기");

    card.addEventListener("submit", function (e) {
      e.preventDefault();
      if (state.busy) return;
      var bad = false;
      if (!trim(name.value)) { markInvalid(name, true); bad = true; } else markInvalid(name, false);
      if (!looksLikeContact(contact.value)) { markInvalid(contact, true); bad = true; } else markInvalid(contact, false);
      if (!agree.checked) bad = true;
      if (bad) {
        setStatus(f.status, "err", "성함·연락처를 확인해 주시고, 개인정보 동의에 체크해 주세요.");
        return;
      }
      if (!canSubmit(f.status)) return;

      var idea = trim(note.value) || state.lastUser || "채팅 상담 문의";
      var payload = basePayload({
        name: trim(name.value),
        contact: trim(contact.value),
        channel: cfg.channelChat,
        product: cfg.productChat + (state.topic ? " · " + state.topic : ""),
        idea: idea.slice(0, 400),
        kind: "chat",
        inquiryType: "채팅 문의",
        website: hp.value
      });
      sendCard(card, f, payload, function () {
        addBot("접수되었습니다. 남겨 주신 연락처로 상담 매니저(AI)가 이어서 답변드릴게요.");
        setChips([
          { label: "📞 전화 상담 요청", act: "callback", tone: "call" },
          { label: "닫기", act: "close" }
        ]);
      });
    });

    try { name.focus({ preventScroll: true }); } catch (e) {}
    scrollLog();
    return card;
  }

  function openCallbackCard() {
    if (state.busy) return;
    setChips([]);
    addBot(cfg.callback.intro);
    var card = wrapCard();
    card.setAttribute("data-kind", "callback");

    var phone = field(card, "ccw-phone", "전화번호", {
      hint: "필수",
      placeholder: "010-0000-0000",
      type: "tel",
      inputmode: "tel",
      autocomplete: "tel",
      maxLength: 20
    });
    var name = field(card, "ccw-cb-name", "성함", {
      hint: cfg.callback.nameRequired ? "필수" : "선택",
      placeholder: "홍길동",
      autocomplete: "name",
      maxLength: 40
    });

    var slotWrap = h("fieldset", "ccw-slots");
    var legend = h("legend", "ccw-label", "희망 통화 시간");
    slotWrap.appendChild(legend);
    var slotButtons = [];
    var chosen = "";
    for (var i = 0; i < cfg.callback.slots.length; i++) {
      (function (slot, idx) {
        var b = h("button", "ccw-slot", slot);
        b.type = "button";
        b.setAttribute("aria-pressed", "false");
        b.addEventListener("click", function () {
          chosen = slot;
          for (var k = 0; k < slotButtons.length; k++) {
            slotButtons[k].setAttribute("aria-pressed", slotButtons[k] === b ? "true" : "false");
          }
          markInvalid(slotWrap, false);
        });
        slotButtons.push(b);
        slotWrap.appendChild(b);
      })(cfg.callback.slots[i], i);
    }
    card.appendChild(slotWrap);
    if (cfg.callback.hoursNote) card.appendChild(h("p", "ccw-slot-note", cfg.callback.hoursNote));

    var note = field(card, "ccw-cb-note", "문의 내용", {
      hint: "선택",
      textarea: true,
      maxLength: 300,
      value: state.lastUser || ""
    });
    var hp = honeypot(card);
    var agree = consentRow(card);
    var f = cardFoot(card, "전화 상담 요청하기");

    card.addEventListener("submit", function (e) {
      e.preventDefault();
      if (state.busy) return;
      var bad = false;
      if (!looksLikeContact(phone.value) || digits(phone.value).length < 8) { markInvalid(phone, true); bad = true; } else markInvalid(phone, false);
      if (cfg.callback.nameRequired && !trim(name.value)) { markInvalid(name, true); bad = true; } else markInvalid(name, false);
      if (!chosen) { markInvalid(slotWrap, true); bad = true; }
      if (!agree.checked) bad = true;
      if (bad) {
        setStatus(f.status, "err", "전화번호와 희망 통화 시간을 골라 주시고, 개인정보 동의에 체크해 주세요.");
        return;
      }
      if (!canSubmit(f.status)) return;

      var memo = trim(note.value);
      var idea = "희망 통화: " + chosen + (memo ? " / " + memo : "");
      var payload = basePayload({
        name: trim(name.value) || "전화 요청",
        contact: trim(phone.value),
        channel: cfg.channelCallback,
        product: cfg.productCallback,
        idea: idea.slice(0, 400),
        kind: "callback",
        inquiryType: "전화 상담 요청",
        slot: chosen,
        website: hp.value
      });
      sendCard(card, f, payload, function () {
        addBot("전화 상담 요청이 접수되었습니다.\n" + cfg.callback.notice + " (희망 시간: " + chosen + ")");
        setChips([{ label: "닫기", act: "close" }]);
      });
    });

    try { phone.focus({ preventScroll: true }); } catch (e) {}
    scrollLog();
    return card;
  }

  function canSubmit(statusEl) {
    var now = Date.now();
    if (state.lastSubmitAt && now - state.lastSubmitAt < 8000) {
      setStatus(statusEl, "err", "방금 접수되었습니다. 잠시 뒤 다시 시도해 주세요.");
      return false;
    }
    return true;
  }

  function basePayload(fields) {
    var payload = {
      sid: newSid(),
      name: fields.name,
      contact: fields.contact,
      channel: fields.channel,
      product: fields.product,
      idea: fields.idea,
      kind: fields.kind,
      inquiryType: fields.inquiryType,
      source: cfg.source || "",
      website: fields.website || "",
      utm_source: qs("utm_source"),
      utm_medium: qs("utm_medium"),
      utm_campaign: qs("utm_campaign"),
      page: location.origin + location.pathname,
      referrer: document.referrer || "",
      widget: "consult-chat " + VERSION
    };
    if (fields.slot) payload.slot = fields.slot;
    return payload;
  }

  function sendCard(card, f, payload, onOk) {
    if (!cfg.endpoint || cfg.endpoint.indexOf("http") !== 0) {
      setStatus(f.status, "err", "지금은 자동 접수가 잠시 닫혀 있습니다." + (cfg.fallback && cfg.fallback.href ? " " + cfg.fallback.label : ""));
      return;
    }
    state.busy = true;
    f.btn.disabled = true;
    card.className = "ccw-card is-sending";
    setStatus(f.status, "sending", "보내는 중입니다… (5초 안에 끝나요)");

    post(cfg.endpoint, JSON.stringify(payload), function (err, data) {
      state.busy = false;
      f.btn.disabled = false;
      if (err || (data && data.ok === false)) {
        card.className = "ccw-card";
        setStatus(f.status, "err", "접수가 확인되지 않았습니다. 잠시 뒤 다시 눌러 주시거나 아래 연락처로 알려 주세요.");
        showFallback(card);
        return;
      }
      state.lastSubmitAt = Date.now();
      card.className = "ccw-card is-done";
      var inputs = card.getElementsByTagName("input");
      for (var i = 0; i < inputs.length; i++) inputs[i].disabled = true;
      var areas = card.getElementsByTagName("textarea");
      for (var j = 0; j < areas.length; j++) areas[j].disabled = true;
      var slots = card.getElementsByTagName("button");
      for (var k = 0; k < slots.length; k++) slots[k].disabled = true;
      f.btn.setAttribute("hidden", "");
      setStatus(f.status, "ok", "✓ 접수되었습니다. 상담 매니저(AI)가 확인하고 연락드립니다.");
      onOk();
      window.setTimeout(scrollLog, 80); /* 칩이 바뀐 뒤 마지막 말풍선이 가려지지 않게 */
    });
  }

  function showFallback(card) {
    if (!cfg.fallback || !cfg.fallback.href) return;
    var box = h("div", "ccw-fallback");
    var a = document.createElement("a");
    a.href = cfg.fallback.href;
    a.textContent = cfg.fallback.label;
    if (cfg.fallback.href.indexOf("http") === 0) {
      a.target = "_blank";
      a.rel = "noopener";
    }
    box.appendChild(a);
    card.appendChild(box);
    scrollLog();
  }

  /* XMLHttpRequest → 실패하면 fetch(no-cors)로 한 번 더(사이트 기존 폼과 같은 방식). */
  function post(url, body, cb) {
    var done = false;
    function finish(err, data) {
      if (done) return;
      done = true;
      cb(err, data);
    }
    try {
      var xhr = new XMLHttpRequest();
      xhr.open("POST", url, true);
      xhr.setRequestHeader("Content-Type", "text/plain;charset=utf-8");
      xhr.timeout = 15000;
      xhr.onload = function () {
        var ok = xhr.status >= 200 && xhr.status < 400;
        var data = null;
        try { data = JSON.parse(xhr.responseText || ""); } catch (e) { data = null; }
        if (ok && (!data || data.ok !== false)) finish(null, data);
        else finish(new Error("http " + xhr.status), data);
      };
      xhr.onerror = xhr.ontimeout = function () { retry(); };
      xhr.send(body);
    } catch (e) {
      retry();
    }
    function retry() {
      if (done) return;
      if (!window.fetch) return finish(new Error("network"));
      window.fetch(url, {
        method: "POST",
        mode: "no-cors",
        redirect: "follow",
        cache: "no-store",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: body
      }).then(function () { finish(null, null); }, function () { finish(new Error("network")); });
    }
  }

  /* ── 5. 시작 ──────────────────────────────────────────────────── */
  function boot() {
    if (!document.body) {
      document.addEventListener("DOMContentLoaded", boot);
      return;
    }
    init();
  }

  (function start() {
    var cfgUrl = readAttr("config");
    if (cfgUrl && !window.CONSULT_CHAT) {
      var s = document.createElement("script");
      s.src = cfgUrl;
      s.onload = boot;
      s.onerror = boot;
      (document.head || document.documentElement).appendChild(s);
      return;
    }
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
    else boot();
  })();
})();
