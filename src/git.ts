import type { GitInfo } from "./types.js";
import { runCommand, tryExecText } from "./utils/exec.js";

export function getGitInfo(cwd: string, baseRef: string): GitInfo {
  const isGitRepo = tryExecText("git", ["rev-parse", "--is-inside-work-tree"], cwd) === "true";
  if (!isGitRepo) {
    return {
      isGitRepo: false,
      baseRef,
      baseRefResolved: false,
      changedFiles: [],
      stagedFiles: [],
      unstagedFiles: [],
      diffText: ""
    };
  }

  const staged = splitLines(tryExecText("git", ["diff", "--cached", "--name-only"], cwd));
  const unstaged = splitLines(tryExecText("git", ["diff", "--name-only"], cwd));
  const untracked = splitLines(tryExecText("git", ["ls-files", "--others", "--exclude-standard"], cwd));
  const baseCheck = runCommand("git", ["rev-parse", "--verify", "--quiet", `${baseRef}^{tree}`], cwd);
  const baseRefResolved = baseCheck.ok;

  if (!baseRefResolved) {
    return {
      isGitRepo,
      baseRef,
      baseRefResolved,
      baseRefError: `Base ref could not be resolved: ${baseRef}. Review the base ref and rerun verification.`,
      changedFiles: unique([...staged, ...unstaged, ...untracked]).sort(),
      stagedFiles: staged.sort(),
      unstagedFiles: unique([...unstaged, ...untracked]).sort(),
      diffText: untracked.map((file) => `Untracked file: ${file}`).join("\n")
    };
  }

  const changed = splitLines(tryExecText("git", ["diff", "--name-only", baseRef], cwd));
  const diffText = [
    tryExecText("git", ["diff", baseRef, "--"], cwd),
    untracked.map((file) => `Untracked file: ${file}`).join("\n")
  ].filter(Boolean).join("\n");

  return {
    isGitRepo,
    baseRef,
    baseRefResolved,
    changedFiles: unique([...changed, ...staged, ...unstaged, ...untracked]).sort(),
    stagedFiles: staged.sort(),
    unstagedFiles: unique([...unstaged, ...untracked]).sort(),
    diffText
  };
}

function splitLines(text: string): string[] {
  return text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
}

function unique(items: string[]): string[] {
  return [...new Set(items)];
}
