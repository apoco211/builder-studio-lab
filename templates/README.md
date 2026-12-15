# 고객 수정 요청 페이지 템플릿 (`templates/request.html`)

납품한 사이트의 저장소에 그대로 복사해 쓰는 **단일 파일** 수정 요청 페이지입니다.
빌드 도구·외부 라이브러리·서버가 필요 없고, 상담 폼이 쓰는 기존 Apps Script 웹훅
(`bsl-consult-form`)으로 접수해 마스터 시트 `상담접수` 탭에 한 줄로 쌓입니다.

## 1. 쓰는 법

1. `templates/request.html` 을 납품 저장소에 복사합니다(예: `request.html`).
2. 파일 안 `<script>` 맨 위 **CONFIG** 값만 고칩니다.

| 키 | 뜻 | 예시 |
|---|---|---|
| `projectName` | 고객 프로젝트 이름. 시트 구분값·제목에 쓰입니다 | `"퍼스플러스 MVP"` |
| `deliveredAt` | 납품일 (`YYYY-MM-DD`). 7일 무상 케어 계산 기준 | `"2026-12-15"` |
| `webhookUrl` | 접수 웹훅(`…/exec`). 기본값은 사이트 상담 폼과 같은 주소 | `"https://script.google.com/macros/s/…/exec"` |
| `defaultTheme` | 처음 테마 `blue` / `dark` / `mint` (URL `?theme=` 로도 전환) | `"blue"` |
| `clientName` | 요청자명 기본값(빈 문자열이면 비움) | `"손윤혁"` |
| `supportHref` / `supportLabel` | 접수 실패 때 보여 줄 대체 문의 링크 | 숨고 프로필 |
| `maxItems` | 한 번에 보낼 수 있는 최대 항목 수 | `8` |
| `imgMax` / `imgQuality` / `imgTargetKB` | 캡처 사진 자동 압축 — 긴 변 최대 px / JPEG 품질 / 한 장 목표 KB | `1200` / `0.75` / `200` |

3. 고객에게 `…/request.html` 링크를 안내합니다.

> 여러 페이지에서 같은 파일을 값만 바꿔 재사용하려면, 페이지에서 먼저
> `<script>window.REQUEST_CONFIG = { projectName: "OO 앱", deliveredAt: "2026-12-20" };</script>`
> 를 두면 그 값이 CONFIG 를 덮어씁니다(선택 사항).

API 키·토큰 같은 비밀 값은 넣지 않습니다. 이 파일은 고객 저장소(공개 Pages 포함)에
그대로 올라가는 파일입니다.

## 2. 기능

- **모바일 360px + PC 반응형** 단일 HTML (외부 자원 없음, 인라인 CSS/JS)
- **CSS 변수 테마 3종** — 깔끔 블루 / 프리미엄 다크 / 산뜻 민트.
  상단 토글 또는 `?theme=dark` 로 전환하고, 고른 테마는 `localStorage` 에 남습니다.
- **7일 무상 케어 자동 분기** — `deliveredAt` 기준
  - 7일 이내: `무상 단순 수정 · 7일 케어 기간` 배지 + `D+n · 남은 일수`
  - 7일 경과: `유료 유지보수 구간` 배지 + `건별 33,000원~ / 월간 관리 케어 50,000원~`
  - 날짜 계산은 `YYYY-MM-DD` 를 **사용자 로컬 자정**으로 읽고 UTC 달력 일수로 빼서
    서머타임·시간대와 무관하게 하루 단위로 정확히 셉니다.
- **여러 수정 항목** — `+ 수정 항목 추가` 로 최대 8개까지 늘리고, 항목별 삭제(최소 1개 유지).
  한 번 제출하면 `1. … / 2. …` 번호로 묶인 요약 1건이 됩니다.
- **항목별 캡처 사진 첨부(선택)** — 항목 카드마다 `📷 캡처 사진 첨부` 로 사진 1장.
  - 고른 이미지를 브라우저 `<canvas>` 에서 **긴 변 1200px 이내 + JPEG 0.75** 로 다시 그리고,
    결과가 **200KB 를 넘으면 화질(0.1씩)·크기(15%씩)를 낮춰 최대 3번 더** 줄입니다(그래도 넘으면 경고 문구).
  - 압축한 사진은 **썸네일 + 파일명 + 용량KB + 가로×세로** 로 보여 주고 `✕` 로 뺍니다.
  - 사진 상태는 항목별로 따로 보관하므로 **항목 추가·삭제·번호 재정렬**을 해도 다른 항목 사진과 섞이지 않습니다.
  - 이미지가 아닌 파일·25MB 초과·해석 실패는 거절하며, **이미 붙어 있던 사진은 지우지 않습니다**.
  - 전송은 `payload.items[]` 의 `imageDataUrl`(Base64 data URL)로 나가고, `내용`(idea) 요약에는
    `[첨부: sample.jpg]` 처럼 파일명이 함께 남습니다. 압축이 끝나기 전에 제출하면 잠시 기다리라는 안내가 납니다.
- **입력 검증** — 요청자명·연락처(전화/이메일)·화면 위치·내용(5자 이상) 확인,
  오류 칸 표시와 첫 오류로 포커스 이동, 허니팟(`website`) 스팸 차단, 8초 중복 제출 방지.
- **전송 피드백** — `보내는 중…` → 접수ID가 담긴 완료 카드 / 실패 시 대체 문의 링크.

## 3. 시트 연동 규격 (마스터 시트 `상담접수`)

기존 상담 폼(`assets/app.js`)·채팅 위젯(`assets/consult-chat.js`)과 **같은 방식**으로 보냅니다.

- `POST` · `Content-Type: text/plain;charset=utf-8` · 본문은 JSON 문자열
- `mode: "cors"` 로 먼저 보내고, 응답을 못 읽으면 같은 `sid` 로 `mode: "no-cors"` 한 번 더
- 응답 `{"ok": false}` 면 접수 실패로 처리(그 외에는 성공)

| payload 키 | 시트 칸 | 이 페이지의 값 |
|---|---|---|
| `sid` | 접수ID | `r` + 시각·난수 |
| `name` | 성함/업체명 | 요청자명 |
| `contact` | 연락처 | 전화번호 또는 이메일 |
| `channel` | 희망 연락 방식 | 확인 방법(전화/문자/카카오톡/이메일) |
| `product` | 희망 상품 | **`고객 수정 요청 · {projectName} ({n}건)`** ← 구분값 |
| `idea` | 내용 | 아래 요약 형식 |
| `utm_source` | utm_source | **`client_support`** |
| `utm_medium` | utm_medium | `request_page` |
| `utm_campaign` | utm_campaign | `{projectName}` |
| `page` | 유입 페이지 | 요청 페이지 주소 |
| `referrer` | — | 유입 경로(시트 칸 없음) |
| `items` | — (별도 규격) | `[{ location, detail, urgency, imageName, imageDataUrl }]` — 항목별 상세 + 캡처 사진(Base64 data URL). 사진이 없는 항목은 `imageName`/`imageDataUrl` 이 빈 문자열 |
| `kind` / `inquiryType` / `source` / `website` | — | `request` / `고객 수정 요청` / `client_support` / 허니팟(시트 칸 없음, 무시됨) |

`idea`(내용) 예시 — 사진을 붙인 항목은 `→` 줄 끝에 `[첨부: 파일명]` 이 붙고, 머리말에 장수가 적힙니다.

```
[고객 수정 요청] 퍼스플러스 MVP · 2건
요청자: 손윤혁 / 확인 방법: 전화 / 긴급 1건 포함 / 사진 1장
케어 상태: 무상(7일 케어, D+1, 6일 남음)
1. [긴급] 예약 완료 화면 하단 버튼
   → 버튼 문구를 '예약하기'로 바꿔 주세요 [첨부: sample.jpg]
2. [일반] 첫 화면 상단 로고
   → 로고를 10% 키워 주세요
```

사진 실물은 시트 `내용` 에 들어가지 않습니다(칸에 넣을 수 있는 길이·형식이 아닙니다).
드라이브에 저장하고 링크를 `메모` 칸·알림 메일에 넣는 스니펫이 아래 4절에 있습니다.

### 시트에서 바로 구분하는 법

- `utm_source` = `client_support` → 상담 리드/문의가 아닌 **고객 수정 요청**만 걸러 보기
- `utm_campaign` = 프로젝트명 → 어느 납품 건인지
- `희망 상품` 칸이 `고객 수정 요청 · …` → 눈으로 바로 구분
- `내용` 첫 줄 `[고객 수정 요청]` + `케어 상태:` → 무상/유료 구간이 한눈에 보임
- `접수ID`(`r…`) → 고객에게 안내한 번호로 대화 추적

시트에 `구분`·`케어 상태` 전용 칸을 따로 두고 싶다면, Apps Script 가
`kind`·`inquiryType` 값을 이미 쓰고 있으므로 그 두 값(`request` / `고객 수정 요청`)을
새 칸에 넣도록 시트 스크립트만 확장하면 됩니다. 페이지는 고치지 않아도 됩니다.

## 4. 마스터 시트·알림 통합 — **A안 확정** (1개 감시로 처리)

**같은 `상담접수` 탭에 합류하는 A안으로 확정했습니다.** 페이지·시트 구조는 그대로 두고,
후속 영업 메일(0/3일차)만 `utm_source === 'client_support'` 로 건너뛰는 조건 한 줄을 둡니다.
아래 B안은 나중에 전용 탭으로 빼고 싶을 때를 위해 남겨 둡니다.

- 스프레드시트: `📦 수주·포트폴리오 마스터 시트`
  — ID `1c3bW-HvktyQk__Mh8aFDX5cYGdHGfXo-PPwwmJzLQ78`
- 기존 탭: `상담접수` (A1:M50 범위 사용 중, 실제 헤더는 A~P 열)
  `접수일시 · 성함/업체명 · 연락처 · 희망 연락 방식 · 희망 상품 · 내용 ·
   utm_source · utm_medium · utm_campaign · 유입 페이지 · 접수ID · 상태 · 메모`
  뒤에 `메일단계 · 0일차발송 · 3일차발송` 열이 이어집니다.
- 기존 알림 메일 기준: Gmail 검색 `subject:"[상담접수]"`

### 방안 A — 같은 `상담접수` 탭에 합류 (**확정** · 스크립트 수정 0)

이 페이지는 이미 기존 웹훅으로 `utm_source=client_support` 를 보내므로,
**지금 상태 그대로** 같은 탭에 한 줄이 쌓이고 알림 메일 제목도 `[상담접수]` 로 나갑니다.
따라서 기존 메일 감시(`subject:"[상담접수]"`) 하나로 상담 리드와 수정 요청을 모두 받습니다.

- 구분: `utm_source = client_support` / `희망 상품 = 고객 수정 요청 · {프로젝트} ({n}건)`
- 케어 상태·긴급도·화면 위치: `내용` 칸의 첫 3줄(요약 머리말)
- 앱 수정·시트 구조 변경: **없음**
- 주의: 상태(`신규`/`진행`)·메모·후속 메일(0/3일차) 흐름을 상담 리드와 공유합니다.

**A안에 함께 넣는 한 줄 — 수정 요청에는 0/3일차 영업 메일을 보내지 않습니다.**
`bsl-consult-form` 에서 후속 메일을 행 단위로 돌며 보내는 부분에 넣습니다.

```js
// 0일차·3일차 영업 메일은 상담 리드에게만 — 고객 수정 요청(utm_source=client_support)은 건너뜀
function sendFollowUp_(row) {
  if (String(row.utm_source || '') === 'client_support') return;   // ← 이 한 줄
  /* …기존 발송 코드… */
}
// 행을 배열로 받는 코드라면 utm_source = 7번째 칸(G열): if (String(row[6]||'')==='client_support') return;
```

시트의 `메일단계`·`0일차발송`·`3일차발송` 칸은 수정 요청 행에서 비어 있는 채로 남습니다.
(발송 대상에서 빼는 것이므로 값을 채우지 않아도 됩니다.)

### 방안 B — 별도 `수정요청` 탭 + `[수정요청]` 메일

수정 요청만 따로 보고 싶을 때. Apps Script(`bsl-consult-form`) 확장이 필요합니다.

1. 새 탭 `수정요청` 추가 — 헤더는 `상담접수` 와 같게 두고 `구분 · 프로젝트 · 케어상태 · 긴급도 · 화면위치` 열을 더합니다.
2. `doPost` 에서 분기:
   ```js
   var d = JSON.parse(e.postData.contents);
   var isRequest = d.kind === 'request' || d.utm_source === 'client_support';
   var sheet = ss.getSheetByName(isRequest ? '수정요청' : '상담접수');
   // 수정 요청이면 케어상태·긴급도·화면위치를 각 칸에, 아니면 기존대로
   MailApp.sendEmail({ subject: (isRequest ? '[수정요청] ' : '[상담접수] ') + d.name + ' · ' + d.product, ... });
   ```
3. 감시: 기존 `subject:"[상담접수]"` 는 그대로 두고, `subject:("[상담접수]" OR "[수정요청]")`
   한 줄로 묶으면 감시 1개로 두 종류를 모두 받습니다.

### 정리

| | 방안 A (합류) | 방안 B (별도 탭) |
|---|---|---|
| 스크립트 수정 | 후속 메일 건너뛰는 한 줄(권장) | `doPost` 분기 + 탭 추가 |
| 바로 구분 | `utm_source`·`희망 상품`·`내용` 머리말 | 전용 탭 + 전용 열 |
| 메일 감시 | 기존 `[상담접수]` 그대로 | `("[상담접수]" OR "[수정요청]")` 1개 |
| 상담 리드와 섞임 | 있음(같은 탭) | 없음 |

지금 PR 은 **두 방안 모두 호환**됩니다. A안은 배포만 하면 되고,
B 로 가려면 시트 스크립트만 위처럼 확장하면 페이지는 고치지 않아도 됩니다.

### 4-1. 첨부 사진 → 구글 드라이브 저장 (Apps Script 스니펫)

페이지가 보내는 `payload.items[].imageDataUrl` 은 `data:image/jpeg;base64,…` 한 덩어리입니다.
기존 `bsl-consult-form` 의 `doPost(e)` 에 아래 함수 하나와 세 줄을 더하면,
사진이 **`apoco211@gmail.com` 드라이브의 `고객수정요청-첨부` 폴더**에 저장되고
그 링크가 시트 `메모`(M) 칸과 `[상담접수]` 알림 메일로 함께 나갑니다.

```js
/* bsl-consult-form — doPost(e) 에서 호출. payload.items[].imageDataUrl → 드라이브 */
function putItemImages_(d) {
  var items = d.items || [], links = [];
  if (!items.length) return links;
  var f = DriveApp.getFoldersByName('고객수정요청-첨부');          // 스크립트 소유 계정 드라이브
  var folder = f.hasNext() ? f.next() : DriveApp.createFolder('고객수정요청-첨부');
  for (var i = 0; i < items.length; i++) {
    var u = String((items[i] || {}).imageDataUrl || '');
    if (u.indexOf('data:image/') !== 0) continue;                 // 사진 없는 항목은 건너뜀
    var mime = u.slice(5, u.indexOf(';'));                        // image/jpeg
    var file = folder.createFile(Utilities.newBlob(                // 파일명: 접수ID-항목번호.jpg
      Utilities.base64Decode(u.slice(u.indexOf(',') + 1)), mime,
      (d.sid || 'req') + '-' + (i + 1) + (mime === 'image/png' ? '.png' : '.jpg')));
    links.push('[' + (i + 1) + '] ' + file.getUrl());
  }
  return links;
}
```

붙이는 자리 — 시트에 줄을 추가한 직후(`row` = 방금 추가한 줄 번호):

```js
var links = putItemImages_(d);                                    // ① 사진 저장
if (links.length) {
  var memo = sheet.getRange(row, 13);                             // ② 메모(M) 칸에 링크
  memo.setValue((String(memo.getValue() || '') + '\n' + links.join('\n')).trim());
}
// ③ MailApp.sendEmail({ …, htmlBody: body + (links.length ? '<br><br><b>첨부 사진</b><br>' + links.join('<br>') : '') });
```

- **폴더**: 없으면 처음 한 번 `DriveApp.createFolder` 로 만들고, 그 뒤로는 같은 폴더를 씁니다.
  (다른 계정·다른 폴더로 보내려면 `'고객수정요청-첨부'` 대신 그 폴더 ID 로 `DriveApp.getFolderById('…')`)
- **시트 칸**: `메모`(13번째, M) 칸을 권장합니다. `내용`(6번째, F) 칸 말미에 넣고 싶으면 `row, 13` → `row, 6`.
- **공유**: 기본은 비공개(스크립트 소유 계정만 열람)라 내부 확인용으로 안전합니다.
  고객에게 링크를 보내야 하면 `file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);`
  한 줄을 `links.push(...)` 앞에 넣으세요(링크를 아는 사람이면 누구나 열람).
- **재승인**: `DriveApp` 은 새 권한입니다. 배포 관리 → **새 버전** → 액세스 권한 재승인(계정 선택)이 한 번 필요합니다.
- **용량**: 페이지가 항목당 200KB 안팎으로 줄여 보내므로 8항목 최대 약 2MB — Apps Script POST 한도(약 50MB) 안입니다.
  사진 파일은 `getUrl()` 로 열리며, 필요하면 `imageName`(원본 파일명)이 `idea` 요약에 함께 남아 대조할 수 있습니다.
- **실패 시**: 드라이브 저장이 실패해도 접수 자체는 살아야 하므로 `putItemImages_` 호출을 `try { } catch (err) { links = []; }` 로 감싸는 편이 안전합니다.

## 5. 확인(테스트)

- `deliveredAt` 을 오늘·6일 전·7일 전·10일 전으로 바꿔 배지와 문구를 확인
- `?theme=blue|dark|mint` 및 상단 토글
- 360px 폭에서 가로 스크롤이 생기지 않는지
- 캡처 첨부: 큰 이미지(예: 2400×1600 PNG)를 골라 썸네일·용량KB·가로×세로가 뜨고,
  `✕` 로 빼지고, 항목을 추가·삭제·재정렬해도 각 항목 사진이 따라 움직이는지
- 제출은 실제 시트에 테스트 데이터가 쌓이지 않도록 **네트워크를 가로채(모킹)** payload 구조만 확인
  (`items[].imageDataUrl` 이 `data:image/jpeg;base64,` 로 시작하고 긴 변이 1200px 이하인지)
