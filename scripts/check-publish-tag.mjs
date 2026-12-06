#!/usr/bin/env node

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const tag = process.env.GITHUB_REF_NAME ?? "";

if (!/^v\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(tag)) {
  console.error(`Publish only from an immutable vX.Y.Z tag. Current ref: ${tag || "(empty)"}`);
  process.exit(1);
}

const version = tag.slice(1);
const packagePaths = ["packages/core", "packages/dentition", "packages/svg"];
for (const packagePath of packagePaths) {
  const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, packagePath, "package.json"), "utf8"));
  if (pkg.version !== version) {
    console.error(`${pkg.name} version ${pkg.version} does not match tag ${tag}.`);
    process.exit(1);
  }
}

console.log(`Tag ${tag} matches the workspace package version.`);
