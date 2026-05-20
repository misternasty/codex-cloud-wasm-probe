const fields = {
  imported: document.querySelector("#status-imported"),
  mode: document.querySelector("#status-mode"),
  refresh: document.querySelector("#status-refresh"),
  expires: document.querySelector("#status-expires"),
  account: document.querySelector("#status-account"),
  fedramp: document.querySelector("#status-fedramp"),
  message: document.querySelector("#message"),
  watchOutput: document.querySelector("#watch-output")
};

document.querySelector("#auth-file").addEventListener("change", (event) => {
  void importSelectedFile(event.currentTarget.files?.[0] ?? null);
});
document.querySelector("#refresh-auth").addEventListener("click", () => void refreshAuth());
document.querySelector("#clear-auth").addEventListener("click", () => void clearAuth());
document.querySelector("#refresh-watches").addEventListener("click", () => void refreshWatches());

await refreshStatus();
await refreshWatches();

async function importSelectedFile(file) {
  if (!file) return;
  try {
    const raw = JSON.parse(await file.text());
    await sendInternal({ type: "AUTH_IMPORT_JSON", authJson: raw });
    setMessage("auth imported into extension session storage");
    await refreshStatus();
  } catch (error) {
    setMessage(`import failed: ${error.message ?? String(error)}`);
  }
}

async function refreshAuth() {
  try {
    await sendInternal({ type: "AUTH_REFRESH" });
    setMessage("auth refreshed");
    await refreshStatus();
  } catch (error) {
    setMessage(`refresh failed: ${error.message ?? String(error)}`);
  }
}

async function clearAuth() {
  try {
    await sendInternal({ type: "AUTH_CLEAR" });
    setMessage("auth cleared");
    await refreshStatus();
  } catch (error) {
    setMessage(`clear failed: ${error.message ?? String(error)}`);
  }
}

async function refreshStatus() {
  try {
    const status = await sendInternal({ type: "AUTH_STATUS" });
    renderStatus(status);
  } catch (error) {
    setMessage(`status failed: ${error.message ?? String(error)}`);
  }
}

async function refreshWatches() {
  try {
    const watches = await sendInternal({ type: "TASK_WATCH_LIST" });
    fields.watchOutput.textContent = JSON.stringify(watches, null, 2);
  } catch (error) {
    fields.watchOutput.textContent = `watch list failed: ${error.message ?? String(error)}`;
  }
}

function renderStatus(status) {
  fields.imported.textContent = status.hasAuth ? "yes" : "no";
  fields.mode.textContent = status.authMode ?? "n/a";
  fields.refresh.textContent = status.hasRefreshToken ? "present" : "missing";
  fields.expires.textContent = status.accessTokenExpiresAt ?? "n/a";
  fields.account.textContent = status.hasAccountId ? "present" : "missing";
  fields.fedramp.textContent = status.isFedrampAccount ? "yes" : "no";
}

function sendInternal(message) {
  return new Promise((resolve, reject) => {
    chrome.runtime.sendMessage(message, (response) => {
      const runtimeError = chrome.runtime.lastError?.message;
      if (runtimeError) {
        reject(new Error(runtimeError));
        return;
      }
      if (!response?.ok) {
        reject(new Error(response?.error?.message ?? "extension request failed"));
        return;
      }
      resolve(response.data);
    });
  });
}

function setMessage(text) {
  fields.message.textContent = text;
}
