import { appError, assertSafePathSegment } from "../rpc/rpc-types.mjs";

export function buildMinimalCreateTaskRequest({ environmentId, prompt, branch = "main", qaMode = false, bestOfN = 1 }) {
  assertSafePathSegment(environmentId, "environmentId");
  if (typeof prompt !== "string" || !prompt.trim()) {
    throw appError("invalid_prompt", "prompt must be a non-empty string");
  }
  const request = {
    new_task: {
      environment_id: environmentId,
      branch: typeof branch === "string" && branch.trim() ? branch.trim() : "main",
      run_environment_in_qa_mode: Boolean(qaMode)
    },
    input_items: [
      {
        type: "message",
        role: "user",
        content: [{ content_type: "text", text: prompt.trim() }]
      }
    ]
  };

  if (Number(bestOfN) > 1) {
    request.metadata = { best_of_n: Math.floor(Number(bestOfN)) };
  }
  return request;
}

export function extractCreatedTaskId(response) {
  const taskId = response?.task?.id ?? response?.id ?? null;
  if (!taskId) {
    throw appError("missing_task_id", "Create-task response did not contain task.id or top-level id");
  }
  return taskId;
}
