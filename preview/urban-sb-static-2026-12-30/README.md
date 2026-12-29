# 어반에스비 안산점 (`urban-sb.co.kr`) — 무료 이전용 정적 패키지 (2026-12-30 · 원본 외형 복원 v2)

카페24 호스팅(`nayaoooo`, 만료 2027-01-17) 의존 없이 **Cloudflare Pages / GitHub Pages**에 그대로 올려 쓰는 순수 정적 HTML 패키지입니다.
미리보기 단계에서는 `<meta name="robots" content="noindex, nofollow">`와 `robots.txt`의 `Disallow: /`로 검색·AI 크롤러를 모두 막아 두었습니다.

> **외형 원칙**: 2026-12-24 라이브 홈페이지 캡처를 기준으로 **원본 외형(검은 헤더 · USB 로고 · 영어 메뉴 7개 · 사무실 사진 캐러셀 · 라이트그레이 텍스처 섹션 · 다크 Office view 섹션 · 패럴랙스 배너 · #1d1d1d 푸터)** 을 그대로 복원했습니다. 이후 문구·디자인 수정은 대표님 쪽에서 이어서 하시면 됩니다.
>
> **금액 비공개 원칙**: 이 패키지의 본문·FAQ·`llms.txt`·`JSON-LD`·메타·주석 어디에도 금액 숫자를 적지 않습니다. 비용과 입주 조건은 **유선(031-364-8188)·방문 상담**으로 안내합니다. (원본 캡처 왼쪽 썸네일의 유리문 사진에 있던 금액 표기 사진은 사용하지 않았습니다.)

## 파일 구성

| 파일 | 설명 |
|---|---|
| `index.html` | 홈페이지 1장 — 원본 섹션 흐름 그대로: 헤더(`#top`) → 사진 슬라이더(`#home`) → USB 소개(`#usb`) → Office view(`#office-view`) → 패럴랙스 배너 → Service(`#service`) → Use Guide(`#use-guide`) → Customer FAQ 1~4(`#customer`) → 공식 채널(`#links`) → 위치·연락처(`#location`) → 푸터 + LOGIN 안내 모달 + 빠른 상담 위젯 + JSON-LD 2종 |
| `assets/styles.css` | 원본 테마(SimpleKey) 외형 복원 스타일 (Nexa Free Bold/Light + Pretendard · 텍스처 배경 · 반응형) |
| `assets/usb-page.js` | 페이지 스크립트 — 사진 슬라이더(화살표·썸네일 클릭·키보드·터치·자동 넘김) · 스크롤 헤더 축소 · 모바일 메뉴 · Office view 사진 분류 · LOGIN 안내 모달 |
| `assets/fonts/` | 원본 테마의 `Nexa_Free_Bold-webfont.woff` · `Nexa_Free_Light-webfont.woff` |
| `assets/img/logo.png` | 원본 흰색 USB 로고(170×58) — `wp-content/uploads/2016/01/logo_170_58_w.png` |
| `assets/img/gray_jean.png` · `debut_dark.png` · `diamond_upholstery.png` | 원본 테마 텍스처(라이트그레이·다크·USE GUIDE 배경) |
| `assets/img/slide-1~5.jpg` | 메인 사무실 사진 5장 (원본 슬라이더 사진) — 금액 표기가 있던 유리문 사진은 제외 |
| `assets/img/office-1~5.jpg` | Office view 사진 그리드용 사무실 사진 5장 |
| `assets/img/parallax-ansan.jpg` | 패럴랙스 배너 배경 |
| `assets/usb-consult.css` | 모노톤 상담 위젯 스타일 (라이브 드롭인 CSS 이식) |
| `assets/usb-consult.js` | 상담 위젯 스크립트 (기존 웹훅 호환 + 양쪽 동시 알림 슬롯 + `ref_source`·`ref_code` payload) |
| `assets/usb-ref.js` | 유입 구분: `?ref=bsl` 30일 쿠키(`usb_ref`) 저장·조회, 유입 전용 코드 매핑 |
| `assets/og-image.png` | OG/Twitter 공유 이미지 (1200×630) |
| `favicon.svg` | 파비콘 |
| `llms.txt` | AI 안내서 (가격 비공개 · 뉴오피스캐슬 · 공식 블로그 `recon43ch`) |
| `robots.txt` | **미리보기용** `Disallow: /` + 실전용 규칙 주석 블록 |
| `robots.production.txt` | **실전용** robots.txt (AI 봇 6종 명시 허용 + Sitemap) — 실주소 전환 시 교체 |
| `sitemap.xml` | 실주소 `https://urban-sb.co.kr/` 기준 |
| `README.md` | 이 문서 |

## 로컬 미리보기

```bash
cd work/urban-sb-static-2026-12-30
python3 -m http.server 8000
# 브라우저에서 http://localhost:8000/  ·  유입 테스트는 http://localhost:8000/?ref=bsl
```

## 배포 (무료)

### Cloudflare Pages
1. Cloudflare 대시보드 → **Workers & Pages → Create → Pages → Upload assets** 에 이 폴더 전체를 끌어다 놓습니다(또는 Git 저장소 연결 시 빌드 없음·출력 폴더 `/`).
2. `*.pages.dev` 임시 주소에서 미리보기 검수 → 준비되면 **Custom domain**에 `urban-sb.co.kr`을 연결합니다.
3. 실주소 전환 전 아래 체크리스트를 먼저 적용합니다.

### GitHub Pages (대안)
저장소 루트에 이 폴더 내용을 올리고 Settings → Pages → Branch `main` / `/ (root)`.

## 실주소(`urban-sb.co.kr`) 전환 체크리스트

1. **`index.html`에서 미리보기 noindex 제거 (1줄)**
   - `index.html` `<head>`의 `[미리보기 전용 · 실주소 전환 시 삭제할 1줄]` 주석 블록과 바로 아래
     `<meta name="robots" content="noindex, nofollow">` **한 줄만 삭제**합니다. (다른 곳은 수정하지 않습니다.)
2. **`robots.txt` 교체**
   - `robots.production.txt` 내용으로 `robots.txt`를 통째로 교체합니다. (AI 봇 6종 명시 허용 + `Sitemap: https://urban-sb.co.kr/sitemap.xml`)
3. **도메인 연결**
   - 도메인 관리처에서 네임서버를 Cloudflare로 변경(또는 GitHub Pages용 레코드 설정). 자동 SSL은 호스팅이 제공합니다.
   - 기존 카페24 호스팅(`nayaoooo`)은 **자동연장 꺼짐을 재확인한 뒤** 만료(2027-01-17) 처리합니다 — 이 패키지 작업 범위 밖입니다.
4. **실주소 검수**
   - 문의 폼을 실제로 1건 접수해 `recon43ch@naver.com`으로 메일이 도착하는지 확인합니다(미리보기 단계에서는 테스트 발송 금지).
   - `builder-studio-lab/geo-check.html`로 `https://urban-sb.co.kr/`를 진단해 **6/6**을 확인합니다.
5. (선택) `sitemap.xml`을 Google Search Console·네이버 서치어드바이저에 제출합니다.

## 유입 구분 3중 장치

### 1) `?ref=bsl` 30일 쿠키 저장·조회 (`assets/usb-ref.js`)
- `https://urban-sb.co.kr/?ref=bsl` 로 들어오면 쿠키 `usb_ref=bsl` 을 저장합니다.
  - `path=/; Max-Age=2592000; SameSite=Lax` (30일)
- 주소에 `ref`가 없어도 쿠키가 남아 있으면 재방문·다른 페이지 이동 뒤에도 유지됩니다.
- `ref` 값은 소문자·숫자·`_`·`-`만 허용하고 24자로 자릅니다.

### 2) 양쪽 동시 알림 구조 (`assets/usb-consult.js`)
- `URBAN_SB_WEBHOOK_URL` : **기존 운영 웹훅 그대로 유지** (수신 `recon43ch@naver.com`). 지금 접수되는 곳입니다.
- `URBAN_SB_SHEET_WEBHOOK_URL` : **추후 시트 `/exec` 연동 슬롯** — 기본값은 빈 문자열이라 전송하지 않습니다.
  - 새 구글 시트 /exec 주소를 이 한 줄에 넣으면, 같은 payload를 **기존 웹훅 + 새 시트 두 곳에 동시에** 전송합니다.
  - 코드·README 어디에도 내부 비율·조건은 적지 않습니다.

### 3) 유입 전용 코드 구조 (payload의 `ref_source` · `ref_code`)
| `?ref=` 값 | `ref_source` | `ref_code` |
|---|---|---|
| `bsl` | `bsl` | `USB-BSL` |
| 그 외 값 | 정규화한 값 | `USB-<대문자>` |

- 새 유입 경로는 `assets/usb-ref.js`의 `REF_CODES`에 한 줄만 추가하면 됩니다. 예) `blog: 'USB-BLOG'`
- 유입이 없으면 `ref_source`·`ref_code` 모두 빈 문자열 `""`로 전송됩니다.

### 상담 폼 payload 필드

| 구분 | 필드 |
|---|---|
| 새 Code.gs(사장님 시트) 키 | `topic` · `name` · `contact` · `method` · `message` · `consent` · `source` · `submittedAt` |
| 유입 구분 | `ref_source` · `ref_code` |
| 기존 웹훅(`urban-sb-inquiry-webhook`) 호환 키 | `site` · `type` · `phone` · `email` · `room` · `created_at` · `message` |

전송 방식은 기존 드롭인과 같은 `POST`, `Content-Type: text/plain;charset=utf-8`, `mode: 'no-cors'` 입니다.

## AEO·GEO 구성

- **시맨틱 HTML**: `header` · `nav` · `main` · `section` · `article` · `footer`, `h1` 1개(`#site-logo`), 섹션별 `aria-labelledby`.
- **내부 링크**: 헤더 메뉴 7개(`#top` `#usb` `#office-view` `#service` `#use-guide` `#customer` + LOGIN 안내 모달) · 본문 CTA · 푸터 `#links` `#location`.
- **canonical**: `https://urban-sb.co.kr/`
- **JSON-LD 2종**
  - `LocalBusiness`: 상호·주소·전화·이용시간·`serviceType`·`hasOfferCatalog`(서비스 8종, 가격 필드 없음)·`sameAs`(공식 블로그)
  - `FAQPage`: 확정 FAQ 1~4 (질문·답 4쌍, 금액 표기 없음)
- **`llms.txt`**: `# 제목` · `> 한 줄 소개` · `## 7개 섹션`
- **`robots.txt`**: 미리보기 `Disallow: /` ↔ 실전용(`robots.production.txt`) AI 봇 6종 명시 허용
- **`sitemap.xml`**: 실주소 기준

### `geo-check` 6항목 결과 (builder-studio-lab `geo-check.html` 엔진, 2026-12-30 v2)

| 항목 | 미리보기 상태 | 실전 모드 가정 (`noindex` 제거 + `robots.production.txt`) |
|---|---|---|
| ① AI가 읽을 본문 | ✅ | ✅ |
| ② 상호·업종·위치 | ✅ (어반에스비 안산점 · LocalBusiness · 경기도 안산시 상록구 양지편로 38 보은타운 6층) | ✅ |
| ③ 대표 가격/서비스 | ✅ (서비스 8개) | ✅ |
| ④ 자주 묻는 질문(FAQ) | ✅ (FAQPage 4쌍 + 본문 질문 4개) | ✅ |
| ⑤ AI 안내서(`llms.txt`) | ✅ | ✅ |
| ⑥ AI 검색 봇 허용(`robots.txt`) | ❌ (미리보기 `Disallow: /`로 6종 차단) | ✅ (AI 봇 6종 직접 허용) |
| **합계** | **5 / 6** (의도된 미리보기 차단) | **6 / 6** |

> 실측 수치는 검증 리포트 `work/urban-sb-v2-verify/geo_check_report.json` 참고.

## FAQ 1~4 출처

라이브 `urban-sb.co.kr`의 **자주하는질문 게시판(`/wp/?page_id=108`)에 등록된 4건**을 원문으로 삼아, 가격 숫자가 들어간 부분만 “유선·방문 상담 안내”로 바꿔 정리했습니다.

1. 입주 문의입니다. 비용이 어떻게 되나요?
2. 어떤 서비스가 제공되나요?
3. 사무실 위치가 어딘가요?
4. 쇼핑몰 업체만 입주할 수 있나요?

## 원본 자산 출처 (2026-12-30)

- 사무실 PC 백업 `C:\Users\pc\Documents\어반에스비_백업\nayaoooo-2026-12-14.tar.gz` 안의
  `www/wp/wp-content/themes/simplekey/` (테마 CSS·Nexa 폰트·텍스처 이미지) 와
  `www/wp/wp-content/uploads/` (로고·슬라이더 사진·사무실 사진) 를 읽기 전용으로 추출해 사용했습니다.
- 슬라이더 사진 6장 중 유리문 사진(`그림6-1.png`)은 유리문에 금액 표기가 찍혀 있어 **슬라이더에서 제외**했습니다. (금액 비공개 원칙)

## 주의 사항

- **비상주 좌석 현황 확인 전**에는 비상주 신청을 유도하는 문구를 넣지 않습니다. 현재 문구는 “비상주 사업자등록 상담(가능 여부와 조건은 상담 시 확인)”으로만 안내합니다.
- FAQ·`llms.txt`·JSON-LD의 FAQ 답변은 서로 같은 내용으로 유지합니다. 금액을 추가할 때는 공개 영역이 아닌 상담 채널로만 안내합니다.
- 미리보기 단계에서는 실제 폼 제출(테스트 메일 발송)을 하지 않습니다.
