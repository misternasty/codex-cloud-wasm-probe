# codex-cloud-wasm-probe

Experimental probe for answering one narrow question:

Can the official Codex Cloud task client logic be compiled or re-expressed for browser/WASM use, and what blocks a browser-native cloud task delegator?

## Result

The upstream `openai/codex` task client is useful as a protocol map, but the direct WASM build path fails because the client crates pull in native runtime/auth dependencies. The browser-safe artifact in this repo is therefore a small extracted protocol layer:

- `crates/codex-cloud-protocol`: pure Rust path, request-shape, response, and rate-limit helpers.
- `crates/codex-cloud-wasm`: `wasm-bindgen` exports for browser use.
- `web-demo`: Vite demo that loads local fixtures and calls the WASM helpers. It performs no network or auth calls.

## Quick Start

```bash
cargo test -p codex-cloud-protocol
cargo build -p codex-cloud-protocol --target wasm32-unknown-unknown
cargo build -p codex-cloud-wasm --target wasm32-unknown-unknown
wasm-pack build crates/codex-cloud-wasm --target web
cd web-demo
npm install
npm run dev
```

If `wasm-pack` is not installed, `web-demo/scripts/build-wasm.mjs` falls back to Docker when available.

## Optional Local Bridge

For explicitly opted-in live tests, run the local bridge in a separate terminal:

```bash
node bridge/bridge-server.mjs
```

The bridge reads repo-root `auth.json` server-side, adds supported ChatGPT bearer/account headers, and exposes localhost endpoints consumed by the demo. See `docs/06-local-bridge.md`.

## Evidence

- Upstream build logs: `docs/evidence/build-errors/`
- Upstream source map: `docs/01-upstream-source-map.md`
- Direct build probe analysis: `docs/02-direct-wasm-build-probe.md`
- Auth/platform memo: `docs/04-auth-and-browser-constraints.md`
- Final findings: `docs/05-findings-and-next-steps.md`
- Local bridge: `docs/06-local-bridge.md`
- Browser direct transport spike: `docs/07-browser-direct-transport-spike.md`
- Extension transport spike: `docs/08-extension-transport-spike.md`
- Extension auth vault and task watcher: `docs/09-extension-auth-vault-task-watcher.md`

## Non-Goals

This repo does not implement login, token handling, browser auth workarounds, or live calls to undocumented Codex Cloud endpoints. It is a feasibility probe, not a production SDK.
