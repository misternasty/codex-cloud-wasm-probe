import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { webkit } from "playwright";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const webDemoDir = path.resolve(scriptDir, "..");
const repoRoot = path.resolve(webDemoDir, "..");

const AUTH_PATH = path.resolve(process.env.CODEX_AUTH_JSON ?? path.join(repoRoot, "auth.json"));
const ORIGIN = process.env.CODEX_BROWSER_SPIKE_ORIGIN ?? "http://127.0.0.1:5173";
const BASE_URL = normalizeBaseUrl(process.env.CODEX_CLOUD_TASKS_BASE_URL ?? "https://chatgpt.com/backend-api");
const REFRESH_URL = process.env.CODEX_REFRESH_TOKEN_URL_OVERRIDE ?? "https://auth.openai.com/oauth/token";
const CLIENT_ID = "app_EMoamEEZ73f0CkXaXp7hrann";
const OUT_DIR = path.join(repoRoot, "docs/evidence/browser-direct");
const JSON_OUT = path.join(OUT_DIR, "browser-direct-transport-spike.json");
const MD_OUT = path.join(OUT_DIR, "browser-direct-transport-spike.md");

const CREATE_TASK = process.argv.includes("--create-task") || process.env.CODEX_BROWSER_SPIKE_CREATE_TASK === "1";
const REFRESH = process.argv.includes("--refresh") || process.env.CODEX_BROWSER_SPIKE_REFRESH === "1";
const FALLBACK_ENVIRONMENT_ID = process.env.CODEX_BROWSER_SPIKE_ENVIRONMENT ?? null;
const EXISTING_TASK_ID = process.env.CODEX_BROWSER_SPIKE_TASK_ID ?? null;

const networkEvents = [];

await fs.mkdir(OUT_DIR, { recursive: true });

const auth = await loadAuth(AUTH_PATH);
const server = await startViteOrigin();

let browser;
let report;
try {
  browser = await webkit.launch({ headless: true });
  const page = await browser.newPage();
  captureNetwork(page);
  await page.goto(ORIGIN, { waitUntil: "domcontentloaded" });

  const inputs = {
    origin: ORIGIN,
    baseUrl: BASE_URL,
    refreshUrl: REFRESH_URL,
    clientId: CLIENT_ID,
    createTask: CREATE_TASK,
    refresh: REFRESH,
    fallbackEnvironmentId: FALLBACK_ENVIRONMENT_ID,
    existingTaskId: EXISTING_TASK_ID,
    auth: {
      accessToken: auth.accessToken,
      refreshToken: auth.refreshToken,
      accountId: auth.accountId,
      isFedrampAccount: auth.isFedrampAccount
    }
  };

  report = await page.evaluate(runBrowserSpike, inputs);
  report.networkEvents = redactNetworkEvents(networkEvents);

  if (report.refresh?.ok && report.refresh?.tokenResponse) {
    await persistRefreshedTokens(AUTH_PATH, report.refresh.tokenResponse);
    report.refresh.persistedToAuthJson = true;
    report.refresh.tokenResponse = summarizeTokenResponse(report.refresh.tokenResponse);
  }
} finally {
  if (browser) {
    await browser.close();
  }
  server.kill("SIGTERM");
}

report = redactReport({
  generatedAt: new Date().toISOString(),
  browser: "webkit",
  origin: ORIGIN,
  baseUrl: BASE_URL,
  refreshUrlOrigin: new URL(REFRESH_URL).origin,
  createTaskRequested: CREATE_TASK,
  refreshRequested: REFRESH,
  auth: {
    authPath: AUTH_PATH,
    accountId: auth.accountId,
    hasAccessToken: Boolean(auth.accessToken),
    hasRefreshToken: Boolean(auth.refreshToken),
    accessTokenExpiresAt: auth.accessTokenExpiresAt,
    isFedrampAccount: auth.isFedrampAccount
  },
  ...report
});

await fs.writeFile(JSON_OUT, `${JSON.stringify(report, null, 2)}\n`);
await fs.writeFile(MD_OUT, markdownReport(report));
console.log(JSON.stringify(summaryForConsole(report), null, 2));

function runBrowserSpike(inputs) {
  const taskIdFromResponse = (json) => json?.task?.id ?? json?.id ?? null;
  const headers = (json = false) => {
    const h = {
      Authorization: `Bearer ${inputs.auth.accessToken}`,
      "ChatGPT-Account-ID": inputs.auth.accountId
    };
    if (json) h["Content-Type"] = "application/json";
    if (inputs.auth.isFedrampAccount) {
      h["X-OpenAI-Fedramp"] = "true";
    }
    return h;
  };

  async function attempt(name, url, init) {
    const startedAt = performance.now();
    try {
      const response = await fetch(url, init);
      const text = await response.text();
      let json = null;
      try {
        json = text ? JSON.parse(text) : null;
      } catch {
        json = null;
      }
      return {
        name,
        ok: response.ok,
        corsVisible: true,
        status: response.status,
        statusText: response.statusText,
        type: response.type,
        url: response.url,
        elapsedMs: Math.round(performance.now() - startedAt),
        headerNames: [...response.headers.keys()].sort(),
        json,
        textPreview: json ? null : text.slice(0, 500)
      };
    } catch (error) {
      return {
        name,
        ok: false,
        corsVisible: false,
        elapsedMs: Math.round(performance.now() - startedAt),
        errorName: error?.name ?? "Error",
        errorMessage: error?.message ?? String(error)
      };
    }
  }

  return (async () => {
    const environments = await attempt(`${inputs.baseUrl}/wham/environments`, `${inputs.baseUrl}/wham/environments`, {
      method: "GET",
      mode: "cors",
      credentials: "omit",
      headers: headers()
    });

    const report = { environments };
    let selectedEnvironmentId = null;
    if (Array.isArray(environments.json) && environments.json.length > 0) {
      const selected =
        environments.json.find((env) => env?.is_pinned === true) ??
        [...environments.json].sort((a, b) => Number(b?.task_count ?? 0) - Number(a?.task_count ?? 0))[0];
      selectedEnvironmentId = selected?.id ?? null;
      report.environmentSummary = {
        count: environments.json.length,
        selectedEnvironmentId,
        labels: environments.json.map((env) => env?.label ?? null)
      };
    }
    selectedEnvironmentId = selectedEnvironmentId ?? inputs.fallbackEnvironmentId;

    if (inputs.createTask) {
      const requestBody = {
        new_task: {
          environment_id: selectedEnvironmentId ?? "missing-browser-env",
          branch: "main",
          run_environment_in_qa_mode: false
        },
        input_items: [
          {
            type: "message",
            role: "user",
            content: [
              {
                content_type: "text",
                text: "This is a direct browser transport CORS test from codex-cloud-wasm-probe. Do not edit files or open a pull request. Respond with: direct browser transport test completed."
              }
            ]
          }
        ]
      };

      report.createTask = await attempt(`${inputs.baseUrl}/wham/tasks`, `${inputs.baseUrl}/wham/tasks`, {
        method: "POST",
        mode: "cors",
        credentials: "omit",
        headers: headers(true),
        body: JSON.stringify(requestBody)
      });

      const taskId = taskIdFromResponse(report.createTask.json);
      report.createdTaskId = taskId;
      if (taskId || inputs.existingTaskId) {
        const detailsTaskId = taskId ?? inputs.existingTaskId;
        report.taskDetails = await attempt(
          `${inputs.baseUrl}/wham/tasks/{task_id}`,
          `${inputs.baseUrl}/wham/tasks/${encodeURIComponent(detailsTaskId)}`,
          {
            method: "GET",
            mode: "cors",
            credentials: "omit",
            headers: headers()
          }
        );
      }
    } else if (inputs.existingTaskId) {
      report.taskDetails = await attempt(
        `${inputs.baseUrl}/wham/tasks/{task_id}`,
        `${inputs.baseUrl}/wham/tasks/${encodeURIComponent(inputs.existingTaskId)}`,
        {
          method: "GET",
          mode: "cors",
          credentials: "omit",
          headers: headers()
        }
      );
    }

    if (inputs.refresh) {
      const refresh = await attempt("https://auth.openai.com/oauth/token", inputs.refreshUrl, {
        method: "POST",
        mode: "cors",
        credentials: "omit",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          client_id: inputs.clientId,
          grant_type: "refresh_token",
          refresh_token: inputs.auth.refreshToken
        })
      });
      report.refresh = {
        ...refresh,
        tokenResponse: refresh.ok ? refresh.json : null
      };
    }

    return report;
  })();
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
    await new Promise((resolve) => setTimeout(resolve, 250));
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

function captureNetwork(page) {
  page.on("request", (request) => {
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
  page.on("response", async (response) => {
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
  page.on("requestfailed", (request) => {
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

async function loadAuth(authPath) {
  const raw = JSON.parse(await fs.readFile(authPath, "utf8"));
  const tokens = raw.tokens ?? {};
  const idClaims = decodeJwt(tokens.id_token);
  const accessClaims = decodeJwt(tokens.access_token);
  const authClaims =
    idClaims?.["https://api.openai.com/auth"] ??
    accessClaims?.["https://api.openai.com/auth"] ??
    {};

  return {
    raw,
    accessToken: tokens.access_token,
    refreshToken: tokens.refresh_token,
    accountId: tokens.account_id ?? authClaims.chatgpt_account_id ?? null,
    accessTokenExpiresAt: jwtExpiresAt(tokens.access_token),
    isFedrampAccount: Boolean(authClaims.chatgpt_account_is_fedramp)
  };
}

async function persistRefreshedTokens(authPath, tokenResponse) {
  const raw = JSON.parse(await fs.readFile(authPath, "utf8"));
  raw.tokens = raw.tokens ?? {};
  if (tokenResponse.id_token) raw.tokens.id_token = tokenResponse.id_token;
  if (tokenResponse.access_token) raw.tokens.access_token = tokenResponse.access_token;
  if (tokenResponse.refresh_token) raw.tokens.refresh_token = tokenResponse.refresh_token;
  raw.last_refresh = new Date().toISOString();
  await fs.writeFile(authPath, `${JSON.stringify(raw, null, 2)}\n`, { mode: 0o600 });
}

function summarizeTokenResponse(tokenResponse) {
  return {
    hasIdToken: Boolean(tokenResponse?.id_token),
    hasAccessToken: Boolean(tokenResponse?.access_token),
    hasRefreshToken: Boolean(tokenResponse?.refresh_token),
    accessTokenExpiresAt: jwtExpiresAt(tokenResponse?.access_token)
  };
}

function redactReport(report) {
  const cloned = structuredClone(report);
  for (const key of ["environments", "createTask", "taskDetails", "refresh"]) {
    if (cloned[key]?.json) {
      cloned[key].json = summarizePayload(key, cloned[key].json);
    }
  }
  return cloned;
}

function summarizePayload(key, json) {
  if (key === "environments" && Array.isArray(json)) {
    return {
      count: json.length,
      environments: json.map((env) => ({
        id: env?.id,
        label: env?.label ?? null,
        is_pinned: env?.is_pinned ?? null,
        task_count: env?.task_count ?? null
      }))
    };
  }
  if (key === "createTask") {
    return {
      taskId: json?.task?.id ?? json?.id ?? null,
      title: json?.task?.title ?? null,
      keys: json && typeof json === "object" ? Object.keys(json) : []
    };
  }
  if (key === "taskDetails") {
    return {
      taskId: json?.task?.id ?? null,
      title: json?.task?.title ?? null,
      assistantStatus: json?.current_assistant_turn?.turn_status ?? null,
      keys: json && typeof json === "object" ? Object.keys(json) : []
    };
  }
  if (key === "refresh") {
    return summarizeTokenResponse(json);
  }
  return json;
}

function summaryForConsole(report) {
  return {
    origin: report.origin,
    environments: pickResult(report.environments),
    createTask: report.createTask ? pickResult(report.createTask) : "not_requested",
    taskDetails: report.taskDetails ? pickResult(report.taskDetails) : "not_requested",
    refresh: report.refresh ? pickResult(report.refresh) : "not_requested",
    createdTaskId: report.createdTaskId ?? null,
    evidence: {
      json: JSON_OUT,
      markdown: MD_OUT
    }
  };
}

function pickResult(result) {
  return {
    ok: result.ok,
    corsVisible: result.corsVisible,
    status: result.status ?? null,
    errorName: result.errorName ?? null,
    errorMessage: result.errorMessage ?? null
  };
}

function markdownReport(report) {
  const lines = [
    "# Browser Direct Transport Spike",
    "",
    `Generated: ${report.generatedAt}`,
    `Origin: ${report.origin}`,
    `Browser: ${report.browser}`,
    `Base URL: ${report.baseUrl}`,
    `Refresh URL origin: ${report.refreshUrlOrigin}`,
    "",
    "## Results",
    "",
    markdownResult("GET /wham/environments", report.environments),
    markdownResult("POST /wham/tasks", report.createTask),
    markdownResult("GET /wham/tasks/{task_id}", report.taskDetails),
    markdownResult("POST /oauth/token", report.refresh),
    "",
    "## Created Task",
    "",
    report.createdTaskId
      ? `Created task: \`${report.createdTaskId}\`\n\nTask URL: https://chatgpt.com/codex/tasks/${report.createdTaskId}`
      : "No task was created.",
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
  return `- ${label}: ok=${result.ok}, corsVisible=${result.corsVisible}, status=${result.status ?? "n/a"}, error=${result.errorMessage ?? "n/a"}`;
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
    if (lower === "authorization") {
      out[key] = "<redacted>";
    } else if (lower.includes("token") || lower.includes("cookie")) {
      out[key] = "<redacted>";
    } else {
      out[key] = value;
    }
  }
  return out;
}

function normalizeBaseUrl(input) {
  let value = input.replace(/\/+$/, "");
  if ((value.startsWith("https://chatgpt.com") || value.startsWith("https://chat.openai.com")) && !value.includes("/backend-api")) {
    value = `${value}/backend-api`;
  }
  return value;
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
