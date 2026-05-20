# Extension Auth Vault And Task Watcher

## Purpose

This prototype extends the MV3 transport spike into a structured local bridge:

```text
web-demo page
  -> external extension RPC
  -> AuthVault-owned Codex auth
  -> Codex Cloud task routes
  -> persistent task watcher
  -> manifest diff extraction
  -> demo manifest upload receiver
```

It remains a prototype against hosted ChatGPT backend routes, not a supported public Codex Cloud API.

## Auth Vault

Token-bearing auth is owned by the extension in `chrome.storage.session` under `codexAuthRaw`.

Implemented modules:

- `extension/codex-cloud-revision-bridge/auth/auth-vault.mjs`
- `extension/codex-cloud-revision-bridge/auth/auth-json-normalizer.mjs`
- `extension/codex-cloud-revision-bridge/auth/token-refresh.mjs`

The external web page can query sanitized status through `AUTH_STATUS`, but cannot retrieve raw tokens. `AUTH_IMPORT_JSON` is retained only for the dev/test build, gated by `version_name: "0.1.0-dev"`.

Product auth import is owned by the extension options page:

- `extension/codex-cloud-revision-bridge/options/options.html`
- `extension/codex-cloud-revision-bridge/options/options.mjs`

The options page supports:

- importing `auth.json` from a file picker,
- viewing sanitized auth status,
- forcing token refresh,
- clearing session auth,
- viewing current task watches.

## Codex Client

Raw backend calls live in:

- `extension/codex-cloud-revision-bridge/codex/codex-cloud-client.mjs`

It depends on `AuthVault`, constructs bearer/account headers internally, and retries once after a `401` by refreshing stored auth.

Supported calls:

- `listEnvironments()`
- `createTask(body)`
- `getTask(taskId)`

## Demo Revision Task

The new RPC:

```json
{
  "type": "REVISION_DEMO_TASK_CREATE",
  "environmentId": "...",
  "branch": "main"
}
```

creates a task that asks Codex Cloud to add:

```text
jobs/<jobId>/manifest.final.json
```

with a synthetic `demo-revision-manifest` JSON payload. The response returns:

```json
{
  "taskId": "...",
  "jobId": "...",
  "manifestPath": "jobs/.../manifest.final.json"
}
```

The previous live transport test failed at task runtime with `git_not_found` in the selected environment. That remains an environment/repo issue; this prototype now has the machinery needed to complete the pipeline when run against a valid Codex Cloud environment.

## Task Watcher

Watch records contain no auth secrets and are stored in `chrome.storage.local` under `codexTaskWatchRecords`.

Implemented modules:

- `extension/codex-cloud-revision-bridge/tasks/task-watcher.mjs`
- `extension/codex-cloud-revision-bridge/tasks/task-storage.mjs`
- `extension/codex-cloud-revision-bridge/tasks/task-status.mjs`

The watcher uses the alarm named:

```text
codex-task-watch-tick
```

and recreates it on install/startup and when a watch is started.

RPCs:

- `TASK_WATCH_START`
- `TASK_WATCH_STATUS`
- `TASK_WATCH_LIST`
- `TASK_WATCH_CANCEL`
- `TASK_WATCH_POLL_NOW` in the dev build for deterministic tests

Terminal failed states preserve backend error details such as `git_not_found`.

## Manifest Extraction And Upload

The extractor only handles the demo-safe case: a new JSON file added in a unified diff.

Implemented modules:

- `extension/codex-cloud-revision-bridge/revisions/manifest-diff-extractor.mjs`
- `extension/codex-cloud-revision-bridge/revisions/manifest-validator.mjs`
- `extension/codex-cloud-revision-bridge/upload/manifest-uploader.mjs`

Upload targets are deliberately constrained to:

```text
http://127.0.0.1:<port>/demo/revision-manifests
```

for this demo, avoiding arbitrary remote fetch behavior.

## Demo Upload Receiver

Run:

```bash
node web-demo/demo-manifest-receiver.mjs
```

Default endpoint:

```text
POST http://127.0.0.1:8788/demo/revision-manifests
```

Received manifests are written to:

```text
docs/evidence/extension-demo-upload/
```

## Commands

Unit tests:

```bash
cd web-demo
npm run test:extension
```

Live demo upload spike:

```bash
cd web-demo
npm run spike:extension:demo-revision-upload
```

Useful override when the default environment is not backed by an accessible repo:

```bash
CODEX_EXTENSION_SPIKE_ENVIRONMENT=<environment-id-or-label> npm run spike:extension:demo-revision-upload
```

The spike writes redacted evidence to:

```text
docs/evidence/extension-demo-upload/demo-revision-upload-spike.json
docs/evidence/extension-demo-upload/demo-revision-upload-spike.md
docs/evidence/extension-demo-upload/received-demo-manifest.redacted.json
```

## Latest Live Result

The live run on May 20, 2026 succeeded end-to-end against environment `684241939cf08191b421946825f95baa`:

- imported `auth.json` into extension session storage through the dev/test RPC,
- created Codex task `task_e_6a0d3c04681c832cb019660559a5dc2f`,
- started watch `watch_1779252229846_3ae97fc1`,
- polled until assistant status `completed`,
- extracted `jobs/job_20260520044347_45eb9243/manifest.final.json` from the task diff,
- uploaded the parsed manifest to the localhost demo receiver,
- wrote `docs/evidence/extension-demo-upload/received-demo-manifest.redacted.json`.

The earlier default environment still failed with `git_not_found`, which confirms the watcher preserves task-runtime failures separately from transport and upload behavior.
