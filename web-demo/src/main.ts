import init, {
  build_create_task_path,
  build_list_tasks_path,
  build_minimal_create_task_request_json,
  build_requirements_path,
  build_task_details_path,
  extract_created_task_id,
  normalize_list_tasks_response,
  normalize_rate_limit_response,
  parse_task_details_summary
} from "./wasm-pkg/codex_cloud_wasm.js";
import { createDemoUi } from "./demo-ui";
import "./styles.css";

async function main(): Promise<void> {
  await init();
  createDemoUi(document.getElementById("app")!, {
    buildCreateTaskPath: build_create_task_path,
    buildListTasksPath: build_list_tasks_path,
    buildRequirementsPath: build_requirements_path,
    buildTaskDetailsPath: build_task_details_path,
    buildMinimalCreateTaskRequestJson: build_minimal_create_task_request_json,
    extractCreatedTaskId: extract_created_task_id,
    normalizeListTasksResponse: normalize_list_tasks_response,
    normalizeRateLimitResponse: normalize_rate_limit_response,
    parseTaskDetailsSummary: parse_task_details_summary
  });
}

main().catch((error) => {
  document.body.innerHTML = `<pre class="boot-error">${String(error)}</pre>`;
});

