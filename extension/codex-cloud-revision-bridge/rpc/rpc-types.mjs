export const ALLOWED_EXTERNAL_ORIGINS = new Set(["http://127.0.0.1:5173"]);

export function appError(code, message, details = null) {
  const error = new Error(message);
  error.code = code;
  error.details = details;
  return error;
}

export function publicError(error) {
  return {
    code: error?.code ?? "extension_error",
    message: error?.message ?? String(error),
    details: error?.details ?? null
  };
}

export function assertObject(value, label) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw appError("invalid_request", `${label} must be an object`);
  }
}

export function assertSafePathSegment(value, label) {
  if (typeof value !== "string" || !value || value.includes("/") || value.includes("?") || value.includes("#")) {
    throw appError("invalid_path_argument", `${label} must be a non-empty safe path segment`);
  }
}

export function assertAllowedSender(sender) {
  const origin = senderOrigin(sender);
  if (!origin || !ALLOWED_EXTERNAL_ORIGINS.has(origin)) {
    throw appError("forbidden_sender", `Sender origin is not allowed: ${origin ?? "unknown"}`);
  }
}

export function senderOrigin(sender) {
  if (!sender?.url) return null;
  try {
    return new URL(sender.url).origin;
  } catch {
    return null;
  }
}

export async function parseResponseBody(response) {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return { raw: text.slice(0, 1000) };
  }
}

export function summarizeUpstreamError(payload) {
  if (!payload || typeof payload !== "object") return payload;
  const summary = {};
  for (const key of ["error", "message", "detail", "code", "raw"]) {
    if (payload[key] != null) summary[key] = String(payload[key]).slice(0, 1000);
  }
  return Object.keys(summary).length ? summary : { keys: Object.keys(payload).slice(0, 20) };
}
