export function normalizeTaskTerminalState(taskDetails) {
  const assistant = taskDetails?.current_assistant_turn ?? {};
  const status = assistant.turn_status ?? taskDetails?.task?.status ?? taskDetails?.status ?? null;
  const normalized = typeof status === "string" ? status.toLowerCase() : null;
  const error = assistant.error ?? null;

  if (error || ["failed", "failure", "cancelled", "canceled", "errored", "error"].includes(normalized)) {
    return {
      state: "failed",
      code: error && typeof error === "object" ? error.code ?? null : null,
      message: error && typeof error === "object" ? error.message ?? null : null,
      turnStatus: status
    };
  }

  if (["completed", "complete", "succeeded", "success"].includes(normalized)) {
    return { state: "completed", turnStatus: status };
  }

  return { state: "running", turnStatus: status };
}

export function summarizeTaskDetails(taskDetails) {
  const state = normalizeTaskTerminalState(taskDetails);
  const outputItems = taskDetails?.current_assistant_turn?.output_items;
  const diffItems = taskDetails?.current_diff_task_turn?.output_items;
  return {
    taskId: taskDetails?.task?.id ?? taskDetails?.id ?? null,
    title: taskDetails?.task?.title ?? null,
    state: state.state,
    assistantStatus: state.turnStatus ?? null,
    errorCode: state.code ?? null,
    errorMessage: state.message ? String(state.message).slice(0, 500) : null,
    hasAssistantOutput: Array.isArray(outputItems) && outputItems.length > 0,
    hasDiffOutput: Array.isArray(diffItems) && diffItems.length > 0
  };
}
