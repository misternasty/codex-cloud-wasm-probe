import { appError, assertObject } from "../rpc/rpc-types.mjs";

export function normalizeAuthJson(raw) {
  assertObject(raw, "authJson");
  const tokens = raw.tokens && typeof raw.tokens === "object" ? raw.tokens : raw;
  const accessToken = tokens.access_token ?? tokens.accessToken ?? null;
  const refreshToken = tokens.refresh_token ?? tokens.refreshToken ?? null;
  const idToken = tokens.id_token ?? tokens.idToken ?? null;
  const idClaims = decodeJwt(idToken);
  const accessClaims = decodeJwt(accessToken);
  const authClaims =
    idClaims?.["https://api.openai.com/auth"] ??
    accessClaims?.["https://api.openai.com/auth"] ??
    {};

  return {
    raw: structuredClone(raw),
    authMode: raw.auth_mode ?? raw.authMode ?? null,
    accessToken,
    refreshToken,
    idToken,
    accountId:
      tokens.account_id ??
      tokens.accountId ??
      raw.account_id ??
      raw.accountId ??
      authClaims.chatgpt_account_id ??
      null,
    isFedrampAccount: Boolean(authClaims.chatgpt_account_is_fedramp),
    accessTokenExpiresAt: jwtExpiresAt(accessToken)
  };
}

export function requireAccessToken(auth) {
  if (!auth?.accessToken) {
    throw appError("missing_access_token", "Imported auth JSON does not contain an access token");
  }
}

export function statusFromAuth(auth) {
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

export function emptyAuthStatus() {
  return { hasAuth: false };
}

export function shouldRefresh(expiresAt) {
  if (!expiresAt) return false;
  return Date.parse(expiresAt) - Date.now() < 5 * 60 * 1000;
}

export function secondsUntil(isoDate) {
  if (!isoDate) return null;
  return Math.floor((Date.parse(isoDate) - Date.now()) / 1000);
}

export function jwtExpiresAt(jwt) {
  const claims = decodeJwt(jwt);
  return typeof claims?.exp === "number" ? new Date(claims.exp * 1000).toISOString() : null;
}

export function decodeJwt(jwt) {
  if (typeof jwt !== "string") return null;
  const parts = jwt.split(".");
  if (parts.length < 2) return null;
  try {
    return JSON.parse(decodeBase64UrlJson(parts[1]));
  } catch {
    return null;
  }
}

function decodeBase64UrlJson(value) {
  if (typeof Buffer !== "undefined") {
    return Buffer.from(base64UrlToBase64(value), "base64").toString("utf8");
  }
  return atob(base64UrlToBase64(value));
}

function base64UrlToBase64(value) {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/");
  return padded + "=".repeat((4 - (padded.length % 4)) % 4);
}
