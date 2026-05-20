# Extension Transport Spike

Generated: 2026-05-20T03:02:49.986Z
Origin: http://127.0.0.1:5173
Browser: chromium
Extension ID: `pfcphfnkjoanhcpjegmfklikkmjgobnn`
Base URL: https://chatgpt.com/backend-api

## Route Tested

```text
web-demo page -> external extension message -> MV3 service worker -> ChatGPT backend Codex routes
```

## Results

- PING: ok=true, transportOk=true, extensionOk=true, error=n/a
- AUTH_IMPORT_JSON: ok=true, transportOk=true, extensionOk=true, error=n/a
- AUTH_STATUS: ok=true, transportOk=true, extensionOk=true, error=n/a
- GET /wham/environments: ok=true, transportOk=true, extensionOk=true, error=n/a
- POST /wham/tasks: ok=true, transportOk=true, extensionOk=true, error=n/a
- GET /wham/tasks/{task_id}: ok=true, transportOk=true, extensionOk=true, error=n/a

## Created Task

Task: `task_e_6a0d245cadd4832cb15978569bf2795d`

Task URL: https://chatgpt.com/codex/tasks/task_e_6a0d245cadd4832cb15978569bf2795d

## Verdict

```json
{
  "extensionTransportWorks": true,
  "environmentsListed": true,
  "taskCreated": true,
  "taskDetailsFetched": true,
  "terminalTaskObserved": true,
  "failure": null
}
```

## Environment Summary

```json
{
  "count": 3,
  "selectedEnvironmentId": "6a0996f616e4819194cac7b1eb26123e",
  "environments": [
    {
      "id": "6a0996f616e4819194cac7b1eb26123e",
      "label": "misternasty/infinite-monkey-syndicate",
      "is_pinned": false,
      "task_count": 3
    },
    {
      "id": "697caf0b852c8191b52f8e03455c98a4",
      "label": "misternasty/notch-clippy",
      "is_pinned": false,
      "task_count": 0
    },
    {
      "id": "684241939cf08191b421946825f95baa",
      "label": "misternasty/advanced-audio-analysis",
      "is_pinned": false,
      "task_count": 0
    }
  ]
}
```

## Poll Summary

```json
[
  {
    "at": "2026-05-20T03:02:54.534Z",
    "summary": {
      "taskId": "task_e_6a0d245cadd4832cb15978569bf2795d",
      "title": "New task",
      "taskStatus": null,
      "assistantStatus": "in_progress",
      "hasAssistantOutput": false,
      "hasDiffOutput": false,
      "keys": [
        "task",
        "current_user_turn",
        "current_assistant_turn",
        "current_diff_task_turn"
      ]
    }
  },
  {
    "at": "2026-05-20T03:02:59.858Z",
    "ok": true,
    "error": null,
    "summary": {
      "taskId": "task_e_6a0d245cadd4832cb15978569bf2795d",
      "title": "Complete extension transport test",
      "taskStatus": null,
      "assistantStatus": "in_progress",
      "hasAssistantOutput": false,
      "hasDiffOutput": false,
      "keys": [
        "task",
        "current_user_turn",
        "current_assistant_turn",
        "current_diff_task_turn"
      ]
    }
  },
  {
    "at": "2026-05-20T03:03:05.176Z",
    "ok": true,
    "error": null,
    "summary": {
      "taskId": "task_e_6a0d245cadd4832cb15978569bf2795d",
      "title": "Complete extension transport test",
      "taskStatus": null,
      "assistantStatus": "in_progress",
      "hasAssistantOutput": false,
      "hasDiffOutput": false,
      "keys": [
        "task",
        "current_user_turn",
        "current_assistant_turn",
        "current_diff_task_turn"
      ]
    }
  },
  {
    "at": "2026-05-20T03:03:10.483Z",
    "ok": true,
    "error": null,
    "summary": {
      "taskId": "task_e_6a0d245cadd4832cb15978569bf2795d",
      "title": "Complete extension transport test",
      "taskStatus": null,
      "assistantStatus": "in_progress",
      "hasAssistantOutput": false,
      "hasDiffOutput": false,
      "keys": [
        "task",
        "current_user_turn",
        "current_assistant_turn",
        "current_diff_task_turn"
      ]
    }
  },
  {
    "at": "2026-05-20T03:03:15.850Z",
    "ok": true,
    "error": null,
    "summary": {
      "taskId": "task_e_6a0d245cadd4832cb15978569bf2795d",
      "title": "Complete extension transport test",
      "taskStatus": null,
      "assistantStatus": "in_progress",
      "hasAssistantOutput": false,
      "hasDiffOutput": false,
      "keys": [
        "task",
        "current_user_turn",
        "current_assistant_turn",
        "current_diff_task_turn"
      ]
    }
  },
  {
    "at": "2026-05-20T03:03:21.144Z",
    "ok": true,
    "error": null,
    "summary": {
      "taskId": "task_e_6a0d245cadd4832cb15978569bf2795d",
      "title": "Complete extension transport test",
      "taskStatus": null,
      "assistantStatus": "in_progress",
      "hasAssistantOutput": false,
      "hasDiffOutput": false,
      "keys": [
        "task",
        "current_user_turn",
        "current_assistant_turn",
        "current_diff_task_turn"
      ]
    }
  },
  {
    "at": "2026-05-20T03:03:26.468Z",
    "ok": true,
    "error": null,
    "summary": {
      "taskId": "task_e_6a0d245cadd4832cb15978569bf2795d",
      "title": "Complete extension transport test",
      "taskStatus": null,
      "assistantStatus": "failed",
      "hasAssistantOutput": false,
      "hasDiffOutput": false,
      "keys": [
        "task",
        "current_user_turn",
        "current_assistant_turn",
        "current_diff_task_turn"
      ]
    }
  }
]
```

## Network Events

```json
[
  {
    "event": "request",
    "method": "GET",
    "url": "https://chatgpt.com/backend-api/wham/environments",
    "headers": {
      "authorization": "<redacted>",
      "chatgpt-account-id": "<redacted>",
      "referer": "",
      "user-agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/148.0.0.0 Safari/537.36"
    }
  },
  {
    "event": "response",
    "method": "GET",
    "url": "https://chatgpt.com/backend-api/wham/environments",
    "status": 200,
    "headers": {
      "alt-svc": "h3=\":443\"; ma=86400",
      "cf-cache-status": "DYNAMIC",
      "cf-ray": "9fe81adc8ea47241-DEN",
      "content-encoding": "br",
      "content-type": "application/json",
      "cross-origin-opener-policy": "same-origin-allow-popups",
      "date": "Wed, 20 May 2026 03:02:51 GMT",
      "nel": "{\"report_to\":\"cf-nel\",\"success_fraction\":0.01,\"max_age\":604800}",
      "referrer-policy": "strict-origin-when-cross-origin",
      "report-to": "{\"group\":\"cf-nel\",\"max_age\":604800,\"endpoints\":[{\"url\":\"https://a.nel.cloudflare.com/report/v4?s=sbTr88K4HccFMqkhyv7iKTJ1kreaggkIGbv3SLqLT6GOmgxarE6O4fdMsrrmR%2F4%2B3ZZXeMJa48Yt0eEfn4Xtac%2BF%2F4NoMiNNrx2%2Bu8qGKKAvEbM%2BC9XEPSuoMAMI\"}]}",
      "server": "cloudflare",
      "set-cookie": "<redacted>",
      "strict-transport-security": "max-age=31536000; includeSubDomains; preload",
      "x-content-type-options": "nosniff",
      "x-oai-request-id": "3166cf99-cc61-400a-8bd9-80f55e70a71b",
      "x-openai-proxy-wasm": "v0.1"
    }
  },
  {
    "event": "request",
    "method": "POST",
    "url": "https://chatgpt.com/backend-api/wham/tasks",
    "headers": {
      "authorization": "<redacted>",
      "chatgpt-account-id": "<redacted>",
      "referer": "",
      "user-agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/148.0.0.0 Safari/537.36",
      "content-type": "application/json"
    }
  },
  {
    "event": "response",
    "method": "POST",
    "url": "https://chatgpt.com/backend-api/wham/tasks",
    "status": 200,
    "headers": {
      "access-control-allow-credentials": "true",
      "alt-svc": "h3=\":443\"; ma=86400",
      "cf-cache-status": "DYNAMIC",
      "cf-ray": "9fe81addfa537241-DEN",
      "content-encoding": "br",
      "content-type": "application/json",
      "cross-origin-opener-policy": "same-origin-allow-popups",
      "date": "Wed, 20 May 2026 03:02:54 GMT",
      "nel": "{\"report_to\":\"cf-nel\",\"success_fraction\":0.01,\"max_age\":604800}",
      "referrer-policy": "strict-origin-when-cross-origin",
      "report-to": "{\"group\":\"cf-nel\",\"max_age\":604800,\"endpoints\":[{\"url\":\"https://a.nel.cloudflare.com/report/v4?s=n9r9vzs%2Fnjg%2F6aKD5Nc35OpTftQ%2Fwf7pDh3lNOPqzXjZJEbVxe9d%2BvAYpapfgHNgy1BoiwFpeZTtbIWsRhd7LcL%2F%2BlXlW7bfXAtODMJe79aopZvlhQv9hvyzGtUZ\"}]}",
      "server": "cloudflare",
      "strict-transport-security": "max-age=31536000; includeSubDomains; preload",
      "x-content-type-options": "nosniff",
      "x-oai-habitat-session": "<redacted>",
      "x-oai-request-id": "968185d9-2138-4093-aa89-355376b08c58",
      "x-openai-proxy-wasm": "v0.1"
    }
  },
  {
    "event": "request",
    "method": "GET",
    "url": "https://chatgpt.com/backend-api/wham/tasks/task_e_6a0d245cadd4832cb15978569bf2795d",
    "headers": {
      "authorization": "<redacted>",
      "chatgpt-account-id": "<redacted>",
      "referer": "",
      "user-agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/148.0.0.0 Safari/537.36"
    }
  },
  {
    "event": "response",
    "method": "GET",
    "url": "https://chatgpt.com/backend-api/wham/tasks/task_e_6a0d245cadd4832cb15978569bf2795d",
    "status": 200,
    "headers": {
      "alt-svc": "h3=\":443\"; ma=86400",
      "cf-cache-status": "DYNAMIC",
      "cf-ray": "9fe81aec7c24a5c8-DEN",
      "content-encoding": "br",
      "content-type": "application/json",
      "cross-origin-opener-policy": "same-origin-allow-popups",
      "date": "Wed, 20 May 2026 03:02:54 GMT",
      "nel": "{\"report_to\":\"cf-nel\",\"success_fraction\":0.01,\"max_age\":604800}",
      "priority": "u=1,i",
      "referrer-policy": "strict-origin-when-cross-origin",
      "report-to": "{\"group\":\"cf-nel\",\"max_age\":604800,\"endpoints\":[{\"url\":\"https://a.nel.cloudflare.com/report/v4?s=iYlTyjl2M%2FPOMdIm6b5kN7oUEOl%2FptEjkNh%2F3G31%2BAfAAygK9y8YyyF1GTH%2Bz%2Fg374PzNXUJYNGsJHaXK5CX3p3r7j8idkspoEBVeGM%2FqWbZbWQ2y5Jl9ufpfAbC\"}]}",
      "server": "cloudflare",
      "server-timing": "cfExtPri",
      "strict-transport-security": "max-age=31536000; includeSubDomains; preload",
      "x-content-type-options": "nosniff",
      "x-oai-request-id": "b70f25cb-4b7f-4df0-902e-38c5ae8880e4",
      "x-openai-proxy-wasm": "v0.1"
    }
  },
  {
    "event": "request",
    "method": "GET",
    "url": "https://chatgpt.com/backend-api/wham/tasks/task_e_6a0d245cadd4832cb15978569bf2795d",
    "headers": {
      "authorization": "<redacted>",
      "chatgpt-account-id": "<redacted>",
      "referer": "",
      "user-agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/148.0.0.0 Safari/537.36"
    }
  },
  {
    "event": "response",
    "method": "GET",
    "url": "https://chatgpt.com/backend-api/wham/tasks/task_e_6a0d245cadd4832cb15978569bf2795d",
    "status": 200,
    "headers": {
      "alt-svc": "h3=\":443\"; ma=86400",
      "cf-cache-status": "DYNAMIC",
      "cf-ray": "9fe81b0e5dbba5c8-DEN",
      "content-encoding": "br",
      "content-type": "application/json",
      "cross-origin-opener-policy": "same-origin-allow-popups",
      "date": "Wed, 20 May 2026 03:02:59 GMT",
      "nel": "{\"report_to\":\"cf-nel\",\"success_fraction\":0.01,\"max_age\":604800}",
      "priority": "u=1,i",
      "referrer-policy": "strict-origin-when-cross-origin",
      "report-to": "{\"group\":\"cf-nel\",\"max_age\":604800,\"endpoints\":[{\"url\":\"https://a.nel.cloudflare.com/report/v4?s=8FPQFNXO5N5K254e3Nt1v2hBrsjYbpuF0wWfjYNuTywHFIdOxBckukWgz8ESP%2Be6%2BRfYRksQqsf0e9E6WfiW0n%2FL3VFs3UXowin0uvBjxF2bzmJpxI8bc4%2FGsCPv\"}]}",
      "server": "cloudflare",
      "server-timing": "cfExtPri",
      "strict-transport-security": "max-age=31536000; includeSubDomains; preload",
      "x-content-type-options": "nosniff",
      "x-oai-request-id": "56ac7c86-c767-4ace-af6b-f91b6bcf19f5",
      "x-openai-proxy-wasm": "v0.1"
    }
  },
  {
    "event": "request",
    "method": "GET",
    "url": "https://chatgpt.com/backend-api/wham/tasks/task_e_6a0d245cadd4832cb15978569bf2795d",
    "headers": {
      "authorization": "<redacted>",
      "chatgpt-account-id": "<redacted>",
      "referer": "",
      "user-agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/148.0.0.0 Safari/537.36"
    }
  },
  {
    "event": "response",
    "method": "GET",
    "url": "https://chatgpt.com/backend-api/wham/tasks/task_e_6a0d245cadd4832cb15978569bf2795d",
    "status": 200,
    "headers": {
      "alt-svc": "h3=\":443\"; ma=86400",
      "cf-cache-status": "DYNAMIC",
      "cf-ray": "9fe81b2f9fc5a5c8-DEN",
      "content-encoding": "br",
      "content-type": "application/json",
      "cross-origin-opener-policy": "same-origin-allow-popups",
      "date": "Wed, 20 May 2026 03:03:05 GMT",
      "nel": "{\"report_to\":\"cf-nel\",\"success_fraction\":0.01,\"max_age\":604800}",
      "priority": "u=1,i",
      "referrer-policy": "strict-origin-when-cross-origin",
      "report-to": "{\"group\":\"cf-nel\",\"max_age\":604800,\"endpoints\":[{\"url\":\"https://a.nel.cloudflare.com/report/v4?s=EPXsHS3TN4Fo9uKr1zBmsl4ABKS16Qa%2B3MyIHm7gcd%2F5MvcDvYukbVhfpalvXplKYJrVsT0J6b8Lvk2GVQqm2EfCy5vZLy7s8jjwGPG7Ou02ltBkm%2BjdvjhbwtPY\"}]}",
      "server": "cloudflare",
      "server-timing": "cfExtPri",
      "strict-transport-security": "max-age=31536000; includeSubDomains; preload",
      "x-content-type-options": "nosniff",
      "x-oai-request-id": "1a474e09-baf2-4f09-baf0-a25465f52042",
      "x-openai-proxy-wasm": "v0.1"
    }
  },
  {
    "event": "request",
    "method": "GET",
    "url": "https://chatgpt.com/backend-api/wham/tasks/task_e_6a0d245cadd4832cb15978569bf2795d",
    "headers": {
      "authorization": "<redacted>",
      "chatgpt-account-id": "<redacted>",
      "referer": "",
      "user-agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/148.0.0.0 Safari/537.36"
    }
  },
  {
    "event": "response",
    "method": "GET",
    "url": "https://chatgpt.com/backend-api/wham/tasks/task_e_6a0d245cadd4832cb15978569bf2795d",
    "status": 200,
    "headers": {
      "alt-svc": "h3=\":443\"; ma=86400",
      "cf-cache-status": "DYNAMIC",
      "cf-ray": "9fe81b50ebbaa5c8-DEN",
      "content-encoding": "br",
      "content-type": "application/json",
      "cross-origin-opener-policy": "same-origin-allow-popups",
      "date": "Wed, 20 May 2026 03:03:10 GMT",
      "nel": "{\"report_to\":\"cf-nel\",\"success_fraction\":0.01,\"max_age\":604800}",
      "priority": "u=1,i",
      "referrer-policy": "strict-origin-when-cross-origin",
      "report-to": "{\"group\":\"cf-nel\",\"max_age\":604800,\"endpoints\":[{\"url\":\"https://a.nel.cloudflare.com/report/v4?s=dJ%2F01chYpTMSIjJCgQeeIIGjrcM6krttjyqPCXztTSah87oUKgVXgI9EPQwsA7OJ5DMXwI1dPuXH%2BcxZwYCkVAnNVpq2GoZcxtnhc2SUq5c6cKfrUx8SMB3nAM%2FY\"}]}",
      "server": "cloudflare",
      "server-timing": "cfExtPri",
      "strict-transport-security": "max-age=31536000; includeSubDomains; preload",
      "x-content-type-options": "nosniff",
      "x-oai-request-id": "6aa3ad33-b36d-49b3-a606-aa57fec66e2c",
      "x-openai-proxy-wasm": "v0.1"
    }
  },
  {
    "event": "request",
    "method": "GET",
    "url": "https://chatgpt.com/backend-api/wham/tasks/task_e_6a0d245cadd4832cb15978569bf2795d",
    "headers": {
      "authorization": "<redacted>",
      "chatgpt-account-id": "<redacted>",
      "referer": "",
      "user-agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/148.0.0.0 Safari/537.36"
    }
  },
  {
    "event": "response",
    "method": "GET",
    "url": "https://chatgpt.com/backend-api/wham/tasks/task_e_6a0d245cadd4832cb15978569bf2795d",
    "status": 200,
    "headers": {
      "alt-svc": "h3=\":443\"; ma=86400",
      "cf-cache-status": "DYNAMIC",
      "cf-ray": "9fe81b720eb2a5c8-DEN",
      "content-encoding": "br",
      "content-type": "application/json",
      "cross-origin-opener-policy": "same-origin-allow-popups",
      "date": "Wed, 20 May 2026 03:03:15 GMT",
      "nel": "{\"report_to\":\"cf-nel\",\"success_fraction\":0.01,\"max_age\":604800}",
      "priority": "u=1,i",
      "referrer-policy": "strict-origin-when-cross-origin",
      "report-to": "{\"group\":\"cf-nel\",\"max_age\":604800,\"endpoints\":[{\"url\":\"https://a.nel.cloudflare.com/report/v4?s=0dpQ4yXkTZ7aLtNVrvIKeo7uGHT3TIIlBBcxwXddXBqJQPvIyGoX%2Fq5VPTvYldybT%2B5OCDxDuqAUnGlslZNB4pKbyAhgf%2BwwGuzMGKmWkWP2gAVqzGCIwcVZDIKB\"}]}",
      "server": "cloudflare",
      "server-timing": "cfExtPri",
      "strict-transport-security": "max-age=31536000; includeSubDomains; preload",
      "x-content-type-options": "nosniff",
      "x-oai-request-id": "cd23c88b-4c0e-4132-a33a-c09af0b813f2",
      "x-openai-proxy-wasm": "v0.1"
    }
  },
  {
    "event": "request",
    "method": "GET",
    "url": "https://chatgpt.com/backend-api/wham/tasks/task_e_6a0d245cadd4832cb15978569bf2795d",
    "headers": {
      "authorization": "<redacted>",
      "chatgpt-account-id": "<redacted>",
      "referer": "",
      "user-agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/148.0.0.0 Safari/537.36"
    }
  },
  {
    "event": "response",
    "method": "GET",
    "url": "https://chatgpt.com/backend-api/wham/tasks/task_e_6a0d245cadd4832cb15978569bf2795d",
    "status": 200,
    "headers": {
      "alt-svc": "h3=\":443\"; ma=86400",
      "cf-cache-status": "DYNAMIC",
      "cf-ray": "9fe81b938af9a5c8-DEN",
      "content-encoding": "br",
      "content-type": "application/json",
      "cross-origin-opener-policy": "same-origin-allow-popups",
      "date": "Wed, 20 May 2026 03:03:21 GMT",
      "nel": "{\"report_to\":\"cf-nel\",\"success_fraction\":0.01,\"max_age\":604800}",
      "priority": "u=1,i",
      "referrer-policy": "strict-origin-when-cross-origin",
      "report-to": "{\"group\":\"cf-nel\",\"max_age\":604800,\"endpoints\":[{\"url\":\"https://a.nel.cloudflare.com/report/v4?s=JdW3ONmgDZCfXcAm%2FS7G81fUf2j%2F4Ol%2BF0q8oVWistW%2FV4tnX17XoU72nsPceLdEf9N2PXg2JqODRYueL4Nz4cYPqhOerKFxkI%2BsHSL83f7y%2B6FURWTntVEn9tHG\"}]}",
      "server": "cloudflare",
      "server-timing": "cfExtPri",
      "strict-transport-security": "max-age=31536000; includeSubDomains; preload",
      "x-content-type-options": "nosniff",
      "x-oai-request-id": "4047f319-2fe1-4de6-b603-d5c9e46c53c1",
      "x-openai-proxy-wasm": "v0.1"
    }
  },
  {
    "event": "request",
    "method": "GET",
    "url": "https://chatgpt.com/backend-api/wham/tasks/task_e_6a0d245cadd4832cb15978569bf2795d",
    "headers": {
      "authorization": "<redacted>",
      "chatgpt-account-id": "<redacted>",
      "referer": "",
      "user-agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/148.0.0.0 Safari/537.36"
    }
  },
  {
    "event": "response",
    "method": "GET",
    "url": "https://chatgpt.com/backend-api/wham/tasks/task_e_6a0d245cadd4832cb15978569bf2795d",
    "status": 200,
    "headers": {
      "alt-svc": "h3=\":443\"; ma=86400",
      "cf-cache-status": "DYNAMIC",
      "cf-ray": "9fe81bb4ad0ea5c8-DEN",
      "content-encoding": "br",
      "content-type": "application/json",
      "cross-origin-opener-policy": "same-origin-allow-popups",
      "date": "Wed, 20 May 2026 03:03:26 GMT",
      "nel": "{\"report_to\":\"cf-nel\",\"success_fraction\":0.01,\"max_age\":604800}",
      "priority": "u=1,i",
      "referrer-policy": "strict-origin-when-cross-origin",
      "report-to": "{\"group\":\"cf-nel\",\"max_age\":604800,\"endpoints\":[{\"url\":\"https://a.nel.cloudflare.com/report/v4?s=DtsUvdL64DF1n2HSB6jj%2BPmFHiASD8eH0H0jz7ChoD%2BpB4r8YIORYhgeIOD7sFdK2DGz0rSuzoTmYZ5DLohcHal9PDb%2BpNEpJb2YsA50h%2BumkkqoOlTJeWqxJxq3\"}]}",
      "server": "cloudflare",
      "server-timing": "cfExtPri",
      "strict-transport-security": "max-age=31536000; includeSubDomains; preload",
      "x-content-type-options": "nosniff",
      "x-oai-request-id": "af76c118-36ca-4fb9-bf33-92519c71805d",
      "x-openai-proxy-wasm": "v0.1"
    }
  }
]
```

