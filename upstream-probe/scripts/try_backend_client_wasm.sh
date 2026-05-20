#!/usr/bin/env bash
set -u
set -o pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
UPSTREAM_DIR="${UPSTREAM_CODEX_DIR:-}"
LOG_FILE="$ROOT_DIR/docs/evidence/build-errors/backend-client-wasm.txt"
RUST_IMAGE="${RUST_IMAGE:-rust:1.91.1-bookworm}"

if [[ -z "$UPSTREAM_DIR" ]]; then
  if [[ -d "$ROOT_DIR/../codex/codex-rs" ]]; then
    UPSTREAM_DIR="$ROOT_DIR/../codex"
  elif [[ -d "/tmp/openai-codex-probe/codex-rs" ]]; then
    UPSTREAM_DIR="/tmp/openai-codex-probe"
  else
    UPSTREAM_DIR="$ROOT_DIR/../codex"
  fi
fi

mkdir -p "$(dirname "$LOG_FILE")"

{
  echo "# backend-client wasm32-unknown-unknown probe"
  echo "date: $(date -u +%Y-%m-%dT%H:%M:%SZ)"
  echo "upstream: $UPSTREAM_DIR"
  if [[ -d "$UPSTREAM_DIR/.git" ]]; then
    echo "upstream_commit: $(git -C "$UPSTREAM_DIR" rev-parse HEAD 2>/dev/null || true)"
  fi
  echo "command: cargo build -p codex-backend-client --target wasm32-unknown-unknown"
  echo
} >"$LOG_FILE"

if [[ ! -f "$UPSTREAM_DIR/codex-rs/Cargo.toml" ]]; then
  echo "missing upstream checkout with codex-rs/Cargo.toml" >>"$LOG_FILE"
  exit 2
fi

if command -v cargo >/dev/null 2>&1; then
  (
    cd "$UPSTREAM_DIR/codex-rs"
    if command -v rustup >/dev/null 2>&1; then
      rustup target add wasm32-unknown-unknown
    fi
    cargo build -p codex-backend-client --target wasm32-unknown-unknown
  ) >>"$LOG_FILE" 2>&1
  exit $?
fi

if command -v docker >/dev/null 2>&1; then
  docker run --rm \
    -v "$UPSTREAM_DIR:/src" \
    -v /tmp/codex-cloud-wasm-probe-cargo-registry:/usr/local/cargo/registry \
    -v /tmp/codex-cloud-wasm-probe-cargo-git:/usr/local/cargo/git \
    -w /src/codex-rs \
    "$RUST_IMAGE" \
    bash -c 'export PATH=/usr/local/cargo/bin:$PATH; rustup target add wasm32-unknown-unknown && cargo build -p codex-backend-client --target wasm32-unknown-unknown' \
    >>"$LOG_FILE" 2>&1
  exit $?
fi

echo "neither cargo nor docker is available" >>"$LOG_FILE"
exit 127

