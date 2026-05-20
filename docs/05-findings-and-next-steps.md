# Findings And Next Steps

## Executive Summary

The guiding hypothesis held up. The upstream `backend-client` source is a good protocol map, but a browser-safe client should be a small extracted protocol layer, not a direct WASM build of the native Codex client stack.

The direct upstream probes fail because native runtime/auth/client dependencies are pulled into `wasm32-unknown-unknown`. The extracted crates in this repo build for WASM, and the Vite demo successfully loads the generated WASM package and parses local fixtures without network or auth.

An optional local bridge was later added for explicitly opted-in live tests. It keeps auth on localhost and lets the browser continue using the WASM protocol layer for request construction and response parsing.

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

## Recommended Product Direction

Choose **A. Pause until OpenAI exposes/documented Cloud task API** for direct browser-to-Codex-Cloud delegation.

Practical fallback:

- Use official GitHub/IDE/Cloud delegation surfaces where possible.
- If experimentation must continue, use the local bridge in `docs/06-local-bridge.md` or a server bridge that owns supported auth and treats this repo's protocol layer as browser-side request/response glue.
- Keep undocumented browser delegation as internal research only.

## If OpenAI Publishes A Codex Cloud API

This repo could become the browser-side foundation by adding:

- Documented auth input types.
- Stable typed request/response models.
- Versioned endpoint configuration.
- JS `fetch` transport helpers that use documented CORS and credential rules.
- Compatibility tests against official fixtures or a published OpenAPI schema.
