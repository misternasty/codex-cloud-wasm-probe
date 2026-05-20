#!/usr/bin/env node
import http from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const CLIENT_ID = "app_EMoamEEZ73f0CkXaXp7hrann";
const DEFAULT_BASE_URL = "https://chatgpt.com/backend-api";
const DEFAULT_AUTH_PATH = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
  "auth.json"
);

const config = {
  host: process.env.CODEX_BRIDGE_HOST ?? "127.0.0.1",
  port: Number(process.env.CODEX_BRIDGE_PORT ?? "8787"),
  authPath: path.resolve(process.env.CODEX_AUTH_JSON ?? DEFAULT_AUTH_PATH),
  baseUrl: normalizeBaseUrl(process.env.CODEX_CLOUD_TASKS_BASE_URL ?? DEFAULT_BASE_URL),
  refreshUrl: process.env.CODEX_REFRESH_TOKEN_URL_OVERRIDE ?? "https://auth.openai.com/oauth/token"
};

const server = http.createServer(async (req, res) => {
  try {
    if (req.method === "OPTIONS") {
      sendJson(res, 204, null);
      return;
    }

    const url = new URL(req.url ?? "/", `http://${req.headers.host ?? "127.0.0.1"}`);
    if (req.method === "GET" && url.pathname === "/api/bridge/status") {
      const auth = await loadBridgeAuth();
      sendJson(res, 200, {
        ok: true,
        baseUrl: config.baseUrl,
        authPath: config.authPath,
        authMode: auth.authMode,
        accountId: auth.accountId ?? null,
        hasAccessToken: Boolean(auth.accessToken),
        accessTokenExpiresAt: auth.accessTokenExpiresAt,
        accessTokenExpiresInSeconds: secondsUntil(auth.accessTokenExpiresAt),
        hasRefreshToken: Boolean(auth.refreshToken)
      });
      return;
    }

    if (req.method === "GET" && url.pathname === "/api/bridge/environments") {
      const payload = await upstreamJson("/wham/environments", { method: "GET" });
      sendJson(res, 200, payload);
      return;
    }

    if (req.method === "POST" && url.pathname === "/api/bridge/tasks") {
      const body = await readJson(req);
      const requestBody = await resolveCreateTaskRequest(body);
      const payload = await upstreamJson("/wham/tasks", {
        method: "POST",
        body: JSON.stringify(requestBody)
      });
      sendJson(res, 200, payload);
      return;
    }

    if (req.method === "GET" && url.pathname.startsWith("/api/bridge/tasks/")) {
      const taskId = decodeURIComponent(url.pathname.slice("/api/bridge/tasks/".length));
      assertSafePathSegment(taskId);
      const payload = await upstreamJson(`/wham/tasks/${encodeURIComponent(taskId)}`, {
        method: "GET"
      });
      sendJson(res, 200, payload);
      return;
    }

    sendJson(res, 404, { error: "not_found" });
  } catch (error) {
    sendJson(res, statusForError(error), {
      error: error.code ?? "bridge_error",
      message: error.publicMessage ?? error.message ?? String(error)
    });
  }
});

server.listen(config.port, config.host, () => {
  console.log(`codex cloud bridge listening on http://${config.host}:${config.port}`);
  console.log(`base URL: ${config.baseUrl}`);
  console.log(`auth JSON: ${config.authPath}`);
});

async function resolveCreateTaskRequest(body) {
  if (body && typeof body === "object" && body.requestBody && typeof body.requestBody === "object") {
    const requestBody = structuredClone(body.requestBody);
    if (!requestBody.new_task || typeof requestBody.new_task !== "object") {
      throw publicError(400, "invalid_request_body", "requestBody.new_task is required");
    }
    if (
      !requestBody.new_task.environment_id ||
      requestBody.new_task.environment_id === "auto" ||
      requestBody.new_task.environment_id === "__auto__"
    ) {
      const selected = await selectEnvironment();
      requestBody.new_task.environment_id = selected.id;
    }
    return requestBody;
  }

  if (body && typeof body === "object" && typeof body.prompt === "string") {
    const selected =
      typeof body.environmentId === "string" && body.environmentId.trim()
        ? { id: body.environmentId.trim() }
        : await selectEnvironment();

    return {
      new_task: {
        environment_id: selected.id,
        branch: typeof body.gitRef === "string" && body.gitRef.trim() ? body.gitRef.trim() : "main",
        run_environment_in_qa_mode: Boolean(body.qaMode)
      },
      input_items: [
        {
          type: "message",
          role: "user",
          content: [{ content_type: "text", text: body.prompt }]
        }
      ],
      ...(Number(body.bestOfN) > 1
        ? { metadata: { best_of_n: Math.floor(Number(body.bestOfN)) } }
        : {})
    };
  }

  throw publicError(400, "invalid_request", "expected requestBody or prompt");
}

async function selectEnvironment() {
  const envs = await upstreamJson("/wham/environments", { method: "GET" });
  if (!Array.isArray(envs) || envs.length === 0) {
    throw publicError(409, "no_environment", "no Codex Cloud environments are available");
  }
  const requested = process.env.CODEX_BRIDGE_ENVIRONMENT;
  if (requested) {
    const byId = envs.find((env) => env?.id === requested);
    const byLabel = envs.find(
      (env) => typeof env?.label === "string" && env.label.toLowerCase() === requested.toLowerCase()
    );
    if (byId || byLabel) {
      return byId ?? byLabel;
    }
    throw publicError(404, "environment_not_found", "CODEX_BRIDGE_ENVIRONMENT did not match an available environment");
  }
  return (
    envs.find((env) => env?.is_pinned === true) ??
    [...envs].sort((a, b) => Number(b?.task_count ?? 0) - Number(a?.task_count ?? 0))[0]
  );
}

async function upstreamJson(route, init) {
  const auth = await loadBridgeAuth();
  const headers = await authHeaders(auth);
  if (init.body) {
    headers.set("Content-Type", "application/json");
  }

  const url = `${config.baseUrl}${route}`;
  let response = await fetch(url, { ...init, headers });

  if (response.status === 401 && auth.refreshToken) {
    await refreshAuthTokens(auth);
    const refreshed = await loadBridgeAuth();
    const retryHeaders = await authHeaders(refreshed);
    if (init.body) {
      retryHeaders.set("Content-Type", "application/json");
    }
    response = await fetch(url, { ...init, headers: retryHeaders });
  }

  const text = await response.text();
  let payload = null;
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = { raw: text };
    }
  }

  if (!response.ok) {
    throw publicError(response.status, "upstream_error", `upstream ${init.method} ${route} failed: ${response.status}`, payload);
  }
  return payload;
}

async function authHeaders(auth) {
  if (!auth.accessToken) {
    throw publicError(401, "missing_access_token", "auth.json does not contain an access token");
  }

  if (shouldRefresh(auth.accessTokenExpiresAt) && auth.refreshToken) {
    await refreshAuthTokens(auth);
    auth = await loadBridgeAuth();
  }

  const headers = new Headers();
  headers.set("Authorization", `Bearer ${auth.accessToken}`);
  headers.set("User-Agent", "codex-cloud-wasm-probe-bridge/0.1");
  if (auth.accountId) {
    headers.set("ChatGPT-Account-ID", auth.accountId);
  }
  if (auth.isFedrampAccount) {
    headers.set("X-OpenAI-Fedramp", "true");
  }
  return headers;
}

async function loadBridgeAuth() {
  let raw;
  try {
    raw = JSON.parse(await fs.readFile(config.authPath, "utf8"));
  } catch (error) {
    throw publicError(401, "auth_json_missing", `failed to read auth.json at ${config.authPath}: ${error.message}`);
  }

  const tokens = raw.tokens && typeof raw.tokens === "object" ? raw.tokens : {};
  const idClaims = decodeJwt(tokens.id_token);
  const accessClaims = decodeJwt(tokens.access_token);
  const authClaims =
    idClaims?.["https://api.openai.com/auth"] ??
    accessClaims?.["https://api.openai.com/auth"] ??
    {};

  return {
    raw,
    authMode: raw.auth_mode ?? null,
    accessToken: tokens.access_token,
    refreshToken: tokens.refresh_token,
    idToken: tokens.id_token,
    accountId: tokens.account_id ?? authClaims.chatgpt_account_id ?? null,
    isFedrampAccount: Boolean(authClaims.chatgpt_account_is_fedramp),
    accessTokenExpiresAt: jwtExpiresAt(tokens.access_token)
  };
}

async function refreshAuthTokens(auth) {
  if (!auth.refreshToken) {
    throw publicError(401, "missing_refresh_token", "auth.json does not contain a refresh token");
  }

  const response = await fetch(config.refreshUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "User-Agent": "codex-cloud-wasm-probe-bridge/0.1"
    },
    body: JSON.stringify({
      client_id: CLIENT_ID,
      grant_type: "refresh_token",
      refresh_token: auth.refreshToken
    })
  });

  const text = await response.text();
  let payload = {};
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = { raw: text };
    }
  }

  if (!response.ok) {
    throw publicError(response.status, "token_refresh_failed", `token refresh failed: ${response.status}`, payload);
  }

  const updated = structuredClone(auth.raw);
  updated.tokens = updated.tokens && typeof updated.tokens === "object" ? updated.tokens : {};
  if (payload.id_token) updated.tokens.id_token = payload.id_token;
  if (payload.access_token) updated.tokens.access_token = payload.access_token;
  if (payload.refresh_token) updated.tokens.refresh_token = payload.refresh_token;
  updated.last_refresh = new Date().toISOString();

  await fs.writeFile(config.authPath, `${JSON.stringify(updated, null, 2)}\n`, { mode: 0o600 });
}

async function readJson(req) {
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(chunk);
  }
  const text = Buffer.concat(chunks).toString("utf8");
  if (!text.trim()) {
    return {};
  }
  try {
    return JSON.parse(text);
  } catch {
    throw publicError(400, "invalid_json", "request body is not valid JSON");
  }
}

function sendJson(res, status, payload) {
  res.writeHead(status, {
    "Access-Control-Allow-Origin": "http://127.0.0.1:5173",
    "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Content-Type": "application/json; charset=utf-8"
  });
  if (status === 204) {
    res.end();
  } else {
    res.end(JSON.stringify(payload, null, 2));
  }
}

function normalizeBaseUrl(input) {
  let value = input.replace(/\/+$/, "");
  if ((value.startsWith("https://chatgpt.com") || value.startsWith("https://chat.openai.com")) && !value.includes("/backend-api")) {
    value = `${value}/backend-api`;
  }
  return value;
}

function shouldRefresh(expiresAt) {
  if (!expiresAt) return false;
  return Date.parse(expiresAt) - Date.now() < 5 * 60 * 1000;
}

function secondsUntil(isoDate) {
  if (!isoDate) return null;
  return Math.floor((Date.parse(isoDate) - Date.now()) / 1000);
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

function assertSafePathSegment(value) {
  if (!value || value.includes("/") || value.includes("?") || value.includes("#")) {
    throw publicError(400, "invalid_path_argument", "task id is not a safe path segment");
  }
}

function publicError(status, code, message, upstreamPayload = null) {
  const error = new Error(message);
  error.status = status;
  error.code = code;
  error.publicMessage = upstreamPayload
    ? `${message}; upstream body: ${JSON.stringify(upstreamPayload).slice(0, 2000)}`
    : message;
  return error;
}

function statusForError(error) {
  return Number.isInteger(error.status) ? error.status : 500;
}

