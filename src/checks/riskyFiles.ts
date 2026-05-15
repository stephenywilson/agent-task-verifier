import type { CheckResult, VerificationContext } from "../types.js";

const LOCKFILES = ["package-lock.json", "pnpm-lock.yaml", "yarn.lock", "bun.lockb"];
const MANIFESTS = ["package.json"];
const GENERATED_PATTERNS = [
  /^dist\//,
  /^build\//,
  /^coverage\//,
  /AGENT_TASK_VERIFICATION_REPORT\.md$/,
  /agent-task-verification-report\.json$/,
  /\.tsbuildinfo$/
];

export function checkRiskyFiles(context: VerificationContext): CheckResult {
  const files = context.git.changedFiles;
  const warnings: string[] = [];
  const review: string[] = [];
  const details: string[] = [];
  let scoreImpact = 0;

  const risky = files.filter((file) => context.config.riskyFilePatterns.some((pattern) => file.toLowerCase().includes(pattern.toLowerCase())));
  if (risky.length > 0) {
    warnings.push(`Potential risky files changed: ${risky.join(", ")}`);
    review.push("Review risky file changes for secrets, credentials, or local machine configuration.");
    scoreImpact -= Math.min(30, risky.length * 12);
  }
  details.push(`Risky file pattern matches: ${risky.length ? risky.join(", ") : "none"}`);

  const lockfilesChanged = files.filter((file) => LOCKFILES.includes(file));
  const manifestChanged = files.some((file) => MANIFESTS.includes(file));
  if (lockfilesChanged.length > 0 && !manifestChanged) {
    warnings.push("Lockfile changed without package.json changes.");
    review.push("Confirm dependency lockfile changes are intentional.");
    scoreImpact -= 8;
  }

  const generated = files.filter((file) => GENERATED_PATTERNS.some((pattern) => pattern.test(file)));
  if (generated.length > 0) {
    warnings.push(`Generated reports or build outputs changed: ${generated.join(", ")}`);
    review.push("Confirm generated outputs should be committed.");
    scoreImpact -= 6;
  }
  details.push(`Generated/build output matches: ${generated.length ? generated.join(", ") : "none"}`);

  return {
    id: "risky-files",
    title: "Risky Files",
    status: warnings.length ? "warning" : "pass",
    summary: warnings.length ? "Potential risky file changes detected." : "No obvious risky file changes detected.",
    details,
    warnings,
    recommendedManualReview: review,
    scoreImpact
  };
}
