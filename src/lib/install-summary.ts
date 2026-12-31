export type InstallSummary = {
  packageCount: number;
  installScriptCount: number;
  outsideRegistryCount: number;
  unknownSourceCount: number;
};

function record(value: unknown): Record<string, unknown> | undefined {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : undefined;
}

export function summarizeLockfile(value: unknown): InstallSummary | null {
  const lockfile = record(value);
  const packages = record(lockfile?.packages);
  if (!packages || (lockfile?.lockfileVersion !== 2 && lockfile?.lockfileVersion !== 3)) return null;

  const summary = { packageCount: 0, installScriptCount: 0, outsideRegistryCount: 0, unknownSourceCount: 0 };
  for (const [path, value] of Object.entries(packages)) {
    if (path === "") continue;
    const dependency = record(value);
    if (!dependency || (dependency.hasInstallScript !== undefined && typeof dependency.hasInstallScript !== "boolean")) return null;
    if (dependency.link === true) {
      // A workspace link and its target describe the same package.
      if (typeof dependency.resolved !== "string" || !Object.hasOwn(packages, dependency.resolved)) return null;
      continue;
    }
    summary.packageCount++;
    if (dependency.hasInstallScript === true) summary.installScriptCount++;
    if (!/(?:^|\/)node_modules\//.test(path)) {
      summary.outsideRegistryCount++;
    } else if (typeof dependency.resolved !== "string" || !dependency.resolved.trim()) {
      summary.unknownSourceCount++;
    } else {
      const url = URL.canParse(dependency.resolved) ? new URL(dependency.resolved) : null;
      if (url?.origin !== "https://registry.npmjs.org" || url.username || url.password) summary.outsideRegistryCount++;
    }
  }
  return summary;
}
