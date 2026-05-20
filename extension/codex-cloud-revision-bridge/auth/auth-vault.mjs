import {
  emptyAuthStatus,
  normalizeAuthJson,
  requireAccessToken,
  shouldRefresh,
  statusFromAuth
} from "./auth-json-normalizer.mjs";
import { applyTokenRefresh, requestTokenRefresh } from "./token-refresh.mjs";
import { appError } from "../rpc/rpc-types.mjs";

export const AUTH_STORAGE_KEY = "codexAuthRaw";

export class AuthVault {
  constructor({ chromeApi = globalThis.chrome, fetchImpl = globalThis.fetch.bind(globalThis) } = {}) {
    this.chrome = chromeApi;
    this.fetchImpl = fetchImpl;
  }

  async importAuthJson(raw) {
    const auth = normalizeAuthJson(raw);
    requireAccessToken(auth);
    await this.hardenSessionStorage();
    await this.chrome.storage.session.set({ [AUTH_STORAGE_KEY]: auth.raw });
    return statusFromAuth(auth);
  }

  async getStatus() {
    const auth = await this.loadAuth({ required: false });
    return auth ? statusFromAuth(auth) : emptyAuthStatus();
  }

  async getAuthForRequest() {
    const status = await this.refreshIfNeeded();
    if (!status.hasAuth) {
      throw appError("auth_missing", "No auth JSON has been imported into extension session storage");
    }
    const auth = await this.loadAuth({ required: true });
    requireAccessToken(auth);
    return {
      accessToken: auth.accessToken,
      refreshToken: auth.refreshToken,
      accountId: auth.accountId,
      isFedrampAccount: auth.isFedrampAccount,
      accessTokenExpiresAt: auth.accessTokenExpiresAt
    };
  }

  async refreshIfNeeded() {
    const auth = await this.loadAuth({ required: false });
    if (!auth) return emptyAuthStatus();
    if (shouldRefresh(auth.accessTokenExpiresAt) && auth.refreshToken) {
      return this.forceRefresh();
    }
    return statusFromAuth(auth);
  }

  async forceRefresh() {
    const auth = await this.loadAuth({ required: true });
    const payload = await requestTokenRefresh(auth.refreshToken, { fetchImpl: this.fetchImpl });
    const updated = applyTokenRefresh(auth.raw, payload);
    await this.chrome.storage.session.set({ [AUTH_STORAGE_KEY]: updated });
    return statusFromAuth(normalizeAuthJson(updated));
  }

  async clear() {
    await this.chrome.storage.session.remove(AUTH_STORAGE_KEY);
    return emptyAuthStatus();
  }

  async loadAuth({ required }) {
    const stored = await this.chrome.storage.session.get(AUTH_STORAGE_KEY);
    const raw = stored?.[AUTH_STORAGE_KEY];
    if (!raw) {
      if (required) {
        throw appError("auth_missing", "No auth JSON has been imported into extension session storage");
      }
      return null;
    }
    return normalizeAuthJson(raw);
  }

  async hardenSessionStorage() {
    try {
      await this.chrome.storage.session.setAccessLevel({ accessLevel: "TRUSTED_CONTEXTS" });
    } catch {
      // Older Chromium builds may not expose setAccessLevel on storage.session.
    }
  }
}
