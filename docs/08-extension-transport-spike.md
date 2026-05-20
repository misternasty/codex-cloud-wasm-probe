# Extension Transport Spike

## Purpose

Test the productized bridge route:

```text
web-demo page -> external extension message -> MV3 service worker -> hosted ChatGPT/Codex backend routes
```

The spike is intentionally narrow. The page can send only typed RPC commands to the extension. The extension chooses the ChatGPT backend routes internally and never exposes raw tokens or arbitrary URL fetching.

## Extension

Prototype files:

- `extension/codex-cloud-revision-bridge/manifest.json`
- `extension/codex-cloud-revision-bridge/background.mjs`

The manifest grants host permissions for:

- `https://chatgpt.com/*`
- `https://auth.openai.com/*`

External messaging is limited to:

- manifest match pattern `http://127.0.0.1/*`
- service-worker sender validation for origin `http://127.0.0.1:5173`

For this test, `auth.json` is imported into `chrome.storage.session` through the Playwright harness. That keeps token material out of persistent extension storage and clears it with the browser session.

## Command

```bash
cd web-demo
npm run spike:extension
```

Useful overrides:

```bash
CODEX_EXTENSION_SPIKE_ENVIRONMENT=<environment-id-or-label> npm run spike:extension
CODEX_EXTENSION_SPIKE_TASK_ID=<existing-task-id> CODEX_EXTENSION_SPIKE_CREATE_TASK=0 npm run spike:extension
CODEX_EXTENSION_SPIKE_POLL_TIMEOUT_MS=30000 npm run spike:extension
```

## RPCs Tested

- `PING`
- `AUTH_IMPORT_JSON`
- `AUTH_STATUS`
- `ENVIRONMENTS_LIST`
- `TASK_CREATE_MINIMAL`
- `TASK_GET`

The live Codex requests performed by the extension worker are:

- `GET https://chatgpt.com/backend-api/wham/environments`
- `POST https://chatgpt.com/backend-api/wham/tasks`
- `GET https://chatgpt.com/backend-api/wham/tasks/{task_id}`

## Evidence

The script writes redacted evidence to:

- `docs/evidence/extension-transport/extension-transport-spike.json`
- `docs/evidence/extension-transport/extension-transport-spike.md`

Headers such as `Authorization`, cookies, and token-bearing values are redacted from captured network metadata.

## Latest Live Result

The live run on May 20, 2026 succeeded at the transport layer:

- external page messaging to the unpacked Chromium extension succeeded,
- `GET /wham/environments` returned HTTP 200,
- `POST /wham/tasks` returned HTTP 200 and created `task_e_6a0d245cadd4832cb15978569bf2795d`,
- repeated `GET /wham/tasks/{task_id}` calls returned HTTP 200.

The created task reached a terminal assistant state of `failed`. A follow-up task-detail inspection showed `error.code = "git_not_found"` and message `Repository could not be found` for the selected environment. That is a Codex task/environment failure, not a rejection of the extension-origin transport.

## Interpretation

This spike answers a different question from the browser-direct test. The browser-direct test proved normal page JavaScript is blocked by CORS for the task routes. This test checks whether a Chromium extension service worker with explicit host permissions can perform the same Codex task calls and whether the backend accepts that extension-origin request shape.

For the tested account and routes, the answer is yes: the extension service worker can perform the environment, create-task, and task-detail calls without the localhost Node bridge. Product risk remains because these are still hosted ChatGPT backend routes rather than a documented third-party Codex Cloud API.
