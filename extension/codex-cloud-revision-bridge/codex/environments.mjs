export function summarizeEnvironments(environments, selected = null) {
  if (!Array.isArray(environments)) {
    return { count: 0, selectedEnvironmentId: selected?.id ?? null, environmentsVisible: false };
  }
  return {
    count: environments.length,
    selectedEnvironmentId: selected?.id ?? null,
    environments: environments.map((env) => ({
      id: env?.id ?? null,
      label: env?.label ?? null,
      is_pinned: env?.is_pinned ?? null,
      task_count: env?.task_count ?? null
    }))
  };
}

export function selectEnvironment(environments, requested) {
  if (!Array.isArray(environments) || environments.length === 0) return null;
  if (requested) {
    const found =
      environments.find((env) => env?.id === requested) ??
      environments.find((env) => typeof env?.label === "string" && env.label.toLowerCase() === requested.toLowerCase());
    if (found) return found;
  }
  return (
    environments.find((env) => env?.is_pinned === true) ??
    [...environments].sort((a, b) => Number(b?.task_count ?? 0) - Number(a?.task_count ?? 0))[0]
  );
}
