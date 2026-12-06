#!/usr/bin/env node

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const docPath = path.join(rootDir, "docs", "release-1.0.md");
const requireClear = process.argv.includes("--require-clear");

const doc = fs.readFileSync(docPath, "utf8");
const section = doc.match(/<!-- release-blockers -->([\s\S]*?)<!-- \/release-blockers -->/);
if (!section) {
  console.error("docs/release-1.0.md is missing the release-blockers markers.");
  process.exit(1);
}

const items = [...section[1].matchAll(/^- \[( |x|X)\] (.+)$/gm)].map((match) => ({
  open: match[1] === " ",
  text: match[2].trim(),
}));

if (items.length === 0) {
  console.error("The 1.0 blocker list is empty.");
  process.exit(1);
}

const open = items.filter((item) => item.open);
console.log(`1.0 blockers: ${open.length} open, ${items.length - open.length} done.`);
for (const item of open) console.log(`- ${item.text}`);

if (requireClear && open.length > 0) {
  console.error("Refusing to publish while 1.0 blockers remain.");
  process.exit(1);
}
