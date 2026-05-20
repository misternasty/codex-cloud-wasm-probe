import assert from "node:assert/strict";
import { test } from "node:test";
import { AuthVault } from "../auth/auth-vault.mjs";
import { normalizeAuthJson, jwtExpiresAt } from "../auth/auth-json-normalizer.mjs";
import { extractNewJsonFileFromTaskDiff } from "../revisions/manifest-diff-extractor.mjs";
import { validateDemoRevisionManifest } from "../revisions/manifest-validator.mjs";
import { normalizeTaskTerminalState } from "../tasks/task-status.mjs";
import { TaskWatcher } from "../tasks/task-watcher.mjs";
import { TaskStorage } from "../tasks/task-storage.mjs";
import { uploadManifest } from "../upload/manifest-uploader.mjs";

test("auth vault imports auth JSON, stores session auth, and redacts status", async () => {
  const chrome = createChromeMock();
  const auth = sampleAuthJson({ accessToken: "access.initial" });
  const vault = new AuthVault({ chromeApi: chrome, fetchImpl: unreachableFetch });

  const status = await vault.importAuthJson(auth);
  assert.equal(status.hasAuth, true);
  assert.equal(status.hasAccessToken, true);
  assert.equal(status.hasRefreshToken, true);
  assert.equal(status.hasAccountId, true);
  assert.equal(JSON.stringify(status).includes("access.initial"), false);

  const resolved = await vault.getAuthForRequest();
  assert.equal(resolved.accessToken, "access.initial");
  assert.equal(resolved.accountId, "acct_123");
});

test("auth vault rejects imports with no access token", async () => {
  const vault = new AuthVault({ chromeApi: createChromeMock(), fetchImpl: unreachableFetch });
  await assert.rejects(() => vault.importAuthJson({ tokens: { refresh_token: "refresh.only" } }), /access token/);
});

test("auth vault force refresh updates session token material", async () => {
  const chrome = createChromeMock();
  const vault = new AuthVault({
    chromeApi: chrome,
    fetchImpl: async () =>
      new Response(
        JSON.stringify({
          access_token: "access.rotated",
          refresh_token: "refresh.rotated",
          id_token: sampleJwt({ exp: Math.floor(Date.now() / 1000) + 3600 })
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
  });

  await vault.importAuthJson(sampleAuthJson({ accessToken: "access.old", refreshToken: "refresh.old" }));
  const status = await vault.forceRefresh();
  assert.equal(status.hasAuth, true);
  assert.equal(JSON.stringify(status).includes("access.rotated"), false);
  const resolved = await vault.getAuthForRequest();
  assert.equal(resolved.accessToken, "access.rotated");
  assert.equal(resolved.refreshToken, "refresh.rotated");
});

test("JWT expiry parser reads exp claim", () => {
  const expiresAt = jwtExpiresAt(sampleJwt({ exp: 1_900_000_000 }));
  assert.equal(expiresAt, "2030-03-17T17:46:40.000Z");
});

test("manifest extractor reconstructs new JSON file from unified diff", () => {
  const targetPath = "jobs/job_123/manifest.final.json";
  const result = extractNewJsonFileFromTaskDiff({
    taskDetails: completedTaskWithManifestDiff({ targetPath, jobId: "job_123" }),
    targetPath
  });
  assert.equal(result.found, true);
  assert.equal(result.error, undefined);
  assert.equal(result.parsedJson.job_id, "job_123");
  assert.equal(result.parsedJson.workflow, "demo-revision-manifest");
});

test("manifest extractor handles Codex pr output_diff wrapper items", () => {
  const targetPath = "jobs/job_pr/manifest.final.json";
  const wrapped = completedTaskWithManifestDiff({ targetPath, jobId: "job_pr" });
  const diff = wrapped.current_diff_task_turn.output_items[0].diff;
  wrapped.current_diff_task_turn.output_items = [{ type: "pr", output_diff: { type: "output_diff", diff } }];
  const result = extractNewJsonFileFromTaskDiff({ taskDetails: wrapped, targetPath });
  assert.equal(result.found, true);
  assert.equal(result.error, undefined);
  assert.equal(result.parsedJson.job_id, "job_pr");
});

test("manifest extractor rejects wrong path and invalid schema", () => {
  const targetPath = "jobs/job_123/manifest.final.json";
  const missing = extractNewJsonFileFromTaskDiff({
    taskDetails: completedTaskWithManifestDiff({ targetPath, jobId: "job_123" }),
    targetPath: "jobs/job_999/manifest.final.json"
  });
  assert.equal(missing.found, false);

  const invalid = validateDemoRevisionManifest({ job_id: "job_123", workflow: "wrong", revision_items: [] });
  assert.equal(invalid.ok, false);
});

test("task status normalizer surfaces backend failure details", () => {
  const normalized = normalizeTaskTerminalState({
    current_assistant_turn: {
      turn_status: "failed",
      error: { code: "git_not_found", message: "Repository could not be found" }
    }
  });
  assert.deepEqual(normalized, {
    state: "failed",
    code: "git_not_found",
    message: "Repository could not be found",
    turnStatus: "failed"
  });
});

test("manifest uploader posts the expected payload", async () => {
  let postedBody = null;
  const result = await uploadManifest(
    "http://127.0.0.1:8788/demo/revision-manifests",
    sampleManifest("job_abc"),
    { jobId: "job_abc", taskId: "task_abc", manifestPath: "jobs/job_abc/manifest.final.json" },
    {
      fetchImpl: async (_url, init) => {
        postedBody = JSON.parse(init.body);
        return new Response(JSON.stringify({ ok: true, receivedJobId: "job_abc", storedPath: "/tmp/demo.json" }), {
          status: 200,
          headers: { "Content-Type": "application/json" }
        });
      }
    }
  );
  assert.equal(postedBody.job_id, "job_abc");
  assert.equal(postedBody.manifest.workflow, "demo-revision-manifest");
  assert.equal(result.ok, true);
});

test("task watcher uploads extracted manifest after completed task", async () => {
  const chrome = createChromeMock();
  const targetPath = "jobs/job_watch/manifest.final.json";
  const taskDetails = completedTaskWithManifestDiff({ targetPath, jobId: "job_watch", taskId: "task_watch" });
  const client = { getTask: async () => taskDetails };
  const watcher = new TaskWatcher({
    client,
    storage: new TaskStorage({ chromeApi: chrome }),
    chromeApi: chrome,
    fetchImpl: async (_url, init) => {
      const body = JSON.parse(init.body);
      assert.equal(body.job_id, "job_watch");
      return new Response(JSON.stringify({ ok: true, receivedJobId: "job_watch", storedPath: "/tmp/watch.json" }), {
        status: 200,
        headers: { "Content-Type": "application/json" }
      });
    }
  });

  const watch = await watcher.startWatch({
    taskId: "task_watch",
    jobId: "job_watch",
    manifestPath: targetPath,
    upload: { enabled: true, targetUrl: "http://127.0.0.1:8788/demo/revision-manifests" }
  });
  const [updated] = await watcher.pollDueRecords({ force: true });
  assert.equal(updated.watchId, watch.watchId);
  assert.equal(updated.status, "uploaded");
  assert.equal(updated.manifest.summary.revisionItemCount, 1);
});

function sampleAuthJson({ accessToken = "access.jwt", refreshToken = "refresh.jwt" } = {}) {
  return {
    auth_mode: "chatgpt",
    tokens: {
      access_token: accessToken,
      refresh_token: refreshToken,
      id_token: sampleJwt({
        exp: Math.floor(Date.now() / 1000) + 3600,
        "https://api.openai.com/auth": {
          chatgpt_account_id: "acct_123",
          chatgpt_account_is_fedramp: false
        }
      })
    }
  };
}

function completedTaskWithManifestDiff({ targetPath, jobId, taskId = "task_123" }) {
  const manifest = JSON.stringify(sampleManifest(jobId), null, 2).split("\n").map((line) => `+${line}`).join("\n");
  return {
    task: { id: taskId, title: "Demo manifest" },
    current_assistant_turn: { turn_status: "completed", output_items: [] },
    current_diff_task_turn: {
      output_items: [
        {
          type: "output_diff",
          diff: `diff --git a/${targetPath} b/${targetPath}
new file mode 100644
index 0000000..1111111
--- /dev/null
+++ b/${targetPath}
@@ -0,0 +1,14 @@
${manifest}
`
        }
      ]
    }
  };
}

function sampleManifest(jobId) {
  return {
    job_id: jobId,
    workflow: "demo-revision-manifest",
    chapter_label: "demo-chapter",
    revision_items: [
      {
        id: "demo-001",
        kind: "line_edit",
        anchor: "The wind shook the shutters.",
        note: "Sample manifest item generated for transport validation."
      }
    ]
  };
}

function sampleJwt(claims) {
  return `${base64Url(JSON.stringify({ alg: "none", typ: "JWT" }))}.${base64Url(JSON.stringify(claims))}.`;
}

function base64Url(value) {
  return Buffer.from(value).toString("base64url");
}

function createChromeMock() {
  const session = new Map();
  const local = new Map();
  return {
    storage: {
      session: storageArea(session),
      local: storageArea(local)
    },
    alarms: {
      async create() {}
    }
  };
}

function storageArea(map) {
  return {
    async get(key) {
      if (typeof key === "string") return { [key]: map.get(key) };
      return {};
    },
    async set(values) {
      for (const [key, value] of Object.entries(values)) map.set(key, value);
    },
    async remove(key) {
      map.delete(key);
    },
    async setAccessLevel() {}
  };
}

async function unreachableFetch() {
  throw new Error("fetch should not be called");
}
