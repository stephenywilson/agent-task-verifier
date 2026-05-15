#!/usr/bin/env node
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { writeDefaultConfig, loadConfig } from "./config.js";
import { getGitInfo } from "./git.js";
import { writeJsonReport } from "./reporters/json.js";
import { writeMarkdownReport } from "./reporters/markdown.js";
import { calculateTrustScore, finalRecommendation, statusFromScore } from "./scoring.js";
import { loadTaskBrief, summarizeTask, writeDefaultTask } from "./task.js";
import type { CheckResult, VerificationContext, VerificationReport } from "./types.js";
import { fileExists, readJson } from "./utils/fs.js";
import { checkChangeScope } from "./checks/changeScope.js";
import { checkTaskAlignment } from "./checks/taskAlignment.js";
import { checkRiskyFiles } from "./checks/riskyFiles.js";
import { checkPackageConsistency } from "./checks/packageConsistency.js";
import { checkDocsConsistency } from "./checks/docsConsistency.js";
import { checkSecurityPatterns } from "./checks/securityPatterns.js";
import { checkRunability } from "./checks/runability.js";

const cwd = process.cwd();
const args = process.argv.slice(2);

async function main(): Promise<void> {
  const command = args[0];
  if (!command || command === "--help" || command === "-h") {
    printHelp();
    return;
  }
  if (command === "--version" || command === "-v") {
    console.log(readPackageVersion());
    return;
  }
  if (command === "init") {
    writeDefaultTask(cwd);
    writeDefaultConfig(cwd);
    console.log("Created .agent-task-verifier/task.md");
    console.log("Created .agent-task-verifier/config.json");
    return;
  }
  if (command === "verify") {
    await runVerify(args.slice(1));
    return;
  }
  if (command === "report") {
    printLatestReport();
    return;
  }

  console.error(`Unknown command: ${command}`);
  printHelp();
  process.exitCode = 1;
}

async function runVerify(flags: string[]): Promise<void> {
  const parsed = parseVerifyFlags(flags);
  const config = loadConfig(cwd);
  const task = loadTaskBrief(cwd, parsed.taskFile);
  const git = getGitInfo(cwd, parsed.baseRef);
  const context: VerificationContext = {
    cwd,
    config,
    task,
    git,
    runChecks: parsed.runChecks
  };
  const checks: CheckResult[] = [
    checkChangeScope(context),
    checkTaskAlignment(context),
    checkRiskyFiles(context),
    checkPackageConsistency(context),
    checkDocsConsistency(context),
    checkSecurityPatterns(context),
    checkRunability(context)
  ];
  const trustScore = calculateTrustScore(checks);
  const status = statusFromScore(trustScore, checks);
  const report: VerificationReport = {
    version: readPackageVersion(),
    generatedAt: new Date().toISOString(),
    baseRef: parsed.baseRef,
    status,
    trustScore,
    taskSummary: summarizeTask(task),
    changedFiles: git.changedFiles,
    checks,
    warnings: unique(checks.flatMap((check) => check.warnings)),
    recommendedManualReview: unique(checks.flatMap((check) => check.recommendedManualReview)),
    finalRecommendation: finalRecommendation(status)
  };

  writeMarkdownReport(join(cwd, config.reportMarkdown), report);
  writeJsonReport(join(cwd, config.reportJson), report);
  printSummary(report, config.reportMarkdown, config.reportJson);
}

function parseVerifyFlags(flags: string[]): { taskFile?: string; baseRef: string; runChecks: boolean } {
  const parsed = { taskFile: undefined as string | undefined, baseRef: "HEAD", runChecks: false };
  for (let index = 0; index < flags.length; index += 1) {
    const flag = flags[index];
    if (flag === "--task-file") {
      parsed.taskFile = requireValue(flags, index, flag);
      index += 1;
    } else if (flag === "--base") {
      parsed.baseRef = requireValue(flags, index, flag);
      index += 1;
    } else if (flag === "--run-checks") {
      parsed.runChecks = true;
    } else if (flag === "--help" || flag === "-h") {
      printHelp();
      process.exit(0);
    } else {
      throw new Error(`Unknown verify option: ${flag}`);
    }
  }
  return parsed;
}

function requireValue(flags: string[], index: number, flag: string): string {
  const value = flags[index + 1];
  if (!value || value.startsWith("--")) throw new Error(`${flag} requires a value.`);
  return value;
}

function printLatestReport(): void {
  const config = loadConfig(cwd);
  const jsonPath = join(cwd, config.reportJson);
  if (!fileExists(jsonPath)) {
    console.error(`No JSON report found at ${config.reportJson}. Run agent-task-verifier verify first.`);
    process.exitCode = 1;
    return;
  }
  const report = readJson<VerificationReport>(jsonPath);
  printSummary(report, config.reportMarkdown, config.reportJson);
}

function printSummary(report: VerificationReport, markdownPath: string, jsonPath: string): void {
  console.log(`Status: ${report.status}`);
  console.log(`Trust Score: ${report.trustScore}`);
  console.log(`Base Ref: ${report.baseRef}`);
  console.log(`Changed Files: ${report.changedFiles.length}`);
  console.log(`Warnings: ${report.warnings.length}`);
  if (report.warnings.length > 0) {
    for (const warning of report.warnings.slice(0, 5)) console.log(`- ${warning}`);
    if (report.warnings.length > 5) console.log(`- ...and ${report.warnings.length - 5} more`);
  }
  console.log(`Markdown Report: ${markdownPath}`);
  console.log(`JSON Report: ${jsonPath}`);
}

function printHelp(): void {
  console.log(`Agent Task Verifier

Verify what your AI coding agent changed before you trust it.

Usage:
  agent-task-verifier init
  agent-task-verifier verify [--task-file <path>] [--base <git-ref>] [--run-checks]
  agent-task-verifier report
  agent-task-verifier --help
  agent-task-verifier --version
`);
}

function readPackageVersion(): string {
  const here = dirname(fileURLToPath(import.meta.url));
  const candidates = [
    join(here, "..", "package.json"),
    join(here, "..", "..", "package.json")
  ];
  for (const candidate of candidates) {
    if (fileExists(candidate)) return readJson<{ version: string }>(candidate).version;
  }
  return "0.1.0";
}

function unique(items: string[]): string[] {
  return [...new Set(items)];
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
