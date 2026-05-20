# Codex Cloud Revision Bridge Extension

Experimental Manifest V3 bridge for proving this transport route:

```text
web-demo page -> external extension message -> extension service worker -> ChatGPT backend Codex routes
```

The extension exposes typed Codex operations only. It does not expose raw token export or arbitrary URL fetch.

Auth for this spike is imported into `chrome.storage.session` by the Playwright test harness, so tokens are cleared when the extension/browser session ends.
