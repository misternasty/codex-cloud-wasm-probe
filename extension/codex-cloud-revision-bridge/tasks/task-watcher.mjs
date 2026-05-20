import { extractNewJsonFileFromTaskDiff } from "../revisions/manifest-diff-extractor.mjs";
import { summarizeDemoManifest } from "../revisions/manifest-validator.mjs";
import { DEFAULT_DEMO_UPLOAD_URL, assertAllowedUploadTarget, uploadManifest } from "../upload/manifest-uploader.mjs";
import { appError, assertSafePathSegment } from "../rpc/rpc-types.mjs";
import { normalizeTaskTerminalState } from "./task-status.mjs";
import { TaskStorage } from "./task-storage.mjs";

export const WATCH_ALARM_NAME = "codex-task-watch-tick";
const DEFAULT_POLL_MS = 30_000;

export class TaskWatcher {
  constructor({ client, storage = null, chromeApi = globalThis.chrome, fetchImpl = globalThis.fetch.bind(globalThis) } = {}) {
    if (!client) {
      throw appError("missing_codex_client", "TaskWatcher requires a CodexCloudClient");
    }
    this.client = client;
    this.chrome = chromeApi;
    this.storage = storage ?? new TaskStorage({ chromeApi });
    this.fetchImpl = fetchImpl;
  }

  async ensureAlarm() {
    if (!this.chrome?.alarms?.create) return;
    await this.chrome.alarms.create(WATCH_ALARM_NAME, {
      delayInMinutes: 0.5,
      periodInMinutes: 0.5
    });
  }

  async startWatch({ taskId, jobId, manifestPath, upload = null }) {
    assertSafePathSegment(taskId, "taskId");
    assertSafePathSegment(jobId, "jobId");
    if (
      typeof manifestPath !== "string" ||
      !manifestPath.startsWith(`jobs/${jobId}/`) ||
      manifestPath.includes("..") ||
      manifestPath.includes("//")
    ) {
      throw appError("invalid_manifest_path", "manifestPath must be inside jobs/<jobId>/");
    }

    const now = new Date().toISOString();
    const record = {
      watchId: createWatchId(),
      taskId,
      jobId,
      manifestPath,
      status: "watching",
      createdAt: now,
      lastPolledAt: null,
      nextPollAfter: now,
      terminalAt: null,
      pollCount: 0,
      lastTaskTurnStatus: null,
      lastErrorCode: null,
      lastErrorMessage: null,
      upload: normalizeUploadConfig(upload)
    };

    await this.storage.upsertRecord(record);
    await this.ensureAlarm();
    return sanitizeWatchRecord(record);
  }

  async getStatus({ watchId, taskId }) {
    const records = await this.storage.listRecords();
    const record = records.find((candidate) => candidate.watchId === watchId || candidate.taskId === taskId) ?? null;
    if (!record) {
      throw appError("watch_not_found", "No matching task watch record was found");
    }
    return sanitizeWatchRecord(record);
  }

  async list() {
    const records = await this.storage.listRecords();
    return records.map((record) => sanitizeWatchRecord(record));
  }

  async cancel(watchId) {
    const record = await this.storage.cancelRecord(watchId);
    if (!record) {
      throw appError("watch_not_found", "No matching task watch record was found");
    }
    return sanitizeWatchRecord(record);
  }

  async pollDueRecords({ force = false } = {}) {
    const records = await this.storage.listRecords();
    const results = [];
    const now = Date.now();
    for (const record of records) {
      if (record.status !== "watching") continue;
      if (!force && record.nextPollAfter && Date.parse(record.nextPollAfter) > now) continue;
      results.push(await this.pollRecord(record));
    }
    return results.map((record) => sanitizeWatchRecord(record));
  }

  async pollRecord(record) {
    const now = new Date();
    let updated = {
      ...record,
      lastPolledAt: now.toISOString(),
      pollCount: Number(record.pollCount ?? 0) + 1
    };

    try {
      const taskDetails = await this.client.getTask(record.taskId);
      const terminal = normalizeTaskTerminalState(taskDetails);
      updated.lastTaskTurnStatus = terminal.turnStatus ?? null;

      if (terminal.state === "running") {
        updated.nextPollAfter = new Date(now.getTime() + DEFAULT_POLL_MS).toISOString();
        await this.storage.upsertRecord(updated);
        return updated;
      }

      if (terminal.state === "failed") {
        updated = {
          ...updated,
          status: "failed",
          terminalAt: now.toISOString(),
          nextPollAfter: null,
          lastErrorCode: terminal.code ?? "task_failed",
          lastErrorMessage: terminal.message ?? "Codex task reached a failed terminal state"
        };
        await this.storage.upsertRecord(updated);
        return updated;
      }

      const extracted = extractNewJsonFileFromTaskDiff({
        taskDetails,
        targetPath: record.manifestPath
      });
      if (!extracted.found || extracted.error) {
        updated = {
          ...updated,
          status: "failed",
          terminalAt: now.toISOString(),
          nextPollAfter: null,
          lastErrorCode: "manifest_extract_failed",
          lastErrorMessage: extracted.error ?? "manifest was not found in task diff"
        };
        await this.storage.upsertRecord(updated);
        return updated;
      }

      updated = {
        ...updated,
        status: "completed",
        terminalAt: now.toISOString(),
        nextPollAfter: null,
        manifest: {
          extractedAt: new Date().toISOString(),
          summary: summarizeDemoManifest(extracted.parsedJson)
        }
      };
      await this.storage.upsertRecord(updated);

      if (updated.upload?.enabled) {
        updated = { ...updated, status: "uploading" };
        await this.storage.upsertRecord(updated);
        try {
          const uploadResult = await uploadManifest(updated.upload.targetUrl, extracted.parsedJson, {
            jobId: updated.jobId,
            taskId: updated.taskId,
            manifestPath: updated.manifestPath
          }, { fetchImpl: this.fetchImpl });
          updated = {
            ...updated,
            status: "uploaded",
            upload: {
              ...updated.upload,
              uploadedAt: uploadResult.uploadedAt,
              uploadResponseSummary: uploadResult.response
            }
          };
          await this.storage.upsertRecord(updated);
        } catch (error) {
          updated = {
            ...updated,
            status: "upload_failed",
            lastErrorCode: error?.code ?? "manifest_upload_failed",
            lastErrorMessage: error?.message ?? String(error)
          };
          await this.storage.upsertRecord(updated);
        }
      }

      return updated;
    } catch (error) {
      updated = {
        ...updated,
        status: "watching",
        nextPollAfter: new Date(now.getTime() + DEFAULT_POLL_MS).toISOString(),
        lastErrorCode: error?.code ?? "watch_poll_error",
        lastErrorMessage: error?.message ?? String(error)
      };
      await this.storage.upsertRecord(updated);
      return updated;
    }
  }
}

export function sanitizeWatchRecord(record) {
  return {
    ...record,
    upload: record.upload
      ? {
          enabled: Boolean(record.upload.enabled),
          targetUrl: record.upload.targetUrl,
          uploadedAt: record.upload.uploadedAt ?? null,
          uploadResponseSummary: record.upload.uploadResponseSummary ?? null
        }
      : null
  };
}

function normalizeUploadConfig(upload) {
  if (!upload?.enabled) {
    return { enabled: false, targetUrl: DEFAULT_DEMO_UPLOAD_URL };
  }
  const targetUrl = typeof upload.targetUrl === "string" && upload.targetUrl ? upload.targetUrl : DEFAULT_DEMO_UPLOAD_URL;
  assertAllowedUploadTarget(targetUrl);
  return {
    enabled: true,
    targetUrl,
    uploadedAt: null,
    uploadResponseSummary: null
  };
}

function createWatchId() {
  const bytes = new Uint8Array(4);
  if (globalThis.crypto?.getRandomValues) {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let index = 0; index < bytes.length; index += 1) bytes[index] = Math.floor(Math.random() * 256);
  }
  const suffix = [...bytes].map((value) => value.toString(16).padStart(2, "0")).join("");
  return `watch_${Date.now()}_${suffix}`;
}
