import { appError, parseResponseBody, summarizeUpstreamError } from "../rpc/rpc-types.mjs";

export const CLIENT_ID = "app_EMoamEEZ73f0CkXaXp7hrann";
export const REFRESH_URL = "https://auth.openai.com/oauth/token";

export async function requestTokenRefresh(refreshToken, { fetchImpl = globalThis.fetch.bind(globalThis) } = {}) {
  if (!refreshToken) {
    throw appError("missing_refresh_token", "Stored auth does not contain a refresh token");
  }

  const response = await fetchImpl(REFRESH_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      client_id: CLIENT_ID,
      grant_type: "refresh_token",
      refresh_token: refreshToken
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
  return payload;
}

export function applyTokenRefresh(raw, payload, refreshedAt = new Date()) {
  const updated = structuredClone(raw);
  updated.tokens = updated.tokens && typeof updated.tokens === "object" ? updated.tokens : {};
  if (payload.id_token) updated.tokens.id_token = payload.id_token;
  if (payload.access_token) updated.tokens.access_token = payload.access_token;
  if (payload.refresh_token) updated.tokens.refresh_token = payload.refresh_token;
  updated.last_refresh = refreshedAt.toISOString();
  return updated;
}
