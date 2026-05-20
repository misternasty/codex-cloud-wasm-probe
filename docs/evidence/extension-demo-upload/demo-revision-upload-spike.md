# Extension Demo Revision Upload Spike

Generated: 2026-05-20T04:43:46.099Z
Origin: http://127.0.0.1:5173
Extension ID: `pfcphfnkjoanhcpjegmfklikkmjgobnn`
Receiver: http://127.0.0.1:8788/demo/revision-manifests

## Verdict

```json
{
  "demoRevisionUploadWorks": true,
  "taskCreated": true,
  "watcherStarted": true,
  "finalWatchStatus": "uploaded",
  "failure": null
}
```

## Task

```json
{
  "taskId": "task_e_6a0d3c04681c832cb019660559a5dc2f",
  "jobId": "job_20260520044347_45eb9243",
  "manifestPath": "jobs/job_20260520044347_45eb9243/manifest.final.json",
  "taskUrl": "https://chatgpt.com/codex/tasks/task_e_6a0d3c04681c832cb019660559a5dc2f"
}
```

## Final Watch

```json
{
  "watchId": "watch_1779252229846_3ae97fc1",
  "taskId": "task_e_6a0d3c04681c832cb019660559a5dc2f",
  "jobId": "job_20260520044347_45eb9243",
  "manifestPath": "jobs/job_20260520044347_45eb9243/manifest.final.json",
  "status": "uploaded",
  "pollCount": 6,
  "lastTaskTurnStatus": "completed",
  "lastErrorCode": null,
  "lastErrorMessage": null,
  "manifest": {
    "extractedAt": "2026-05-20T04:44:42.370Z",
    "summary": {
      "chapter_label": "demo-chapter",
      "job_id": "job_20260520044347_45eb9243",
      "revisionItemCount": 1,
      "workflow": "demo-revision-manifest"
    }
  },
  "upload": {
    "enabled": true,
    "targetUrl": "http://127.0.0.1:8788/demo/revision-manifests",
    "uploadedAt": "2026-05-20T04:44:42.373Z",
    "uploadResponseSummary": {
      "ok": true,
      "receivedJobId": "job_20260520044347_45eb9243",
      "storedPath": "/Users/doughuman/codex-cloud-wasm-probe/docs/evidence/extension-demo-upload/job_20260520044347_45eb9243-1779252282381.json"
    }
  }
}
```

## Receiver Latest

```json
{
  "ok": true,
  "receivedJobId": "job_20260520044347_45eb9243",
  "storedPath": "/Users/doughuman/codex-cloud-wasm-probe/docs/evidence/extension-demo-upload/job_20260520044347_45eb9243-1779252282381.json",
  "latestPath": "/Users/doughuman/codex-cloud-wasm-probe/docs/evidence/extension-demo-upload/received-demo-manifest.redacted.json"
}
```

## Watch Polls

```json
[
  {
    "at": "2026-05-20T04:43:50.242Z",
    "pollNow": {
      "ok": true,
      "transportOk": true,
      "extensionOk": true,
      "error": null
    },
    "status": {
      "watchId": "watch_1779252229846_3ae97fc1",
      "taskId": "task_e_6a0d3c04681c832cb019660559a5dc2f",
      "jobId": "job_20260520044347_45eb9243",
      "manifestPath": "jobs/job_20260520044347_45eb9243/manifest.final.json",
      "status": "watching",
      "pollCount": 1,
      "lastTaskTurnStatus": "in_progress",
      "lastErrorCode": null,
      "lastErrorMessage": null,
      "manifest": null,
      "upload": {
        "enabled": true,
        "targetUrl": "http://127.0.0.1:8788/demo/revision-manifests",
        "uploadedAt": null,
        "uploadResponseSummary": null
      }
    }
  },
  {
    "at": "2026-05-20T04:44:00.684Z",
    "pollNow": {
      "ok": true,
      "transportOk": true,
      "extensionOk": true,
      "error": null
    },
    "status": {
      "watchId": "watch_1779252229846_3ae97fc1",
      "taskId": "task_e_6a0d3c04681c832cb019660559a5dc2f",
      "jobId": "job_20260520044347_45eb9243",
      "manifestPath": "jobs/job_20260520044347_45eb9243/manifest.final.json",
      "status": "watching",
      "pollCount": 2,
      "lastTaskTurnStatus": "in_progress",
      "lastErrorCode": null,
      "lastErrorMessage": null,
      "manifest": null,
      "upload": {
        "enabled": true,
        "targetUrl": "http://127.0.0.1:8788/demo/revision-manifests",
        "uploadedAt": null,
        "uploadResponseSummary": null
      }
    }
  },
  {
    "at": "2026-05-20T04:44:11.028Z",
    "pollNow": {
      "ok": true,
      "transportOk": true,
      "extensionOk": true,
      "error": null
    },
    "status": {
      "watchId": "watch_1779252229846_3ae97fc1",
      "taskId": "task_e_6a0d3c04681c832cb019660559a5dc2f",
      "jobId": "job_20260520044347_45eb9243",
      "manifestPath": "jobs/job_20260520044347_45eb9243/manifest.final.json",
      "status": "watching",
      "pollCount": 3,
      "lastTaskTurnStatus": "in_progress",
      "lastErrorCode": null,
      "lastErrorMessage": null,
      "manifest": null,
      "upload": {
        "enabled": true,
        "targetUrl": "http://127.0.0.1:8788/demo/revision-manifests",
        "uploadedAt": null,
        "uploadResponseSummary": null
      }
    }
  },
  {
    "at": "2026-05-20T04:44:21.366Z",
    "pollNow": {
      "ok": true,
      "transportOk": true,
      "extensionOk": true,
      "error": null
    },
    "status": {
      "watchId": "watch_1779252229846_3ae97fc1",
      "taskId": "task_e_6a0d3c04681c832cb019660559a5dc2f",
      "jobId": "job_20260520044347_45eb9243",
      "manifestPath": "jobs/job_20260520044347_45eb9243/manifest.final.json",
      "status": "watching",
      "pollCount": 4,
      "lastTaskTurnStatus": "in_progress",
      "lastErrorCode": null,
      "lastErrorMessage": null,
      "manifest": null,
      "upload": {
        "enabled": true,
        "targetUrl": "http://127.0.0.1:8788/demo/revision-manifests",
        "uploadedAt": null,
        "uploadResponseSummary": null
      }
    }
  },
  {
    "at": "2026-05-20T04:44:31.814Z",
    "pollNow": {
      "ok": true,
      "transportOk": true,
      "extensionOk": true,
      "error": null
    },
    "status": {
      "watchId": "watch_1779252229846_3ae97fc1",
      "taskId": "task_e_6a0d3c04681c832cb019660559a5dc2f",
      "jobId": "job_20260520044347_45eb9243",
      "manifestPath": "jobs/job_20260520044347_45eb9243/manifest.final.json",
      "status": "watching",
      "pollCount": 5,
      "lastTaskTurnStatus": "in_progress",
      "lastErrorCode": null,
      "lastErrorMessage": null,
      "manifest": null,
      "upload": {
        "enabled": true,
        "targetUrl": "http://127.0.0.1:8788/demo/revision-manifests",
        "uploadedAt": null,
        "uploadResponseSummary": null
      }
    }
  },
  {
    "at": "2026-05-20T04:44:42.393Z",
    "pollNow": {
      "ok": true,
      "transportOk": true,
      "extensionOk": true,
      "error": null
    },
    "status": {
      "watchId": "watch_1779252229846_3ae97fc1",
      "taskId": "task_e_6a0d3c04681c832cb019660559a5dc2f",
      "jobId": "job_20260520044347_45eb9243",
      "manifestPath": "jobs/job_20260520044347_45eb9243/manifest.final.json",
      "status": "uploaded",
      "pollCount": 6,
      "lastTaskTurnStatus": "completed",
      "lastErrorCode": null,
      "lastErrorMessage": null,
      "manifest": {
        "extractedAt": "2026-05-20T04:44:42.370Z",
        "summary": {
          "chapter_label": "demo-chapter",
          "job_id": "job_20260520044347_45eb9243",
          "revisionItemCount": 1,
          "workflow": "demo-revision-manifest"
        }
      },
      "upload": {
        "enabled": true,
        "targetUrl": "http://127.0.0.1:8788/demo/revision-manifests",
        "uploadedAt": "2026-05-20T04:44:42.373Z",
        "uploadResponseSummary": {
          "ok": true,
          "receivedJobId": "job_20260520044347_45eb9243",
          "storedPath": "/Users/doughuman/codex-cloud-wasm-probe/docs/evidence/extension-demo-upload/job_20260520044347_45eb9243-1779252282381.json"
        }
      }
    }
  }
]
```

