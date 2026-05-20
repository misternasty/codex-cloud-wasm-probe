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

probe-upstream:
    upstream-probe/scripts/try_backend_client_wasm.sh
    upstream-probe/scripts/try_chatgpt_client_wasm.sh
