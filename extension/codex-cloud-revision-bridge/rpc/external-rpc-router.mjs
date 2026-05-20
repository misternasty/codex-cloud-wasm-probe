import { buildMinimalCreateTaskRequest, extractCreatedTaskId } from "../codex/task-shapes.mjs";
import { buildDemoRevisionTask } from "../revisions/demo-revision-job.mjs";
import { isExternalAuthImportEnabled } from "../test/dev-auth-import.mjs";
import { appError, assertAllowedSender, assertObject, assertSafePathSegment } from "./rpc-types.mjs";

export function createRpcRouter({ authVault, client, taskWatcher }) {
  async function handleExternalMessage(message, sender) {
    assertAllowedSender(sender);
    return handleMessage(message, { external: true });
  }

  async function handleInternalMessage(message) {
    return handleMessage(message, { external: false });
  }

  async function handleMessage(message, { external }) {
    assertObject(message, "message");

    switch (message.type) {
      case "PING":
        return {
          pong: true,
          extension: "codex-cloud-revision-bridge",
          version: chrome.runtime.getManifest().version
        };

      case "AUTH_IMPORT_JSON":
        if (external && !isExternalAuthImportEnabled()) {
          throw appError("unsupported_rpc", "External AUTH_IMPORT_JSON is disabled in this extension build");
        }
        return authVault.importAuthJson(message.authJson);

      case "AUTH_STATUS":
        return authVault.getStatus();

      case "AUTH_CLEAR":
        return authVault.clear();

      case "AUTH_REFRESH":
        return authVault.forceRefresh();

      case "ENVIRONMENTS_LIST":
        return client.listEnvironments();

      case "TASK_CREATE_MINIMAL":
        return client.createTask(
          buildMinimalCreateTaskRequest({
            environmentId: message.environmentId,
            branch: message.branch,
            prompt: message.prompt,
            qaMode: message.qaMode,
            bestOfN: message.bestOfN
          })
        );

      case "REVISION_DEMO_TASK_CREATE":
        return createDemoRevisionTask(message);

      case "TASK_GET":
        assertSafePathSegment(message.taskId, "taskId");
        return client.getTask(message.taskId);

      case "TASK_WATCH_START":
        return taskWatcher.startWatch({
          taskId: message.taskId,
          jobId: message.jobId,
          manifestPath: message.manifestPath,
          upload: message.upload
        });

      case "TASK_WATCH_STATUS":
        return taskWatcher.getStatus({ watchId: message.watchId, taskId: message.taskId });

      case "TASK_WATCH_LIST":
        return taskWatcher.list();

      case "TASK_WATCH_CANCEL":
        return taskWatcher.cancel(message.watchId);

      case "TASK_WATCH_POLL_NOW":
        if (external && !isExternalAuthImportEnabled()) {
          throw appError("unsupported_rpc", "External TASK_WATCH_POLL_NOW is disabled in this extension build");
        }
        return taskWatcher.pollDueRecords({ force: true });

      default:
        throw appError("unsupported_rpc", `Unsupported extension RPC type: ${String(message.type)}`);
    }
  }

  async function createDemoRevisionTask(message) {
    const demo = buildDemoRevisionTask({
      environmentId: message.environmentId,
      branch: message.branch,
      jobId: message.jobId
    });
    const response = await client.createTask(demo.requestBody);
    return {
      taskId: extractCreatedTaskId(response),
      jobId: demo.jobId,
      manifestPath: demo.manifestPath
    };
  }

  return { handleExternalMessage, handleInternalMessage };
}
