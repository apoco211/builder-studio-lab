/* =========================================================================
   어반에스비 안산점 (urban-sb.co.kr) — 정적 패키지 페이지 스크립트 (2026-12-30)
   · 메인 사무실 사진 슬라이더 (좌우 화살표 · 썸네일 클릭 · 키보드 · 터치 · 자동 넘김)
   · 스크롤 시 헤더 축소(원본 shrink)
   · 모바일 메뉴 · Office view 사진 분류 · LOGIN 안내 모달
   ========================================================================= */
(function () {
  'use strict';

  /* ───────────────────────────── 슬라이더 ───────────────────────────── */
  var carousel = document.getElementById('usbCarousel');
  if (carousel) {
    var slides = Array.prototype.slice.call(carousel.querySelectorAll('.usb-slide'));
    var total = slides.length;
    var dotsBox = document.getElementById('usbDots');
    var prevBtn = document.getElementById('usbPrev');
    var nextBtn = document.getElementById('usbNext');
    var status = document.getElementById('usbSlideStatus');
    var current = 0;
    var timer = null;
    var AUTOPLAY_MS = 4000;
    var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var paused = false;

    carousel.setAttribute('tabindex', '0');
    carousel.setAttribute('role', 'group');
    carousel.setAttribute('aria-label', '사무실 사진 슬라이더 — 좌우 화살표로 이동');

    function render() {
      for (var i = 0; i < total; i++) {
        var off = (i - current + total) % total;
        var cls = 'usb-slide';
        if (off === 0) cls += ' is-center';
        else if (off === 1) cls += ' is-right';
        else if (off === total - 1) cls += ' is-left';
        else if (off === 2) cls += ' is-far-right';
        else cls += ' is-far-left';
        slides[i].className = cls;
        slides[i].setAttribute('aria-hidden', off === 0 ? 'false' : 'true');
      }
      if (dotsBox) {
        var dots = dotsBox.querySelectorAll('button');
        for (var d = 0; d < dots.length; d++) {
          dots[d].setAttribute('aria-current', d === current ? 'true' : 'false');
        }
      }
      if (status) {
        var img = slides[current].querySelector('img');
        status.textContent = (current + 1) + ' / ' + total + (img && img.alt ? ' — ' + img.alt : '');
      }
    }

    function go(step) {
      current = (current + step + total) % total;
      render();
      restart();
    }

    function goTo(index) {
      current = (index + total) % total;
      render();
      restart();
    }

    function restart() {
      if (timer) { clearInterval(timer); timer = null; }
      if (reduceMotion || paused) return;
      timer = setInterval(function () {
        if (document.hidden) return;
        current = (current + 1) % total;
        render();
      }, AUTOPLAY_MS);
    }

    if (dotsBox) {
      for (var i = 0; i < total; i++) {
        (function (idx) {
          var b = document.createElement('button');
          b.type = 'button';
          b.setAttribute('role', 'tab');
          b.setAttribute('aria-label', (idx + 1) + '번째 사진 보기');
          b.addEventListener('click', function () { goTo(idx); });
          dotsBox.appendChild(b);
        })(i);
      }
    }

    if (prevBtn) prevBtn.addEventListener('click', function () { go(-1); });
    if (nextBtn) nextBtn.addEventListener('click', function () { go(1); });

    slides.forEach(function (slide, idx) {
      slide.addEventListener('click', function () {
        if (idx !== current) goTo(idx);
      });
    });

    carousel.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
    });

    var startX = null, startY = null, touching = false;
    carousel.addEventListener('pointerdown', function (e) {
      if (e.target.closest('button')) return;
      touching = true; startX = e.clientX; startY = e.clientY;
      paused = true; if (timer) { clearInterval(timer); timer = null; }
    });
    carousel.addEventListener('pointerup', function (e) {
      if (!touching) return;
      touching = false;
      var dx = e.clientX - startX, dy = e.clientY - startY;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) {
        if (dx < 0) go(1); else go(-1);
      }
      paused = false; restart();
    });
    carousel.addEventListener('pointercancel', function () { touching = false; paused = false; restart(); });

    carousel.addEventListener('mouseenter', function () { paused = true; if (timer) { clearInterval(timer); timer = null; } });
    carousel.addEventListener('mouseleave', function () { paused = false; restart(); });
    carousel.addEventListener('focusin', function () { paused = true; if (timer) { clearInterval(timer); timer = null; } });
    carousel.addEventListener('focusout', function () { paused = false; restart(); });

    document.addEventListener('visibilitychange', function () {
      if (!document.hidden && !paused) restart();
    });

    render();
    restart();
  }

  /* ───────────────────────── 헤더 축소 (원본 shrink) ───────────────────────── */
  var menu = document.getElementById('primary-menu');
  if (menu) {
    var onScroll = function () {
      if (window.scrollY > 80) menu.classList.add('shrink');
      else menu.classList.remove('shrink');
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  /* ───────────────────────────── 모바일 메뉴 ───────────────────────────── */
  var menuBtn = document.getElementById('mobileMenuBtn');
  var menuBox = document.getElementById('primary-menu-container');
  if (menuBtn && menuBox) {
    var setMenu = function (open) {
      menuBox.classList.toggle('is-open', open);
      menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      menuBtn.setAttribute('aria-label', open ? '메뉴 닫기' : '메뉴 열기');
    };
    menuBtn.addEventListener('click', function () {
      setMenu(!menuBox.classList.contains('is-open'));
    });
    menuBox.addEventListener('click', function (e) {
      if (e.target.closest('a, button')) setMenu(false);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') setMenu(false);
    });
    document.addEventListener('click', function (e) {
      if (!menuBox.classList.contains('is-open')) return;
      if (menuBtn.contains(e.target) || menuBox.contains(e.target)) return;
      setMenu(false);
    });
  }

  /* ─────────────────────── Office view 사진 분류 필터 ─────────────────────── */
  var filterBtns = Array.prototype.slice.call(document.querySelectorAll('.tax button[data-filter]'));
  var items = Array.prototype.slice.call(document.querySelectorAll('#officeGrid .portfolio-item'));
  if (filterBtns.length && items.length) {
    filterBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var f = btn.getAttribute('data-filter');
        filterBtns.forEach(function (b) { b.setAttribute('aria-pressed', b === btn ? 'true' : 'false'); });
        items.forEach(function (it) {
          var cats = (it.getAttribute('data-cat') || '').split(/\s+/);
          it.classList.toggle('is-hidden', f !== 'all' && cats.indexOf(f) === -1);
        });
      });
    });
  }

  /* ───────────────────────── LOGIN 안내 모달 ───────────────────────── */
  var notice = document.getElementById('loginNotice');
  if (notice) {
    var lastFocus = null;
    var openNotice = function () {
      lastFocus = document.activeElement;
      notice.hidden = false;
      var okBtn = notice.querySelector('[data-login-close].btn') || notice.querySelector('[data-login-close]');
      if (okBtn) okBtn.focus();
    };
    var closeNotice = function () {
      notice.hidden = true;
      if (lastFocus && lastFocus.focus) lastFocus.focus();
    };
    Array.prototype.slice.call(document.querySelectorAll('[data-login-notice]')).forEach(function (b) {
      b.addEventListener('click', openNotice);
    });
    Array.prototype.slice.call(notice.querySelectorAll('[data-login-close]')).forEach(function (b) {
      b.addEventListener('click', closeNotice);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !notice.hidden) closeNotice();
    });
  }

  /* ───────────────────── 현재 섹션 메뉴 표시 (선택) ───────────────────── */
  if ('IntersectionObserver' in window) {
    var navLinks = Array.prototype.slice.call(document.querySelectorAll('#menu-primary-menu a[href^="#"]'));
    var map = {};
    navLinks.forEach(function (a) { map[a.getAttribute('href').slice(1)] = a; });
    var sections = ['usb', 'office-view', 'service', 'use-guide', 'customer', 'links', 'location'].map(function (id) {
      return document.getElementById(id);
    }).filter(Boolean);
    if (sections.length && navLinks.length) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (!en.isIntersecting) return;
          navLinks.forEach(function (a) { a.classList.remove('is-current'); });
          var link = map[en.target.id];
          if (link) link.classList.add('is-current');
        });
      }, { rootMargin: '-40% 0px -55% 0px', threshold: 0 });
      sections.forEach(function (s) { io.observe(s); });
      window.addEventListener('scroll', function () {
        if (window.scrollY < 120) navLinks.forEach(function (a) { a.classList.remove('is-current'); });
      }, { passive: true });
    }
  }
})();
