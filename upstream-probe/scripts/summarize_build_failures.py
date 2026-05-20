#!/usr/bin/env python3
from __future__ import annotations

from pathlib import Path


ROOT = Path(__file__).resolve().parents[2]
LOGS = [
    ROOT / "docs/evidence/build-errors/backend-client-wasm.txt",
    ROOT / "docs/evidence/build-errors/chatgpt-client-wasm.txt",
]


def first_error(lines: list[str]) -> str:
    for idx, line in enumerate(lines):
        if line.startswith("error[") or line.startswith("error:"):
            return "".join(lines[idx : idx + 18]).rstrip()
    return "No compiler error found."


def main() -> int:
    for log in LOGS:
        print(f"## {log.name}")
        if not log.exists():
            print("Log is missing.\n")
            continue
        lines = log.read_text(encoding="utf-8", errors="replace").splitlines(keepends=True)
        print(first_error(lines))
        print()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

