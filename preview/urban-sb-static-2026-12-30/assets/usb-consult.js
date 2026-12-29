/* =========================================================================
   어반에스비(urban-sb.co.kr) 빠른 상담 위젯 — 정적 패키지용 (2026-12-30)
   -------------------------------------------------------------------------
   · 모노톤 상담 위젯(urban-sb-live-dropin.html)의 CSS·마크업·동작을 그대로
     이식하고, 유입 구분 3중 장치를 더했습니다.
   · 양쪽 동시 알림 구조
       1) URBAN_SB_WEBHOOK_URL        : 기존 운영 웹훅 (수신 recon43ch@naver.com)
                                        — 지금 운영 중인 주소를 그대로 유지합니다.
       2) URBAN_SB_SHEET_WEBHOOK_URL  : [추후 시트 /exec 연동 슬롯]
                                        비어 있으면 전송하지 않습니다.
                                        새 구글 시트 /exec 주소를 넣으면 같은 payload 를
                                        두 주소로 동시에 전송합니다(양쪽 동시 알림).
   · 유입 전용 코드: assets/usb-ref.js 가 ?ref=bsl 을 30일 쿠키(usb_ref)로 저장하고,
     그 값을 payload.ref_source 와 payload.ref_code 에 담아 보냅니다.
   · payload 는 기존 웹훅 키와 새 Code.gs 키를 함께 보내므로,
     나중에 사장님 새 Code.gs /exec 주소로 바꿔도 그대로 동작합니다.
   ========================================================================= */
var URBAN_SB_WEBHOOK_URL = "https://script.google.com/macros/s/AKfycbysS251BKF0TqF5RuCU2T6X4NpX8SRCXisReTWpo_LKx3vvLIY9OplL4AZOqErhxBcD/exec";
var URBAN_SB_SHEET_WEBHOOK_URL = ""; // [추후 연동 슬롯] 새 구글 시트 /exec 주소를 넣으세요. 빈 값이면 미전송.

(function () {
  'use strict';

  var root = document.getElementById('usbConsultRoot');
  if (!root) return;
  var fab = document.getElementById('usbConsultFab');
  var panel = document.getElementById('usbConsultPanel');
  var backdrop = document.getElementById('usbConsultBackdrop');
  var closeBtn = document.getElementById('usbConsultClose');
  var form = document.getElementById('usbConsultForm');
  var success = document.getElementById('usbConsultSuccess');
  var successText = document.getElementById('usbConsultSuccessText');
  var foot = document.getElementById('usbConsultFoot');
  var submitBtn = document.getElementById('usbConsultSubmit');
  var nameInput = document.getElementById('usbConsultName');
  var contactInput = document.getElementById('usbConsultContact');
  var messageInput = document.getElementById('usbConsultMessage');
  var consentInput = document.getElementById('usbConsultConsent');
  var chips = Array.prototype.slice.call(root.querySelectorAll('.usb-consult-chip'));
  var openers = document.querySelectorAll('[data-usb-consult-open]');
  var selectedTopic = '';
  var demoMode = URBAN_SB_WEBHOOK_URL === 'REPLACE_WITH_OWNER_APPS_SCRIPT_URL';

  if (!demoMode) {
    foot.textContent = '남겨 주신 정보는 상담 안내 목적으로만 사용합니다.';
  }

  function openPanel() {
    panel.hidden = false;
    requestAnimationFrame(function () { root.classList.add('usb-consult-open'); });
    fab.setAttribute('aria-expanded', 'true');
    setTimeout(function () { nameInput.focus(); }, 220);
  }
  function closePanel() {
    root.classList.remove('usb-consult-open');
    fab.setAttribute('aria-expanded', 'false');
    setTimeout(function () { panel.hidden = true; fab.focus(); }, 200);
  }

  fab.addEventListener('click', openPanel);
  for (var oi = 0; oi < openers.length; oi++) {
    openers[oi].addEventListener('click', openPanel);
  }
  closeBtn.addEventListener('click', closePanel);
  backdrop.addEventListener('click', closePanel);
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && root.classList.contains('usb-consult-open')) closePanel();
  });

  chips.forEach(function (chip) {
    chip.addEventListener('click', function () {
      var already = chip.getAttribute('aria-pressed') === 'true';
      chips.forEach(function (c) { c.setAttribute('aria-pressed', 'false'); });
      if (!already) {
        chip.setAttribute('aria-pressed', 'true');
        selectedTopic = chip.getAttribute('data-topic');
      } else {
        selectedTopic = '';
      }
    });
  });

  function setError(input, errorId, show) {
    var err = document.getElementById(errorId);
    if (err) err.classList.toggle('usb-consult-show', show);
    if (input) input.classList.toggle('usb-consult-invalid', show);
    return !show;
  }
  [nameInput, contactInput].forEach(function (input) {
    input.addEventListener('input', function () {
      input.classList.remove('usb-consult-invalid');
      var err = document.getElementById(input.id + 'Error');
      if (err) err.classList.remove('usb-consult-show');
    });
  });
  consentInput.addEventListener('change', function () {
    document.getElementById('usbConsultConsentError').classList.remove('usb-consult-show');
  });

  function resetAll() {
    form.reset();
    selectedTopic = '';
    chips.forEach(function (c) { c.setAttribute('aria-pressed', 'false'); });
    [nameInput, contactInput].forEach(function (input) {
      input.classList.remove('usb-consult-invalid');
      var err = document.getElementById(input.id + 'Error');
      if (err) err.classList.remove('usb-consult-show');
    });
    document.getElementById('usbConsultConsentError').classList.remove('usb-consult-show');
    success.classList.remove('usb-consult-show');
    form.hidden = false;
  }
  document.getElementById('usbConsultReset').addEventListener('click', resetAll);
  document.getElementById('usbConsultDone').addEventListener('click', function () {
    closePanel();
    setTimeout(resetAll, 220);
  });

  function getRef() {
    var ref = window.UrbanSbRef || {};
    return { source: ref.source || '', code: ref.code || '' };
  }

  function buildPayload() {
    var methodEl = root.querySelector('input[name="usbConsultMethod"]:checked');
    var topic = selectedTopic || '미선택';
    var contact = contactInput.value.trim();
    var method = methodEl ? methodEl.value : '전화 상담';
    var message = messageInput.value.trim();
    var submittedAt = new Date().toISOString();
    var ref = getRef();
    // 기존 웹훅(urban-sb-inquiry-webhook)과 새 Code.gs(사장님 구글 시트)가 같은 payload 를 함께 읽습니다.
    return {
      // --- 새 Code.gs(사장님 시트)용 키 ---
      topic: topic,
      name: nameInput.value.trim(),
      contact: contact,
      method: method,
      message: '[희망 연락: ' + method + '] ' + (message || '(내용 없음)'),
      consent: consentInput.checked,
      source: 'urban-sb.co.kr 빠른 상담 위젯',
      submittedAt: submittedAt,
      // --- 유입 구분 3중 장치: 유입 소스·유입 전용 코드 ---
      ref_source: ref.source,
      ref_code: ref.code,
      // --- 기존 웹훅(urban-sb-inquiry-webhook) 호환 키 ---
      site: '어반에스비 안산점',
      type: topic === '투어 예약' ? 'tour' : 'inquiry',
      phone: contact,
      email: /@/.test(contact) ? contact : '',
      room: topic,
      created_at: submittedAt
    };
  }

  function postJson(url, payload) {
    // Apps Script 웹앱은 CORS 프리플라이트를 피하려고 text/plain + no-cors 로 보냅니다.
    return fetch(url, {
      method: 'POST',
      mode: 'no-cors',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload)
    });
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var payload = buildPayload();

    var ok = true;
    ok = setError(nameInput, 'usbConsultNameError', !payload.name) && ok;
    ok = setError(contactInput, 'usbConsultContactError', !payload.contact) && ok;
    ok = setError(null, 'usbConsultConsentError', !payload.consent) && ok;
    if (!ok) {
      var firstInvalid = root.querySelector('.usb-consult-invalid');
      if (firstInvalid) firstInvalid.focus();
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = '보내는 중…';

    function finish() {
      submitBtn.disabled = false;
      submitBtn.textContent = '상담 신청 보내기';
      // 받침에 맞춰 '로/으로' (전화 상담→으로, 문자·이메일→로)
      var lastCode = payload.method.charCodeAt(payload.method.length - 1) - 0xAC00;
      var hasFinal = lastCode >= 0 && lastCode <= 11171 && (lastCode % 28) > 0 && (lastCode % 28) !== 8;
      successText.textContent = payload.name + '님, ' + payload.method + (hasFinal ? '으로' : '로') + ' 빠르게 안내드릴게요.'
        + (demoMode ? ' (시안 모드라 실제로 전송되지는 않았어요.)' : '');
      form.hidden = true;
      success.classList.add('usb-consult-show');
    }

    if (demoMode) {
      setTimeout(finish, 450);
      return;
    }

    // 양쪽 동시 알림: 기존 웹훅 + (설정된 경우) 새 시트 /exec 로 같은 payload 를 동시에 전송
    var targets = [URBAN_SB_WEBHOOK_URL];
    if (URBAN_SB_SHEET_WEBHOOK_URL) targets.push(URBAN_SB_SHEET_WEBHOOK_URL);

    var requests = targets.map(function (url) {
      try {
        return postJson(url, payload).catch(function () {});
      } catch (err) {
        return Promise.resolve();
      }
    });
    Promise.all(requests).then(finish);
  });

  // 프런트엔드 payload 검증·디버그용 (실제 전송은 하지 않습니다)
  window.UrbanSbConsult = {
    open: openPanel,
    close: closePanel,
    reset: resetAll,
    buildPayload: buildPayload,
    isMock: demoMode,
    sheetSlotConfigured: !!URBAN_SB_SHEET_WEBHOOK_URL
  };
})();
