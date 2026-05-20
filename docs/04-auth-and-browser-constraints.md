# Auth And Browser Constraints

## Already Demonstrated

- The upstream Codex source contains cloud task routes and task operations.
- The portable request/response subset can be built for `wasm32-unknown-unknown`.
- A browser demo can consume the WASM module and parse local fixtures.
- A local bridge can own auth and delegate a live test task.
- Browser-origin refresh against `https://auth.openai.com/oauth/token` can succeed and return rotated tokens.
- A Chromium MV3 extension service worker with host permissions can call the tested WHAM task routes from an allowed app-origin external message flow.
- The extension prototype can own session-scoped auth, create a demo Codex task, persist a task watch, extract a manifest from a completed task diff, and upload it to a localhost demo receiver.

## Not Demonstrated

- A documented, supported third-party browser auth flow into Codex Cloud.
- A stable public API contract for direct app-origin task creation.
- Permission to call hosted Codex web or ChatGPT backend task routes from arbitrary third-party browser origins.
- A production-ready revision workflow through the extension. The current completed workflow is a synthetic demo manifest, not the real chapter-revision skill path.

## Demonstrated Blocker

The browser direct transport spike in `docs/07-browser-direct-transport-spike.md` attempted direct fetches from `http://127.0.0.1:5173` to ChatGPT backend WHAM task routes using bearer/account headers. All tested task routes failed CORS preflight with status 400. JavaScript observed `TypeError: Load failed`, so the response was not CORS-visible.

The extension transport spike in `docs/08-extension-transport-spike.md` then moved the same task-route calls into a Chromium extension service worker. With `https://chatgpt.com/*` host permissions, the service worker successfully listed environments, created a task, and fetched task details. This proves the extension can bypass the page CORS blocker for the tested route shape, while leaving the platform/API-support question unresolved.

The auth-vault/task-watcher spike in `docs/09-extension-auth-vault-task-watcher.md` completed a synthetic demo upload path through the extension. This proves the local extension architecture can carry the app-to-Codex-to-app result loop when the selected Codex environment is valid.

## Technical Constraints

- Browser WASM cannot use native keyring, filesystem-backed auth stores, native custom CA/root setup, or raw socket networking.
- Browser HTTP must obey CORS, cookie partitioning, SameSite policy, credential mode, and origin restrictions.
- `wasm32-unknown-unknown` has no native Tokio socket layer; direct upstream builds currently pull one in.

## Auth/Policy Constraints

The open-source client confirms routes exist. It does not turn those routes into a public integration API. A real browser-side product needs one of these:

- A documented OpenAI Codex Cloud API with browser-appropriate auth.
- An official OAuth or token delegation flow for third-party apps.
- A first-party hosted surface that intentionally exposes cloud task delegation.
- A local or server bridge that owns supported auth outside the browser.

## Conservative Conclusion

This repo demonstrates protocol portability, a working local bridge, a working Chromium extension transport proof, and a synthetic extension-managed task watch/upload loop. Pure page-origin cloud task calls remain blocked for the tested hosted routes by CORS. The extension path is technically viable as a local, user-installed bridge, but it still depends on undocumented hosted ChatGPT backend routes until OpenAI documents and enables a supported integration path.
