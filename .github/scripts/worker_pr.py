#!/usr/bin/env python3
"""@worker-pr — 무료 AI가 이슈 내용대로 홈페이지 파일을 고쳐 PR을 만든다.

원칙
  · main 에는 직접 커밋하지 않는다. `worker-pr/issue-<번호>` 브랜치 + PR 만 만든다.
  · 고칠 수 있는 파일을 정해 둔다 (ALLOWED). 그 밖의 경로는 거부한다.
  · AI는 "old_text → new_text" 치환만 하게 한다. 파일 전체를 다시 쓰게 하면 출력이 잘린다.
  · 적용 뒤 문법 검사(JSON·JS·HTML·CSS)를 통과해야 커밋한다.
  · 실패하면 이슈에 이유를 댓글로 남기고, 브랜치는 만들지 않는다.
"""

from __future__ import annotations

import json
import os
import re
import subprocess
import sys
import urllib.request

sys.path.insert(0, os.path.join(os.path.dirname(__file__)))
import free_ai  # noqa: E402

ROOT = os.getcwd()
ALLOWED = {
    "index.html": 26000,
    "assets/styles.css": 30000,
    "assets/app.js": 12000,
    "portfolio.json": 8000,
    "README.md": 12000,
}
MAX_EDITS = 8
MAX_OLD = 4000
MAX_NEW = 6000

PROMPT_HEAD = """당신은 '빌더스튜디오랩' 1페이지 홈페이지(index.html + assets/styles.css + assets/app.js + portfolio.json)를 고치는 워커입니다.

[지켜야 할 선]
- 직업·근무 형태·개인 일정 등 개인정보를 새로 쓰지 않습니다.
- 실제로 하지 않은 작업을 포트폴리오로 만들지 않습니다.
- 확실하지 않은 것을 사실처럼 쓰지 않습니다.
- 기존 디자인·구조를 깨지 않고, 요청된 부분만 최소한으로 고칩니다.

[출력 형식 — 반드시 이 JSON 하나만 출력]
{"summary": "무엇을 바꿨는지 한 줄", "edits": [{"path": "index.html", "old_text": "원본에서 그대로 복사한 문자열", "new_text": "바꾼 문자열"}]}

규칙:
- path 는 다음 중 하나만: index.html, assets/styles.css, assets/app.js, portfolio.json, README.md
- old_text 는 원본에 정확히 한 번만 나오는 문자열이어야 합니다. 줄바꿈·들여쓰기까지 그대로 복사하세요.
- 치환은 최대 {max_edits}개, old_text 는 {max_old}자 이내로 짧게 잡으세요.
- 바꿀 것이 없으면 edits 를 빈 배열로 두고 summary 에 이유를 적으세요.
- JSON 바깥에 설명 문장을 쓰지 마세요.
"""


# ── 도우미 ────────────────────────────────────────────────────────────────
def env(name: str, default: str = "") -> str:
    return (os.environ.get(name) or default).strip()


def comment(body: str) -> None:
    repo = os.environ["GITHUB_REPOSITORY"]
    number = env("ISSUE_NUMBER")
    if not number:
        print("ISSUE_NUMBER 없음 — 댓글 생략")
        return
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


def git(*args: str) -> str:
    return subprocess.run(
        ["git", *args], cwd=ROOT, check=True, capture_output=True, text=True
    ).stdout.strip()


def load_files() -> dict[str, str]:
    files = {}
    for path, cap in ALLOWED.items():
        full = os.path.join(ROOT, path)
        if not os.path.exists(full):
            continue
        text = open(full, encoding="utf-8").read()
        files[path] = text if len(text) <= cap else text[:cap] + "\n<!-- 이하 생략 -->"
    return files


def build_prompt(request: str, files: dict[str, str]) -> str:
    parts = [PROMPT_HEAD.format(max_edits=MAX_EDITS, max_old=MAX_OLD)]
    parts.append(f"\n[요청]\n{request[:4000]}\n")
    for path, text in files.items():
        parts.append(f"\n===== 파일: {path} =====\n{text}\n")
    return "\n".join(parts)


def extract_json(answer: str) -> dict:
    text = answer.strip()
    text = re.sub(r"^```(?:json)?\s*|\s*```$", "", text, flags=re.MULTILINE).strip()
    try:
        return json.loads(text)
    except Exception:
        start, end = text.find("{"), text.rfind("}")
        if start < 0 or end <= start:
            raise ValueError("AI 응답에서 JSON을 찾지 못했습니다.")
        return json.loads(text[start : end + 1])


def check_syntax(path: str, content: str) -> str | None:
    """문제가 있으면 이유 문자열, 없으면 None."""
    if path.endswith(".json"):
        try:
            json.loads(content)
        except Exception as e:
            return f"{path}: JSON 형식 오류 ({e})"
    if path.endswith(".js"):
        node = subprocess.run(["node", "--check", os.path.join(ROOT, path)],
                              capture_output=True, text=True)
        if node.returncode != 0 and "not found" not in (node.stderr or ""):
            return f"{path}: JS 문법 오류\n{(node.stderr or '')[:600]}"
    if path.endswith(".html"):
        if "<html" not in content or "</html>" not in content:
            return f"{path}: html 태그가 깨졌습니다."
    if path.endswith(".css"):
        if content.count("{") != content.count("}"):
            return f"{path}: CSS 중괄호 짝이 맞지 않습니다."
    return None


def apply_edits(edits: list[dict]) -> tuple[list[str], list[str]]:
    """(바뀐 파일 목록, 문제 목록) 을 돌려준다. 문제가 있으면 아무것도 저장하지 않는다."""
    if not edits:
        return [], ["AI가 바꿀 곳을 찾지 못했습니다."]
    if len(edits) > MAX_EDITS:
        return [], [f"수정 항목이 너무 많습니다({len(edits)}개, 최대 {MAX_EDITS}개)."]

    originals = {}
    changed = []
    problems = []

    for i, edit in enumerate(edits, 1):
        path = str(edit.get("path", "")).strip()
        if path.startswith("./"):
            path = path[2:]
        old = edit.get("old_text")
        new = edit.get("new_text")
        if path not in ALLOWED:
            problems.append(f"{i}번: 고칠 수 없는 파일입니다 → `{path}`")
            continue
        if not isinstance(old, str) or not isinstance(new, str) or not old:
            problems.append(f"{i}번: old_text/new_text 형식이 잘못됐습니다.")
            continue
        if len(old) > MAX_OLD or len(new) > MAX_NEW:
            problems.append(f"{i}번: 치환 범위가 너무 큽니다({len(old)}→{len(new)}자).")
            continue

        full = os.path.join(ROOT, path)
        content = originals.get(path) or open(full, encoding="utf-8").read()
        originals.setdefault(path, content)

        count = content.count(old)
        if count == 0:
            problems.append(f"{i}번: `{path}` 에서 old_text 를 찾지 못했습니다.")
            continue
        if count > 1:
            problems.append(f"{i}번: `{path}` 에서 old_text 가 {count}번 나옵니다(한 번만 나와야 합니다).")
            continue
        originals[path] = content.replace(old, new, 1)
        if path not in changed:
            changed.append(path)

    if problems:
        return [], problems

    for path, content in originals.items():
        err = check_syntax(path, content)
        if err:
            problems.append(err)
    if problems:
        return [], problems

    for path, content in originals.items():
        with open(os.path.join(ROOT, path), "w", encoding="utf-8") as f:
            f.write(content)
    return changed, []


# ── 본체 ──────────────────────────────────────────────────────────────────
def main() -> int:
    number = env("ISSUE_NUMBER") or "0"
    title = env("ISSUE_TITLE")
    body = env("ISSUE_BODY")
    asked = env("COMMENT_BODY")
    request = "\n\n".join(x for x in (title, body, asked) if x)

    if "@worker-pr" in request:
        request = request.replace("@worker-pr", "").strip()
    if not request:
        comment("무엇을 바꿀지 이슈에 적어 주세요. 예) `@worker-pr 히어로 문구를 더 짧게`")
        return 0

    files = load_files()
    prompt = build_prompt(request, files)
    answer, used, attempts = free_ai.ask(prompt, max_tokens=4000, temperature=0.1)
    print("제공자 시도:", free_ai.attempts_line(attempts))

    if not answer:
        comment("❌ 무료 AI 호출에 모두 실패했습니다: " + free_ai.attempts_line(attempts))
        return 1

    try:
        plan = extract_json(answer)
    except Exception as e:
        comment(f"❌ AI 응답을 해석하지 못했습니다 ({e}).\n\n```\n{answer[:1200]}\n```")
        return 1

    summary = str(plan.get("summary") or "").strip() or "요청 반영"
    changed, problems = apply_edits(plan.get("edits") or [])

    if problems:
        listed = "\n".join(f"- {p}" for p in problems)
        comment(
            f"❌ 자동 수정을 적용하지 못했습니다 ({used})\n\n{listed}\n\n"
            f"요청을 파일·문구 단위로 더 구체적으로 적어 주시면 다시 시도합니다.\n"
            f"<details><summary>AI 요약</summary>\n\n{summary}\n\n</details>"
        )
        return 1

    # 브랜치 → 커밋 → push
    branch = f"worker-pr/issue-{number}"
    try:
        git("config", "user.name", "free-ai-worker")
        git("config", "user.email", "actions@users.noreply.github.com")
        git("checkout", "-B", branch)
        git("add", *changed)
        git("commit", "-m", f"feat(worker): {summary[:60]}")
        git("push", "-f", "origin", branch)
    except subprocess.CalledProcessError as e:
        comment(f"❌ 브랜치 생성·push 실패\n\n```\n{(e.stderr or e.stdout or '')[:800]}\n```")
        return 1

    # PR 생성
    pr_body = (
        f"무료 AI 워커(`@worker-pr`)가 이슈 #{number} 요청으로 만든 변경입니다.\n\n"
        f"**요약**: {summary}\n\n"
        f"**바뀐 파일**: {', '.join(f'`{p}`' for p in changed)}\n\n"
        f"**사용 모델**: {used}\n\n"
        f"---\n확인하시고 문제가 없으면 병합해 주세요. 병합 전에는 사이트에 반영되지 않습니다."
    )
    try:
        pr_url = subprocess.run(
            ["gh", "pr", "create", "--head", branch, "--base", "main",
             "--title", f"[worker] {summary[:60]}", "--body", pr_body],
            cwd=ROOT, check=True, capture_output=True, text=True,
        ).stdout.strip()
    except subprocess.CalledProcessError as e:
        if "already exists" in (e.stderr or ""):
            pr_url = f"(이미 열린 PR이 있습니다: {branch})"
        else:
            comment(f"❌ PR 생성 실패\n\n```\n{(e.stderr or '')[:800]}\n```")
            return 1

    comment(
        f"✅ PR을 만들었습니다 ({used})\n\n- 요약: {summary}\n- 바뀐 파일: {', '.join(changed)}\n- PR: {pr_url}\n\n"
        f"병합은 대표가 직접 눌러 주세요. 병합되면 GitHub Pages에 자동 반영됩니다."
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
