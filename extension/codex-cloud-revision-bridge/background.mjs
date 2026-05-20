const CLIENT_ID = "app_EMoamEEZ73f0CkXaXp7hrann";
const BASE_URL = "https://chatgpt.com/backend-api";
const REFRESH_URL = "https://auth.openai.com/oauth/token";
const AUTH_STORAGE_KEY = "codexAuthRaw";
const ALLOWED_ORIGINS = new Set(["http://127.0.0.1:5173"]);

chrome.runtime.onInstalled.addListener(() => {
  void hardenSessionStorage();
});

chrome.runtime.onStartup.addListener(() => {
  void hardenSessionStorage();
});

chrome.runtime.onMessageExternal.addListener((message, sender, sendResponse) => {
  void handleExternalMessage(message, sender)
    .then((data) => sendResponse({ ok: true, data }))
    .catch((error) => sendResponse({ ok: false, error: publicError(error) }));
  return true;
});

async function handleExternalMessage(message, sender) {
  assertAllowedSender(sender);
  assertObject(message, "message");

  switch (message.type) {
    case "PING":
      return {
        pong: true,
        extension: "codex-cloud-revision-bridge",
        version: chrome.runtime.getManifest().version
      };

    case "AUTH_IMPORT_JSON":
      return importAuthJson(message.authJson);

    case "AUTH_STATUS":
      return authStatus();

    case "AUTH_CLEAR":
      await chrome.storage.session.remove(AUTH_STORAGE_KEY);
      return { hasAuth: false };

    case "AUTH_REFRESH":
      return refreshStoredAuth();

    case "ENVIRONMENTS_LIST":
      return upstreamJson("/wham/environments", { method: "GET" });

    case "TASK_CREATE_MINIMAL":
      return createMinimalTask(message);

    case "TASK_GET":
      return getTask(message.taskId);

    default:
      throw appError("unsupported_rpc", `Unsupported extension RPC type: ${String(message.type)}`);
  }
}

async function importAuthJson(authJson) {
  const auth = normalizeAuthJson(authJson);
  if (!auth.accessToken) {
    throw appError("missing_access_token", "Imported auth JSON does not contain an access token");
  }
  await hardenSessionStorage();
  await chrome.storage.session.set({ [AUTH_STORAGE_KEY]: auth.raw });
  return statusFromAuth(auth);
}

async function authStatus() {
  const auth = await loadAuth({ required: false });
  return auth ? statusFromAuth(auth) : { hasAuth: false };
}

async function createMinimalTask(message) {
  assertSafePathSegment(message.environmentId, "environmentId");
  const prompt =
    typeof message.prompt === "string" && message.prompt.trim()
      ? message.prompt.trim()
      : "This is a Chrome extension transport test from codex-cloud-wasm-probe. Do not edit files or open a pull request. Respond with: extension transport test completed.";
  const branch = typeof message.branch === "string" && message.branch.trim() ? message.branch.trim() : "main";

  const requestBody = {
    new_task: {
      environment_id: message.environmentId,
      branch,
      run_environment_in_qa_mode: Boolean(message.qaMode)
    },
    input_items: [
      {
        type: "message",
        role: "user",
        content: [{ content_type: "text", text: prompt }]
      }
    ]
  };

  return upstreamJson("/wham/tasks", {
    method: "POST",
    body: JSON.stringify(requestBody)
  });
}

async function getTask(taskId) {
  assertSafePathSegment(taskId, "taskId");
  return upstreamJson(`/wham/tasks/${encodeURIComponent(taskId)}`, { method: "GET" });
}

async function upstreamJson(route, init) {
  const auth = await loadAuth({ required: true });
  const headers = await authHeaders(auth, Boolean(init.body));
  const url = `${BASE_URL}${route}`;
  let response = await fetch(url, { ...init, headers });

  if (response.status === 401 && auth.refreshToken) {
    await refreshStoredAuth();
    const refreshed = await loadAuth({ required: true });
    response = await fetch(url, { ...init, headers: await authHeaders(refreshed, Boolean(init.body)) });
  }

  const payload = await parseResponseBody(response);
  if (!response.ok) {
    throw appError(
      "upstream_error",
      `Upstream ${init.method} ${route} failed with HTTP ${response.status}`,
      {
        status: response.status,
        statusText: response.statusText,
        body: summarizeUpstreamError(payload)
      }
    );
  }
  return payload;
}

async function authHeaders(auth, jsonBody) {
  if (shouldRefresh(auth.accessTokenExpiresAt) && auth.refreshToken) {
    await refreshStoredAuth();
    auth = await loadAuth({ required: true });
  }

  const headers = new Headers();
  headers.set("Authorization", `Bearer ${auth.accessToken}`);
  if (jsonBody) {
    headers.set("Content-Type", "application/json");
  }
  if (auth.accountId) {
    headers.set("ChatGPT-Account-ID", auth.accountId);
  }
  if (auth.isFedrampAccount) {
    headers.set("X-OpenAI-Fedramp", "true");
  }
  return headers;
}

async function refreshStoredAuth() {
  const auth = await loadAuth({ required: true });
  if (!auth.refreshToken) {
    throw appError("missing_refresh_token", "Stored auth does not contain a refresh token");
  }

  const response = await fetch(REFRESH_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      client_id: CLIENT_ID,
      grant_type: "refresh_token",
      refresh_token: auth.refreshToken
    })
  });

  const payload = await parseResponseBody(response);
  if (!response.ok) {
    throw appError("token_refresh_failed", `Token refresh failed with HTTP ${response.status}`, {
      status: response.status,
      statusText: response.statusText,
      body: summarizeUpstreamError(payload)
    });
  }

  const updated = structuredClone(auth.raw);
  updated.tokens = updated.tokens && typeof updated.tokens === "object" ? updated.tokens : {};
  if (payload.id_token) updated.tokens.id_token = payload.id_token;
  if (payload.access_token) updated.tokens.access_token = payload.access_token;
  if (payload.refresh_token) updated.tokens.refresh_token = payload.refresh_token;
  updated.last_refresh = new Date().toISOString();

  await chrome.storage.session.set({ [AUTH_STORAGE_KEY]: updated });
  return statusFromAuth(normalizeAuthJson(updated));
}

async function loadAuth({ required }) {
  const stored = await chrome.storage.session.get(AUTH_STORAGE_KEY);
  const raw = stored?.[AUTH_STORAGE_KEY];
  if (!raw) {
    if (required) {
      throw appError("auth_missing", "No auth JSON has been imported into extension session storage");
    }
    return null;
  }
  return normalizeAuthJson(raw);
}

function normalizeAuthJson(raw) {
  assertObject(raw, "authJson");
  const tokens = raw.tokens && typeof raw.tokens === "object" ? raw.tokens : raw;
  const idClaims = decodeJwt(tokens.id_token ?? tokens.idToken);
  const accessClaims = decodeJwt(tokens.access_token ?? tokens.accessToken);
  const authClaims =
    idClaims?.["https://api.openai.com/auth"] ??
    accessClaims?.["https://api.openai.com/auth"] ??
    {};

  return {
    raw: structuredClone(raw),
    authMode: raw.auth_mode ?? raw.authMode ?? null,
    accessToken: tokens.access_token ?? tokens.accessToken ?? null,
    refreshToken: tokens.refresh_token ?? tokens.refreshToken ?? null,
    idToken: tokens.id_token ?? tokens.idToken ?? null,
    accountId:
      tokens.account_id ??
      tokens.accountId ??
      raw.account_id ??
      raw.accountId ??
      authClaims.chatgpt_account_id ??
      null,
    isFedrampAccount: Boolean(authClaims.chatgpt_account_is_fedramp),
    accessTokenExpiresAt: jwtExpiresAt(tokens.access_token ?? tokens.accessToken),
    refreshTokenPresent: Boolean(tokens.refresh_token ?? tokens.refreshToken)
  };
}

function statusFromAuth(auth) {
  return {
    hasAuth: true,
    authMode: auth.authMode,
    hasAccountId: Boolean(auth.accountId),
    hasAccessToken: Boolean(auth.accessToken),
    hasRefreshToken: Boolean(auth.refreshToken),
    accessTokenExpiresAt: auth.accessTokenExpiresAt,
    accessTokenExpiresInSeconds: secondsUntil(auth.accessTokenExpiresAt),
    isFedrampAccount: auth.isFedrampAccount
  };
}

async function parseResponseBody(response) {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return { raw: text.slice(0, 1000) };
  }
}

function summarizeUpstreamError(payload) {
  if (!payload || typeof payload !== "object") return payload;
  const summary = {};
  for (const key of ["error", "message", "detail", "code", "raw"]) {
    if (payload[key] != null) summary[key] = String(payload[key]).slice(0, 1000);
  }
  return Object.keys(summary).length ? summary : { keys: Object.keys(payload).slice(0, 20) };
}

function assertAllowedSender(sender) {
  const origin = senderOrigin(sender);
  if (!origin || !ALLOWED_ORIGINS.has(origin)) {
    throw appError("forbidden_sender", `Sender origin is not allowed: ${origin ?? "unknown"}`);
  }
}

function senderOrigin(sender) {
  if (!sender?.url) return null;
  try {
    return new URL(sender.url).origin;
  } catch {
    return null;
  }
}

function assertObject(value, label) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw appError("invalid_request", `${label} must be an object`);
  }
}

function assertSafePathSegment(value, label) {
  if (typeof value !== "string" || !value || value.includes("/") || value.includes("?") || value.includes("#")) {
    throw appError("invalid_path_argument", `${label} must be a non-empty safe path segment`);
  }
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
    return JSON.parse(atob(base64UrlToBase64(parts[1])));
  } catch {
    return null;
  }
}

function base64UrlToBase64(value) {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/");
  return padded + "=".repeat((4 - (padded.length % 4)) % 4);
}

function appError(code, message, details = null) {
  const error = new Error(message);
  error.code = code;
  error.details = details;
  return error;
}

function publicError(error) {
  return {
    code: error?.code ?? "extension_error",
    message: error?.message ?? String(error),
    details: error?.details ?? null
  };
}

async function hardenSessionStorage() {
  try {
    await chrome.storage.session.setAccessLevel({ accessLevel: "TRUSTED_CONTEXTS" });
  } catch {
    // Older Chromium builds may not expose setAccessLevel on storage.session.
  }
}
