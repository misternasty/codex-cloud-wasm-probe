# Direct WASM Build Probe

## Commands Attempted

```bash
upstream-probe/scripts/try_backend_client_wasm.sh
upstream-probe/scripts/try_chatgpt_client_wasm.sh
```

The scripts compile the upstream checkout at `64ead6a83a6ed348229bc98a9b5d8b0c550d8305` with:

```bash
cargo build -p codex-backend-client --target wasm32-unknown-unknown
cargo build -p codex-chatgpt --target wasm32-unknown-unknown
```

Logs are checked in under `docs/evidence/build-errors/`.

## First Meaningful Failure

Both probes fail in `mio`:

```text
error: This wasm target is unsupported by mio. If using Tokio, disable the net feature.
```

The logs then show unresolved native event, TCP, UDP, and selector types. This means the naive build is pulling a native Tokio networking stack into `wasm32-unknown-unknown`.

## Failure Classification

- Compile-time WASM incompatibility: native `mio` networking is enabled.
- Missing feature isolation: upstream task crates do not expose a browser/protocol-only feature set.
- Native auth/storage coupling: `backend-client` depends on `codex-login`, `codex-model-provider`, `codex-client`, and `codex-api`; `codex-login` pulls local auth storage and keyring-aware code.
- Runtime assumptions: account headers, bearer/auth provider resolution, Cloudflare cookie store setup, custom CA/native-root setup, and local config are native client assumptions.

## What Looks Fixable

Some failures could be moved later by cfg-gating:

- Avoiding Tokio net features on wasm.
- Splitting protocol types from HTTP transport.
- Removing custom CA/native-root and cookie-store setup from a browser build.

Those changes would be broad upstream feature work, not a small consumer-side compile flag.

## Architectural Blockers

The important blocker is not just one crate. The task methods are embedded in a client type that owns HTTP, auth, account routing, local login state, and native request setup. A browser artifact needs a smaller boundary that excludes those concerns.

## Reqwest Note

Do not over-blame `reqwest`. The `reqwest` WASM build exists and switches to the browser/WASM implementation for `wasm32`; its docs also note that native-oriented features such as TLS, cookies, blocking APIs, and some builder methods are disabled for WASM ([docs.rs](https://docs.rs/reqwest/latest/wasm32-unknown-unknown/reqwest/)). The direct Codex probes fail earlier because higher-level Codex crates pull native Tokio/auth/client architecture into the build.

