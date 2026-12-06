#!/usr/bin/env node

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const snapshotPath = path.join(rootDir, "api", "public-api.json");

const entries = [
  { package: "@odontogram/core", export: ".", source: "packages/core/src/index.ts" },
  { package: "@odontogram/angular", export: ".", source: "packages/angular/src/index.ts" },
  { package: "@odontogram/vue", export: ".", source: "packages/vue/src/index.ts" },
  { package: "@odontogram/react", export: ".", source: "packages/react/src/index.ts" },
  { package: "@odontogram/dentition", export: ".", source: "packages/dentition/src/index.ts" },
  { package: "@odontogram/svg", export: ".", source: "packages/svg/src/index.ts" },
  {
    package: "@odontogram/svg",
    export: "./catalog",
    source: "packages/svg/src/catalog/index.ts",
  },
  {
    package: "@odontogram/svg",
    export: "./catalog/node",
    source: "packages/svg/src/catalog/load-node.ts",
  },
  {
    package: "@odontogram/svg",
    export: "./contract",
    source: "packages/svg/src/contract/index.ts",
  },
];

function stripComments(source) {
  return source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:\\])\/\/.*$/gm, "$1");
}

export function extractExportNames(source) {
  const text = stripComments(source);
  const names = new Set();
  const listRe = /export\s+(type\s+)?\{([\s\S]*?)\}/g;
  let match = listRe.exec(text);
  while (match) {
    const typeOnly = Boolean(match[1]);
    for (const part of match[2].split(",")) {
      const trimmed = part.trim();
      if (!trimmed) continue;
      const alias = trimmed.match(/^(?:type\s+)?([A-Za-z0-9_]+)(?:\s+as\s+([A-Za-z0-9_]+))?$/);
      if (!alias) {
        throw new Error(`Unparsed export specifier: ${trimmed}`);
      }
      const isType = typeOnly || trimmed.startsWith("type ");
      const publicName = alias[2] || alias[1];
      names.add(isType ? `type ${publicName}` : publicName);
    }
    match = listRe.exec(text);
  }

  const declRe =
    /export\s+(?:declare\s+)?(?:async\s+)?(type|interface|class|function|const|let|var|enum)\s+([A-Za-z0-9_]+)/g;
  match = declRe.exec(text);
  while (match) {
    const kind = match[1];
    const isType = kind === "type" || kind === "interface";
    names.add(isType ? `type ${match[2]}` : match[2]);
    match = declRe.exec(text);
  }

  return [...names].sort((a, b) => a.localeCompare(b));
}

function readSnapshot() {
  return {
    description:
      "Reviewed public export names. Update this file in the same change as the API, and review the diff before release.",
    entries: entries.map((entry) => {
      const source = fs.readFileSync(path.join(rootDir, entry.source), "utf8");
      return { ...entry, names: extractExportNames(source) };
    }),
  };
}

function diffNames(expected, actual) {
  const expectedSet = new Set(expected);
  const actualSet = new Set(actual);
  return {
    added: actual.filter((name) => !expectedSet.has(name)),
    removed: expected.filter((name) => !actualSet.has(name)),
  };
}

function checkSnapshot() {
  if (!fs.existsSync(snapshotPath)) {
    console.error(`Missing ${path.relative(rootDir, snapshotPath)}. Run: npm run api:snapshot`);
    process.exit(1);
  }
  const committed = JSON.parse(fs.readFileSync(snapshotPath, "utf8"));
  const current = readSnapshot();
  const committedEntries = new Map(
    (committed.entries ?? []).map((entry) => [`${entry.package} ${entry.export}`, entry]),
  );
  let failed = false;
  for (const entry of current.entries) {
    const key = `${entry.package} ${entry.export}`;
    const previous = committedEntries.get(key);
    if (!previous) {
      failed = true;
      console.error(`Missing snapshot entry for ${key}`);
      continue;
    }
    const delta = diffNames(previous.names ?? [], entry.names);
    if (delta.added.length > 0 || delta.removed.length > 0) {
      failed = true;
      console.error(`Public API drift in ${key} (${entry.source})`);
      for (const name of delta.added) console.error(`  + ${name}`);
      for (const name of delta.removed) console.error(`  - ${name}`);
    }
    committedEntries.delete(key);
  }
  for (const key of committedEntries.keys()) {
    failed = true;
    console.error(`Stale snapshot entry: ${key}`);
  }
  if (failed) {
    console.error(
      "Review the public API diff, then refresh api/public-api.json with npm run api:snapshot.",
    );
    process.exit(1);
  }
  console.log("Public API snapshot matches the source exports.");
}

function writeSnapshot() {
  const snapshot = readSnapshot();
  fs.mkdirSync(path.dirname(snapshotPath), { recursive: true });
  fs.writeFileSync(snapshotPath, `${JSON.stringify(snapshot, null, 2)}\n`);
  console.log(`Wrote ${path.relative(rootDir, snapshotPath)}`);
}

const write = process.argv.includes("--write");
if (write) writeSnapshot();
else checkSnapshot();
