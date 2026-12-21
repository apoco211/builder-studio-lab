/* ==========================================================================
   가치커리어(가안) — '나의 가치관 매칭' (바닐라 JS · 의존성 0)
   - 테마 12개 중 최대 3개 선택
   - 직무·지역·검색어 AND 필터
   - 선택 테마 겹침 점수순 + 마감 임박순 정렬, 맞춤 추천 3건 상단 노출
   - 처음 6건 표시 + '공고 더 보기' 6건씩 추가
   - 빈 결과 화면(초기화 + 추천 테마 3개)
   - 입력값은 textContent로만 반영 (XSS 방지 · 외부 전송 없음)
   ========================================================================== */
(function () {
  'use strict';

  var MAX_THEMES = 3;
  var PAGE_SIZE = 6;
  var REC_COUNT = 3;

  var THEMES = [
    { name: '교육', desc: '배움의 기회를 넓히는 일' },
    { name: '환경·에너지', desc: '기후와 자원을 지키는 일' },
    { name: '청년', desc: '청년의 출발을 돕는 일' },
    { name: '지역·로컬', desc: '동네의 문제를 함께 푸는 일' },
    { name: '건강', desc: '건강한 일상을 만드는 일' },
    { name: '아동·청소년', desc: '아이의 성장을 곁에서 돕는 일' },
    { name: '노인', desc: '어르신의 일상과 돌봄을 잇는 일' },
    { name: '인권·소수자', desc: '차별 없는 사회를 만드는 일' },
    { name: '일자리·근로환경', desc: '더 나은 일터를 만드는 일' },
    { name: '문화·예술', desc: '문화로 사람과 동네를 잇는 일' },
    { name: '국제·해외', desc: '국경을 넘어 함께하는 일' },
    { name: '동물권', desc: '동물과 함께 사는 사회를 만드는 일' }
  ];

  var IMAGES = {
    hero: { src: './assets/images/hero-team.webp', width: 1152, height: 864 },
    education: { src: './assets/images/education-classroom.webp', width: 1280, height: 800 },
    environment: { src: './assets/images/environment-river.webp', width: 1280, height: 800 },
    housing: { src: './assets/images/youth-housing-consult.webp', width: 1280, height: 800 },
    workshop: { src: './assets/images/social-enterprise-workshop.webp', width: 1152, height: 864 },
    program: { src: './assets/images/workshop-table.webp', width: 1280, height: 800 },
    community: { src: './assets/images/community-board.webp', width: 1280, height: 800 }
  };

  /* 모든 공고·기관·수치는 시안 확인용 가상 데이터입니다. */
  var JOBS = [
    {
      id: 1, title: '지역 청소년 진로교육 프로그램 매니저', organization: '푸른교육연구소',
      role: '프로그램 기획', career: '경력 3년 이상', region: '서울 성동구', deadline: '2027-01-16',
      themes: ['교육', '아동·청소년', '지역·로컬'], image: 'education',
      imageAlt: '지역 교실에서 청소년과 눈높이를 맞춰 대화하는 강사와 학생들',
      summary: '지역 중·고교와 함께 진로 탐색 프로그램을 기획하고 현장 운영을 맡습니다.'
    },
    {
      id: 2, title: '기후행동 캠페인 콘텐츠 담당자', organization: '한강환경재단',
      role: '콘텐츠·홍보', career: '경력 2년 이상', region: '서울 마포구', deadline: '2027-01-20',
      themes: ['환경·에너지', '청년', '지역·로컬'], image: 'environment',
      imageAlt: '강변에서 수질 조사 장비를 확인하는 환경 분야 담당자',
      summary: '기후행동 캠페인의 온라인 콘텐츠를 기획·제작하고 시민 참여를 이끕니다.'
    },
    {
      id: 3, title: '청년 주거 상담 코디네이터', organization: '청년집연구소',
      role: '상담·사례관리', career: '신입 가능', region: '경기 수원시', deadline: '2027-01-23',
      themes: ['청년', '일자리·근로환경', '지역·로컬'], image: 'housing',
      imageAlt: '상담 테이블에서 주거 자료를 함께 살펴보는 상담사와 청년',
      summary: '주거 위기에 놓인 청년의 상담과 지원 기관 연계를 담당합니다.'
    },
    {
      id: 4, title: '사회적기업 브랜드 디자이너', organization: '가치상점협동조합',
      role: '디자인', career: '경력 3년 이상', region: '서울 종로구', deadline: '2027-01-27',
      themes: ['일자리·근로환경', '지역·로컬', '문화·예술'], image: 'workshop',
      imageAlt: '작업 공간에서 제품과 포장을 점검하는 사회적기업 직원 두 명',
      summary: '사회적기업의 제품 패키지와 브랜드 콘텐츠를 직접 디자인합니다.'
    },
    {
      id: 5, title: '노인 돌봄 서비스 운영 담당자', organization: '따뜻한동네센터',
      role: '서비스 운영', career: '경력 2년 이상', region: '인천 남동구', deadline: '2027-01-30',
      themes: ['노인', '건강', '지역·로컬'], image: 'community',
      imageAlt: '동네 야외 행사장에서 주민과 운영진이 안내판을 확인하는 모습',
      summary: '동네 어르신 돌봄 프로그램의 일정과 이용자 응대를 운영합니다.'
    },
    {
      id: 6, title: '지역문화 축제 기획자', organization: '골목문화재단',
      role: '행사 기획', career: '경력 4년 이상', region: '부산 중구', deadline: '2027-02-03',
      themes: ['문화·예술', '지역·로컬', '청년'], image: 'community',
      imageAlt: '동네 야외 행사장에서 주민과 운영진이 안내판을 확인하는 모습',
      summary: '지역 예술가와 주민이 함께 만드는 골목 축제를 기획·운영합니다.'
    },
    {
      id: 7, title: '인권교육 자료 개발자', organization: '평등배움터',
      role: '교육 콘텐츠', career: '경력 3년 이상', region: '서울 은평구', deadline: '2027-02-06',
      themes: ['인권·소수자', '교육', '아동·청소년'], image: 'program',
      imageAlt: '워크숍 테이블에 둘러앉아 메모하고 토론하는 참가자들',
      summary: '학교와 기관에서 쓰는 인권 교육 자료를 개발하고 워크숍을 돕습니다.'
    },
    {
      id: 8, title: '해양환경 데이터 분석 담당자', organization: '푸른바다연구소',
      role: '데이터 분석', career: '경력 2년 이상', region: '제주 제주시', deadline: '2027-02-10',
      themes: ['환경·에너지', '동물권', '지역·로컬'], image: 'environment',
      imageAlt: '강변에서 수질 조사 장비를 확인하는 환경 분야 담당자',
      summary: '해안 조사 데이터를 정리·분석해 환경 정책 제안을 지원합니다.'
    },
    {
      id: 9, title: '아동 독서 프로그램 강사', organization: '책마을교육협동조합',
      role: '교육 운영', career: '신입 가능', region: '경기 고양시', deadline: '2027-02-13',
      themes: ['아동·청소년', '교육', '지역·로컬'], image: 'education',
      imageAlt: '지역 교실에서 청소년과 눈높이를 맞춰 대화하는 강사와 학생들',
      summary: '작은 도서관에서 아이들과 함께 책을 읽고 독서 활동을 진행합니다.'
    },
    {
      id: 10, title: '국제개발 사업 담당자', organization: '세계연대재단',
      role: '사업 관리', career: '경력 5년 이상', region: '서울 중구', deadline: '2027-02-17',
      themes: ['국제·해외', '교육', '건강'], image: 'hero',
      imageAlt: '밝은 사무실에서 프로그램 자료를 함께 검토하는 다양한 연령의 실무자들',
      summary: '해외 교육·보건 사업의 현지 파트너 소통과 사업 관리를 맡습니다.'
    },
    {
      id: 11, title: '동물보호 캠페인 기획자', organization: '함께사는동물센터',
      role: '캠페인 기획', career: '경력 2년 이상', region: '대전 유성구', deadline: '2027-02-20',
      themes: ['동물권', '환경·에너지', '청년'], image: 'community',
      imageAlt: '동네 야외 행사장에서 주민과 운영진이 안내판을 확인하는 모습',
      summary: '유기동물 보호와 입양 문화 확산을 위한 캠페인을 기획합니다.'
    },
    {
      id: 12, title: '공공보건 커뮤니케이션 담당자', organization: '건강도시연구소',
      role: '콘텐츠·홍보', career: '경력 3년 이상', region: '광주 동구', deadline: '2027-02-24',
      themes: ['건강', '노인', '지역·로컬'], image: 'program',
      imageAlt: '워크숍 테이블에 둘러앉아 메모하고 토론하는 참가자들',
      summary: '시민이 이해하기 쉬운 보건 캠페인 콘텐츠를 만들고 알립니다.'
    },
    {
      id: 13, title: '청년 창업 멘토링 매니저', organization: '시작하는사람들',
      role: '프로그램 기획', career: '경력 4년 이상', region: '서울 관악구', deadline: '2027-02-27',
      themes: ['청년', '일자리·근로환경', '교육'], image: 'program',
      imageAlt: '워크숍 테이블에 둘러앉아 메모하고 토론하는 참가자들',
      summary: '청년 창업팀의 멘토 매칭과 프로그램 운영을 담당합니다.'
    },
    {
      id: 14, title: '이주민 법률상담 코디네이터', organization: '열린법률상담소',
      role: '상담·사례관리', career: '경력 3년 이상', region: '경기 안산시', deadline: '2027-03-03',
      themes: ['인권·소수자', '국제·해외', '일자리·근로환경'], image: 'housing',
      imageAlt: '상담 테이블에서 주거 자료를 함께 살펴보는 상담사와 청년',
      summary: '이주민의 법률 상담 접수와 통역·전문가 연계를 코디네이트합니다.'
    }
  ];

  var state = {
    selectedThemes: [],
    role: '',
    region: '',
    query: '',
    visibleCount: PAGE_SIZE
  };

  var els = {
    themeGrid: document.getElementById('themeGrid'),
    themeCount: document.getElementById('themeCount'),
    themeNotice: document.getElementById('themeNotice'),
    resetThemes: document.getElementById('resetThemes'),
    jobFilterForm: document.getElementById('jobFilterForm'),
    jobQuery: document.getElementById('jobQuery'),
    jobRole: document.getElementById('jobRole'),
    jobRegion: document.getElementById('jobRegion'),
    resetFilters: document.getElementById('resetFilters'),
    resultSummary: document.getElementById('resultSummary'),
    recommendedBlock: document.getElementById('recommendedBlock'),
    recTitle: document.getElementById('recTitle'),
    recommendedList: document.getElementById('recommendedList'),
    jobListBlock: document.getElementById('jobListBlock'),
    jobListTitle: document.getElementById('jobListTitle'),
    jobListNote: document.getElementById('jobListNote'),
    jobList: document.getElementById('jobList'),
    moreJobs: document.getElementById('moreJobs'),
    emptyState: document.getElementById('emptyState'),
    emptyReset: document.getElementById('emptyReset'),
    suggestedThemes: document.getElementById('suggestedThemes'),
    heroSearchForm: document.getElementById('heroSearchForm'),
    heroQuery: document.getElementById('heroQuery'),
    headerSearchForm: document.getElementById('headerSearchForm'),
    headerQuery: document.getElementById('headerQuery'),
    menuBtn: document.getElementById('menuBtn'),
    mobileMenu: document.getElementById('mobileMenu'),
    toast: document.getElementById('toast')
  };

  var queryInputs = [els.headerQuery, els.heroQuery, els.jobQuery].filter(Boolean);

  /* ---------- 날짜 ---------- */
  function todayStart() {
    var n = new Date();
    return new Date(n.getFullYear(), n.getMonth(), n.getDate());
  }
  function parseISO(iso) {
    var p = iso.split('-');
    return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
  }
  function daysUntil(iso) {
    return Math.round((parseISO(iso) - todayStart()) / 86400000);
  }
  function formatDeadline(iso) {
    return iso.replace(/-/g, '.');
  }

  /* ---------- 매칭 계산 ---------- */
  function overlapCount(job) {
    if (!state.selectedThemes.length) return 0;
    var count = 0;
    for (var i = 0; i < job.themes.length; i++) {
      if (state.selectedThemes.indexOf(job.themes[i]) !== -1) count++;
    }
    return count;
  }

  function baseFilter(job) {
    if (daysUntil(job.deadline) < 0) return false; /* 지난 공고 제외 */
    if (state.role && job.role !== state.role) return false;
    if (state.region && job.region.split(' ')[0] !== state.region) return false;
    var q = state.query.trim().toLowerCase();
    if (q) {
      var hay = (job.title + ' ' + job.organization + ' ' + job.summary).toLowerCase();
      if (hay.indexOf(q) === -1) return false;
    }
    return true;
  }

  function getScoredJobs() {
    return JOBS.filter(baseFilter).map(function (job) {
      return { job: job, score: overlapCount(job) };
    }).sort(function (a, b) {
      if (b.score !== a.score) return b.score - a.score; /* 겹친 점수 높은 순 */
      var diff = parseISO(a.job.deadline) - parseISO(b.job.deadline); /* 마감 임박 순 */
      if (diff !== 0) return diff;
      return a.job.id - b.job.id;
    });
  }

  /* ---------- 테마 버튼 ---------- */
  function buildThemeButtons() {
    var frag = document.createDocumentFragment();
    THEMES.forEach(function (theme) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'theme-box';
      btn.setAttribute('aria-pressed', 'false');
      btn.setAttribute('data-theme', theme.name);

      var name = document.createElement('span');
      name.className = 'theme-box__name';
      name.textContent = theme.name;

      var desc = document.createElement('span');
      desc.className = 'theme-box__desc';
      desc.textContent = theme.desc;

      var mark = document.createElement('span');
      mark.className = 'theme-box__mark';
      mark.setAttribute('aria-hidden', 'true');

      btn.appendChild(name);
      btn.appendChild(desc);
      btn.appendChild(mark);
      btn.addEventListener('click', function () { toggleTheme(theme.name); });
      frag.appendChild(btn);
    });
    els.themeGrid.textContent = '';
    els.themeGrid.appendChild(frag);
  }

  function syncThemeButtons() {
    var buttons = els.themeGrid.querySelectorAll('.theme-box');
    for (var i = 0; i < buttons.length; i++) {
      var name = buttons[i].getAttribute('data-theme');
      buttons[i].setAttribute('aria-pressed', state.selectedThemes.indexOf(name) !== -1 ? 'true' : 'false');
    }
  }

  function updateThemeCount() {
    els.themeCount.textContent = '선택한 테마 ' + state.selectedThemes.length + ' / ' + MAX_THEMES;
  }

  function setNotice(message) {
    els.themeNotice.textContent = message || '';
  }

  function toggleTheme(name) {
    var idx = state.selectedThemes.indexOf(name);
    if (idx !== -1) {
      state.selectedThemes.splice(idx, 1);
      setNotice('');
    } else if (state.selectedThemes.length >= MAX_THEMES) {
      setNotice('테마는 최대 3개까지 선택할 수 있습니다.');
      return;
    } else {
      state.selectedThemes.push(name);
      setNotice('');
    }
    state.visibleCount = PAGE_SIZE;
    syncThemeButtons();
    updateThemeCount();
    renderJobs();
  }

  /* ---------- 공고 카드 ---------- */
  function buildJobCard(scored, rank) {
    var job = scored.job;
    var score = scored.score;

    var card = document.createElement('article');
    card.className = 'job-card' + (rank ? ' job-card--rec' : '');
    card.setAttribute('data-job-id', String(job.id));
    card.setAttribute('data-score', String(score));

    var media = document.createElement('div');
    media.className = 'job-card__media';

    var imgMeta = IMAGES[job.image];
    var img = document.createElement('img');
    img.src = imgMeta.src;
    img.width = imgMeta.width;
    img.height = imgMeta.height;
    img.alt = job.imageAlt;
    img.loading = 'lazy';
    img.decoding = 'async';
    media.appendChild(img);

    if (rank) {
      var rankTag = document.createElement('span');
      rankTag.className = 'job-card__rank';
      rankTag.textContent = '추천 ' + rank;
      media.appendChild(rankTag);
    }
    card.appendChild(media);

    var body = document.createElement('div');
    body.className = 'job-card__body';

    var org = document.createElement('p');
    org.className = 'job-card__org';
    org.textContent = job.organization;

    var title = document.createElement('h4');
    title.className = 'job-card__title';
    title.textContent = job.title;

    var summary = document.createElement('p');
    summary.className = 'job-card__summary';
    summary.textContent = job.summary;

    var meta = document.createElement('p');
    meta.className = 'job-card__meta';
    meta.textContent = job.career + ' · ' + job.region;

    var themes = document.createElement('p');
    themes.className = 'job-card__themes';
    themes.textContent = job.themes.join(' · ');

    body.appendChild(org);
    body.appendChild(title);
    body.appendChild(summary);
    body.appendChild(meta);
    body.appendChild(themes);

    if (score > 0) {
      var match = document.createElement('p');
      match.className = 'job-card__match';
      match.textContent = '가치관 ' + score + '개 일치';
      body.appendChild(match);
    }

    var foot = document.createElement('div');
    foot.className = 'job-card__foot';

    var deadline = document.createElement('span');
    deadline.className = 'job-card__deadline';
    deadline.textContent = '마감 ' + formatDeadline(job.deadline);

    var d = daysUntil(job.deadline);
    var dday = document.createElement('span');
    dday.className = 'job-card__dday';
    if (d <= 0) {
      dday.textContent = '오늘 마감';
      dday.classList.add('is-urgent');
    } else {
      dday.textContent = 'D-' + d;
      if (d <= 7) dday.classList.add('is-urgent');
    }

    foot.appendChild(deadline);
    foot.appendChild(dday);
    body.appendChild(foot);
    card.appendChild(body);

    return card;
  }

  function renderCards(container, list, isRec) {
    var frag = document.createDocumentFragment();
    list.forEach(function (scored, index) {
      frag.appendChild(buildJobCard(scored, isRec ? index + 1 : 0));
    });
    container.textContent = '';
    container.appendChild(frag);
  }

  /* ---------- 빈 결과 추천 테마 ---------- */
  function suggestThemes() {
    var pool = JOBS.filter(baseFilter);
    var counts = {};
    pool.forEach(function (job) {
      job.themes.forEach(function (t) { counts[t] = (counts[t] || 0) + 1; });
    });
    var ranked = Object.keys(counts).sort(function (a, b) {
      if (counts[b] !== counts[a]) return counts[b] - counts[a];
      return themeIndex(a) - themeIndex(b);
    });
    var picks = ranked.slice(0, 3);
    var fallbacks = ['교육', '청년', '환경·에너지'];
    for (var i = 0; i < fallbacks.length && picks.length < 3; i++) {
      if (picks.indexOf(fallbacks[i]) === -1) picks.push(fallbacks[i]);
    }
    return picks.slice(0, 3);
  }

  function themeIndex(name) {
    for (var i = 0; i < THEMES.length; i++) {
      if (THEMES[i].name === name) return i;
    }
    return 99;
  }

  function renderSuggestedThemes() {
    var picks = suggestThemes();
    var frag = document.createDocumentFragment();
    picks.forEach(function (name) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'empty-theme';
      btn.textContent = name;
      btn.addEventListener('click', function () {
        state.selectedThemes = [name];
        state.role = '';
        state.region = '';
        state.query = '';
        state.visibleCount = PAGE_SIZE;
        els.jobRole.value = '';
        els.jobRegion.value = '';
        setQueryInputs('');
        setNotice('');
        syncThemeButtons();
        updateThemeCount();
        renderJobs();
      });
      frag.appendChild(btn);
    });
    els.suggestedThemes.textContent = '';
    els.suggestedThemes.appendChild(frag);
  }

  /* ---------- 공고 목록 렌더 ---------- */
  function renderJobs() {
    var scored = getScoredJobs();
    var recs = [];
    if (state.selectedThemes.length) {
      recs = scored.filter(function (s) { return s.score > 0; }).slice(0, REC_COUNT);
    }
    var recIds = recs.map(function (s) { return s.job.id; });
    var rest = scored.filter(function (s) { return recIds.indexOf(s.job.id) === -1; });
    var total = scored.length;

    if (total === 0) {
      els.resultSummary.textContent = '조건에 맞는 공고가 없습니다.';
      els.recommendedBlock.hidden = true;
      els.recommendedList.textContent = '';
      els.jobListBlock.hidden = true;
      els.jobList.textContent = '';
      els.moreJobs.hidden = true;
      els.emptyState.hidden = false;
      renderSuggestedThemes();
      return;
    }

    els.emptyState.hidden = true;
    els.jobListBlock.hidden = false;

    var summary = '조건에 맞는 공고 ' + total + '건';
    if (recs.length) summary += ' · 맞춤 추천 ' + recs.length + '건';
    if (state.selectedThemes.length) summary += ' · 선택한 테마 ' + state.selectedThemes.length + '개';
    els.resultSummary.textContent = summary;

    if (recs.length) {
      els.recommendedBlock.hidden = false;
      els.recTitle.textContent = '맞춤 추천 ' + recs.length + '건';
      renderCards(els.recommendedList, recs, true);
      els.jobListTitle.textContent = '그 밖의 공고 ' + rest.length + '건';
    } else {
      els.recommendedBlock.hidden = true;
      els.recommendedList.textContent = '';
      els.jobListTitle.textContent = '전체 공고 ' + rest.length + '건';
    }
    els.jobListNote.textContent = state.selectedThemes.length
      ? '선택한 테마와 겹치는 순, 마감이 가까운 순으로 정렬했습니다.'
      : '마감이 가까운 순으로 정렬했습니다.';

    if (rest.length === 0) {
      els.jobList.textContent = '';
      els.moreJobs.hidden = true;
      els.jobListBlock.hidden = true;
      return;
    }

    var visible = rest.slice(0, state.visibleCount);
    renderCards(els.jobList, visible, false);

    var remaining = rest.length - visible.length;
    if (remaining > 0) {
      els.moreJobs.hidden = false;
      els.moreJobs.textContent = '공고 더 보기 (' + remaining + '건 남음)';
    } else {
      els.moreJobs.hidden = true;
    }
  }

  /* ---------- 검색·필터 동기화 ---------- */
  function setQueryInputs(value) {
    queryInputs.forEach(function (input) { input.value = value; });
  }

  function onQueryInput(value, source) {
    state.query = value;
    state.visibleCount = PAGE_SIZE;
    queryInputs.forEach(function (input) {
      if (input !== source) input.value = value;
    });
    renderJobs();
  }

  function resetAll() {
    state.selectedThemes = [];
    state.role = '';
    state.region = '';
    state.query = '';
    state.visibleCount = PAGE_SIZE;
    els.jobRole.value = '';
    els.jobRegion.value = '';
    setQueryInputs('');
    setNotice('');
    syncThemeButtons();
    updateThemeCount();
    renderJobs();
  }

  function scrollToJobs() {
    var target = document.getElementById('jobs');
    if (!target) return;
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  }

  /* ---------- 토스트 ---------- */
  var toastTimer = null;
  function showToast(message) {
    els.toast.textContent = message;
    els.toast.hidden = false;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { els.toast.hidden = true; }, 3200);
  }

  /* ---------- 모바일 메뉴 ---------- */
  function setMenu(open) {
    els.mobileMenu.hidden = !open;
    els.menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    els.menuBtn.setAttribute('aria-label', open ? '메뉴 닫기' : '메뉴 열기');
  }
  function closeMenu() {
    if (!els.mobileMenu.hidden) setMenu(false);
  }

  /* ---------- 이벤트 연결 ---------- */
  function bindEvents() {
    queryInputs.forEach(function (input) {
      input.addEventListener('input', function () { onQueryInput(input.value, input); });
    });

    [els.heroSearchForm, els.headerSearchForm, els.jobFilterForm].forEach(function (form) {
      if (!form) return;
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var input = form.querySelector('input[type="search"]');
        if (input) onQueryInput(input.value, input);
        scrollToJobs();
      });
    });

    els.jobRole.addEventListener('change', function () {
      state.role = els.jobRole.value;
      state.visibleCount = PAGE_SIZE;
      renderJobs();
    });
    els.jobRegion.addEventListener('change', function () {
      state.region = els.jobRegion.value;
      state.visibleCount = PAGE_SIZE;
      renderJobs();
    });

    els.resetThemes.addEventListener('click', function () {
      state.selectedThemes = [];
      state.visibleCount = PAGE_SIZE;
      setNotice('');
      syncThemeButtons();
      updateThemeCount();
      renderJobs();
    });

    els.resetFilters.addEventListener('click', resetAll);
    els.emptyReset.addEventListener('click', resetAll);

    els.moreJobs.addEventListener('click', function () {
      state.visibleCount += PAGE_SIZE;
      renderJobs();
    });

    /* FAQ 아코디언 */
    var faqButtons = document.querySelectorAll('.faq-btn');
    for (var i = 0; i < faqButtons.length; i++) {
      faqButtons[i].addEventListener('click', function () {
        var panel = document.getElementById(this.getAttribute('aria-controls'));
        if (!panel) return;
        var expanded = this.getAttribute('aria-expanded') === 'true';
        this.setAttribute('aria-expanded', expanded ? 'false' : 'true');
        panel.hidden = expanded;
      });
    }

    /* 조직 카드 '공고 보기' */
    var orgButtons = document.querySelectorAll('.js-org-jobs');
    for (var j = 0; j < orgButtons.length; j++) {
      orgButtons[j].addEventListener('click', function () {
        var org = this.getAttribute('data-org');
        state.role = '';
        state.region = '';
        state.query = org;
        state.visibleCount = PAGE_SIZE;
        els.jobRole.value = '';
        els.jobRegion.value = '';
        setQueryInputs(org);
        renderJobs();
        scrollToJobs();
      });
    }

    /* 정식 오픈 시 연결되는 항목 안내 */
    var pending = document.querySelectorAll('.js-pending');
    for (var k = 0; k < pending.length; k++) {
      pending[k].addEventListener('click', function () {
        showToast(this.getAttribute('data-msg') || '정식 오픈 시 제공됩니다.');
      });
    }

    /* 모바일 메뉴 */
    els.menuBtn.addEventListener('click', function () {
      setMenu(els.mobileMenu.hidden);
    });
    var menuLinks = els.mobileMenu.querySelectorAll('a');
    for (var m = 0; m < menuLinks.length; m++) {
      menuLinks[m].addEventListener('click', closeMenu);
    }
    document.addEventListener('click', function (e) {
      if (els.mobileMenu.hidden) return;
      if (els.mobileMenu.contains(e.target) || els.menuBtn.contains(e.target)) return;
      closeMenu();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !els.mobileMenu.hidden) {
        closeMenu();
        els.menuBtn.focus();
      }
    });
    if (window.matchMedia) {
      var mq = window.matchMedia('(min-width: 1024px)');
      var onChange = function (ev) { if (ev.matches) closeMenu(); };
      if (mq.addEventListener) mq.addEventListener('change', onChange);
      else if (mq.addListener) mq.addListener(onChange);
    }
  }

  /* ---------- 시작 ---------- */
  buildThemeButtons();
  syncThemeButtons();
  updateThemeCount();
  bindEvents();
  renderJobs();
})();
