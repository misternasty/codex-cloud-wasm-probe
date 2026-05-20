# Goals And Scope

## Objective

Determine how much of the official Codex Cloud task client can be compiled or re-expressed for browser/WASM use.

## Hypothesis

The official `backend-client` source is valuable as a protocol map, but a browser-safe artifact needs to be a small extracted protocol layer rather than a direct WASM build of the native Codex client stack.

## What This Repo Demonstrates

- Upstream Codex source exposes task paths and task operations.
- Direct upstream crate builds for `wasm32-unknown-unknown` fail in native runtime dependencies.
- A small protocol-only Rust crate builds natively and for WASM.
- Browser JavaScript can load the WASM package and parse local fixtures.

## What This Repo Avoids

- No production SDK.
- No login flows.
- No token or cookie storage.
- No browser security bypass.
- No live calls to undocumented Codex Cloud endpoints.
- No attempt to compile all of `codex-rs`.

