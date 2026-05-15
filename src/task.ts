import { join } from "node:path";
import type { TaskBrief } from "./types.js";
import { fileExists, readText, writeText } from "./utils/fs.js";

export const DEFAULT_TASK_TEMPLATE = `# Agent Task Brief

## Goal

Describe what the AI coding agent was asked to do.

## Acceptance Criteria

- [ ] Criterion 1
- [ ] Criterion 2
- [ ] Criterion 3

## Expected Files / Areas

- src/
- package.json
- README.md

## Must Not Change

- secrets
- production credentials
- unrelated files

## Notes

Any extra constraints.
`;

const STOPWORDS = new Set([
  "the", "and", "for", "with", "that", "this", "from", "into", "what", "when",
  "where", "whether", "should", "would", "could", "about", "after", "before",
  "agent", "task", "brief", "goal", "criteria", "files", "areas", "notes",
  "change", "changed", "changes", "code", "coding", "describe", "criterion"
]);

export function taskPath(cwd: string): string {
  return join(cwd, ".agent-task-verifier", "task.md");
}

export function writeDefaultTask(cwd: string): void {
  writeText(taskPath(cwd), DEFAULT_TASK_TEMPLATE);
}

export function loadTaskBrief(cwd: string, customPath?: string): TaskBrief {
  const path = customPath ? join(cwd, customPath) : taskPath(cwd);
  if (!fileExists(path)) {
    throw new Error(`Task brief not found: ${path}. Run agent-task-verifier init or pass --task-file.`);
  }
  const raw = readText(path);
  const sections = parseSections(raw);
  const goal = sections["goal"] ?? "";
  const acceptanceCriteria = parseList(sections["acceptance criteria"] ?? "");
  const expectedAreas = parseList(sections["expected files / areas"] ?? "");
  const mustNotChange = parseList(sections["must not change"] ?? "");
  const keywordSource = [goal, ...acceptanceCriteria, ...expectedAreas, ...mustNotChange].join(" ");
  return {
    path,
    raw,
    sections,
    goal,
    acceptanceCriteria,
    expectedAreas,
    mustNotChange,
    keywords: extractKeywords(keywordSource)
  };
}

export function summarizeTask(task: TaskBrief): string {
  const goal = task.goal.trim();
  if (goal) return goal.replace(/\s+/g, " ");
  if (task.acceptanceCriteria.length > 0) return task.acceptanceCriteria.slice(0, 2).join("; ");
  return "No specific task goal was found in the task brief.";
}

function parseSections(markdown: string): Record<string, string> {
  const sections: Record<string, string> = {};
  const lines = markdown.split(/\r?\n/);
  let current = "";
  let buffer: string[] = [];

  for (const line of lines) {
    const heading = line.match(/^##\s+(.+?)\s*$/);
    if (heading) {
      if (current) sections[current] = buffer.join("\n").trim();
      current = heading[1].toLowerCase();
      buffer = [];
      continue;
    }
    if (current) buffer.push(line);
  }
  if (current) sections[current] = buffer.join("\n").trim();
  return sections;
}

function parseList(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*[-*]\s*(?:\[[ xX]\]\s*)?/, "").trim())
    .filter(Boolean);
}

export function extractKeywords(text: string): string[] {
  const words = text
    .toLowerCase()
    .split(/[^a-z0-9_.-/]+/)
    .map((word) => word.trim().replace(/^[-_.]+|[-_.]+$/g, ""))
    .filter((word) => word.length >= 3 && !STOPWORDS.has(word));
  return [...new Set(words)].slice(0, 80);
}
