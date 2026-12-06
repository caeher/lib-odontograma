#!/usr/bin/env node

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export const publishPackageDirs = ["core", "dentition", "svg", "angular", "vue", "react"].map(
  (name) => path.join(rootDir, "packages", name),
);

export function stageLicenseFiles(packageDir) {
  fs.copyFileSync(path.join(rootDir, "LICENSE"), path.join(packageDir, "LICENSE"));
  fs.copyFileSync(path.join(rootDir, "NOTICE"), path.join(packageDir, "NOTICE"));
}

export function clearStagedLicenseFiles(packageDir) {
  for (const name of ["LICENSE", "NOTICE"]) {
    const target = path.join(packageDir, name);
    if (fs.existsSync(target)) fs.rmSync(target);
  }
}

function selectedDirs() {
  const pkgPath = path.join(process.cwd(), "package.json");
  if (fs.existsSync(pkgPath)) {
    const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
    if (typeof pkg.name === "string" && pkg.name.startsWith("@odontogram/")) {
      return [process.cwd()];
    }
  }
  return publishPackageDirs;
}

const invokedDirectly = process.argv[1]?.endsWith("stage-license.mjs");
if (invokedDirectly) {
  for (const dir of selectedDirs()) stageLicenseFiles(dir);
}
