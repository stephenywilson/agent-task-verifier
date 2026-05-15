import type { CheckResult, Status } from "./types.js";

export function calculateTrustScore(checks: CheckResult[]): number {
  const score = checks.reduce((current, check) => current + check.scoreImpact, 100);
  return Math.max(0, Math.min(100, score));
}

export function statusFromScore(score: number, checks: CheckResult[]): Status {
  if (checks.some((check) => check.status === "fail" && check.scoreImpact <= -30)) return "BLOCKED";
  if (score >= 85) return "TRUSTED";
  if (score >= 65) return "REVIEW_REQUIRED";
  if (score >= 40) return "HIGH_RISK";
  return "BLOCKED";
}

export function finalRecommendation(status: Status): string {
  switch (status) {
    case "TRUSTED":
      return "The changes look reasonable based on local deterministic checks. A normal human review is still recommended before merge or release.";
    case "REVIEW_REQUIRED":
      return "Review the warnings and recommended manual checks before trusting, committing, merging, publishing, or deploying this work.";
    case "HIGH_RISK":
      return "Do not trust this result without a focused manual review and follow-up fixes for the highlighted risks.";
    case "BLOCKED":
      return "Treat this verification as blocked until the major issues are resolved and verification is rerun.";
  }
}
