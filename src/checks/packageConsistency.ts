import { join } from "node:path";
import type { CheckResult, VerificationContext } from "../types.js";
import { fileExists, readJson } from "../utils/fs.js";
import { tryExecText } from "../utils/exec.js";

interface PackageJson {
  version?: string;
  bin?: unknown;
  scripts?: Record<string, string>;
}

const LOCKFILES = ["package-lock.json", "pnpm-lock.yaml", "yarn.lock", "bun.lockb"];

export function checkPackageConsistency(context: VerificationContext): CheckResult {
  const files = context.git.changedFiles;
  const packagePath = join(context.cwd, "package.json");
  const details: string[] = [];
  const warnings: string[] = [];
  const review: string[] = [];
  let scoreImpact = 0;
  const packageChanged = files.includes("package.json");
  const changedLockfiles = files.filter((file) => LOCKFILES.includes(file));

  if (packageChanged && changedLockfiles.length === 0) {
    warnings.push("package.json changed but no lockfile changed.");
    review.push("Confirm whether dependency or package metadata changes require a lockfile update.");
    scoreImpact -= 8;
  }
  if (!packageChanged && changedLockfiles.length > 0) {
    warnings.push("Lockfile changed but package.json did not.");
    review.push("Confirm the lockfile-only change is intentional.");
    scoreImpact -= 8;
  }

  if (!fileExists(packagePath)) {
    details.push("No package.json found.");
    return makeResult(warnings, review, details, scoreImpact);
  }

  const pkg = readJson<PackageJson>(packagePath);
  const scripts = pkg.scripts ?? {};
  const lifecycleScripts = context.config.lifecycleScripts.filter((script) => scripts[script]);
  if (lifecycleScripts.length > 0) {
    details.push(`Lifecycle scripts present: ${lifecycleScripts.join(", ")}`);
  } else {
    details.push("Lifecycle scripts present: none");
  }

  const beforePackage = packageChanged ? tryExecText("git", ["show", `${context.git.baseRef}:package.json`], context.cwd) : "";
  const before = safeParsePackage(beforePackage);
  const newLifecycle = lifecycleScripts.filter((script) => !before?.scripts?.[script]);
  if (newLifecycle.length > 0) {
    warnings.push(`New lifecycle scripts detected: ${newLifecycle.join(", ")}`);
    review.push("Review new lifecycle scripts carefully because they can run automatically during install/publish workflows.");
    scoreImpact -= 15;
  }

  const suspiciousScripts = Object.entries(scripts).filter(([, command]) =>
    context.config.riskyCommandPatterns.some((pattern) => command.includes(pattern))
  );
  if (suspiciousScripts.length > 0) {
    warnings.push(`Suspicious package scripts detected: ${suspiciousScripts.map(([name]) => name).join(", ")}`);
    review.push("Review package scripts containing risky command patterns.");
    scoreImpact -= Math.min(20, suspiciousScripts.length * 8);
  }
  details.push(`Package scripts: ${Object.keys(scripts).length ? Object.keys(scripts).join(", ") : "none"}`);

  const binChanged = packageChanged && before && JSON.stringify(before.bin) !== JSON.stringify(pkg.bin);
  if (binChanged) {
    details.push("CLI bin field changed.");
    review.push("Review the package bin mapping to ensure the CLI entrypoint is correct.");
  }

  return makeResult(warnings, review, details, scoreImpact);
}

function makeResult(warnings: string[], review: string[], details: string[], scoreImpact: number): CheckResult {
  return {
    id: "package-consistency",
    title: "Package Consistency",
    status: warnings.length ? "warning" : "pass",
    summary: warnings.length ? "Package metadata needs review." : "No obvious package consistency issue detected.",
    details,
    warnings,
    recommendedManualReview: review,
    scoreImpact
  };
}

function safeParsePackage(text: string): PackageJson | undefined {
  if (!text) return undefined;
  try {
    return JSON.parse(text) as PackageJson;
  } catch {
    return undefined;
  }
}
