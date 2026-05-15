import type { VerificationReport } from "../types.js";
import { writeJson } from "../utils/fs.js";

export function writeJsonReport(path: string, report: VerificationReport): void {
  writeJson(path, report);
}
