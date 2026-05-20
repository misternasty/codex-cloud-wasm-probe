# Browser Direct Transport Spike

Generated: 2026-05-20T02:14:51.896Z
Origin: http://127.0.0.1:5173
Browser: webkit
Base URL: https://chatgpt.com/backend-api
Refresh URL origin: https://auth.openai.com

## Results

- GET /wham/environments: ok=false, corsVisible=false, status=n/a, error=Load failed
- POST /wham/tasks: ok=false, corsVisible=false, status=n/a, error=Load failed
- GET /wham/tasks/{task_id}: ok=false, corsVisible=false, status=n/a, error=Load failed
- POST /oauth/token: ok=true, corsVisible=true, status=200, error=n/a

## Created Task

No task was created.

## Network Events

```json
[
  {
    "event": "request",
    "method": "GET",
    "url": "https://chatgpt.com/backend-api/wham/environments",
    "headers": {
      "authorization": "<redacted>",
      "origin": "http://127.0.0.1:5173",
      "referer": "http://127.0.0.1:5173/",
      "accept": "*/*",
      "sec-fetch-dest": "empty",
      "sec-fetch-mode": "cors",
      "sec-fetch-site": "cross-site",
      "user-agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.4 Safari/605.1.15",
      "chatgpt-account-id": "ea3cef31-a42f-4558-b065-fca8777d188a"
    }
  },
  {
    "event": "requestfailed",
    "method": "GET",
    "url": "https://chatgpt.com/backend-api/wham/environments",
    "failure": "Preflight response is not successful. Status code: 400",
    "headers": {}
  },
  {
    "event": "request",
    "method": "POST",
    "url": "https://chatgpt.com/backend-api/wham/tasks",
    "headers": {
      "authorization": "<redacted>",
      "content-type": "application/json",
      "origin": "http://127.0.0.1:5173",
      "referer": "http://127.0.0.1:5173/",
      "accept": "*/*",
      "sec-fetch-dest": "empty",
      "sec-fetch-mode": "cors",
      "sec-fetch-site": "cross-site",
      "user-agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.4 Safari/605.1.15",
      "chatgpt-account-id": "ea3cef31-a42f-4558-b065-fca8777d188a"
    }
  },
  {
    "event": "requestfailed",
    "method": "POST",
    "url": "https://chatgpt.com/backend-api/wham/tasks",
    "failure": "Preflight response is not successful. Status code: 400",
    "headers": {}
  },
  {
    "event": "request",
    "method": "GET",
    "url": "https://chatgpt.com/backend-api/wham/tasks/task_e_6a0d0510eb24832c8bd436cb939dc731",
    "headers": {
      "authorization": "<redacted>",
      "origin": "http://127.0.0.1:5173",
      "referer": "http://127.0.0.1:5173/",
      "accept": "*/*",
      "sec-fetch-dest": "empty",
      "sec-fetch-mode": "cors",
      "sec-fetch-site": "cross-site",
      "user-agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.4 Safari/605.1.15",
      "chatgpt-account-id": "ea3cef31-a42f-4558-b065-fca8777d188a"
    }
  },
  {
    "event": "requestfailed",
    "method": "GET",
    "url": "https://chatgpt.com/backend-api/wham/tasks/task_e_6a0d0510eb24832c8bd436cb939dc731",
    "failure": "Preflight response is not successful. Status code: 400",
    "headers": {}
  },
  {
    "event": "request",
    "method": "POST",
    "url": "https://auth.openai.com/oauth/token",
    "headers": {
      "content-type": "application/json",
      "origin": "http://127.0.0.1:5173",
      "referer": "http://127.0.0.1:5173/",
      "accept": "*/*",
      "sec-fetch-dest": "empty",
      "sec-fetch-mode": "cors",
      "sec-fetch-site": "cross-site",
      "user-agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.4 Safari/605.1.15"
    }
  },
  {
    "event": "response",
    "method": "POST",
    "url": "https://auth.openai.com/oauth/token",
    "status": 200,
    "headers": {
      "content-type": "application/json",
      "access-control-allow-origin": "*",
      "set-cookie": "<redacted>",
      "content-encoding": "br",
      "report-to": "{\"group\":\"cf-nel\", \"max_age\":604800, \"endpoints\":[{\"url\":\"https://a.nel.cloudflare.com/report/v4?s=t7VkkT4raQPHV6W2vf8n5nSwgP1OB1WCrjy2idt0CKpdKbukOCy9dJAYkmF5kOzYSQODSBi1XIs%2FU%2F0WuEZ%2Fh59tcoE%2BOZaNM7v3pBwXF1zuPRqbqlvGsKHp%2B5OaMd1scg%3D%3D\"}]}",
      "timing-allow-origin": "*",
      "date": "Wed, 20 May 2026 02:14:51 GMT",
      "x-content-type-options": "nosniff",
      "alt-svc": "h3=\":443\"; ma=86400",
      "nel": "{\"report_to\":\"cf-nel\", \"success_fraction\":0.1, \"max_age\":604800}",
      "server": "cloudflare",
      "x-openai-proxy-wasm": "v0.1",
      "cf-cache-status": "DYNAMIC",
      "x-request-id": "e82d333c-7652-40de-be91-70b7ea2177ba",
      "strict-transport-security": "max-age=31536000; includeSubDomains; preload",
      "openai-version": "2020-10-01",
      "cf-ray": "9fe7d48bec361e06-DEN",
      "openai-processing-ms": "219"
    }
  }
]
```

