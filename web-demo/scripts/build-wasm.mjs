import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const webDemoDir = path.resolve(scriptDir, "..");
const repoRoot = path.resolve(webDemoDir, "..");
const rustImage = process.env.RUST_IMAGE ?? "rust:1.91.1-bookworm";

function run(command, args, options = {}) {
  const result = spawnSync(command, args, {
    cwd: repoRoot,
    stdio: "inherit",
    ...options
  });
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

function commandExists(command) {
  const result = spawnSync(command, ["--version"], { stdio: "ignore" });
  return result.status === 0;
}

const wasmPackArgs = [
  "build",
  "crates/codex-cloud-wasm",
  "--target",
  "web",
  "--out-dir",
  "../../web-demo/src/wasm-pkg"
];

if (commandExists("wasm-pack")) {
  run("wasm-pack", wasmPackArgs);
} else if (commandExists("docker")) {
  run("docker", [
    "run",
    "--rm",
    "-v",
    `${repoRoot}:/workspace`,
    "-v",
    "/tmp/codex-cloud-wasm-probe-cargo-registry:/usr/local/cargo/registry",
    "-v",
    "/tmp/codex-cloud-wasm-probe-cargo-git:/usr/local/cargo/git",
    "-v",
    "/tmp/codex-cloud-wasm-probe-wasm-pack:/opt/wasm-pack",
    "-w",
    "/workspace",
    rustImage,
    "bash",
    "-c",
    "export PATH=/usr/local/cargo/bin:/opt/wasm-pack/bin:$PATH; if ! command -v wasm-pack >/dev/null 2>&1; then cargo install wasm-pack --version 0.15.0 --locked --root /opt/wasm-pack; fi; wasm-pack build crates/codex-cloud-wasm --target web --out-dir ../../web-demo/src/wasm-pkg"
  ]);
} else {
  console.error("wasm-pack is not installed and Docker is unavailable.");
  process.exit(127);
}

