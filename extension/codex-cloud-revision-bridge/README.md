# Codex Cloud Revision Bridge Extension

Experimental Manifest V3 bridge for proving this transport route:

```text
web-demo page -> external extension message -> extension service worker -> ChatGPT backend Codex routes
```

The extension exposes typed Codex operations only. It does not expose raw token export or arbitrary URL fetch.

Auth is stored in `chrome.storage.session`, so token-bearing material is cleared when the extension/browser session ends. The options page owns the normal auth import UX. External `AUTH_IMPORT_JSON` is present only for the dev/test build.

The task watcher stores non-secret watch records in `chrome.storage.local`, polls Codex task details through a Chrome alarm, extracts the demo `manifest.final.json` from completed task diffs, and uploads it to the localhost demo receiver.
