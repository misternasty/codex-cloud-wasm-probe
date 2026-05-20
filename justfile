set shell := ["bash", "-cu"]

test-protocol:
    cargo test -p codex-cloud-protocol

build-wasm-target:
    cargo build -p codex-cloud-protocol --target wasm32-unknown-unknown
    cargo build -p codex-cloud-wasm --target wasm32-unknown-unknown

wasm-pack:
    wasm-pack build crates/codex-cloud-wasm --target web

demo:
    cd web-demo && npm install && npm run dev

bridge:
    node bridge/bridge-server.mjs

browser-direct-spike:
    cd web-demo && npm run spike:browser-direct

browser-direct-spike-live:
    cd web-demo && npm run spike:browser-direct:live

extension-spike:
    cd web-demo && npm run spike:extension

extension-demo-upload-spike:
    cd web-demo && npm run spike:extension:demo-revision-upload

extension-tests:
    cd web-demo && npm run test:extension

probe-upstream:
    upstream-probe/scripts/try_backend_client_wasm.sh
    upstream-probe/scripts/try_chatgpt_client_wasm.sh
