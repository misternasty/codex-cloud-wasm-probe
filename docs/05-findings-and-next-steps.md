# Findings And Next Steps

## Executive Summary

The guiding hypothesis held up. The upstream `backend-client` source is a good protocol map, but a browser-safe client should be a small extracted protocol layer, not a direct WASM build of the native Codex client stack.

The direct upstream probes fail because native runtime/auth/client dependencies are pulled into `wasm32-unknown-unknown`. The extracted crates in this repo build for WASM, and the Vite demo successfully loads the generated WASM package and parses local fixtures without network or auth.

An optional local bridge was later added for explicitly opted-in live tests. It keeps auth on localhost and lets the browser continue using the WASM protocol layer for request construction and response parsing.

A browser direct transport spike was then run from `http://127.0.0.1:5173`. The auth refresh endpoint succeeded from browser JS, but direct ChatGPT backend WHAM task calls failed CORS preflight with status 400. That blocks the pure-browser target path for the tested routes.

A Chromium extension transport spike was then run from the same app origin using external extension messaging. The MV3 service worker successfully called the WHAM environment, create-task, and task-detail routes with bearer/account headers. The created task itself failed with `git_not_found` in the selected Codex environment, but the extension-origin transport was accepted and task polling worked.

The extension was then extended into an AuthVault plus task watcher. A live synthetic demo run created a Codex task, watched it to `completed`, extracted `manifest.final.json` from the returned diff, and uploaded it to a localhost demo receiver.

## What Compiled

- `cargo test -p codex-cloud-protocol`: passed in Docker.
- `cargo build -p codex-cloud-protocol --target wasm32-unknown-unknown`: passed in Docker.
- `cargo build -p codex-cloud-wasm --target wasm32-unknown-unknown`: passed in Docker.
- `wasm-pack build crates/codex-cloud-wasm --target web`: passed in Docker.
- `cd web-demo && npm install && npm run build`: passed; the build helper used Docker for `wasm-pack`.

## What Failed

- `cargo build -p codex-backend-client --target wasm32-unknown-unknown`: failed in `mio` native networking.
- `cargo build -p codex-chatgpt --target wasm32-unknown-unknown`: failed in the same class.

Failure classes:

- Native Tokio/mio networking in a browser target.
- No upstream feature boundary for protocol-only task code.
- Auth manager and local credential storage coupling.
- Native HTTP setup assumptions: custom CA/native roots, cookie store, user-agent/account routing, and bearer/auth provider conversion.
- Pure page JavaScript transport to `chatgpt.com/backend-api/wham/...`: failed CORS preflight.
- Extension-created task execution in the selected environment: task reached `failed` with `git_not_found`; this is separate from transport acceptance.
- One environment rejected task creation with HTTP 403, and one default environment accepted creation but failed at runtime with `git_not_found`. Environment selection is now a first-class setup requirement.

## Recommended Product Direction

For pure browser-page delegation, choose **A. Pause until OpenAI exposes/documented Cloud task API**.

Practical fallback:

- Use official GitHub/IDE/Cloud delegation surfaces where possible.
- If experimentation must continue, use the extension bridge in `docs/08-extension-transport-spike.md` as the productized local bridge candidate, with the Node bridge in `docs/06-local-bridge.md` as the reference implementation.
- Do not pursue a pure browser transport against `chatgpt.com/backend-api/wham/...` unless CORS behavior changes or OpenAI publishes a supported app-origin API.
- Keep undocumented browser delegation as internal research only.
- Next engineering step: replace the synthetic manifest task with the real chapter-revision workflows once the target Cloud environment is stable and repo-backed.

## If OpenAI Publishes A Codex Cloud API

This repo could become the browser-side foundation by adding:

- Documented auth input types.
- Stable typed request/response models.
- Versioned endpoint configuration.
- JS `fetch` transport helpers that use documented CORS and credential rules.
- Compatibility tests against official fixtures or a published OpenAPI schema.
