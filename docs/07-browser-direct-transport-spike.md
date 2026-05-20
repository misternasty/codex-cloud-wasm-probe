# Browser Direct Transport Spike

## Purpose

Test the target path directly from the app origin:

```text
browser script module -> hosted ChatGPT/Codex backend routes
```

The spike runs in a real browser page at `http://127.0.0.1:5173` and injects the current `auth.json` token values into page memory. Evidence files redact bearer tokens and refresh tokens.

## Command

```bash
cd web-demo
CODEX_BROWSER_SPIKE_ENVIRONMENT=<environment-id> \
CODEX_BROWSER_SPIKE_TASK_ID=<existing-task-id> \
npm run spike:browser-direct:live
```

This attempts:

- `GET https://chatgpt.com/backend-api/wham/environments`
- `POST https://chatgpt.com/backend-api/wham/tasks`
- `GET https://chatgpt.com/backend-api/wham/tasks/{task_id}`
- `POST https://auth.openai.com/oauth/token`

The task calls use:

- `Authorization: Bearer <access_token>`
- `ChatGPT-Account-ID: <account id>`
- `X-OpenAI-Fedramp: true` when applicable

The refresh call uses the official refresh-token JSON body and persists returned rotated tokens back to `auth.json` when successful.

## Result

Generated evidence:

- `docs/evidence/browser-direct/browser-direct-transport-spike.json`
- `docs/evidence/browser-direct/browser-direct-transport-spike.md`

Observed from browser WebKit at `http://127.0.0.1:5173`:

| Request | Result |
| --- | --- |
| `GET /wham/environments` | Failed in browser, `TypeError: Load failed`; preflight response status 400 |
| `POST /wham/tasks` | Failed in browser, `TypeError: Load failed`; preflight response status 400 |
| `GET /wham/tasks/{task_id}` | Failed in browser, `TypeError: Load failed`; preflight response status 400 |
| `POST /oauth/token` | Succeeded, CORS-visible `200`, token response returned |

## Interpretation

Direct browser refresh works for the auth service. Direct browser task calls to `chatgpt.com/backend-api/wham/...` do not work from this app origin because CORS preflight fails before JavaScript can read a response.

This blocks a pure browser-native Codex Cloud delegator for the tested hosted routes. The viable live paths remain:

- local bridge,
- browser extension/content-script bridge,
- hosted proxy or server bridge,
- official documented browser-compatible Codex Cloud API if OpenAI later exposes one.

