import { buildMinimalCreateTaskRequest } from "../codex/task-shapes.mjs";
import { assertSafePathSegment } from "../rpc/rpc-types.mjs";

export function buildDemoRevisionTask({ environmentId, branch = "main", jobId = createJobId() }) {
  assertSafePathSegment(jobId, "jobId");
  const manifestPath = `jobs/${jobId}/manifest.final.json`;
  const prompt = `This is a Codex Cloud revision-bridge demo task.

Create a new JSON file at:

${manifestPath}

The file must contain a valid JSON object with this shape:

{
  "job_id": "${jobId}",
  "workflow": "demo-revision-manifest",
  "chapter_label": "demo-chapter",
  "revision_items": [
    {
      "id": "demo-001",
      "kind": "line_edit",
      "anchor": "The wind shook the shutters.",
      "note": "Sample manifest item generated for transport validation."
    }
  ]
}

Do not modify any existing file except by creating that single new manifest file.
Do not open a pull request.
At the end, state exactly:
DEMO_REVISION_MANIFEST_READY ${jobId}`;

  return {
    jobId,
    manifestPath,
    requestBody: buildMinimalCreateTaskRequest({
      environmentId,
      branch,
      prompt,
      qaMode: false,
      bestOfN: 1
    })
  };
}

export function createJobId() {
  const timestamp = new Date().toISOString().replace(/[-:.TZ]/g, "").slice(0, 14);
  const suffix = randomHex(4);
  return `job_${timestamp}_${suffix}`;
}

function randomHex(bytes) {
  const array = new Uint8Array(bytes);
  if (globalThis.crypto?.getRandomValues) {
    globalThis.crypto.getRandomValues(array);
  } else {
    for (let index = 0; index < bytes; index += 1) {
      array[index] = Math.floor(Math.random() * 256);
    }
  }
  return [...array].map((value) => value.toString(16).padStart(2, "0")).join("");
}
