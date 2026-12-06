#!/usr/bin/env node

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const budgetPath = path.join(rootDir, "quality", "bundle-budgets.json");
const printOnly = process.argv.includes("--print");

const entries = [
  { id: "@odontogram/core", file: "packages/core/dist/index.js" },
  { id: "@odontogram/dentition", file: "packages/dentition/dist/index.js" },
  { id: "@odontogram/svg", file: "packages/svg/dist/index.js" },
  { id: "@odontogram/angular", file: "packages/angular/dist/index.js" },
  { id: "@odontogram/vue", file: "packages/vue/dist/index.js" },
  { id: "@odontogram/react", file: "packages/react/dist/index.js" },
];

function localImports(filePath, source) {
  const directory = path.dirname(filePath);
  const files = [];
  for (const match of source.matchAll(/from\s+["'](\.[^"']+)["']/g)) {
    const specifier = match[1];
    if (!specifier) continue;
    let target = path.resolve(directory, specifier);
    if (!target.endsWith(".js")) target += ".js";
    if (fs.existsSync(target)) files.push(target);
  }
  return files;
}

function entryGraph(relativePath) {
  const entry = path.join(rootDir, relativePath);
  if (!fs.existsSync(entry)) {
    throw new Error(`Missing ${relativePath}. Run npm run build first.`);
  }
  const seen = new Set();
  const queue = [entry];
  while (queue.length > 0) {
    const current = queue.pop();
    if (!current || seen.has(current)) continue;
    seen.add(current);
    const source = fs.readFileSync(current, "utf8");
    for (const next of localImports(current, source)) queue.push(next);
  }
  return [...seen];
}

function measure(relativePath) {
  const files = entryGraph(relativePath);
  let bytes = 0;
  let gzipBytes = 0;
  for (const file of files) {
    const source = fs.readFileSync(file);
    bytes += source.length;
    gzipBytes += gzipSync(source).length;
  }
  return {
    files: files.map((file) => path.relative(rootDir, file).replaceAll("\\", "/")),
    bytes,
    gzipBytes,
  };
}

const measured = {};
for (const entry of entries) {
  measured[entry.id] = { file: entry.file, ...measure(entry.file) };
}

if (printOnly || !fs.existsSync(budgetPath)) {
  console.log(JSON.stringify(measured, null, 2));
  if (!printOnly) {
    console.error("Missing quality/bundle-budgets.json.");
    process.exit(1);
  }
  process.exit(0);
}

const budgets = JSON.parse(fs.readFileSync(budgetPath, "utf8"));
let failed = false;
for (const entry of entries) {
  const limit = budgets[entry.id]?.maxGzipBytes;
  const actual = measured[entry.id].gzipBytes;
  if (typeof limit !== "number") {
    failed = true;
    console.error(`Missing maxGzipBytes for ${entry.id}`);
    continue;
  }
  const status = actual <= limit ? "ok" : "over";
  console.log(`${entry.id} gzip ${actual} / ${limit} ${status}`);
  if (actual > limit) failed = true;
}

if (failed) {
  console.error("Bundle gzip size exceeded the committed budget. Measure before changing limits.");
  process.exit(1);
}
console.log("Bundle gzip sizes are within budget.");
