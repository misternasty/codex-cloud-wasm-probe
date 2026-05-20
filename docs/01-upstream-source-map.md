# Upstream Source Map

Upstream inspected: `openai/codex` commit `64ead6a83a6ed348229bc98a9b5d8b0c550d8305`.

## Relevant Files

- [`codex-rs/backend-client/src/client.rs`](https://github.com/openai/codex/blob/64ead6a83a6ed348229bc98a9b5d8b0c550d8305/codex-rs/backend-client/src/client.rs): cloud task HTTP client, `PathStyle`, task paths, JSON decoding, auth header insertion.
- [`codex-rs/backend-client/src/types.rs`](https://github.com/openai/codex/blob/64ead6a83a6ed348229bc98a9b5d8b0c550d8305/codex-rs/backend-client/src/types.rs): hand-rolled task-details response model and re-exports from generated OpenAPI models.
- [`codex-rs/codex-backend-openapi-models/src/models`](https://github.com/openai/codex/tree/64ead6a83a6ed348229bc98a9b5d8b0c550d8305/codex-rs/codex-backend-openapi-models/src/models): generated `PaginatedListTaskListItem`, `TaskListItem`, and rate-limit payload models.
- [`codex-rs/cloud-tasks-client/src/http.rs`](https://github.com/openai/codex/blob/64ead6a83a6ed348229bc98a9b5d8b0c550d8305/codex-rs/cloud-tasks-client/src/http.rs): higher-level create-task request body and summary normalization.
- [`codex-rs/chatgpt/src/chatgpt_client.rs`](https://github.com/openai/codex/blob/64ead6a83a6ed348229bc98a9b5d8b0c550d8305/codex-rs/chatgpt/src/chatgpt_client.rs): small generic ChatGPT backend GET helper surrounded by native config/auth setup.

## Task Operations

`backend-client/src/client.rs` has the minimum cloud task operations:

- `list_tasks(limit, task_filter, environment_id, cursor)` maps to `GET /api/codex/tasks/list` or `GET /wham/tasks/list`.
- `get_task_details(task_id)` and `get_task_details_with_body(task_id)` map to `GET /api/codex/tasks/{id}` or `GET /wham/tasks/{id}`.
- `create_task(request_body)` maps to `POST /api/codex/tasks` or `POST /wham/tasks`.
- `get_config_requirements_file()` maps to `/api/codex/config/requirements` or `/wham/config/requirements`.
- `create_task` extracts the created task id by preferring `task.id`, then falling back to a top-level `id`.

## Response Types

- `PaginatedListTaskListItem` and `TaskListItem` live in generated OpenAPI model files and are re-exported by `backend-client/src/types.rs`.
- `CodeTaskDetailsResponse` is hand-rolled in `backend-client/src/types.rs`; it models current user, assistant, and diff turns and exposes helpers for prompt text, assistant messages, unified diff, and errors.
- `RateLimitStatusPayload`, `RateLimitStatusDetails`, `RateLimitWindowSnapshot`, `CreditStatusDetails`, and `AdditionalRateLimitDetails` live in `codex-backend-openapi-models`.

## Request Body Shape

`cloud-tasks-client/src/http.rs` builds the useful minimal create-task body:

- `new_task.environment_id`
- `new_task.branch`
- `new_task.run_environment_in_qa_mode`
- `input_items[]` with a user text message
- optional `metadata.best_of_n`

This repo implements that as an optional typed helper while still allowing raw JSON wrapping.

## Dependency Graph Sketch

Narrow task protocol:

```text
backend-client
  -> codex-backend-openapi-models
  -> serde / serde_json
```

Native task client stack:

```text
backend-client
  -> reqwest
  -> codex-api
  -> codex-client
  -> codex-login
  -> codex-model-provider
  -> tokio, mio, keyring storage, cookie store, custom CA/native roots
```

ChatGPT backend helper:

```text
chatgpt
  -> codex-core::Config
  -> codex-login::AuthManager
  -> codex-login::default_client::create_client
  -> reqwest client, token/account checks, local auth storage
```

## Worth Extracting

- Endpoint path selection.
- `task.id` then top-level `id` extraction.
- Minimal create-task JSON shape.
- Thin list/detail/rate-limit parsing for display and request construction.

## Not Worth Porting Directly

- `Client` as a whole: it owns native HTTP client setup, auth providers, Cloudflare cookie store wiring, user-agent setup, account routing headers, and native error details.
- `chatgpt_client.rs` as a browser SDK: the helper is small, but it is gated by `AuthManager`, config loading, token/account validation, and native request construction.
- Generated full OpenAPI models: useful as a map, but larger than the browser demo needs.

