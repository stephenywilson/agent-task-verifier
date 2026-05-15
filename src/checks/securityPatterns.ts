import type { CheckResult, VerificationContext } from "../types.js";

const PATTERNS: Array<[RegExp, string, number]> = [
  [/(api[_-]?key|secret|token|password)\s*[:=]\s*['"][^'"]{12,}['"]/i, "Potential hardcoded secret-like value", 18],
  [/process\.env\.[A-Z0-9_]+/i, "process.env usage changed", 4],
  [/\beval\s*\(/, "eval( usage detected", 18],
  [/child_process\.(exec|execSync)/, "child_process exec usage detected", 16],
  [/\brm\s+-rf\b/, "rm -rf command detected", 20],
  [/\bcurl\b[^|\n]*\|\s*bash\b/, "curl | bash command detected", 20],
  [/\bwget\b[^|\n]*\|\s*bash\b/, "wget | bash command detected", 20],
  [/(writeFileSync|writeFile|rmSync|unlinkSync|mkdirSync)\s*\(/, "Broad filesystem write/delete API detected", 6],
  [/\bfetch\s*\(|\baxios\.|\bhttp\.request\b|\bhttps\.request\b/, "Network call pattern detected", 5]
];

export function checkSecurityPatterns(context: VerificationContext): CheckResult {
  const diff = context.git.diffText;
  const warnings: string[] = [];
  const review: string[] = [];
  const details: string[] = [];
  let scoreImpact = 0;

  const addedLines = diff
    .split(/\r?\n/)
    .filter((line) => line.startsWith("+") && !line.startsWith("+++"))
    .map((line) => line.slice(1));

  for (const [pattern, label, penalty] of PATTERNS) {
    const count = addedLines.filter((line) => pattern.test(line)).length;
    if (count > 0) {
      warnings.push(`Potential risk: ${label} (${count} match${count === 1 ? "" : "es"}). Review manually.`);
      scoreImpact -= penalty;
    }
  }

  if (warnings.length > 0) {
    review.push("Review all matched diff lines for security impact and intent.");
  }
  details.push(warnings.length ? "Potential security patterns were found in added diff lines." : "No obvious issue detected in added diff lines.");

  return {
    id: "security-patterns",
    title: "Security Patterns",
    status: warnings.length ? "warning" : "pass",
    summary: warnings.length ? "Potential risky security patterns detected." : "No obvious security pattern issue detected.",
    details,
    warnings,
    recommendedManualReview: review,
    scoreImpact
  };
}
