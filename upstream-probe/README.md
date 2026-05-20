# Upstream WASM Build Probes

These scripts try the naive route first: compile the relevant upstream Codex crates directly for
`wasm32-unknown-unknown` and save the compiler output under `docs/evidence/build-errors/`.

Set `UPSTREAM_CODEX_DIR` to an `openai/codex` checkout, or place one at `../codex`. The scripts also
recognize `/tmp/openai-codex-probe`, which is the disposable checkout used while creating this repo.

When a local Rust toolchain is unavailable, the scripts fall back to Docker if `docker` is installed.

