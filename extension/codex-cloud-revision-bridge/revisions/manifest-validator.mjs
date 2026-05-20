export function validateDemoRevisionManifest(value) {
  const errors = [];
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return { ok: false, errors: ["manifest must be a JSON object"] };
  }
  if (typeof value.job_id !== "string" || !value.job_id) {
    errors.push("job_id must be a non-empty string");
  }
  if (value.workflow !== "demo-revision-manifest") {
    errors.push('workflow must be "demo-revision-manifest"');
  }
  if (typeof value.chapter_label !== "string" || !value.chapter_label) {
    errors.push("chapter_label must be a non-empty string");
  }
  if (!Array.isArray(value.revision_items)) {
    errors.push("revision_items must be an array");
  }
  return { ok: errors.length === 0, errors };
}

export function summarizeDemoManifest(value) {
  if (!value || typeof value !== "object") {
    return { valid: false };
  }
  return {
    job_id: value.job_id ?? null,
    workflow: value.workflow ?? null,
    chapter_label: value.chapter_label ?? null,
    revisionItemCount: Array.isArray(value.revision_items) ? value.revision_items.length : null
  };
}
