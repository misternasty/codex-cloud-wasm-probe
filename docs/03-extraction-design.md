# Extraction Design

## Boundary

The extracted layer is intentionally protocol-only:

- Build endpoint paths.
- Wrap or build task creation JSON.
- Parse create-task responses.
- Normalize task list and detail fixtures.
- Normalize rate-limit payloads.

It does not own network transport, auth, cookies, storage, account selection, or token refresh.

## Crates

`crates/codex-cloud-protocol`

- Depends only on `serde` and `serde_json`.
- Builds natively and for `wasm32-unknown-unknown`.
- Contains tests for paths, create-task id extraction, malformed JSON, list parsing, detail parsing, request shape, and rate limits.

`crates/codex-cloud-wasm`

- Exposes protocol helpers with `wasm-bindgen`.
- Converts typed Rust summaries into JavaScript values with `serde-wasm-bindgen`.
- Embeds no secrets and performs no network calls.

## Path API

```rust
enum PathStyle {
    CodexApi,
    ChatGptApi,
}
```

Mappings:

```text
CodexApi:  /api/codex/tasks
ChatGptApi: /wham/tasks
CodexApi:  /api/codex/tasks/list
ChatGptApi: /wham/tasks/list
CodexApi:  /api/codex/tasks/{id}
ChatGptApi: /wham/tasks/{id}
```

Task ids are treated as path segments and rejected if empty or containing `/`, `?`, or `#`.

## Request API

First pass:

```rust
pub struct CreateTaskRequest {
    pub raw: serde_json::Value,
}
```

Additional helper:

```rust
build_minimal_create_task_request(environment_id, prompt, git_ref, qa_mode, best_of_n)
```

This follows the upstream `cloud-tasks-client` shape without claiming a complete public schema.

## Response API

- `extract_created_task_id` mirrors upstream: prefer `task.id`, then top-level `id`.
- `normalize_list_tasks_response` returns a small list summary.
- `parse_task_details_summary` extracts task metadata, prompt text, assistant messages, diffs, turn id, sibling turn ids, attempt placement, status, and assistant error.
- `normalize_rate_limit_response` returns Codex and additional rate-limit snapshots.

## Browser Transport Decision

The demo keeps transport in JavaScript. Rust/WASM handles paths and JSON. This is the lowest-risk split because browser fetch, CORS, credentials mode, and platform policy are JavaScript/browser concerns.

