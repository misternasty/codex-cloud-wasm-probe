export function isExternalAuthImportEnabled({ manifest = null } = {}) {
  const resolvedManifest = manifest ?? globalThis.chrome?.runtime?.getManifest?.() ?? {};
  return globalThis.__CODEX_BRIDGE_DEV__ === true || String(resolvedManifest.version_name ?? "").includes("dev");
}
