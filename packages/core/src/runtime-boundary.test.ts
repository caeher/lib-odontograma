import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const SOURCE_ROOTS = [
  resolve(process.cwd(), "packages/core/src"),
  resolve(process.cwd(), "packages/dentition/src"),
  resolve(process.cwd(), "packages/svg/src"),
];

const FORBIDDEN = [
  { name: "eval", pattern: /\beval\s*\(/ },
  { name: "new Function", pattern: /\bnew\s+Function\b/ },
  { name: "localStorage", pattern: /\blocalStorage\b/ },
  { name: "sessionStorage", pattern: /\bsessionStorage\b/ },
  { name: "indexedDB", pattern: /\bindexedDB\b/ },
  { name: "fetch", pattern: /\bfetch\s*\(/ },
  { name: "XMLHttpRequest", pattern: /\bXMLHttpRequest\b/ },
  { name: "sendBeacon", pattern: /\bnavigator\.sendBeacon\b/ },
  { name: "document.cookie", pattern: /\bdocument\.cookie\b/ },
];

function sourceFiles(dir: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) {
      files.push(...sourceFiles(path));
      continue;
    }
    if (path.endsWith(".ts") && !path.endsWith(".test.ts")) files.push(path);
  }
  return files;
}

describe("runtime boundary", () => {
  it("does not call eval, the network, or browser storage from library source", () => {
    const violations: string[] = [];
    for (const root of SOURCE_ROOTS) {
      for (const file of sourceFiles(root)) {
        const source = readFileSync(file, "utf8");
        for (const rule of FORBIDDEN) {
          if (rule.pattern.test(source)) violations.push(`${file} contains ${rule.name}`);
        }
      }
    }
    expect(violations).toEqual([]);
  });
});
