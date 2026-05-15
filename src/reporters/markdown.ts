import type { CheckResult, VerificationReport } from "../types.js";
import { writeText } from "../utils/fs.js";

export function writeMarkdownReport(path: string, report: VerificationReport): void {
  writeText(path, renderMarkdownReport(report));
}

export function renderMarkdownReport(report: VerificationReport): string {
  return `# Agent Task Verification Report

## Verdict

Status: ${report.status}
Trust Score: ${report.trustScore}
Base Ref: ${report.baseRef}
Generated At: ${report.generatedAt}

## Task Summary

${report.taskSummary}

## Changed Files

${list(report.changedFiles)}

## Verification Results

${report.checks.map(renderCheck).join("\n\n")}

## Warnings

${list(report.warnings)}

## Recommended Manual Review

${list(report.recommendedManualReview)}

## Final Recommendation

${report.finalRecommendation}
`;
}

function renderCheck(check: CheckResult, index: number): string {
  return `### ${index + 1}. ${check.title}

Status: ${check.status}

${check.summary}

${check.details.length ? `Details:\n${list(check.details)}` : ""}`;
}

function list(items: string[]): string {
  if (items.length === 0) return "- None";
  return items.map((item) => `- ${item}`).join("\n");
}
