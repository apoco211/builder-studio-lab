# 빌더스튜디오랩 (Builder Studio Lab)

모바일 웹앱 · MVP · 업무 자동화 제작 스튜디오의 1페이지 홈페이지입니다.
빌드 도구 없이 **정적 파일 그대로** GitHub Pages에서 열립니다.

- 사이트: <https://apoco211.github.io/builder-studio-lab/>
- 저장소: <https://github.com/apoco211/builder-studio-lab>

## 폴더 구조

```
index.html                     홈페이지 본문 (모든 섹션)
assets/styles.css              디자인
assets/app.js                  모바일 메뉴 · 스크롤 등장 · 포트폴리오 자동 채우기
assets/track.js                방문·이탈 추적 (page_view · funnel_step · funnel_drop · kakao_click · lead_submit)
assets/og-image.png            카카오톡·메신저 등에 공유될 때 보이는 이미지 (1200×630)
assets/ebook-client-checklist.pdf  사장님용 무료 전자책 (6쪽, 리드 마그넷)
assets/logo-mark.png           로고(다크 타일) 512px 원본 — 아래 아이콘들의 바탕
assets/logo-mark-128.webp/.png 헤더 로고(128px)
assets/logo-symbol.png         투명 배경 로고 심볼(공유 이미지용)
assets/favicon.ico / favicon-32.png / favicon-64.png  파비콘
assets/apple-touch-icon.png    아이폰 홈화면 아이콘
portfolio.json                 포트폴리오 카드 데이터 (이 파일만 고치면 카드가 바뀝니다)
assets/samples/*.png           무료 선시안 갤러리(#samples)용 블러 처리 이미지 6종 (상호·연락처 등 식별 정보 제거본)
samples.json                   무료 선시안 갤러리 카드 데이터 (index.html #samples 와 같은 내용)
scripts/make_ebook.py          무료 전자책 PDF 다시 만들기 (reportlab + Pretendard)
.github/workflows/ai-worker.yml 무료 AI 워커 (이슈 댓글 답변 · 코드 수정 PR)
.github/scripts/free_ai.py     무료 AI 5중 폴백 모듈 (Gemini → Groq → OpenRouter → Cloudflare → Pollinations)
.github/scripts/worker_answer.py @worker: 이슈에 답변 댓글을 다는 스크립트
.github/scripts/worker_pr.py   @worker-pr: 이슈 내용대로 코드를 고쳐 PR을 만드는 스크립트
```

## 방문·이탈 추적 (`assets/track.js`)

유입 → 퍼널 4단계 → 카톡 클릭 → 신청 완료까지 어디서 빠지는지 보려고
`index.html`·`funnel.html`이 함께 쓰는 기록 모듈입니다. 화면은 그대로이고
`defer`로 붙어 사용자가 느끼는 지연은 없습니다. 연락처·이름 같은 개인정보는 보내지 않습니다.

| 이벤트 | 언제 | 함께 남는 값 |
|---|---|---|
| `page_view` | 페이지 진입 | `src`·`utm_source`·`utm_medium`·`utm_campaign`·`page`·`referrer`·`sessionId` |
| `funnel_step` | 퍼널 1~4단계 진입·이동 | `step` |
| `funnel_drop` | 미완료 상태로 화면을 떠남(`visibilitychange`·`pagehide`) | `step`(마지막 도달 단계)·`reason`·`dwellMs` |
| `kakao_click` | 카카오톡 채널(`pf.kakao.com/_NuxbDX`) 링크·버튼 클릭 | `href`·`label` |
| `lead_submit` | 상담·퍼널 신청 완료 | `form`·`product` |

보내는 곳은 상담 폼과 같은 Apps Script 웹앱(`assets/app.js`의 `ENDPOINT`) 하나입니다.
`navigator.sendBeacon`을 먼저 쓰고, 안 되면 `fetch(…, { keepalive: true, mode: "no-cors" })`로
보내며, 실패하면 조용히 버립니다.

### 먼저 해 둘 일 — Apps Script가 추적 요청을 시트에 쓰지 않게

추적 요청에는 모두 `eventType: "track"`이 붙습니다. 「📦 수주·포트폴리오 마스터 시트」에
연결된 Apps Script(`bsl-consult-form`)의 `doPost` 맨 앞에서 이 값을 걸러야
`상담접수` 탭에 빈 상담 행이 쌓이지 않습니다.

```js
function doPost(e) {
  var d = JSON.parse(e.postData.contents);
  // 방문·이탈 추적은 시트·메일과 무관하므로 바로 돌려보냅니다.
  if (String(d.eventType || "") === "track") {
    return ContentService.createTextOutput(JSON.stringify({ ok: true }))
      .setMimeType(ContentService.MimeType.JSON);
  }
  // … 이하 기존 상담접수 처리
}
```

이 처리를 넣기 전에 `track.js`를 배포하면 `상담접수` 시트에 이름·연락처가 빈 행이
쌓입니다. 순서를 지켜 주세요.

## 고칠 때

- **문구·가격 바꾸기** → `index.html`에서 해당 섹션을 고칩니다. 가격표는 `<section id="products">` 안에 있습니다.
- **현재 상품 구조** → 실속 스타트형(특별가 490,000원·정가 590,000원) / 성장 패키지형(특별가 790,000원·정가 890,000원) / 대형·맞춤형(1,290,000원~). 무료 선시안은 상담 당일(평균 1시간 내)에 보내고, 디자인 테마 3가지(깔끔 블루·프리미엄 다크·산뜻 민트) 중 고릅니다.
- **대표 소개 바꾸기** → `index.html`의 `<section id="about">`. 이름·역할·신뢰 포인트 3개(직접 검수·승인 / 100% 코드 이관 / 사후 책임 관리)만 적고, 직업·근무 형태·운전석 사진은 넣지 않습니다.
- **포트폴리오 바꾸기** → `portfolio.json`의 `items` 배열을 고칩니다. 고객사 작업물은 **공개에 동의한 건만** 넣습니다.
- **무료 선시안 갤러리 바꾸기** → `index.html`의 `<section id="samples">` 카드와 `samples.json`을 함께 고치고, 이미지는 실제 상호·연락처·개인정보를 블러 처리한 파생 이미지만 `assets/samples/`에 넣습니다.
- **구글 시트와 연결하기** → `assets/app.js`의 `SHEET_CSV_URL`에 「📦 수주·포트폴리오 마스터 시트」의 `포트폴리오` 탭 CSV 주소를 넣습니다.
  시트를 「링크가 있는 모든 사용자 — 뷰어」로 공개해야 동작합니다.
  - 열 순서: `ID · 프로젝트명 · 채널 · 상품 · 완료일 · 핵심기능요약 · 시연링크 · 비고`
  - `프로젝트명`이 비었거나, `비고`에 `비공개`가 들어간 줄은 자동으로 빠집니다.
- **상담 버튼·카카오톡 채널 주소** → `index.html`의 `#contact` 섹션과 `assets/consult-chat.config.js`.
  상담 창·히어로 CTA는 카카오톡 채널 `빌더스튜디오랩`으로 연결되며, 주소는 `kakao.chat`(1:1 채팅
  `https://pf.kakao.com/_NuxbDX/chat`)과 `kakao.home`(채널 홈 `https://pf.kakao.com/_NuxbDX`) 두 곳에 있습니다.
  채널 주소가 바뀌면 이 두 값과 `index.html`의 같은 주소를 함께 고칩니다.
- **퍼널(무료 선시안) 유입** → 히어로의 `무료 선시안 받기` 버튼은 `funnel.html?src=home_hero`로 갑니다.
  `src` 값은 `funnel.html` 안에서 `utm_source`가 비었을 때 대신 쓰여 시트에 `home_hero`로 남습니다.
- **히어로 폰 목업** → `index.html`의 `.hero__visual` 안 `.phone__screen`(운영 대시보드 UI). 숫자·이름은 모두 예시값이고,
  크기는 화면 폭에 비례해 자동으로 줄어들므로(단위 `--u`) 폰 폭만 정해 두면 모바일에서도 잘리지 않습니다.
- **상담 접수 폼** → `#contact` 오른쪽 카드. `assets/app.js`의 `ENDPOINT` 변수가 구글 Apps Script 웹앱 주소(`…/exec`)입니다.
  전송하면 「📦 수주·포트폴리오 마스터 시트」의 `상담접수` 탭에 한 줄이 쌓이고, 같은 계정으로 알림 메일이 갑니다.
  링크에 `?utm_source=…&utm_medium=…&utm_campaign=…`를 붙이면 그 값이 함께 기록됩니다.
- **공유 이미지 다시 만들기** → `python3 scripts/make_images.py`
- **무료 전자책 PDF 다시 만들기** → `python3 scripts/make_ebook.py`
  결과는 `assets/ebook-client-checklist.pdf`(A4 6쪽). 문구는 스크립트 안 페이지 함수
  (`page_cover`·`page_why`·`page_contract`·`page_process`·`page_redflags`·`page_final`)에서 고칩니다.
  한글 폰트는 Pretendard 가변 폰트(`~/.fonts/PretendardVariable.ttf`)를 잘라 쓰고, 없으면 `--font`로 지정합니다.
- **무료 전자책 리드 폼** → `index.html`의 `<section id="ebook">`. 이메일을 **제출해야만** 완료 카드
  `#ebookDone`이 열리고, 그 안에서 (1) `PDF 새 창에서 열기`(`target="_blank" rel="noopener"`)와
  (2) `파일로 저장`(`download`) 두 버튼을 나눠 보여 줍니다. 아이폰 사파리·인앱 브라우저에서
  PDF가 현재 탭을 덮어 페이지를 잃는 일이 없도록, 제출과 동시에 자동 다운로드를 걸지 않습니다.
  `다른 이메일로 다시 받기`를 누르면 폼으로 돌아옵니다. 리드는 이메일을 받는 즉시 상담 Apps Script
  (`ENDPOINT`)로 보내고, 시트 `상담접수` 탭에서 `상품`이 `무료 전자책 · 견적 체크리스트`인 줄이 리드입니다.
  저장이 늦거나 실패해도 PDF 버튼은 열리고, 못 보낸 리드는 브라우저에 남겨 다음 방문 때 다시 보냅니다.
  **리드 폼 바로 아래에 ‘이메일 없이 바로 내려받기’ 우회 링크를 다시 넣지 마세요** (이메일 수집이 무의미해집니다).
- **사장님 3대 페인포인트** → `index.html`의 `<section id="pain">`(히어로 바로 아래).
  견적·수정·사후관리 세 가지 불만과 1:1 해답을 카드 3장으로 보여 줍니다.
- **상담 채팅·전화 요청 위젯** → `assets/consult-chat.js`(엔진) + `assets/consult-chat.css`(스타일) + `assets/consult-chat.config.js`(문구·질문·색). 사이트마다 다른 것은 **설정 파일 하나**뿐이라, 다른 사이트(예: 어반에스비)에도 같은 엔진을 `<script>` 태그로 붙입니다.
  - 흐름: ① 빠른 질문 자동 응답 → ② 채팅 문의(이름·연락처) → ③ 전화 상담 요청(번호·희망 시간대)
  - 전송: 기존 상담 Apps Script(`ENDPOINT`)로 보내면 `상담접수` 시트의 **희망 연락 방식** 칸에 `채팅 문의` / `전화요청`, **내용** 칸에 대화 내용이 들어가고 알림 메일이 갑니다(새 서버·새 스프레드시트 없음).
  - 문구 바꾸기: `consult-chat.config.js`의 `greeting`·`faq`·`keywords`·`callback`만 고칩니다. 색은 `theme.accent`.
  - 본문의 `채팅으로 바로 묻기` 버튼은 `data-consult-chat-open` 속성만 붙이면 어디든 동작합니다.

## 지키는 선

- 이 사이트에는 **직업·근무 형태·개인 일정 등 개인정보를 적지 않습니다.** 스튜디오의 상품과 작업 방식만 다룹니다.
- 실제로 하지 않은 작업을 포트폴리오로 올리지 않습니다. 예시는 `예시 구성`으로 표시합니다.
- “유지비 0원”은 **무료 호스팅 한도 기준**이며, 한도를 넘으면 비용이 발생할 수 있다는 문장을 항상 함께 둡니다.

## 무료 AI 워커

이슈를 열거나 댓글에 아래처럼 적으면 GitHub Actions가 무료 AI로 처리합니다. **API 키가 없어도** 마지막 단계(Pollinations 익명 무료)로 동작합니다.

| 적는 말 | 하는 일 |
|---|---|
| `@worker 이 가격표 문구 더 짧게 다듬어줘` | 이슈에 답변 댓글을 답니다 |
| `@worker-pr 히어로 문구를 '아이디어를, 앱으로.'로 바꿔줘` | `worker-pr/issue-N` 브랜치를 만들어 **PR**을 올립니다 (main 직접 푸시 없음, 병합은 대표가 직접) |

- `@worker-pr`이 고칠 수 있는 파일: `index.html`, `assets/styles.css`, `assets/app.js`, `portfolio.json`, `README.md`
- 더 빠르고 안정적으로 쓰려면 저장소 `Settings → Secrets and variables → Actions`에 `GEMINI_API_KEY`, `GROQ_API_KEY`, `OPENROUTER_API_KEY`, `CLOUDFLARE_API_TOKEN` + `CLOUDFLARE_ACCOUNT_ID`를 넣어 두면 됩니다. (없는 키는 자동으로 건너뜁니다.)
- 워커는 `main`에 직접 커밋하지 않습니다. 결과물은 항상 PR로 오고, 승인 버튼은 대표가 누릅니다.

## GitHub Pages

`main` 브랜치 루트를 그대로 올립니다. `Settings → Pages → Build and deployment → Source: Deploy from a branch → main / (root)`.
`.nojekyll` 파일이 있어 Jekyll 처리를 건너뜁니다.
