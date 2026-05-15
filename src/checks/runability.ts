import { join } from "node:path";
import type { CheckResult, RunCheckResult, VerificationContext } from "../types.js";
import { fileExists, readJson } from "../utils/fs.js";
import { runCommand } from "../utils/exec.js";

interface PackageJson {
  scripts?: Record<string, string>;
}

const DISALLOWED_TEST_HINTS = ["--watch", "watch", "interactive", "--ui"];

export function checkRunability(context: VerificationContext): CheckResult {
  const details: string[] = [];
  const warnings: string[] = [];
  const review: string[] = [];
  let scoreImpact = 0;
  const packageManager = detectPackageManager(context.cwd);
  const packagePath = join(context.cwd, "package.json");
  const pkg = fileExists(packagePath) ? readJson<PackageJson>(packagePath) : {};
  const scripts = pkg.scripts ?? {};
  const available = ["typecheck", "build", "test", "lint"].filter((script) => scripts[script]);

  details.push(`Package manager: ${packageManager ?? "not detected"}`);
  details.push(`Available verification scripts: ${available.length ? available.join(", ") : "none"}`);

  if (!context.runChecks) {
    details.push("Local checks were not run because --run-checks was not passed.");
    return {
      id: "runability",
      title: "Runability",
      status: "note",
      summary: "Runability scripts detected but not executed.",
      details,
      warnings,
      recommendedManualReview: review,
      scoreImpact
    };
  }

  const runResults: RunCheckResult[] = [];
  for (const script of ["typecheck", "build", "test"]) {
    if (!scripts[script]) {
      runResults.push({ script, command: "", skipped: true, summary: "script not available" });
      continue;
    }
    if (script === "test" && isObviouslyInteractive(scripts[script])) {
      runResults.push({ script, command: scripts[script], skipped: true, summary: "test script appears interactive/watch-like" });
      continue;
    }
    const result = runCommand(packageManager ?? "npm", ["run", script], context.cwd);
    const output = summarizeOutput(`${result.stdout}\n${result.stderr}`);
    runResults.push({
      script,
      command: `${packageManager ?? "npm"} run ${script}`,
      skipped: false,
      passed: result.ok,
      summary: result.ok ? `passed${output ? `: ${output}` : ""}` : `failed${output ? `: ${output}` : ""}`
    });
    if (!result.ok) {
      warnings.push(`Run check failed: ${script}.`);
      review.push(`Inspect output for ${script} and fix failures before trusting the result.`);
      scoreImpact -= 20;
    }
  }

  details.push(...runResults.map((item) => `${item.script}: ${item.summary}`));

  return {
    id: "runability",
    title: "Runability",
    status: warnings.length ? "fail" : "pass",
    summary: warnings.length ? "One or more local checks failed." : "Requested local checks completed without failure.",
    details,
    warnings,
    recommendedManualReview: review,
    scoreImpact
  };
}

function detectPackageManager(cwd: string): "npm" | "pnpm" | "yarn" | undefined {
  if (fileExists(join(cwd, "package-lock.json"))) return "npm";
  if (fileExists(join(cwd, "pnpm-lock.yaml"))) return "pnpm";
  if (fileExists(join(cwd, "yarn.lock"))) return "yarn";
  if (fileExists(join(cwd, "package.json"))) return "npm";
  return undefined;
}

function isObviouslyInteractive(script: string): boolean {
  return DISALLOWED_TEST_HINTS.some((hint) => script.toLowerCase().includes(hint));
}

function summarizeOutput(output: string): string {
  return output
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(-3)
    .join(" | ")
    .slice(0, 400);
}
