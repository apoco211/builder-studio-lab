#!/usr/bin/env python3
"""@worker — 이슈/댓글의 요청에 무료 AI로 답하고 이슈에 댓글을 남긴다.

워크플로(.github/workflows/ai-worker.yml)는 이 파일만 호출한다.
  · 이슈 본문/댓글 + 사이트 사실 정보 → free_ai.ask() 로 답변 생성
  · API 키가 없어도 마지막 단계(Pollinations 익명 무료)로 동작한다
  · DRY_RUN=1 이면 댓글을 달지 않고 답변만 출력한다(로컬 점검용)
"""

from __future__ import annotations

import json
import os
import sys
import urllib.request

sys.path.insert(0, os.path.dirname(__file__) or ".")
import free_ai  # noqa: E402

GUIDE = (
    "당신은 '빌더스튜디오랩' 홈페이지 저장소의 무료 AI 워커입니다. 한국어로 간결하고 실용적으로 답하세요.\n"
    "이 저장소는 index.html · assets/styles.css · assets/app.js · portfolio.json 으로 된 1페이지 정적 홈페이지입니다.\n"
    "없는 사실을 만들지 말고, 확실하지 않으면 '확인 필요'라고 적으세요.\n\n"
)

# 사이트의 사실 정보 — 모델이 가격·구성을 헷갈리지 않게 최소한만 넣는다.
FACTS = """[사이트 사실]
- 브랜드: 빌더스튜디오랩 (Builder Studio Lab) — 모바일 웹앱·MVP·업무 자동화 제작 스튜디오
- 핵심 약속: ①상담 후 맞춤 작업계획서 + 선 시연 ②서버 유지비 0원 구성(무료 호스팅 한도 기준)
  ③코드·권한 100% 이관(클린 ZIP 또는 저장소 세팅 대행) ④오픈 1+1 보조 미니앱(선착순 3팀)
- P1 3일 MVP: STANDARD 190,000원/3일/수정 2회 · DELUXE 290,000원/5일/3회 · PREMIUM 490,000원/7일/3회
- P2 맞춤 웹앱(로그인·DB·관리자): STANDARD 590,000원/10일/3회 · DELUXE 890,000원/14일/4회 · PREMIUM 1,290,000원/21일/5회
- P3 배포·오류수정: STANDARD 33,000원/1일 · DELUXE 66,000원/2일 · PREMIUM 99,000원/3일
- 진행 8단계: 접수 → 견적 → 작업계획서 → 선 시연 → 결제 → 제작 → 검수·수정 → 이관
- 금액은 모두 부가세 포함, 납기는 영업일 기준
"""

# 요청에 이 이름이 나오면 해당 파일 앞부분을 함께 보낸다. (이름 → (경로, 글자 수))
EXCERPTS = {
    "index.html": ("index.html", 9000),
    "styles.css": ("assets/styles.css", 5000),
    "app.js": ("assets/app.js", 4000),
    "portfolio.json": ("portfolio.json", 4000),
    "README": ("README.md", 4000),
}


def env(name: str, default: str = "") -> str:
    return (os.environ.get(name) or default).strip()


def repo_root() -> str:
    here = os.path.dirname(os.path.abspath(__file__))
    return os.path.dirname(os.path.dirname(here))


def excerpts(request: str) -> str:
    root = repo_root()
    picked = []
    for name, (rel, cap) in EXCERPTS.items():
        if name not in request or len(picked) >= 2:
            continue
        path = os.path.join(root, rel)
        if not os.path.exists(path):
            continue
        text = open(path, encoding="utf-8", errors="replace").read()
        picked.append(f"\n[파일 {rel} 앞부분]\n{text[:cap]}\n")
    return "".join(picked)


def post_comment(body: str) -> None:
    repo = os.environ["GITHUB_REPOSITORY"]
    number = env("ISSUE_NUMBER")
    req = urllib.request.Request(
        f"https://api.github.com/repos/{repo}/issues/{number}/comments",
        data=json.dumps({"body": body}).encode(),
        headers={
            "Accept": "application/vnd.github+json",
            "Authorization": f"Bearer {os.environ['GH_TOKEN']}",
            "Content-Type": "application/json",
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=30) as r:
        print("댓글 등록:", r.status)


def main() -> int:
    title = env("ISSUE_TITLE")
    body = env("ISSUE_BODY")
    asked = env("COMMENT_BODY")
    request = "\n".join(x for x in (title, body, asked) if x)

    prompt = GUIDE + FACTS + excerpts(request) + f"\n[요청]\n{title}\n{body[:3000]}\n{asked[:2000]}"

    answer, used, attempts = free_ai.ask(prompt, max_tokens=2000)
    print("제공자 시도:", free_ai.attempts_line(attempts))

    failed = answer is None
    if failed:
        answer = "무료 AI 워커 호출에 모두 실패했습니다: " + free_ai.attempts_line(attempts)
        used = "오류"

    text = f"🤖 **{used}**\n\n{answer}"
    if env("DRY_RUN") == "1":
        print(text)
    else:
        post_comment(text)
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
