import { appError, parseResponseBody, summarizeUpstreamError } from "../rpc/rpc-types.mjs";

export const DEFAULT_BASE_URL = "https://chatgpt.com/backend-api";

export class CodexCloudClient {
  constructor({ authVault, baseUrl = DEFAULT_BASE_URL, fetchImpl = globalThis.fetch.bind(globalThis) } = {}) {
    if (!authVault) {
      throw appError("missing_auth_vault", "CodexCloudClient requires an AuthVault");
    }
    this.authVault = authVault;
    this.baseUrl = baseUrl.replace(/\/+$/, "");
    this.fetchImpl = fetchImpl;
  }

  async listEnvironments() {
    return this.upstreamJson("/wham/environments", { method: "GET" });
  }

  async createTask(body) {
    return this.upstreamJson("/wham/tasks", {
      method: "POST",
      body: JSON.stringify(body)
    });
  }

  async getTask(taskId) {
    return this.upstreamJson(`/wham/tasks/${encodeURIComponent(taskId)}`, { method: "GET" });
  }

  async upstreamJson(route, init) {
    const url = `${this.baseUrl}${route}`;
    let response = await this.fetchImpl(url, {
      ...init,
      headers: await this.authHeaders(Boolean(init.body))
    });

    if (response.status === 401) {
      await this.authVault.forceRefresh();
      response = await this.fetchImpl(url, {
        ...init,
        headers: await this.authHeaders(Boolean(init.body))
      });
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

  async authHeaders(jsonBody) {
    const auth = await this.authVault.getAuthForRequest();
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
}
