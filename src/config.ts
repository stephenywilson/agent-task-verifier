import { join } from "node:path";
import type { VerifierConfig } from "./types.js";
import { fileExists, readJson, writeJson } from "./utils/fs.js";

export const DEFAULT_CONFIG: VerifierConfig = {
  reportMarkdown: "AGENT_TASK_VERIFICATION_REPORT.md",
  reportJson: "agent-task-verification-report.json",
  maxChangedFilesWarning: 30,
  riskyFilePatterns: [
    ".env",
    ".npmrc",
    "id_rsa",
    "id_ed25519",
    "private.key",
    "secrets",
    "credentials"
  ],
  riskyCommandPatterns: [
    "rm -rf",
    "sudo",
    "curl | bash",
    "wget | bash",
    "chmod 777",
    "eval(",
    "exec("
  ],
  lifecycleScripts: [
    "preinstall",
    "install",
    "postinstall",
    "prepare"
  ]
};

export function configPath(cwd: string): string {
  return join(cwd, ".agent-task-verifier", "config.json");
}

export function loadConfig(cwd: string): VerifierConfig {
  const path = configPath(cwd);
  if (!fileExists(path)) return DEFAULT_CONFIG;
  return { ...DEFAULT_CONFIG, ...readJson<Partial<VerifierConfig>>(path) };
}

export function writeDefaultConfig(cwd: string): void {
  writeJson(configPath(cwd), DEFAULT_CONFIG);
}
