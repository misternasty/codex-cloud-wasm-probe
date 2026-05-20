# Auth And Browser Constraints

## Already Demonstrated

- The upstream Codex source contains cloud task routes and task operations.
- The portable request/response subset can be built for `wasm32-unknown-unknown`.
- A browser demo can consume the WASM module and parse local fixtures.

## Not Demonstrated

- A documented, supported third-party browser auth flow into Codex Cloud.
- A stable public API contract for direct app-origin task creation.
- Permission to call hosted Codex web or ChatGPT backend routes from arbitrary third-party browser origins.
- CORS behavior, credential mode behavior, or CSRF/session requirements for real hosted endpoints.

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

This repo demonstrates protocol portability, not product readiness. Browser-side cloud calls should be treated as blocked by auth/platform policy until OpenAI documents a supported integration path.

