# 어반에스비 안산점 (`urban-sb.co.kr`) — 실전(운영) Cloudflare Pages 배포용 정적 패키지 (2026-12-30)

카페24 호스팅(`nayaoooo`, 만료 2027-01-17) 의존 없이 **Cloudflare Pages**에 이 폴더 내용을 그대로 올려 `urban-sb.co.kr` 실주소를 운영하기 위한 **실전용** 순수 정적 HTML 패키지입니다.
미리보기 패키지 `preview/urban-sb-static-2026-12-30/`와 외형·문구·에셋은 **바이트 단위로 동일**하고, 실전 전환에 필요한 색인 설정만 바꾼 사본입니다.

> **이 패키지는 미병합 OPEN PR의 실전 후보입니다.** DNS 전환·Cloudflare Pages 도메인 연결·카페24 해지는 이 패키지 작업 범위 밖이며, 병합 전에는 GitHub Pages에 게시되지 않습니다(검색 노출 0).
> 이 저장소 `main`에 병합되면 GitHub Pages의 `production/urban-sb-2026-12-30/` 경로로도 접근 가능해지므로, 검색 색인을 원하지 않는 시점에는 **병합하지 말고** Cloudflare Pages 업로드·DNS 전환 직전에만 병합하거나 전환 후 이 디렉터리를 정리하세요.

## 미리보기 패키지와 다른 점 (실전 전환분만)

| 항목 | 미리보기 (`preview/urban-sb-static-2026-12-30/`) | 실전 (`production/urban-sb-2026-12-30/`) |
|---|---|---|
| `index.html` robots meta | `noindex, nofollow` + 삭제 안내 주석 | **`index, follow` 1줄** (noindex·주석 제거) |
| `robots.txt` | `Disallow: /` + 실전 규칙 주석 | **`Allow: /` + AI 봇 7종 `Allow: /` + `Sitemap: https://urban-sb.co.kr/sitemap.xml`** |
| `robots.production.txt` | 있음(전환 시 교체용) | 없음(이미 `robots.txt`에 반영) |
| `_headers` | 없음 | Cloudflare Pages 보안 헤더 4종 (`nosniff`·`SAMEORIGIN`·`Referrer-Policy`·`Permissions-Policy`) |
| canonical · `og:url` · `og:image` · `twitter:image` | `https://urban-sb.co.kr/...` (동일) | `https://urban-sb.co.kr/...` (동일) |
| `sitemap.xml` · `llms.txt` | 실주소 기준 (동일) | 실주소 기준 (동일) |
| `assets/` 전체 · `favicon.svg` | — | **미리보기와 바이트 동일** |

## 파일 구성

| 파일 | 설명 |
|---|---|
| `index.html` | 홈페이지 1장 — 헤더(`#top`) → 사진 슬라이더(`#home`) → USB 소개(`#usb`) → Office view(`#office-view`) → 패럴랙스 배너 → Service(`#service`) → Use Guide(`#use-guide`) → Customer FAQ 1~4(`#customer`) → 공식 채널(`#links`) → 위치·연락처(`#location`) → 푸터 + LOGIN 안내 모달 + 빠른 상담 위젯 + JSON-LD 2종 |
| `assets/styles.css` | 원본 테마(SimpleKey) 외형 복원 스타일 (Nexa Free Bold/Light + Pretendard) |
| `assets/usb-page.js` | 슬라이더·스크롤 헤더·모바일 메뉴·Office view 필터·LOGIN 안내 모달 |
| `assets/usb-consult.css` · `assets/usb-consult.js` | 모노톤 빠른 상담 위젯 (기존 운영 웹훅 유지 + 빈 시트 `/exec` 슬롯 + `ref_source`·`ref_code` payload) |
| `assets/usb-ref.js` | 유입 구분: `?ref=bsl` 30일 쿠키(`usb_ref`) 저장·조회, 유입 전용 코드 매핑(`USB-BSL`) |
| `assets/fonts/` | Nexa Free Bold/Light 웹폰트 |
| `assets/img/` | USB 로고 · 텍스처 3종 · 사무실 사진 11장(금액 표기가 있던 유리문 사진 제외) · `logo.png` |
| `assets/og-image.png` | OG/Twitter 공유 이미지 (1200×630) |
| `favicon.svg` | 파비콘 |
| `llms.txt` | AI 안내서 (가격 비공개 · 뉴오피스캐슬 · 공식 블로그 `recon43ch`) |
| `robots.txt` | 실전용 — `User-agent: * Allow: /` + AI 봇 7종 허용 + Sitemap |
| `sitemap.xml` | `https://urban-sb.co.kr/` 기준 |
| `_headers` | Cloudflare Pages 보안 헤더 (GitHub Pages 등 다른 호스팅에서는 무시됨) |
| `README.md` | 이 문서 |

## 배포 절차 (Cloudflare Pages · 실제 전환 시점에만 수행)

1. **사전 확인**: 카페24 호스팅의 원본 백업이 사무실 PC에 있는지 확인하고, 카페24 자동연장 꺼짐을 재확인합니다(만료 2027-01-17). DNS 전환은 대표님 승인 뒤에만 진행합니다.
2. **업로드**: Cloudflare 대시보드 → **Workers & Pages → Create → Pages → Upload assets** → 이 폴더(`production/urban-sb-2026-12-30/`)의 **내용물 전체**(index.html이 루트에 오도록)를 올립니다. 빌드 명령 없음 · 출력 폴더 `/`.
   - 업로드 직후 발급되는 `*.pages.dev` 주소는 색인 허용 상태이므로, 전환 전에는 외부에 공유하지 않습니다. 내부 검수는 미리보기 패키지(`preview/...`)로 합니다.
3. **도메인 연결**: Pages 프로젝트 → **Custom domains** → `urban-sb.co.kr`(필요 시 `www` 포함) 추가 → 안내되는 DNS 레코드(또는 네임서버)를 도메인 관리처에서 설정합니다. SSL 인증서는 Cloudflare가 자동 발급합니다.
4. **실주소 검수**
   - `builder-studio-lab/geo-check.html`로 `https://urban-sb.co.kr/`를 진단해 **6/6**을 확인합니다.
   - 빠른 상담 위젯으로 **실제 문의 1건**을 접수해 대표님 메일(`recon43ch@naver.com`)으로 도착하는지와 접수 완료 문구를 확인합니다. (미리보기·로컬 검증에서는 실제 발송하지 않았습니다.)
   - `https://urban-sb.co.kr/?ref=bsl` 방문 후 개발자 도구에서 쿠키 `usb_ref=bsl`(만료 30일, `SameSite=Lax`, `path=/`)를 확인합니다.
   - `https://urban-sb.co.kr/robots.txt`에 `Allow: /`와 `Sitemap: https://urban-sb.co.kr/sitemap.xml`이 보이는지 확인합니다.
5. **검색 등록(선택)**: `https://urban-sb.co.kr/sitemap.xml`을 Google Search Console·네이버 서치어드바이저에 제출합니다.

## AEO·GEO 구성

- **시맨틱 HTML**: `header` · `nav` · `main` · `section` · `article` · `footer`, `h1` 1개, 섹션별 `aria-labelledby`.
- **JSON-LD 2종**
  - `LocalBusiness`: 상호·주소·전화·이용시간·`serviceType`·`hasOfferCatalog`(서비스 8종, 가격 필드 없음)·`sameAs`(공식 블로그 `https://blog.naver.com/recon43ch`)
  - `FAQPage`: 확정 FAQ 1~4 (질문·답 4쌍, 금액 표기 없음)
- **`llms.txt`**: `# 제목` · `> 한 줄 소개` · `##` 섹션 7개 (가격 비공개 · 뉴오피스캐슬 · 공식 블로그)
- **`robots.txt`**: `User-agent: * Allow: /` + AI 검색 봇 7종(`GPTBot`·`OAI-SearchBot`·`ChatGPT-User`·`PerplexityBot`·`ClaudeBot`·`anthropic-ai`·`Google-Extended`) `Allow: /` + Sitemap
- **`sitemap.xml`**: `https://urban-sb.co.kr/`
- **`canonical`**: `https://urban-sb.co.kr/`

### `geo-check` 6항목 결과 (builder-studio-lab `main` `geo-check.html` 엔진)

| 항목 | 미리보기 (`Disallow: /` · `noindex`) | 실전 패키지 (`Allow: /` · `index, follow`) |
|---|---|---|
| ① AI가 읽을 본문 | ✅ | ✅ |
| ② 상호·업종·위치 | ✅ | ✅ |
| ③ 대표 가격/서비스 | ✅ | ✅ |
| ④ 자주 묻는 질문(FAQ) | ✅ | ✅ |
| ⑤ AI 안내서(`llms.txt`) | ✅ | ✅ |
| ⑥ AI 검색 봇 허용(`robots.txt`) | ❌ (미리보기 `Disallow: /`로 차단) | ✅ (AI 봇 7종 직접 허용) |
| **합계** | **5 / 6** (의도된 미리보기 차단) | **6 / 6** |

> 실측 리포트: `work/urban-sb-prod-verify-2026-12-30/geo_check_report.json`

## 유입 구분 3중 장치

1. **`?ref=bsl` 30일 쿠키** (`assets/usb-ref.js`): `https://urban-sb.co.kr/?ref=bsl` → 쿠키 `usb_ref=bsl` (`path=/; Max-Age=2592000; SameSite=Lax`). 주소에 `ref`가 없어도 쿠키가 남아 있으면 재방문·이동 뒤에도 유지.
2. **양쪽 동시 알림 구조** (`assets/usb-consult.js`): `URBAN_SB_WEBHOOK_URL`(기존 운영 웹훅, 수신 `recon43ch@naver.com`) 유지 + `URBAN_SB_SHEET_WEBHOOK_URL`(추후 시트 `/exec` 슬롯, 기본 빈 값 = 미전송). 새 주소를 넣으면 같은 payload를 두 곳에 동시 전송.
3. **유입 전용 코드** (`payload.ref_source` · `payload.ref_code`): `?ref=bsl` → `bsl` / `USB-BSL`, 없으면 빈 문자열. 새 경로는 `assets/usb-ref.js`의 `REF_CODES`에 한 줄 추가.

## 금액 비공개 · 표기 원칙

- 본문·FAQ·`llms.txt`·JSON-LD·메타·주석 어디에도 금액 숫자를 적지 않습니다. 비용과 입주 조건은 **유선(031-364-8188)·방문 상담**으로 안내합니다.
- 금액 표기가 찍힌 유리문 사진은 패키지에 넣지 않았습니다.
- 비상주 좌석 현황 확인 전에는 비상주 신청을 유도하는 문구를 넣지 않습니다. 현재는 “비상주 사업자등록 상담(가능 여부와 조건은 상담 시 확인)”으로만 안내합니다.
- 내부 비율·조건 문구는 코드·README 어디에도 적지 않습니다.
- 운영사 상호는 화면·소스 어디에도 노출하지 않습니다.

## 보안 원칙 점검 (2026-12-30)

원칙 1~3(비밀값 백엔드 분리·얇은 공개 화면·PR diff 점검):
- API 키·인증 토큰·관리자 인증 정보·내부 지시문·진단 엔진·채점 로직 **0건**. 외부 스크립트는 Pretendard CDN 스타일시트 1개뿐.
- 공개 JS의 `script.google.com` 주소는 **기존 운영 상담 폼 웹훅 1개**뿐이며, 이는 라이브 드롭인에서도 쓰던 쓰기 전용 접수 엔드포인트입니다(읽기·관리 권한 없음). 새 시트 `/exec` 주소는 빈 슬롯으로 두어 미노출.
- 관리자 로그인 메뉴는 실제 인증이 아니라 “관리자 로그인 안내” 모달(안내 문구만)입니다.
원칙 4(사용기간·라이선스·기기 대수 게이트):
- 이 패키지는 **회원·로그인·설치·라이선스가 없는 공개 정적 홍보 홈페이지**라 게이트 적용 대상이 아닙니다(명시적 예외: 정적 홈페이지). 접수 폼은 비공개 Google Sheets/Apps Script로 전송됩니다.
- 향후 상담 관리·관리자 백엔드를 붙일 때는 비공개 백엔드(Apps Script `/exec` 또는 Cloudflare Worker)에 `expires_at`·`status`·`max_devices` 게이트를 적용하고, 공개 화면에는 비밀값을 두지 않습니다.

## 검증 결과 (2026-12-30 · `work/urban-sb-prod-verify-2026-12-30/`)

- **정적 검사 51/51 PASS** (`static_check_prod.py` · `static_check_report.json`): 실전 전환분 확인 · 미리보기 대비 변경 범위(변경 파일 `index.html`·`robots.txt`·`README.md`, 추가 `_headers`, 제거 `robots.production.txt`, 나머지 에셋 바이트 동일) · 금액 숫자·내부 비율·비상주 유도 문구·운영사 상호 각 0건 · FAQ 1~4 · 뉴오피스캐슬 · `recon43ch` · JSON-LD 2종 · 앵커·로컬 자산 전부 존재 · 유입 3중 장치 · 보안 위반 문자열 0건
- **`geo-check` 6신호 엔진** (`geo_check_prod.py` · `geo_check_report.json`): 미리보기 **5/6** · 실전 패키지 **6/6**
- **Playwright 실브라우저 검사 117/117 PASS** (`verify_browser_prod.py` · `browser_verify_report.json`): PC 1440×900 · 모바일 390×844 — 가로 넘침 0px(위젯 열림 포함) · 콘솔/페이지 오류 0건 · 로컬·CDN 자산 4xx/5xx 0건 · 이미지 10장 로딩 · `meta robots=index, follow` · `canonical=https://urban-sb.co.kr/` · `robots.txt` 200 · `?ref=bsl` 30.00일 쿠키(재방문 유지) · 위젯 payload(`ref_source=bsl`·`ref_code=USB-BSL`), 실제 웹훅 발송 0건(가로채 로컬 응답)

## 주의 사항

- **실제 문의 발송·DNS 전환·도메인 연결·카페24 해지는 하지 않았습니다.** 위 “배포 절차”는 전환 시점의 수동 체크리스트입니다.
- 이 디렉터리는 Cloudflare Pages에 그대로 올릴 수 있도록 `preview/`와 독립적으로 자체 완결 구성입니다. `preview/` 폴더는 건드리지 않았습니다.
