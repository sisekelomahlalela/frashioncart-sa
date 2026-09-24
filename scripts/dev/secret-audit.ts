import { readdirSync, readFileSync, statSync } from "fs";
import { join } from "path";

const FORBIDDEN_PATTERNS = [
  /eyJh[A-Za-z0-9_-]{20,}/,
  /sk_live_[0-9a-zA-Z]{24,}/,
  /sec_live_[0-9a-zA-Z]{24,}/,
  /re_[0-9a-zA-Z]{24,}/,
];

const IGNORED_DIRS = new Set(["node_modules", ".output", ".git", ".tanstack", "dist"]);

function scanDir(dir: string): number {
  let issues = 0;
  const entries = readdirSync(dir);
  for (const entry of entries) {
    if (IGNORED_DIRS.has(entry)) continue;
    const fullPath = join(dir, entry);
    const stat = statSync(fullPath);
    if (stat.isDirectory()) {
      issues += scanDir(fullPath);
    } else if (stat.isFile() && !entry.endsWith(".lock") && !entry.endsWith(".log")) {
      const content = readFileSync(fullPath, "utf-8");
      for (const pattern of FORBIDDEN_PATTERNS) {
        if (pattern.test(content)) {
          console.error(`[LEAK DETECTED] File ${fullPath} matches forbidden secret pattern.`);
          issues++;
        }
      }
    }
  }
  return issues;
}

const leaks = scanDir(process.cwd());
if (leaks > 0) {
  console.error(`Audit failed: ${leaks} secret issues found.`);
  process.exit(1);
} else {
  console.log("Secret audit passed: No hardcoded production credentials detected.");
}
