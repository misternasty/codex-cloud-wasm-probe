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
const BASE_URL = "https://chatgpt.com/backend-api";
const REFRESH_URL = "https://auth.openai.com/oauth/token";
const EXTENSION_PATH = path.join(repoRoot, "extension/codex-cloud-revision-bridge");
const OUT_DIR = path.join(repoRoot, "docs/evidence/extension-transport");
const JSON_OUT = path.join(OUT_DIR, "extension-transport-spike.json");
const MD_OUT = path.join(OUT_DIR, "extension-transport-spike.md");

const CREATE_TASK = process.env.CODEX_EXTENSION_SPIKE_CREATE_TASK !== "0";
const REQUESTED_ENVIRONMENT = process.env.CODEX_EXTENSION_SPIKE_ENVIRONMENT ?? null;
const EXISTING_TASK_ID = process.env.CODEX_EXTENSION_SPIKE_TASK_ID ?? null;
const HEADLESS = process.env.CODEX_EXTENSION_SPIKE_HEADLESS === "1";
const POLL_TIMEOUT_MS = Number(process.env.CODEX_EXTENSION_SPIKE_POLL_TIMEOUT_MS ?? "120000");
const POLL_INTERVAL_MS = Number(process.env.CODEX_EXTENSION_SPIKE_POLL_INTERVAL_MS ?? "5000");

const networkEvents = [];
const pageConsole = [];

await fs.mkdir(OUT_DIR, { recursive: true });

const authJson = JSON.parse(await fs.readFile(AUTH_PATH, "utf8"));
const auth = summarizeAuth(authJson);
const server = await startViteOrigin();
const userDataDir = await fs.mkdtemp(path.join(os.tmpdir(), "codex-extension-spike-"));

let context;
let report = {
  generatedAt: new Date().toISOString(),
  browser: "chromium",
  headless: HEADLESS,
  origin: ORIGIN,
  baseUrl: BASE_URL,
  refreshUrlOrigin: new URL(REFRESH_URL).origin,
  extensionPath: EXTENSION_PATH,
  createTaskRequested: CREATE_TASK,
  auth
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
  report.serviceWorkerUrl = redactExtensionUrl(serviceWorker.url());

  const page = await context.newPage();
  page.on("console", (message) => {
    if (["error", "warning"].includes(message.type())) {
      pageConsole.push({ type: message.type(), text: message.text().slice(0, 500) });
    }
  });
  await page.goto(ORIGIN, { waitUntil: "domcontentloaded" });

  const ping = await rpc(page, extensionId, "PING", { type: "PING" });
  const authImport = await rpc(page, extensionId, "AUTH_IMPORT_JSON", {
    type: "AUTH_IMPORT_JSON",
    authJson
  });
  const authStatus = await rpc(page, extensionId, "AUTH_STATUS", { type: "AUTH_STATUS" });
  const environments = await rpc(page, extensionId, "ENVIRONMENTS_LIST", { type: "ENVIRONMENTS_LIST" }, 90000);

  report.rpc = {
    ping: ping.record,
    authImport: authImport.record,
    authStatus: authStatus.record,
    environments: environments.record
  };

  const selected = environments.ok ? selectEnvironment(environments.data, REQUESTED_ENVIRONMENT) : null;
  report.environmentSummary = summarizeEnvironments(environments.data, selected);

  let taskId = EXISTING_TASK_ID;
  if (CREATE_TASK && selected?.id) {
    const createTask = await rpc(
      page,
      extensionId,
      "TASK_CREATE_MINIMAL",
      {
        type: "TASK_CREATE_MINIMAL",
        environmentId: selected.id,
        branch: "main",
        prompt:
          "This is a Chrome extension transport test from codex-cloud-wasm-probe. Do not edit files or open a pull request. Respond with: extension transport test completed."
      },
      120000
    );
    report.rpc.createTask = createTask.record;
    taskId = extractTaskId(createTask.data) ?? taskId;
    report.createdTaskId = extractTaskId(createTask.data) ?? null;
  }

  if (taskId) {
    const firstDetails = await rpc(page, extensionId, "TASK_GET", { type: "TASK_GET", taskId }, 90000);
    report.rpc.taskDetails = firstDetails.record;
    report.taskId = taskId;
    report.taskUrl = `https://chatgpt.com/codex/tasks/${taskId}`;
    report.poll = [];

    let latestSummary = summarizeTaskDetails(firstDetails.data);
    if (firstDetails.ok) {
      report.poll.push({ at: new Date().toISOString(), summary: latestSummary });
    }

    const pollDeadline = Date.now() + POLL_TIMEOUT_MS;
    while (firstDetails.ok && !isTerminalTask(latestSummary) && Date.now() < pollDeadline) {
      await sleep(POLL_INTERVAL_MS);
      const pollResult = await rpc(page, extensionId, "TASK_GET", { type: "TASK_GET", taskId }, 90000);
      latestSummary = summarizeTaskDetails(pollResult.data);
      report.poll.push({
        at: new Date().toISOString(),
        ok: pollResult.ok,
        error: pollResult.record.error ?? null,
        summary: latestSummary
      });
      if (!pollResult.ok) break;
    }
    report.finalTaskSummary = latestSummary;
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

  if (context) {
    await context.close();
  }
  server.kill("SIGTERM");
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
            error: {
              code: "chrome_runtime_unavailable",
              message: "chrome.runtime.sendMessage is not available to this page"
            }
          });
          return;
        }

        const timer = setTimeout(() => {
          resolve({
            transportOk: false,
            error: {
              code: "extension_message_timeout",
              message: `Extension message timed out after ${requestTimeoutMs} ms`
            }
          });
        }, requestTimeoutMs);

        globalThis.chrome.runtime.sendMessage(targetExtensionId, requestMessage, (response) => {
          clearTimeout(timer);
          const runtimeError = globalThis.chrome.runtime.lastError?.message;
          if (runtimeError) {
            resolve({
              transportOk: false,
              error: {
                code: "chrome_runtime_error",
                message: runtimeError
              }
            });
            return;
          }
          resolve({ transportOk: true, response });
        });
      }),
    { extensionId, message, timeoutMs }
  );

  const response = envelope.response ?? null;
  const extensionOk = response?.ok === true;
  const record = {
    name,
    type: message.type,
    ok: Boolean(envelope.transportOk && extensionOk),
    transportOk: Boolean(envelope.transportOk),
    extensionOk,
    elapsedMs: Date.now() - startedAt,
    error: envelope.error ?? response?.error ?? null,
    data: sanitizeRpcData(message.type, response?.data)
  };

  return {
    ok: record.ok,
    data: response?.data ?? null,
    record
  };
}

async function waitForExtensionServiceWorker(context) {
  const existing = context.serviceWorkers().find((worker) => worker.url().startsWith("chrome-extension://"));
  if (existing) return existing;
  const worker = await context.waitForEvent("serviceworker", {
    timeout: 20000,
    predicate: (candidate) => candidate.url().startsWith("chrome-extension://")
  });
  return worker;
}

async function startViteOrigin() {
  const url = new URL(ORIGIN);
  const port = url.port || (url.protocol === "https:" ? "443" : "80");
  const host = url.hostname;

  if (await canReach(ORIGIN)) {
    return { kill() {} };
  }

  const child = spawn(
    process.execPath,
    [
      path.join(webDemoDir, "node_modules/vite/bin/vite.js"),
      "--host",
      host,
      "--port",
      port,
      "--strictPort"
    ],
    {
      cwd: webDemoDir,
      stdio: ["ignore", "pipe", "pipe"]
    }
  );

  child.stdout.on("data", (data) => process.stderr.write(data));
  child.stderr.on("data", (data) => process.stderr.write(data));

  const deadline = Date.now() + 15000;
  while (Date.now() < deadline) {
    if (await canReach(ORIGIN)) {
      return child;
    }
    await sleep(250);
  }

  child.kill("SIGTERM");
  throw new Error(`Vite origin did not start at ${ORIGIN}`);
}

async function canReach(url) {
  try {
    const response = await fetch(url);
    return response.ok;
  } catch {
    return false;
  }
}

function captureNetwork(context) {
  context.on("request", (request) => {
    const url = request.url();
    if (isTargetUrl(url)) {
      networkEvents.push({
        event: "request",
        method: request.method(),
        url,
        headers: sanitizeHeaders(request.headers())
      });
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
      networkEvents.push({
        event: "requestfailed",
        method: request.method(),
        url,
        failure: request.failure()?.errorText ?? null
      });
    }
  });
}

function isTargetUrl(url) {
  return url.startsWith(BASE_URL) || url.startsWith(new URL(REFRESH_URL).origin);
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

function summarizeEnvironments(environments, selected) {
  if (!Array.isArray(environments)) {
    return { count: 0, selectedEnvironmentId: selected?.id ?? null, environmentsVisible: false };
  }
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

function sanitizeRpcData(type, data) {
  if (type === "ENVIRONMENTS_LIST") {
    return summarizeEnvironments(data, null);
  }
  if (type === "TASK_CREATE_MINIMAL") {
    return summarizeCreateTask(data);
  }
  if (type === "TASK_GET") {
    return summarizeTaskDetails(data);
  }
  if (type === "AUTH_IMPORT_JSON" || type === "AUTH_STATUS") {
    return sanitizeAuthStatus(data);
  }
  return data ?? null;
}

function summarizeCreateTask(data) {
  return {
    taskId: extractTaskId(data),
    title: data?.task?.title ?? data?.title ?? null,
    keys: data && typeof data === "object" ? Object.keys(data).slice(0, 20) : []
  };
}

function summarizeTaskDetails(data) {
  const assistantStatus = data?.current_assistant_turn?.turn_status ?? null;
  const assistantError = data?.current_assistant_turn?.error ?? null;
  const taskStatus = data?.task?.status ?? data?.status ?? null;
  const outputItems = data?.current_assistant_turn?.output_items;
  const diffItems = data?.current_diff_task_turn?.output_items;
  return {
    taskId: data?.task?.id ?? data?.id ?? null,
    title: data?.task?.title ?? null,
    taskStatus,
    assistantStatus,
    errorCode: assistantError && typeof assistantError === "object" ? assistantError.code ?? null : null,
    errorMessage: assistantError && typeof assistantError === "object" ? String(assistantError.message ?? "").slice(0, 500) : null,
    hasAssistantOutput: Array.isArray(outputItems) && outputItems.length > 0,
    hasDiffOutput: Array.isArray(diffItems) && diffItems.length > 0,
    keys: data && typeof data === "object" ? Object.keys(data).slice(0, 20) : []
  };
}

function isTerminalTask(summary) {
  const values = [summary?.assistantStatus, summary?.taskStatus]
    .filter((value) => typeof value === "string")
    .map((value) => value.toLowerCase());
  return values.some((value) =>
    ["completed", "complete", "failed", "failure", "cancelled", "canceled", "errored", "error"].includes(value)
  );
}

function extractTaskId(data) {
  return data?.task?.id ?? data?.id ?? null;
}

function buildVerdict(report) {
  const envOk = report.rpc?.environments?.ok === true;
  const createOk = CREATE_TASK ? report.rpc?.createTask?.ok === true : true;
  const detailsOk = report.rpc?.taskDetails?.ok === true || !report.taskId;
  return {
    extensionTransportWorks: Boolean(envOk && createOk && detailsOk),
    environmentsListed: envOk,
    taskCreated: report.rpc?.createTask?.ok === true,
    taskDetailsFetched: report.rpc?.taskDetails?.ok === true,
    terminalTaskObserved: isTerminalTask(report.finalTaskSummary),
    failure: report.error?.message ?? report.rpc?.environments?.error?.message ?? report.rpc?.createTask?.error?.message ?? null
  };
}

function summarizeAuth(raw) {
  const tokens = raw.tokens && typeof raw.tokens === "object" ? raw.tokens : raw;
  const idClaims = decodeJwt(tokens.id_token);
  const accessClaims = decodeJwt(tokens.access_token);
  const authClaims =
    idClaims?.["https://api.openai.com/auth"] ??
    accessClaims?.["https://api.openai.com/auth"] ??
    {};
  return {
    authPath: AUTH_PATH,
    authMode: raw.auth_mode ?? null,
    hasAccountId: Boolean(tokens.account_id ?? authClaims.chatgpt_account_id),
    hasAccessToken: Boolean(tokens.access_token),
    hasRefreshToken: Boolean(tokens.refresh_token),
    accessTokenExpiresAt: jwtExpiresAt(tokens.access_token),
    isFedrampAccount: Boolean(authClaims.chatgpt_account_is_fedramp)
  };
}

function sanitizeAuthStatus(data) {
  if (!data || typeof data !== "object") return data ?? null;
  return {
    ...data,
    accountId: data.accountId ? "<redacted>" : undefined,
    hasAccountId: Boolean(data.hasAccountId ?? data.accountId)
  };
}

function summaryForConsole(report) {
  return {
    origin: report.origin,
    extensionId: report.extensionId ?? null,
    verdict: report.verdict,
    environments: pickResult(report.rpc?.environments),
    createTask: report.rpc?.createTask ? pickResult(report.rpc.createTask) : "not_requested",
    taskDetails: report.rpc?.taskDetails ? pickResult(report.rpc.taskDetails) : "not_requested",
    taskId: report.taskId ?? report.createdTaskId ?? null,
    evidence: {
      json: JSON_OUT,
      markdown: MD_OUT
    }
  };
}

function pickResult(result) {
  if (!result) return null;
  return {
    ok: result.ok,
    transportOk: result.transportOk,
    extensionOk: result.extensionOk,
    error: result.error?.message ?? null
  };
}

function markdownReport(report) {
  const lines = [
    "# Extension Transport Spike",
    "",
    `Generated: ${report.generatedAt}`,
    `Origin: ${report.origin}`,
    `Browser: ${report.browser}`,
    `Extension ID: \`${report.extensionId ?? "n/a"}\``,
    `Base URL: ${report.baseUrl}`,
    "",
    "## Route Tested",
    "",
    "```text",
    "web-demo page -> external extension message -> MV3 service worker -> ChatGPT backend Codex routes",
    "```",
    "",
    "## Results",
    "",
    markdownResult("PING", report.rpc?.ping),
    markdownResult("AUTH_IMPORT_JSON", report.rpc?.authImport),
    markdownResult("AUTH_STATUS", report.rpc?.authStatus),
    markdownResult("GET /wham/environments", report.rpc?.environments),
    markdownResult("POST /wham/tasks", report.rpc?.createTask),
    markdownResult("GET /wham/tasks/{task_id}", report.rpc?.taskDetails),
    "",
    "## Created Task",
    "",
    report.taskId
      ? `Task: \`${report.taskId}\`\n\nTask URL: ${report.taskUrl}`
      : "No task id was available.",
    "",
    "## Verdict",
    "",
    "```json",
    JSON.stringify(report.verdict, null, 2),
    "```",
    "",
    "## Environment Summary",
    "",
    "```json",
    JSON.stringify(report.environmentSummary ?? null, null, 2),
    "```",
    "",
    "## Poll Summary",
    "",
    "```json",
    JSON.stringify(report.poll ?? [], null, 2),
    "```",
    "",
    "## Network Events",
    "",
    "```json",
    JSON.stringify(report.networkEvents, null, 2),
    "```",
    ""
  ];
  return `${lines.join("\n")}\n`;
}

function markdownResult(label, result) {
  if (!result) return `- ${label}: not requested`;
  return `- ${label}: ok=${result.ok}, transportOk=${result.transportOk}, extensionOk=${result.extensionOk}, error=${result.error?.message ?? "n/a"}`;
}

function redactNetworkEvents(events) {
  return events.map((event) => ({
    ...event,
    headers: sanitizeHeaders(event.headers ?? {})
  }));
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

function redactExtensionUrl(url) {
  try {
    const parsed = new URL(url);
    return `${parsed.protocol}//${parsed.host}${parsed.pathname}`;
  } catch {
    return url;
  }
}

function jwtExpiresAt(jwt) {
  const claims = decodeJwt(jwt);
  return typeof claims?.exp === "number" ? new Date(claims.exp * 1000).toISOString() : null;
}

function decodeJwt(jwt) {
  if (typeof jwt !== "string") return null;
  const parts = jwt.split(".");
  if (parts.length < 2) return null;
  try {
    return JSON.parse(Buffer.from(base64UrlToBase64(parts[1]), "base64").toString("utf8"));
  } catch {
    return null;
  }
}

function base64UrlToBase64(value) {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/");
  return padded + "=".repeat((4 - (padded.length % 4)) % 4);
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
