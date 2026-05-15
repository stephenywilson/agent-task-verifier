export type Status = "TRUSTED" | "REVIEW_REQUIRED" | "HIGH_RISK" | "BLOCKED";
export type Severity = "info" | "warning" | "high";

export interface VerifierConfig {
  reportMarkdown: string;
  reportJson: string;
  maxChangedFilesWarning: number;
  riskyFilePatterns: string[];
  riskyCommandPatterns: string[];
  lifecycleScripts: string[];
}

export interface TaskBrief {
  path: string;
  raw: string;
  sections: Record<string, string>;
  goal: string;
  acceptanceCriteria: string[];
  expectedAreas: string[];
  mustNotChange: string[];
  keywords: string[];
}

export interface GitInfo {
  isGitRepo: boolean;
  baseRef: string;
  baseRefResolved: boolean;
  baseRefError?: string;
  changedFiles: string[];
  stagedFiles: string[];
  unstagedFiles: string[];
  diffText: string;
}

export interface CheckResult {
  id: string;
  title: string;
  status: "pass" | "note" | "warning" | "fail";
  summary: string;
  details: string[];
  warnings: string[];
  recommendedManualReview: string[];
  scoreImpact: number;
}

export interface RunCheckResult {
  script: string;
  command: string;
  skipped: boolean;
  passed?: boolean;
  summary: string;
}

export interface VerificationContext {
  cwd: string;
  config: VerifierConfig;
  task: TaskBrief;
  git: GitInfo;
  runChecks: boolean;
}

export interface VerificationReport {
  version: string;
  generatedAt: string;
  baseRef: string;
  status: Status;
  trustScore: number;
  taskSummary: string;
  changedFiles: string[];
  checks: CheckResult[];
  warnings: string[];
  recommendedManualReview: string[];
  finalRecommendation: string;
}
