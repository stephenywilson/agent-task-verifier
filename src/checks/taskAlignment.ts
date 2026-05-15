import type { CheckResult, VerificationContext } from "../types.js";
import { extractKeywords } from "../task.js";

export function checkTaskAlignment(context: VerificationContext): CheckResult {
  const { task, git } = context;
  const haystack = `${git.changedFiles.join(" ")}\n${git.diffText}`.toLowerCase();
  const matched = task.keywords.filter((keyword) => haystack.includes(keyword.toLowerCase()));
  const expectedMatched = task.expectedAreas.filter((area) => areaMatches(area, git.changedFiles));
  const expectedMissing = task.expectedAreas.filter((area) => !areaMatches(area, git.changedFiles));
  const changedKeywords = extractKeywords(git.changedFiles.join(" "));
  const unrelatedEstimate = changedKeywords.filter((word) => !task.keywords.some((keyword) => keyword.includes(word) || word.includes(keyword)));
  const ratio = task.keywords.length === 0 ? 0 : matched.length / task.keywords.length;
  const details = [
    `Task keywords: ${task.keywords.length ? task.keywords.join(", ") : "none detected"}`,
    `Matched task keywords: ${matched.length ? matched.join(", ") : "none"}`,
    `Expected areas matched: ${expectedMatched.length ? expectedMatched.join(", ") : "none"}`
  ];
  const warnings: string[] = [];
  const review: string[] = [];
  let scoreImpact = 0;
  let alignment = "low";

  if (ratio >= 0.45 || expectedMatched.length > 0) alignment = "high";
  else if (ratio >= 0.18 || matched.length >= 2) alignment = "medium";

  if (task.expectedAreas.length > 0 && expectedMissing.length === task.expectedAreas.length) {
    warnings.push("Task mentions expected areas, but no related files changed.");
    review.push(`Confirm why none of these expected areas changed: ${expectedMissing.join(", ")}`);
    scoreImpact -= 20;
  } else if (expectedMissing.length > 0) {
    warnings.push(`Some expected areas were not changed: ${expectedMissing.join(", ")}`);
    scoreImpact -= 5;
  }

  if (alignment === "low" && git.changedFiles.length > 0) {
    warnings.push("Task alignment appears low based on deterministic keyword matching.");
    review.push("Compare the task brief against the changed files and diff manually.");
    scoreImpact -= 20;
  } else if (alignment === "medium") {
    scoreImpact -= 8;
  }

  if (unrelatedEstimate.length > 12 && matched.length < unrelatedEstimate.length) {
    warnings.push("Many changed file keywords do not appear related to the task brief.");
    review.push("Check for unrelated edits included in the agent output.");
    scoreImpact -= 10;
  }

  details.push(`Rough alignment: ${alignment}`);
  return {
    id: "task-alignment",
    title: "Task Alignment",
    status: warnings.length ? "warning" : "pass",
    summary: `Deterministic keyword alignment is ${alignment}.`,
    details,
    warnings,
    recommendedManualReview: review,
    scoreImpact
  };
}

function areaMatches(area: string, files: string[]): boolean {
  const normalized = area.toLowerCase().replace(/^\.\//, "").replace(/\/$/, "");
  if (!normalized) return false;
  return files.some((file) => {
    const candidate = file.toLowerCase();
    return candidate === normalized || candidate.startsWith(`${normalized}/`) || candidate.includes(normalized);
  });
}
