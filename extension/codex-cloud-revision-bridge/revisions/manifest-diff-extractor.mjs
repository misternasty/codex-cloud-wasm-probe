import { validateDemoRevisionManifest } from "./manifest-validator.mjs";

export function extractNewJsonFileFromTaskDiff({ taskDetails, targetPath }) {
  const diffs = collectDiffs(taskDetails);
  if (diffs.length === 0) {
    return { found: false, error: "task details did not contain output_diff items" };
  }

  const block = findFileBlock(diffs.join("\n"), targetPath);
  if (!block) {
    return { found: false, error: `no diff block found for ${targetPath}` };
  }

  const addedLines = [];
  for (const line of block.split("\n")) {
    if (line.startsWith("+++") || line.startsWith("diff --git") || line.startsWith("index ")) continue;
    if (line.startsWith("+")) {
      addedLines.push(line.slice(1));
    }
  }

  const rawJsonText = addedLines.join("\n").trim();
  if (!rawJsonText) {
    return { found: true, rawJsonText, error: `diff block for ${targetPath} did not contain added JSON lines` };
  }

  let parsedJson;
  try {
    parsedJson = JSON.parse(rawJsonText);
  } catch (error) {
    return { found: true, rawJsonText, error: `manifest JSON parse failed: ${error.message}` };
  }

  const validation = validateDemoRevisionManifest(parsedJson);
  if (!validation.ok) {
    return {
      found: true,
      rawJsonText,
      parsedJson,
      error: `manifest validation failed: ${validation.errors.join("; ")}`
    };
  }

  return { found: true, rawJsonText, parsedJson };
}

function collectDiffs(taskDetails) {
  const outputItems = [
    ...(taskDetails?.current_diff_task_turn?.output_items ?? []),
    ...(taskDetails?.current_assistant_turn?.output_items ?? [])
  ];
  if (!Array.isArray(outputItems)) return [];
  const diffs = [];
  for (const item of outputItems) {
    if (typeof item?.diff === "string") diffs.push(item.diff);
    if (typeof item?.output_diff === "string") diffs.push(item.output_diff);
    if (typeof item?.output_diff?.diff === "string") diffs.push(item.output_diff.diff);
    if (typeof item?.pre_apply_patch === "string") diffs.push(item.pre_apply_patch);
    if (typeof item?.pre_apply_patch?.diff === "string") diffs.push(item.pre_apply_patch.diff);
  }
  return [...new Set(diffs)];
}

function findFileBlock(diffText, targetPath) {
  const normalizedTarget = targetPath.replace(/^\/+/, "");
  const blocks = diffText.split(/\n(?=diff --git )/g);
  return (
    blocks.find((block) => block.includes(`+++ b/${normalizedTarget}`)) ??
    blocks.find((block) => block.includes(` b/${normalizedTarget}`)) ??
    null
  );
}
