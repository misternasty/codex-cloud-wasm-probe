# Local Bridge

## Purpose

The local bridge is the opt-in path for live experiments. It keeps auth in a local Node process and lets the browser demo remain a protocol/WASM client:

```text
browser demo -> WASM builds/parses JSON -> localhost bridge -> ChatGPT backend Codex Cloud routes
```

The bridge reads `auth.json` server-side and never sends access or refresh tokens to the browser.

## Run

```bash
node bridge/bridge-server.mjs
cd web-demo
npm run dev
```

Defaults:

- Bridge URL: `http://127.0.0.1:8787`
- Auth file: repo-root `auth.json`
- Backend base URL: `https://chatgpt.com/backend-api`

Overrides:

```bash
CODEX_AUTH_JSON=/path/to/auth.json node bridge/bridge-server.mjs
CODEX_CLOUD_TASKS_BASE_URL=https://chatgpt.com/backend-api node bridge/bridge-server.mjs
CODEX_BRIDGE_ENVIRONMENT=<environment-id-or-label> node bridge/bridge-server.mjs
```

## Endpoints

- `GET /api/bridge/status`: sanitized auth and bridge status.
- `GET /api/bridge/environments`: list available Codex Cloud environments.
- `POST /api/bridge/tasks`: create a task from either `{ requestBody }` or a minimal `{ prompt }` shape.
- `GET /api/bridge/tasks/{task_id}`: fetch task details.

## Auth Handling

The bridge follows the same basic header shape used by the official client:

- `Authorization: Bearer <access_token>`
- `ChatGPT-Account-ID: <account id>` when present
- `X-OpenAI-Fedramp: true` when present in token claims

If the access token is near expiry, or an upstream request returns `401`, the bridge refreshes using the saved refresh token and writes the rotated tokens back to `auth.json`.

## Live Test Result

On 2026-05-19, the bridge used the user-provided device-code `auth.json` to:

- load bridge status successfully,
- list three Codex Cloud environments,
- create task `task_e_6a0d0510eb24832c8bd436cb939dc731`,
- fetch task details through the bridge,
- observe completion with assistant response: `bridge connectivity test completed.`

Task URL:

```text
https://chatgpt.com/codex/tasks/task_e_6a0d0510eb24832c8bd436cb939dc731
```

