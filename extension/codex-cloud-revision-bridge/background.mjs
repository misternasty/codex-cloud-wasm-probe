import { AuthVault } from "./auth/auth-vault.mjs";
import { CodexCloudClient } from "./codex/codex-cloud-client.mjs";
import { createRpcRouter } from "./rpc/external-rpc-router.mjs";
import { publicError } from "./rpc/rpc-types.mjs";
import { TaskWatcher, WATCH_ALARM_NAME } from "./tasks/task-watcher.mjs";

const authVault = new AuthVault();
const client = new CodexCloudClient({ authVault });
const taskWatcher = new TaskWatcher({ client });
const router = createRpcRouter({ authVault, client, taskWatcher });

chrome.runtime.onInstalled.addListener(() => {
  void initializeWorker();
});

chrome.runtime.onStartup.addListener(() => {
  void initializeWorker();
});

chrome.runtime.onMessageExternal.addListener((message, sender, sendResponse) => {
  void router.handleExternalMessage(message, sender)
    .then((data) => sendResponse({ ok: true, data }))
    .catch((error) => sendResponse({ ok: false, error: publicError(error) }));
  return true;
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  void router.handleInternalMessage(message)
    .then((data) => sendResponse({ ok: true, data }))
    .catch((error) => sendResponse({ ok: false, error: publicError(error) }));
  return true;
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === WATCH_ALARM_NAME) {
    void taskWatcher.pollDueRecords();
  }
});

async function initializeWorker() {
  await authVault.hardenSessionStorage();
  await taskWatcher.ensureAlarm();
}
