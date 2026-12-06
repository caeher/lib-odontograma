#!/usr/bin/env node

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { generateStandaloneSvg } from "@odontogram/svg";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const baselineDir = path.join(rootDir, "visual", "baselines");

const styleFiles = ["packages/core/src/style.css", "packages/svg/src/style.css"];

const modMark = {
  id: "restoration-16-mod",
  type: "restoration",
  status: "completed",
  target: { tooth: "16", surfaces: ["M", "O", "D"] },
  text: "MOD composite",
  tooth: "16",
  surfaces: ["M", "O", "D"],
};

const scenes = [
  {
    file: "tooth-16-mod.svg",
    state: {
      view: "tooth-16",
      selection: { teeth: [], surfaces: [] },
      teeth: {},
      marks: [modMark],
    },
    options: { theme: "light", title: "Tooth 16" },
  },
  {
    file: "quadrant-1.svg",
    state: {
      view: "quadrant-1",
      selection: { teeth: [], surfaces: [] },
      teeth: { 18: { presence: "missing" } },
      marks: [modMark],
    },
    options: { theme: "light", title: "Quadrant 1" },
  },
];

function normalizeNewlines(text) {
  return text.replace(/\r\n/g, "\n");
}

function hashStyle(relativePath) {
  const text = normalizeNewlines(fs.readFileSync(path.join(rootDir, relativePath), "utf8"));
  return crypto.createHash("sha256").update(text).digest("hex");
}

function renderScene(scene) {
  const svg = normalizeNewlines(generateStandaloneSvg(scene.state, scene.options, {}, {}));
  if (!svg.includes("<svg")) {
    throw new Error(`${scene.file} did not render an SVG document`);
  }
  return svg.endsWith("\n") ? svg : `${svg}\n`;
}

function currentBaselines() {
  const styles = {};
  for (const file of styleFiles) styles[file] = hashStyle(file);
  const rendered = {};
  for (const scene of scenes) rendered[scene.file] = renderScene(scene);
  return { styles, rendered };
}

function writeBaselines() {
  const current = currentBaselines();
  fs.mkdirSync(baselineDir, { recursive: true });
  for (const [file, svg] of Object.entries(current.rendered)) {
    fs.writeFileSync(path.join(baselineDir, file), svg);
  }
  fs.writeFileSync(
    path.join(baselineDir, "styles.json"),
    `${JSON.stringify(current.styles, null, 2)}\n`,
  );
  console.log(`Wrote visual baselines in ${path.relative(rootDir, baselineDir)}`);
}

function checkBaselines() {
  const stylesPath = path.join(baselineDir, "styles.json");
  if (!fs.existsSync(stylesPath)) {
    console.error("Missing visual/baselines. Run: npm run visual:snapshot");
    process.exit(1);
  }
  const current = currentBaselines();
  const committedStyles = JSON.parse(fs.readFileSync(stylesPath, "utf8"));
  let failed = false;
  for (const [file, hash] of Object.entries(current.styles)) {
    if (committedStyles[file] !== hash) {
      failed = true;
      console.error(`Style baseline drift: ${file}`);
    }
  }
  for (const file of Object.keys(committedStyles)) {
    if (!(file in current.styles)) {
      failed = true;
      console.error(`Stale style baseline: ${file}`);
    }
  }
  for (const [file, svg] of Object.entries(current.rendered)) {
    const target = path.join(baselineDir, file);
    if (!fs.existsSync(target)) {
      failed = true;
      console.error(`Missing visual baseline ${file}`);
      continue;
    }
    const committed = normalizeNewlines(fs.readFileSync(target, "utf8"));
    if (committed !== svg) {
      failed = true;
      console.error(`Visual baseline drift: visual/baselines/${file}`);
    }
  }
  if (failed) {
    console.error(
      "Review the rendered diff and style hashes, then refresh them with npm run visual:snapshot.",
    );
    process.exit(1);
  }
  console.log("Visual baselines match the renderer and package styles.");
}

if (process.argv.includes("--write")) writeBaselines();
else checkBaselines();
