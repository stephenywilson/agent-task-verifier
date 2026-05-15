import type { CheckResult, VerificationContext } from "../types.js";

export function checkChangeScope(context: VerificationContext): CheckResult {
  const { git, config } = context;
  const details: string[] = [];
  const warnings: string[] = [];
  const review: string[] = [];
  let scoreImpact = 0;

  if (!git.isGitRepo) {
    warnings.push("Current folder is not a git repository.");
    review.push("Run verification from a git repository so changed files can be inspected.");
    scoreImpact -= 35;
    return result("fail", "Git repository not detected.", details, warnings, review, scoreImpact);
  }

  details.push(`Base ref: ${git.baseRef}`);
  details.push(`Base ref resolved: ${git.baseRefResolved ? "yes" : "no"}`);
  details.push(`Changed files: ${git.changedFiles.length}`);
  details.push(`Staged files: ${git.stagedFiles.length}`);
  details.push(`Unstaged/untracked files: ${git.unstagedFiles.length}`);

  if (!git.baseRefResolved) {
    const message = git.baseRefError ?? `Base ref could not be resolved: ${git.baseRef}. Review the base ref and rerun verification.`;
    warnings.push(message);
    review.push("Review the base ref and rerun verification.");
    scoreImpact -= 35;
  }

  if (git.changedFiles.length === 0 && git.baseRefResolved) {
    warnings.push("No changed files were detected.");
    review.push("Confirm the agent actually made the requested change or use --base with the intended comparison ref.");
    scoreImpact -= 25;
  }

  if (git.changedFiles.length > config.maxChangedFilesWarning) {
    warnings.push(`Changed file count exceeds configured warning threshold (${config.maxChangedFilesWarning}).`);
    review.push("Review the full changed file list for unrelated or overly broad edits.");
    scoreImpact -= 15;
  }

  return result(warnings.length ? "warning" : "pass", warnings.length ? "Change scope needs review." : "Change scope looks reasonable.", details, warnings, review, scoreImpact);
}

function result(
  status: CheckResult["status"],
  summary: string,
  details: string[],
  warnings: string[],
  recommendedManualReview: string[],
  scoreImpact: number
): CheckResult {
  return {
    id: "change-scope",
    title: "Change Scope",
    status,
    summary,
    details,
    warnings,
    recommendedManualReview,
    scoreImpact
  };
}
