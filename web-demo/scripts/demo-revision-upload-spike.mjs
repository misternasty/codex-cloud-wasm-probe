import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const webDemoDir = path.resolve(scriptDir, "..");
const repoRoot = path.resolve(webDemoDir, "..");

const AUTH_PATH = path.resolve(process.env.CODEX_AUTH_JSON ?? path.join(repoRoot, "auth.json"));
const ORIGIN = process.env.CODEX_EXTENSION_SPIKE_ORIGIN ?? "http://127.0.0.1:5173";
const EXTENSION_PATH = path.join(repoRoot, "extension/codex-cloud-revision-bridge");
const OUT_DIR = path.join(repoRoot, "docs/evidence/extension-demo-upload");
const JSON_OUT = path.join(OUT_DIR, "demo-revision-upload-spike.json");
const MD_OUT = path.join(OUT_DIR, "demo-revision-upload-spike.md");
const RECEIVER_URL = process.env.CODEX_DEMO_RECEIVER_URL ?? "http://127.0.0.1:8788/demo/revision-manifests";
const REQUESTED_ENVIRONMENT = process.env.CODEX_EXTENSION_SPIKE_ENVIRONMENT ?? null;
const HEADLESS = process.env.CODEX_EXTENSION_SPIKE_HEADLESS === "1";
const WATCH_TIMEOUT_MS = Number(process.env.CODEX_EXTENSION_DEMO_TIMEOUT_MS ?? "300000");
const WATCH_INTERVAL_MS = Number(process.env.CODEX_EXTENSION_DEMO_POLL_INTERVAL_MS ?? "10000");
const EXISTING_TASK_ID = process.env.CODEX_EXTENSION_DEMO_TASK_ID ?? null;
const EXISTING_JOB_ID = process.env.CODEX_EXTENSION_DEMO_JOB_ID ?? null;
const EXISTING_MANIFEST_PATH = process.env.CODEX_EXTENSION_DEMO_MANIFEST_PATH ?? null;

const networkEvents = [];
const pageConsole = [];

await fs.mkdir(OUT_DIR, { recursive: true });

const authJson = JSON.parse(await fs.readFile(AUTH_PATH, "utf8"));
const receiver = await startManifestReceiver();
const vite = await startViteOrigin();
const userDataDir = await fs.mkdtemp(path.join(os.tmpdir(), "codex-extension-demo-upload-"));

let context;
let report = {
  generatedAt: new Date().toISOString(),
  browser: "chromium",
  headless: HEADLESS,
  origin: ORIGIN,
  extensionPath: EXTENSION_PATH,
  receiverUrl: RECEIVER_URL,
  auth: summarizeAuth(authJson)
};

try {
  context = await chromium.launchPersistentContext(userDataDir, {
    headless: HEADLESS,
    args: [
      `--disable-extensions-except=${EXTENSION_PATH}`,
      `--load-extension=${EXTENSION_PATH}`
    ]
  });
  captureNetwork(context);

  const serviceWorker = await waitForExtensionServiceWorker(context);
  const extensionId = new URL(serviceWorker.url()).host;
  report.extensionId = extensionId;

  const page = await context.newPage();
  page.on("console", (message) => {
    if (["error", "warning"].includes(message.type())) {
      pageConsole.push({ type: message.type(), text: message.text().slice(0, 500) });
    }
  });
  await page.goto(ORIGIN, { waitUntil: "domcontentloaded" });

  const ping = await rpc(page, extensionId, "PING", { type: "PING" });
  const authImport = await rpc(page, extensionId, "AUTH_IMPORT_JSON", { type: "AUTH_IMPORT_JSON", authJson });
  const authStatus = await rpc(page, extensionId, "AUTH_STATUS", { type: "AUTH_STATUS" });
  const environments = await rpc(page, extensionId, "ENVIRONMENTS_LIST", { type: "ENVIRONMENTS_LIST" }, 90000);
  const selected = environments.ok ? selectEnvironment(environments.data, REQUESTED_ENVIRONMENT) : null;
  if (!selected?.id) throw new Error("No Codex Cloud environment was available for the demo upload spike");

  const createDemo =
    EXISTING_TASK_ID && EXISTING_JOB_ID && EXISTING_MANIFEST_PATH
      ? {
          ok: true,
          data: {
            taskId: EXISTING_TASK_ID,
            jobId: EXISTING_JOB_ID,
            manifestPath: EXISTING_MANIFEST_PATH
          },
          record: {
            name: "REVISION_DEMO_TASK_CREATE",
            type: "EXISTING_TASK",
            ok: true,
            transportOk: true,
            extensionOk: true,
            elapsedMs: 0,
            error: null,
            data: {
              taskId: EXISTING_TASK_ID,
              jobId: EXISTING_JOB_ID,
              manifestPath: EXISTING_MANIFEST_PATH
            }
          }
        }
      : await rpc(
          page,
          extensionId,
          "REVISION_DEMO_TASK_CREATE",
          {
            type: "REVISION_DEMO_TASK_CREATE",
            environmentId: selected.id,
            branch: process.env.CODEX_EXTENSION_SPIKE_BRANCH ?? "main"
          },
          120000
        );
  if (!createDemo.ok) throw new Error(createDemo.record.error?.message ?? "demo task creation failed");

  const watchStart = await rpc(
    page,
    extensionId,
    "TASK_WATCH_START",
    {
      type: "TASK_WATCH_START",
      taskId: createDemo.data.taskId,
      jobId: createDemo.data.jobId,
      manifestPath: createDemo.data.manifestPath,
      upload: { enabled: true, targetUrl: RECEIVER_URL }
    },
    60000
  );
  if (!watchStart.ok) throw new Error(watchStart.record.error?.message ?? "watch start failed");

  report.rpc = {
    ping: ping.record,
    authImport: authImport.record,
    authStatus: authStatus.record,
    environments: environments.record,
    createDemo: createDemo.record,
    watchStart: watchStart.record
  };
  report.environmentSummary = summarizeEnvironments(environments.data, selected);
  report.task = {
    taskId: createDemo.data.taskId,
    jobId: createDemo.data.jobId,
    manifestPath: createDemo.data.manifestPath,
    taskUrl: `https://chatgpt.com/codex/tasks/${createDemo.data.taskId}`
  };
  report.watchId = watchStart.data.watchId;
  report.watchPolls = [];

  const deadline = Date.now() + WATCH_TIMEOUT_MS;
  let latest = watchStart.data;
  while (Date.now() < deadline) {
    const pollNow = await rpc(page, extensionId, "TASK_WATCH_POLL_NOW", { type: "TASK_WATCH_POLL_NOW" }, 120000);
    const status = await rpc(
      page,
      extensionId,
      "TASK_WATCH_STATUS",
      { type: "TASK_WATCH_STATUS", watchId: report.watchId },
      90000
    );
    latest = status.data;
    report.watchPolls.push({
      at: new Date().toISOString(),
      pollNow: pickResult(pollNow.record),
      status: sanitizeWatchRecord(latest)
    });
    if (["uploaded", "failed", "upload_failed", "cancelled"].includes(latest?.status)) break;
    await sleep(WATCH_INTERVAL_MS);
  }

  report.finalWatch = sanitizeWatchRecord(latest);
  if (latest?.status === "uploaded") {
    report.receiverLatest = await fetch(`${new URL(RECEIVER_URL).origin}/demo/revision-manifests/latest`).then((res) => res.json());
  }
  report.verdict = buildVerdict(report);
} catch (error) {
  report.error = {
    name: error?.name ?? "Error",
    message: error?.message ?? String(error),
    stackPreview: error?.stack ? String(error.stack).split("\n").slice(0, 5).join("\n") : null
  };
  report.verdict = buildVerdict(report);
} finally {
  report.networkEvents = redactNetworkEvents(networkEvents);
  report.pageConsole = pageConsole;
  if (context) await context.close();
  vite.kill("SIGTERM");
  receiver.kill("SIGTERM");
  await fs.rm(userDataDir, { recursive: true, force: true });
}

await fs.writeFile(JSON_OUT, `${JSON.stringify(report, null, 2)}\n`);
await fs.writeFile(MD_OUT, markdownReport(report));
console.log(JSON.stringify(summaryForConsole(report), null, 2));

async function rpc(page, extensionId, name, message, timeoutMs = 60000) {
  const startedAt = Date.now();
  const envelope = await page.evaluate(
    ({ extensionId: targetExtensionId, message: requestMessage, timeoutMs: requestTimeoutMs }) =>
      new Promise((resolve) => {
        if (!globalThis.chrome?.runtime?.sendMessage) {
          resolve({
            transportOk: false,
            error: { code: "chrome_runtime_unavailable", message: "chrome.runtime.sendMessage is not available" }
          });
          return;
        }
        const timer = setTimeout(() => {
          resolve({
            transportOk: false,
            error: { code: "extension_message_timeout", message: `Extension message timed out after ${requestTimeoutMs} ms` }
          });
        }, requestTimeoutMs);
        globalThis.chrome.runtime.sendMessage(targetExtensionId, requestMessage, (response) => {
          clearTimeout(timer);
          const runtimeError = globalThis.chrome.runtime.lastError?.message;
          if (runtimeError) {
            resolve({ transportOk: false, error: { code: "chrome_runtime_error", message: runtimeError } });
            return;
          }
          resolve({ transportOk: true, response });
        });
      }),
    { extensionId, message, timeoutMs }
  );
  const response = envelope.response ?? null;
  const record = {
    name,
    type: message.type,
    ok: Boolean(envelope.transportOk && response?.ok === true),
    transportOk: Boolean(envelope.transportOk),
    extensionOk: response?.ok === true,
    elapsedMs: Date.now() - startedAt,
    error: envelope.error ?? response?.error ?? null,
    data: sanitizeRpcData(message.type, response?.data)
  };
  return { ok: record.ok, data: response?.data ?? null, record };
}

async function waitForExtensionServiceWorker(context) {
  const existing = context.serviceWorkers().find((worker) => worker.url().startsWith("chrome-extension://"));
  if (existing) return existing;
  return context.waitForEvent("serviceworker", {
    timeout: 20000,
    predicate: (candidate) => candidate.url().startsWith("chrome-extension://")
  });
}

async function startManifestReceiver() {
  if (await canReach(`${new URL(RECEIVER_URL).origin}/demo/revision-manifests/latest`)) {
    return { kill() {} };
  }
  const url = new URL(RECEIVER_URL);
  const child = spawn(process.execPath, [path.join(webDemoDir, "demo-manifest-receiver.mjs")], {
    cwd: repoRoot,
    stdio: ["ignore", "pipe", "pipe"],
    env: {
      ...process.env,
      CODEX_DEMO_RECEIVER_HOST: url.hostname,
      CODEX_DEMO_RECEIVER_PORT: url.port || "8788"
    }
  });
  child.stdout.on("data", (data) => process.stderr.write(data));
  child.stderr.on("data", (data) => process.stderr.write(data));
  await waitForUrl(`${url.origin}/demo/revision-manifests/latest`, 15000, "demo manifest receiver");
  return child;
}

async function startViteOrigin() {
  const url = new URL(ORIGIN);
  const port = url.port || (url.protocol === "https:" ? "443" : "80");
  const host = url.hostname;
  if (await canReach(ORIGIN)) return { kill() {} };
  const child = spawn(
    process.execPath,
    [path.join(webDemoDir, "node_modules/vite/bin/vite.js"), "--host", host, "--port", port, "--strictPort"],
    { cwd: webDemoDir, stdio: ["ignore", "pipe", "pipe"] }
  );
  child.stdout.on("data", (data) => process.stderr.write(data));
  child.stderr.on("data", (data) => process.stderr.write(data));
  await waitForUrl(ORIGIN, 15000, "Vite origin");
  return child;
}

async function waitForUrl(url, timeoutMs, label) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await canReach(url)) return;
    await sleep(250);
  }
  throw new Error(`${label} did not start at ${url}`);
}

async function canReach(url) {
  try {
    const response = await fetch(url);
    return response.ok || response.status < 500;
  } catch {
    return false;
  }
}

function captureNetwork(context) {
  context.on("request", (request) => {
    const url = request.url();
    if (isTargetUrl(url)) {
      networkEvents.push({ event: "request", method: request.method(), url, headers: sanitizeHeaders(request.headers()) });
    }
  });
  context.on("response", async (response) => {
    const url = response.url();
    if (isTargetUrl(url)) {
      networkEvents.push({
        event: "response",
        method: response.request().method(),
        url,
        status: response.status(),
        headers: sanitizeHeaders(await response.allHeaders().catch(() => ({})))
      });
    }
  });
  context.on("requestfailed", (request) => {
    const url = request.url();
    if (isTargetUrl(url)) {
      networkEvents.push({ event: "requestfailed", method: request.method(), url, failure: request.failure()?.errorText ?? null });
    }
  });
}

function isTargetUrl(url) {
  return url.startsWith("https://chatgpt.com/backend-api") || url.startsWith(new URL(RECEIVER_URL).origin);
}

function selectEnvironment(environments, requested) {
  if (!Array.isArray(environments) || environments.length === 0) return null;
  if (requested) {
    const found =
      environments.find((env) => env?.id === requested) ??
      environments.find((env) => typeof env?.label === "string" && env.label.toLowerCase() === requested.toLowerCase());
    if (found) return found;
  }
  return (
    environments.find((env) => env?.is_pinned === true) ??
    [...environments].sort((a, b) => Number(b?.task_count ?? 0) - Number(a?.task_count ?? 0))[0]
  );
}

function sanitizeRpcData(type, data) {
  if (type === "AUTH_IMPORT_JSON" || type === "AUTH_STATUS") return sanitizeAuthStatus(data);
  if (type === "ENVIRONMENTS_LIST") return summarizeEnvironments(data, null);
  if (type === "TASK_WATCH_START" || type === "TASK_WATCH_STATUS") return sanitizeWatchRecord(data);
  if (type === "TASK_WATCH_POLL_NOW") return Array.isArray(data) ? data.map(sanitizeWatchRecord) : data;
  return data ?? null;
}

function summarizeEnvironments(environments, selected) {
  if (!Array.isArray(environments)) return { count: 0, selectedEnvironmentId: selected?.id ?? null };
  return {
    count: environments.length,
    selectedEnvironmentId: selected?.id ?? null,
    environments: environments.map((env) => ({
      id: env?.id ?? null,
      label: env?.label ?? null,
      is_pinned: env?.is_pinned ?? null,
      task_count: env?.task_count ?? null
    }))
  };
}

function sanitizeWatchRecord(record) {
  if (!record || typeof record !== "object") return record ?? null;
  return {
    watchId: record.watchId,
    taskId: record.taskId,
    jobId: record.jobId,
    manifestPath: record.manifestPath,
    status: record.status,
    pollCount: record.pollCount,
    lastTaskTurnStatus: record.lastTaskTurnStatus ?? null,
    lastErrorCode: record.lastErrorCode ?? null,
    lastErrorMessage: record.lastErrorMessage ?? null,
    manifest: record.manifest ?? null,
    upload: record.upload ?? null
  };
}

function sanitizeAuthStatus(data) {
  if (!data || typeof data !== "object") return data ?? null;
  return {
    ...data,
    accountId: undefined,
    hasAccountId: Boolean(data.hasAccountId ?? data.accountId)
  };
}

function summarizeAuth(raw) {
  const tokens = raw.tokens && typeof raw.tokens === "object" ? raw.tokens : raw;
  return {
    authPath: AUTH_PATH,
    authMode: raw.auth_mode ?? null,
    hasAccessToken: Boolean(tokens.access_token),
    hasRefreshToken: Boolean(tokens.refresh_token)
  };
}

function buildVerdict(report) {
  return {
    demoRevisionUploadWorks: report.finalWatch?.status === "uploaded",
    taskCreated: Boolean(report.task?.taskId),
    watcherStarted: Boolean(report.watchId),
    finalWatchStatus: report.finalWatch?.status ?? null,
    failure: report.error?.message ?? report.finalWatch?.lastErrorMessage ?? null
  };
}

function summaryForConsole(report) {
  return {
    origin: report.origin,
    extensionId: report.extensionId ?? null,
    verdict: report.verdict,
    task: report.task ?? null,
    finalWatch: report.finalWatch ?? null,
    evidence: { json: JSON_OUT, markdown: MD_OUT }
  };
}

function markdownReport(report) {
  const lines = [
    "# Extension Demo Revision Upload Spike",
    "",
    `Generated: ${report.generatedAt}`,
    `Origin: ${report.origin}`,
    `Extension ID: \`${report.extensionId ?? "n/a"}\``,
    `Receiver: ${report.receiverUrl}`,
    "",
    "## Verdict",
    "",
    "```json",
    JSON.stringify(report.verdict, null, 2),
    "```",
    "",
    "## Task",
    "",
    "```json",
    JSON.stringify(report.task ?? null, null, 2),
    "```",
    "",
    "## Final Watch",
    "",
    "```json",
    JSON.stringify(report.finalWatch ?? null, null, 2),
    "```",
    "",
    "## Receiver Latest",
    "",
    "```json",
    JSON.stringify(report.receiverLatest ?? null, null, 2),
    "```",
    "",
    "## Watch Polls",
    "",
    "```json",
    JSON.stringify(report.watchPolls ?? [], null, 2),
    "```",
    ""
  ];
  return `${lines.join("\n")}\n`;
}

function pickResult(result) {
  return {
    ok: result?.ok === true,
    transportOk: result?.transportOk === true,
    extensionOk: result?.extensionOk === true,
    error: result?.error?.message ?? null
  };
}

function redactNetworkEvents(events) {
  return events.map((event) => ({ ...event, headers: sanitizeHeaders(event.headers ?? {}) }));
}

function sanitizeHeaders(headers) {
  const out = {};
  for (const [key, value] of Object.entries(headers ?? {})) {
    const lower = key.toLowerCase();
    if (
      lower === "authorization" ||
      lower === "chatgpt-account-id" ||
      lower.includes("token") ||
      lower.includes("cookie") ||
      lower.includes("session")
    ) {
      out[key] = "<redacted>";
    } else {
      out[key] = value;
    }
  }
  return out;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
