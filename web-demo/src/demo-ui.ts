import { fixtures, type DemoFixture } from "./fixtures";

type PathStyle = "codex-api" | "chatgpt-api";

interface WasmApi {
  buildCreateTaskPath(pathStyle: string): string;
  buildListTasksPath(pathStyle: string): string;
  buildRequirementsPath(pathStyle: string): string;
  buildTaskDetailsPath(pathStyle: string, taskId: string): string;
  buildMinimalCreateTaskRequestJson(
    environmentId: string,
    prompt: string,
    gitRef: string,
    qaMode: boolean,
    bestOfN: number
  ): string;
  extractCreatedTaskId(responseJson: string): string;
  normalizeListTasksResponse(responseJson: string): unknown;
  normalizeRateLimitResponse(responseJson: string): unknown;
  parseTaskDetailsSummary(responseJson: string): unknown;
}

export function createDemoUi(root: HTMLElement, wasm: WasmApi): void {
  root.innerHTML = `
    <main class="shell">
      <section class="topbar">
        <div>
          <h1>Codex Cloud WASM Probe</h1>
          <p>Browser harness for portable path and JSON helpers. No network or auth calls are made.</p>
        </div>
        <div class="segmented" role="radiogroup" aria-label="Path style">
          <label><input type="radio" name="style" value="codex-api" checked />CodexApi</label>
          <label><input type="radio" name="style" value="chatgpt-api" />ChatGptApi</label>
        </div>
      </section>

      <section class="grid">
        <article class="panel path-panel">
          <div class="panel-heading">
            <h2>Path Builder</h2>
            <input id="task-id" aria-label="Task id" value="task_123" />
          </div>
          <dl class="paths">
            <div><dt>Create</dt><dd id="create-path"></dd></div>
            <div><dt>List</dt><dd id="list-path"></dd></div>
            <div><dt>Details</dt><dd id="details-path"></dd></div>
            <div><dt>Requirements</dt><dd id="requirements-path"></dd></div>
          </dl>
        </article>

        <article class="panel request-panel">
          <div class="panel-heading">
            <h2>Request Shape</h2>
            <button id="build-request" type="button">Build</button>
          </div>
          <div class="request-controls">
            <input id="env-id" aria-label="Environment id" value="env_demo" />
            <input id="git-ref" aria-label="Git ref" value="main" />
            <label class="compact"><input id="qa-mode" type="checkbox" />QA</label>
            <input id="best-of-n" aria-label="Best of N" type="number" min="1" max="8" value="2" />
          </div>
          <textarea id="prompt" aria-label="Prompt">Refactor the small task client into a portable protocol layer.</textarea>
        </article>

        <article class="panel bridge-panel">
          <div class="panel-heading">
            <h2>Local Bridge</h2>
            <div class="toolbar">
              <button id="bridge-status" type="button">Check</button>
              <button id="bridge-envs" type="button">Envs</button>
              <button id="bridge-create" type="button">Delegate</button>
            </div>
          </div>
          <div class="bridge-controls">
            <input id="bridge-url" aria-label="Bridge URL" value="http://127.0.0.1:8787" />
            <select id="bridge-env-select" aria-label="Cloud environment">
              <option value="auto">Auto environment</option>
            </select>
          </div>
          <textarea id="bridge-prompt" aria-label="Bridge prompt">This is a connectivity test from codex-cloud-wasm-probe. Do not edit files or open a pull request. Respond with: bridge connectivity test completed.</textarea>
        </article>

        <article class="panel extension-panel">
          <div class="panel-heading">
            <h2>Extension Bridge</h2>
            <div class="toolbar">
              <button id="extension-ping" type="button">Ping</button>
              <button id="extension-auth" type="button">Auth</button>
              <button id="extension-envs" type="button">Envs</button>
              <button id="extension-demo" type="button">Demo</button>
            </div>
          </div>
          <div class="extension-controls">
            <input id="extension-id" aria-label="Extension id" placeholder="extension id" />
            <select id="extension-env-select" aria-label="Extension Codex environment">
              <option value="">Select environment</option>
            </select>
            <input id="extension-upload-url" aria-label="Manifest upload URL" value="http://127.0.0.1:8788/demo/revision-manifests" />
          </div>
          <div class="toolbar extension-watchbar">
            <button id="extension-watch-status" type="button">Watcher</button>
          </div>
        </article>

        <article class="panel parser-panel">
          <div class="panel-heading">
            <h2>Fixture Parser</h2>
            <div class="toolbar">
              <select id="fixture-select" aria-label="Fixture"></select>
              <button id="load-fixture" type="button">Load</button>
              <button id="parse-fixture" type="button">Parse</button>
            </div>
          </div>
          <textarea id="fixture-json" spellcheck="false" aria-label="Fixture JSON"></textarea>
        </article>

        <article class="panel output-panel">
          <div class="panel-heading">
            <h2>Normalized Output</h2>
            <span id="status-pill">Ready</span>
          </div>
          <pre id="output"></pre>
        </article>
      </section>

      <section class="notes">
        <span>Protocol portability only</span>
        <span>JavaScript owns fetch</span>
        <span>Auth intentionally omitted</span>
        <span>Fixtures are local</span>
      </section>
    </main>
  `;

  const styleInputs = [...root.querySelectorAll<HTMLInputElement>("input[name='style']")];
  const taskIdInput = mustFind<HTMLInputElement>(root, "#task-id");
  const createPath = mustFind<HTMLElement>(root, "#create-path");
  const listPath = mustFind<HTMLElement>(root, "#list-path");
  const detailsPath = mustFind<HTMLElement>(root, "#details-path");
  const requirementsPath = mustFind<HTMLElement>(root, "#requirements-path");
  const fixtureSelect = mustFind<HTMLSelectElement>(root, "#fixture-select");
  const fixtureJson = mustFind<HTMLTextAreaElement>(root, "#fixture-json");
  const output = mustFind<HTMLElement>(root, "#output");
  const statusPill = mustFind<HTMLElement>(root, "#status-pill");
  const bridgeUrl = mustFind<HTMLInputElement>(root, "#bridge-url");
  const bridgeEnvSelect = mustFind<HTMLSelectElement>(root, "#bridge-env-select");
  const bridgePrompt = mustFind<HTMLTextAreaElement>(root, "#bridge-prompt");
  const extensionIdInput = mustFind<HTMLInputElement>(root, "#extension-id");
  const extensionEnvSelect = mustFind<HTMLSelectElement>(root, "#extension-env-select");
  const extensionUploadUrl = mustFind<HTMLInputElement>(root, "#extension-upload-url");
  let activeExtensionWatchId: string | null = null;
  let extensionWatchTimer: number | null = null;

  for (const fixture of fixtures) {
    const option = document.createElement("option");
    option.value = fixture.id;
    option.textContent = fixture.label;
    fixtureSelect.append(option);
  }

  function selectedStyle(): PathStyle {
    return (styleInputs.find((input) => input.checked)?.value ?? "codex-api") as PathStyle;
  }

  function selectedFixture(): DemoFixture {
    return fixtures.find((fixture) => fixture.id === fixtureSelect.value) ?? fixtures[0];
  }

  function renderPaths(): void {
    try {
      const style = selectedStyle();
      createPath.textContent = wasm.buildCreateTaskPath(style);
      listPath.textContent = wasm.buildListTasksPath(style);
      detailsPath.textContent = wasm.buildTaskDetailsPath(style, taskIdInput.value);
      requirementsPath.textContent = wasm.buildRequirementsPath(style);
      setStatus("Ready");
    } catch (error) {
      setError(error);
    }
  }

  function loadFixture(): void {
    const fixture = selectedFixture();
    fixtureJson.value = fixture.json.trim();
    parseFixture();
  }

  function buildRequest(): void {
    try {
      const request = wasm.buildMinimalCreateTaskRequestJson(
        mustFind<HTMLInputElement>(root, "#env-id").value,
        mustFind<HTMLTextAreaElement>(root, "#prompt").value,
        mustFind<HTMLInputElement>(root, "#git-ref").value,
        mustFind<HTMLInputElement>(root, "#qa-mode").checked,
        Number(mustFind<HTMLInputElement>(root, "#best-of-n").value)
      );
      fixtureJson.value = request;
      output.textContent = request;
      setStatus("Built");
    } catch (error) {
      setError(error);
    }
  }

  async function checkBridge(): Promise<void> {
    try {
      const status = await bridgeFetch("/api/bridge/status");
      output.textContent = JSON.stringify(status, null, 2);
      setStatus("Bridge");
    } catch (error) {
      setError(error);
    }
  }

  async function loadBridgeEnvironments(): Promise<void> {
    try {
      const envs = await bridgeFetch("/api/bridge/environments");
      if (!Array.isArray(envs)) {
        throw new Error("Bridge returned a non-array environment payload");
      }
      bridgeEnvSelect.replaceChildren(option("auto", "Auto environment"));
      for (const env of envs) {
        if (!env || typeof env.id !== "string") continue;
        const label = typeof env.label === "string" && env.label ? `${env.label} (${env.id})` : env.id;
        bridgeEnvSelect.append(option(env.id, label));
      }
      output.textContent = JSON.stringify(
        envs.map((env) => ({
          id: env?.id,
          label: env?.label ?? null,
          is_pinned: env?.is_pinned ?? null,
          task_count: env?.task_count ?? null
        })),
        null,
        2
      );
      setStatus("Envs");
    } catch (error) {
      setError(error);
    }
  }

  async function delegateTestTask(): Promise<void> {
    try {
      const envId = bridgeEnvSelect.value || "auto";
      const request = JSON.parse(
        wasm.buildMinimalCreateTaskRequestJson(
          envId,
          bridgePrompt.value,
          mustFind<HTMLInputElement>(root, "#git-ref").value,
          false,
          1
        )
      );
      const response = await bridgeFetch("/api/bridge/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestBody: request })
      });
      const taskId = wasm.extractCreatedTaskId(JSON.stringify(response));
      output.textContent = JSON.stringify(
        {
          createdTaskId: taskId,
          taskUrl: `https://chatgpt.com/codex/tasks/${taskId}`,
          raw: response
        },
        null,
        2
      );
      setStatus("Created");
    } catch (error) {
      setError(error);
    }
  }

  async function pingExtension(): Promise<void> {
    try {
      const response = await extensionRpc({ type: "PING" });
      output.textContent = JSON.stringify(response, null, 2);
      setStatus("Extension");
    } catch (error) {
      setError(error);
    }
  }

  async function extensionAuthStatus(): Promise<void> {
    try {
      const response = await extensionRpc({ type: "AUTH_STATUS" });
      output.textContent = JSON.stringify(response, null, 2);
      setStatus("Auth");
    } catch (error) {
      setError(error);
    }
  }

  async function loadExtensionEnvironments(): Promise<void> {
    try {
      const envs = await extensionRpc({ type: "ENVIRONMENTS_LIST" }, 90000);
      if (!Array.isArray(envs)) {
        throw new Error("Extension returned a non-array environment payload");
      }
      extensionEnvSelect.replaceChildren(option("", "Select environment"));
      for (const env of envs) {
        if (!env || typeof env.id !== "string") continue;
        const label = typeof env.label === "string" && env.label ? `${env.label} (${env.id})` : env.id;
        extensionEnvSelect.append(option(env.id, label));
      }
      output.textContent = JSON.stringify(
        envs.map((env) => ({
          id: env?.id,
          label: env?.label ?? null,
          is_pinned: env?.is_pinned ?? null,
          task_count: env?.task_count ?? null
        })),
        null,
        2
      );
      setStatus("Ext Envs");
    } catch (error) {
      setError(error);
    }
  }

  async function createExtensionDemoTask(): Promise<void> {
    try {
      const environmentId = extensionEnvSelect.value;
      if (!environmentId) throw new Error("Select an extension environment first");
      const created = (await extensionRpc({
        type: "REVISION_DEMO_TASK_CREATE",
        environmentId,
        branch: mustFind<HTMLInputElement>(root, "#git-ref").value
      }, 120000)) as { taskId: string; jobId: string; manifestPath: string };
      const watch = (await extensionRpc({
        type: "TASK_WATCH_START",
        taskId: created.taskId,
        jobId: created.jobId,
        manifestPath: created.manifestPath,
        upload: {
          enabled: true,
          targetUrl: extensionUploadUrl.value
        }
      })) as { watchId: string };
      activeExtensionWatchId = watch.watchId;
      output.textContent = JSON.stringify(
        {
          created,
          watch,
          taskUrl: `https://chatgpt.com/codex/tasks/${created.taskId}`
        },
        null,
        2
      );
      setStatus("Watching");
      startExtensionWatchPolling();
    } catch (error) {
      setError(error);
    }
  }

  async function refreshExtensionWatchStatus(): Promise<void> {
    try {
      const response = activeExtensionWatchId
        ? await extensionRpc({ type: "TASK_WATCH_STATUS", watchId: activeExtensionWatchId }, 90000)
        : await extensionRpc({ type: "TASK_WATCH_LIST" }, 90000);
      output.textContent = JSON.stringify(response, null, 2);
      const status = Array.isArray(response) ? response[0]?.status : (response as { status?: string })?.status;
      setStatus(status ? `Watch ${status}` : "Watcher");
      if (status && ["completed", "failed", "uploaded", "upload_failed", "cancelled"].includes(status)) {
        stopExtensionWatchPolling();
      }
    } catch (error) {
      setError(error);
      stopExtensionWatchPolling();
    }
  }

  function startExtensionWatchPolling(): void {
    stopExtensionWatchPolling();
    extensionWatchTimer = window.setInterval(() => {
      void refreshExtensionWatchStatus();
    }, 5000);
  }

  function stopExtensionWatchPolling(): void {
    if (extensionWatchTimer != null) {
      window.clearInterval(extensionWatchTimer);
      extensionWatchTimer = null;
    }
  }

  function extensionRpc(message: Record<string, unknown>, timeoutMs = 60000): Promise<unknown> {
    const extensionId = extensionIdInput.value.trim();
    if (!extensionId) {
      throw new Error("Extension id is required");
    }
    localStorage.setItem("codexCloudBridgeExtensionId", extensionId);
    const runtime = (globalThis as unknown as { chrome?: { runtime?: ExtensionRuntime } }).chrome?.runtime;
    if (!runtime?.sendMessage) {
      throw new Error("chrome.runtime.sendMessage is not available on this page");
    }
    return new Promise((resolve, reject) => {
      const timer = window.setTimeout(() => reject(new Error("Extension request timed out")), timeoutMs);
      runtime.sendMessage(extensionId, message, (response) => {
        window.clearTimeout(timer);
        const runtimeError = runtime.lastError?.message;
        if (runtimeError) {
          reject(new Error(runtimeError));
          return;
        }
        if (!response?.ok) {
          reject(new Error(response?.error?.message ?? "Extension request failed"));
          return;
        }
        resolve(response.data);
      });
    });
  }

  async function bridgeFetch(route: string, init?: RequestInit): Promise<unknown> {
    const response = await fetch(`${bridgeUrl.value.replace(/\/+$/, "")}${route}`, init);
    const text = await response.text();
    const payload = text ? JSON.parse(text) : null;
    if (!response.ok) {
      const message =
        payload && typeof payload === "object" && "message" in payload
          ? String(payload.message)
          : `Bridge request failed: ${response.status}`;
      throw new Error(message);
    }
    return payload;
  }

  function parseFixture(): void {
    try {
      const fixture = selectedFixture();
      const parsed = parseByKind(fixture.kind, fixtureJson.value);
      output.textContent = JSON.stringify(parsed, null, 2);
      setStatus("Parsed");
    } catch (error) {
      setError(error);
    }
  }

  function parseByKind(kind: DemoFixture["kind"], json: string): unknown {
    if (kind === "create") {
      try {
        return { createdTaskId: wasm.extractCreatedTaskId(json) };
      } catch {
        return JSON.parse(json);
      }
    }
    if (kind === "list") {
      return wasm.normalizeListTasksResponse(json);
    }
    if (kind === "details") {
      return wasm.parseTaskDetailsSummary(json);
    }
    return wasm.normalizeRateLimitResponse(json);
  }

  function setStatus(label: string): void {
    statusPill.textContent = label;
    statusPill.dataset.state = "ok";
  }

  function setError(error: unknown): void {
    statusPill.textContent = "Error";
    statusPill.dataset.state = "error";
    output.textContent = String(error);
  }

  for (const input of styleInputs) {
    input.addEventListener("change", renderPaths);
  }
  taskIdInput.addEventListener("input", renderPaths);
  fixtureSelect.addEventListener("change", loadFixture);
  mustFind(root, "#load-fixture").addEventListener("click", loadFixture);
  mustFind(root, "#parse-fixture").addEventListener("click", parseFixture);
  mustFind(root, "#build-request").addEventListener("click", buildRequest);
  mustFind(root, "#bridge-status").addEventListener("click", () => void checkBridge());
  mustFind(root, "#bridge-envs").addEventListener("click", () => void loadBridgeEnvironments());
  mustFind(root, "#bridge-create").addEventListener("click", () => void delegateTestTask());
  mustFind(root, "#extension-ping").addEventListener("click", () => void pingExtension());
  mustFind(root, "#extension-auth").addEventListener("click", () => void extensionAuthStatus());
  mustFind(root, "#extension-envs").addEventListener("click", () => void loadExtensionEnvironments());
  mustFind(root, "#extension-demo").addEventListener("click", () => void createExtensionDemoTask());
  mustFind(root, "#extension-watch-status").addEventListener("click", () => void refreshExtensionWatchStatus());

  extensionIdInput.value = localStorage.getItem("codexCloudBridgeExtensionId") ?? "";
  renderPaths();
  loadFixture();
}

interface ExtensionRuntime {
  lastError?: { message?: string };
  sendMessage(extensionId: string, message: unknown, callback: (response: { ok?: boolean; data?: unknown; error?: { message?: string } }) => void): void;
}

function option(value: string, label: string): HTMLOptionElement {
  const element = document.createElement("option");
  element.value = value;
  element.textContent = label;
  return element;
}

function mustFind<T extends Element>(root: ParentNode, selector: string): T {
  const element = root.querySelector<T>(selector);
  if (!element) {
    throw new Error(`Missing element ${selector}`);
  }
  return element;
}
