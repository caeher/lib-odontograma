#!/usr/bin/env node

import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as esbuild from "esbuild";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const policy = JSON.parse(
  fs.readFileSync(path.join(rootDir, "scripts", "distribution-policy.json"), "utf8"),
);

const treeShakeProbes = [
  {
    module: "@odontogram/dentition",
    binding: "isValidToothId",
    entry: "dist/index.js",
    packagePath: "packages/dentition",
    body: 'if (isValidToothId("16") !== true) throw new Error("isValidToothId probe failed");',
    exclude: ["palmerAdapter", "fromNotation", "registerNotation"],
  },
  {
    module: "@odontogram/core",
    binding: "createDefaultState",
    entry: "dist/index.js",
    packagePath: "packages/core",
    body: 'const state = createDefaultState("permanent"); if (state.view !== "permanent" || state.marks.length !== 0) throw new Error("createDefaultState probe failed");',
    exclude: ["ODONTOGRAM_PLUGIN_API_VERSION"],
  },
  {
    module: "@odontogram/svg/contract",
    binding: "SVG_CONTRACT_VERSION",
    entry: "dist/contract/index.js",
    packagePath: "packages/svg",
    body: 'if (typeof SVG_CONTRACT_VERSION !== "string" || SVG_CONTRACT_VERSION.length === 0) throw new Error("SVG_CONTRACT_VERSION probe failed");',
    exclude: ["jsdom", "prefixElementIds"],
  },
];

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function sameJson(left, right) {
  return JSON.stringify(left) === JSON.stringify(right);
}

function listTarball(tarballPath) {
  const output = execSync(`tar -tzf "${tarballPath}"`, { encoding: "utf8" });
  return new Set(
    output
      .split(/\r?\n/)
      .map((line) => line.replace(/\\/g, "/").replace(/^\.?\//, ""))
      .filter(Boolean)
      .map((line) => line.replace(/^package\//, "")),
  );
}

function extractTarball(tarballPath, destDir) {
  fs.rmSync(destDir, { recursive: true, force: true });
  fs.mkdirSync(destDir, { recursive: true });
  execSync(`tar -xzf "${tarballPath}" -C "${destDir}"`);
  return path.join(destDir, "package");
}

function exportTargets(exportsField) {
  const targets = [];
  for (const [key, value] of Object.entries(exportsField ?? {})) {
    if (typeof value === "string") {
      targets.push({ key, target: value });
      continue;
    }
    assert(value && typeof value === "object", `Export ${key} must be a string or condition map`);
    for (const condition of ["import", "types", "default", "require"]) {
      if (typeof value[condition] === "string") {
        targets.push({ key, condition, target: value[condition] });
      }
    }
  }
  return targets;
}

function verifyAttributions() {
  const attributionPath = path.join(rootDir, policy.attributionFile);
  const attribution = fs.readFileSync(attributionPath, "utf8");
  for (const snippet of policy.attributionSnippets) {
    assert(attribution.includes(snippet), `${policy.attributionFile} is missing "${snippet}"`);
  }
  const notice = fs.readFileSync(path.join(rootDir, "NOTICE"), "utf8");
  for (const snippet of policy.noticeSnippets) {
    assert(notice.includes(snippet), `NOTICE is missing "${snippet}"`);
  }
  const license = fs.readFileSync(path.join(rootDir, "LICENSE"), "utf8");
  assert(license.includes("Apache License"), "LICENSE is not the Apache License");
  assert(license.includes("Version 2.0"), "LICENSE is not Apache License 2.0");
}

function verifyAdapterPeers() {
  const packagesDir = path.join(rootDir, "packages");
  for (const entry of fs.readdirSync(packagesDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const pkgPath = path.join(packagesDir, entry.name, "package.json");
    if (!fs.existsSync(pkgPath)) continue;
    const pkg = readJson(pkgPath);
    if (pkg.odontogram?.role !== "adapter") continue;
    const peers = pkg.peerDependencies ?? {};
    assert(
      typeof peers["@odontogram/core"] === "string",
      `${pkg.name} is an adapter and must peer-depend on @odontogram/core`,
    );
    assert(
      pkg.dependencies?.["@odontogram/core"] === undefined,
      `${pkg.name} must not bundle @odontogram/core; declare it in peerDependencies`,
    );
  }
}

export function verifySourceDistribution() {
  verifyAttributions();
  verifyAdapterPeers();
  const versions = new Set();
  for (const [name, rule] of Object.entries(policy.packages)) {
    const pkg = readJson(path.join(rootDir, rule.path, "package.json"));
    assert(pkg.name === name, `${rule.path} package name is ${pkg.name}, expected ${name}`);
    assert(pkg.license === policy.license, `${name} license must be ${policy.license}`);
    assert(pkg.type === "module", `${name} must publish ESM`);
    assert(
      pkg.publishConfig?.access === "public",
      `${name} must set publishConfig.access to public`,
    );
    assert(sameJson(pkg.sideEffects, rule.sideEffects), `${name} sideEffects do not match policy`);
    assert(
      sameJson(pkg.peerDependencies ?? {}, rule.peerDependencies),
      `${name} peerDependencies do not match policy`,
    );
    versions.add(pkg.version);
    for (const depName of rule.sameVersionDependencies ?? []) {
      assert(
        pkg.dependencies?.[depName] === pkg.version,
        `${name} must depend on ${depName}@${pkg.version} so the packages stay lockstep`,
      );
    }
  }
  assert(
    versions.size === 1,
    `Publishable packages must share one version, found ${[...versions].join(", ")}`,
  );
}

function assertPackedText(packageDir, relativePath, snippets) {
  const text = fs.readFileSync(path.join(packageDir, relativePath), "utf8");
  for (const snippet of snippets) {
    assert(text.includes(snippet), `Packed ${relativePath} is missing "${snippet}"`);
  }
  return text;
}

export function verifyTarball(tarballPath, extractDir) {
  const files = listTarball(tarballPath);
  const packageDir = extractTarball(tarballPath, extractDir);
  const pkg = readJson(path.join(packageDir, "package.json"));
  const rule = policy.packages[pkg.name];
  assert(rule, `No distribution policy for ${pkg.name}`);
  assert(files.has("LICENSE"), `${pkg.name} tarball is missing LICENSE`);
  assert(files.has("NOTICE"), `${pkg.name} tarball is missing NOTICE`);
  assertPackedText(packageDir, "LICENSE", ["Apache License", "Version 2.0"]);
  assertPackedText(packageDir, "NOTICE", policy.noticeSnippets);

  const rootNotice = fs.readFileSync(path.join(rootDir, "NOTICE"), "utf8").replace(/\r\n/g, "\n");
  const packedNotice = fs
    .readFileSync(path.join(packageDir, "NOTICE"), "utf8")
    .replace(/\r\n/g, "\n");
  assert(packedNotice === rootNotice, `${pkg.name} NOTICE does not match the repository NOTICE`);

  assert(
    pkg.license === policy.license,
    `${pkg.name} packed license field must be ${policy.license}`,
  );
  assert(pkg.type === "module", `${pkg.name} packed package must be ESM`);
  assert(sameJson(pkg.sideEffects, rule.sideEffects), `${pkg.name} packed sideEffects drifted`);
  assert(
    sameJson(pkg.peerDependencies ?? {}, rule.peerDependencies),
    `${pkg.name} packed peerDependencies drifted`,
  );

  for (const { key, condition, target } of exportTargets(pkg.exports)) {
    if (target.includes("*")) {
      const prefix = target.replace(/^\.\//, "").slice(0, target.replace(/^\.\//, "").indexOf("*"));
      const matched = [...files].some((file) => file.startsWith(prefix) && !file.endsWith("/"));
      assert(matched, `${pkg.name} wildcard export ${key} matched no packed files`);
      continue;
    }
    const relative = target.replace(/^\.\//, "");
    assert(files.has(relative), `${pkg.name} export ${key} is missing ${target}`);
    const packed = fs.readFileSync(path.join(packageDir, relative));
    assert(packed.length > 0, `${pkg.name} export ${key} file ${target} is empty`);
    if (condition === "types" || relative.endsWith(".d.ts")) {
      assert(packed.includes("export"), `${pkg.name} declaration ${target} has no exports`);
    }
    if ((condition === "import" || condition === "default") && relative.endsWith(".js")) {
      const source = packed.toString("utf8");
      assert(source.includes("export"), `${pkg.name} entry ${target} is not an ESM module`);
      assert(!source.includes("require("), `${pkg.name} entry ${target} is not tree-shakeable ESM`);
    }
    if (relative.endsWith(".css")) {
      const css = packed.toString("utf8");
      assert(css.includes(".odontogram"), `${pkg.name} ${target} does not ship odontogram styles`);
    }
  }

  for (const relative of rule.resourceFiles ?? []) {
    assert(files.has(relative), `${pkg.name} tarball is missing ${relative}`);
    if (relative.endsWith(".svg")) {
      const svg = fs.readFileSync(path.join(packageDir, relative), "utf8");
      assert(svg.includes("<svg"), `${pkg.name} asset ${relative} is not an SVG document`);
    }
  }

  if (rule.catalogManifest) {
    assert(
      files.has(rule.catalogManifest),
      `${pkg.name} tarball is missing ${rule.catalogManifest}`,
    );
    const manifest = readJson(path.join(packageDir, rule.catalogManifest));
    const families = manifest.families ?? [];
    assert(families.length > 0, `${pkg.name} catalog manifest has no families`);
    for (const family of families) {
      for (const field of ["relativeSvgPath", "relativeMetadataPath"]) {
        const relative = `resources/${family[field]}`;
        assert(files.has(relative), `${pkg.name} catalog is missing ${relative}`);
        if (field === "relativeSvgPath") {
          const svg = fs.readFileSync(path.join(packageDir, relative), "utf8");
          assert(
            svg.includes("<svg"),
            `${pkg.name} catalog asset ${relative} is not an SVG document`,
          );
        }
      }
    }
  }
}

export async function verifyTreeShaking(consumerDir) {
  for (const probe of treeShakeProbes) {
    const outfile = path.join(consumerDir, `tree-shake-${probe.binding}.mjs`);
    await esbuild.build({
      stdin: {
        contents: `import { ${probe.binding} } from ${JSON.stringify(probe.module)};\n${probe.body}\n`,
        resolveDir: consumerDir,
        sourcefile: "tree-shake-probe.mjs",
        loader: "js",
      },
      bundle: true,
      format: "esm",
      platform: "node",
      legalComments: "none",
      outfile,
      logLevel: "silent",
    });
    execSync(`node "${outfile}"`, { cwd: consumerDir, stdio: "pipe" });
    const bundled = fs.readFileSync(outfile, "utf8");
    assert(bundled.includes(probe.binding), `${probe.module} bundle dropped ${probe.binding}`);
    for (const snippet of probe.exclude) {
      assert(
        !bundled.includes(snippet),
        `${probe.module} kept unused "${snippet}" while importing ${probe.binding}`,
      );
    }
    fs.rmSync(outfile, { force: true });
  }
}

const invokedDirectly = process.argv[1]?.endsWith("verify-distribution.mjs");
if (invokedDirectly) {
  verifySourceDistribution();
  console.log("Source distribution policy matches the workspace packages.");
}
