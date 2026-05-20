import { appError } from "../rpc/rpc-types.mjs";

export const DEFAULT_DEMO_UPLOAD_URL = "http://127.0.0.1:8788/demo/revision-manifests";

export async function uploadManifest(targetUrl, manifest, metadata, { fetchImpl = globalThis.fetch.bind(globalThis) } = {}) {
  assertAllowedUploadTarget(targetUrl);
  const uploadedAt = new Date().toISOString();
  const response = await fetchImpl(targetUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      job_id: metadata.jobId,
      task_id: metadata.taskId,
      manifest_path: metadata.manifestPath,
      manifest,
      uploaded_at: uploadedAt
    })
  });

  const text = await response.text();
  let payload = null;
  try {
    payload = text ? JSON.parse(text) : null;
  } catch {
    payload = { raw: text.slice(0, 1000) };
  }

  if (!response.ok) {
    throw appError("manifest_upload_failed", `Manifest upload failed with HTTP ${response.status}`, {
      status: response.status,
      body: payload
    });
  }
  return {
    ok: true,
    uploadedAt,
    response: summarizeUploadResponse(payload)
  };
}

export function assertAllowedUploadTarget(targetUrl) {
  let url;
  try {
    url = new URL(targetUrl);
  } catch {
    throw appError("invalid_upload_target", "upload target URL is invalid");
  }
  const isLocalhost = url.protocol === "http:" && url.hostname === "127.0.0.1";
  if (!isLocalhost || url.pathname !== "/demo/revision-manifests") {
    throw appError("upload_target_not_allowed", "demo upload target must be http://127.0.0.1:<port>/demo/revision-manifests");
  }
}

function summarizeUploadResponse(payload) {
  if (!payload || typeof payload !== "object") return payload;
  return {
    ok: payload.ok === true,
    receivedJobId: payload.receivedJobId ?? null,
    storedPath: payload.storedPath ?? null
  };
}
