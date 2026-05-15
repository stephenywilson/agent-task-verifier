import { join } from "node:path";
import type { CheckResult, VerificationContext } from "../types.js";
import { readJson, fileExists } from "../utils/fs.js";
import { tryExecText } from "../utils/exec.js";

interface PackageJson {
  version?: string;
}

export function checkDocsConsistency(context: VerificationContext): CheckResult {
  const files = context.git.changedFiles;
  const docsChanged = files.some((file) => /(^|\/)(README|CHANGELOG|docs\/)/i.test(file));
  const readmeChanged = files.some((file) => /(^|\/)README\.md$/i.test(file));
  const changelogChanged = files.some((file) => /(^|\/)CHANGELOG\.md$/i.test(file));
  const sourceChanged = files.some((file) => /^(src|lib|bin|app|packages)\//.test(file) || /\.(ts|tsx|js|jsx|mjs|cjs)$/.test(file));
  const configChanged = files.some((file) => /(package\.json|tsconfig|eslint|prettier|vite|webpack|rollup|babel|jest|vitest)/i.test(file));
  const warnings: string[] = [];
  const review: string[] = [];
  const details: string[] = [];
  let scoreImpact = 0;

  if (readmeChanged && !sourceChanged && !configChanged) {
    details.push("README changed without source/config changes; this may be a docs-only change.");
  }
  if (sourceChanged && !docsChanged) {
    details.push("Source changed without README/CHANGELOG/docs changes; documentation may still be fine but should be considered.");
    review.push("Consider whether user-facing behavior changed enough to require docs or changelog updates.");
  }

  const packagePath = join(context.cwd, "package.json");
  if (fileExists(packagePath) && files.includes("package.json")) {
    const current = readJson<PackageJson>(packagePath);
    const beforeText = tryExecText("git", ["show", `${context.git.baseRef}:package.json`], context.cwd);
    const before = safeJson(beforeText);
    if (before?.version && current.version && before.version !== current.version && !changelogChanged) {
      warnings.push("Package version changed but CHANGELOG.md did not.");
      review.push("Review whether the changelog should document the version change.");
      scoreImpact -= 8;
    }
  }

  details.push(`Docs changed: ${docsChanged ? "yes" : "no"}`);
  details.push(`Source/config changed: ${sourceChanged || configChanged ? "yes" : "no"}`);

  return {
    id: "docs-consistency",
    title: "Documentation / Implementation Consistency",
    status: warnings.length ? "warning" : "note",
    summary: warnings.length ? "Documentation consistency needs review." : "No blocking documentation consistency issue detected.",
    details,
    warnings,
    recommendedManualReview: review,
    scoreImpact
  };
}

function safeJson(text: string): PackageJson | undefined {
  try {
    return text ? JSON.parse(text) as PackageJson : undefined;
  } catch {
    return undefined;
  }
}
