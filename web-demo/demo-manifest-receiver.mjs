#!/usr/bin/env node
import http from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(scriptDir, "..");
const OUT_DIR = path.join(repoRoot, "docs/evidence/extension-demo-upload");
const host = process.env.CODEX_DEMO_RECEIVER_HOST ?? "127.0.0.1";
const port = Number(process.env.CODEX_DEMO_RECEIVER_PORT ?? "8788");

await fs.mkdir(OUT_DIR, { recursive: true });

let latest = null;

const server = http.createServer(async (req, res) => {
  try {
    if (req.method === "OPTIONS") {
      sendJson(res, 204, null);
      return;
    }

    const url = new URL(req.url ?? "/", `http://${req.headers.host ?? `${host}:${port}`}`);
    if (req.method === "GET" && url.pathname === "/demo/revision-manifests/latest") {
      sendJson(res, 200, latest ?? { ok: false, message: "no manifest received" });
      return;
    }

    if (req.method === "POST" && url.pathname === "/demo/revision-manifests") {
      const body = await readJson(req);
      validateUploadBody(body);
      const redacted = {
        job_id: body.job_id,
        task_id: body.task_id,
        manifest_path: body.manifest_path,
        uploaded_at: body.uploaded_at,
        manifest: body.manifest
      };
      const filename = `${safeName(body.job_id)}-${Date.now()}.json`;
      const storedPath = path.join(OUT_DIR, filename);
      await fs.writeFile(storedPath, `${JSON.stringify(redacted, null, 2)}\n`);
      const latestPath = path.join(OUT_DIR, "received-demo-manifest.redacted.json");
      await fs.writeFile(latestPath, `${JSON.stringify(redacted, null, 2)}\n`);
      latest = {
        ok: true,
        receivedJobId: body.job_id,
        storedPath,
        latestPath
      };
      sendJson(res, 200, latest);
      return;
    }

    sendJson(res, 404, { ok: false, error: "not_found" });
  } catch (error) {
    sendJson(res, error.status ?? 500, {
      ok: false,
      error: error.code ?? "receiver_error",
      message: error.message ?? String(error)
    });
  }
});

server.listen(port, host, () => {
  console.log(`demo manifest receiver listening on http://${host}:${port}`);
});

async function readJson(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const text = Buffer.concat(chunks).toString("utf8");
  try {
    return text ? JSON.parse(text) : {};
  } catch {
    throw httpError(400, "invalid_json", "request body is not valid JSON");
  }
}

function validateUploadBody(body) {
  if (!body || typeof body !== "object") throw httpError(400, "invalid_body", "body must be an object");
  if (typeof body.job_id !== "string" || !body.job_id) throw httpError(400, "invalid_job_id", "job_id is required");
  if (typeof body.task_id !== "string" || !body.task_id) throw httpError(400, "invalid_task_id", "task_id is required");
  if (typeof body.manifest_path !== "string" || !body.manifest_path) {
    throw httpError(400, "invalid_manifest_path", "manifest_path is required");
  }
  const manifest = body.manifest;
  if (!manifest || typeof manifest !== "object" || Array.isArray(manifest)) {
    throw httpError(400, "invalid_manifest", "manifest must be an object");
  }
  if (manifest.job_id !== body.job_id) throw httpError(400, "job_id_mismatch", "manifest.job_id must match job_id");
  if (manifest.workflow !== "demo-revision-manifest") {
    throw httpError(400, "invalid_workflow", "manifest.workflow must be demo-revision-manifest");
  }
  if (!Array.isArray(manifest.revision_items)) {
    throw httpError(400, "invalid_revision_items", "manifest.revision_items must be an array");
  }
}

function sendJson(res, status, payload) {
  res.writeHead(status, {
    "Access-Control-Allow-Origin": "*",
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

function httpError(status, code, message) {
  const error = new Error(message);
  error.status = status;
  error.code = code;
  return error;
}

function safeName(value) {
  return value.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 80);
}
