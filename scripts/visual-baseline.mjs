#!/usr/bin/env node

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { JSDOM } from "jsdom";
import { generateStandaloneSvg, getPrintMarkup } from "@odontogram/svg";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const baselineDir = path.join(rootDir, "visual", "baselines");
const fixtureDir = path.join(rootDir, "quality", "fixtures");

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

function loadFixture(name) {
  return JSON.parse(fs.readFileSync(path.join(fixtureDir, `${name}.json`), "utf8"));
}

function bridgeSymbol(context) {
  const drawn = document.createElementNS("http://www.w3.org/2000/svg", "path");
  const d = context.targets
    .map((target, index) => `${index === 0 ? "M" : "L"} ${target.x} ${target.y - 10}`)
    .join(" ");
  drawn.setAttribute("d", d);
  drawn.setAttribute("fill", "none");
  drawn.setAttribute("stroke", context.color);
  drawn.setAttribute("stroke-width", "2");
  drawn.setAttribute("data-symbol", "bridge-arc");
  context.element.appendChild(drawn);
}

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
  {
    file: "permanent.svg",
    state: loadFixture("permanent"),
    options: { theme: "light", title: "Permanent" },
  },
  {
    file: "primary.svg",
    state: loadFixture("primary"),
    options: { theme: "light", title: "Primary" },
  },
  {
    file: "mixed.svg",
    state: loadFixture("mixed"),
    options: { theme: "light", title: "Mixed" },
  },
  {
    file: "permanent-dark.svg",
    state: loadFixture("permanent"),
    options: { theme: "dark", title: "Permanent dark" },
  },
  {
    file: "symbols.svg",
    state: loadFixture("symbols"),
    options: {
      theme: "light",
      title: "Symbols",
      legend: {
        label: "Symbols",
        items: [{ type: "bridge", status: "planned", label: "Bridge", color: "#6d4c41" }],
      },
    },
    extra: {
      getSymbol(type) {
        if (type !== "bridge") return undefined;
        return { id: "bridge-arc", markTypes: ["bridge"], render: bridgeSymbol };
      },
    },
    symbol: true,
  },
  {
    file: "print-permanent.html",
    kind: "print",
    state: loadFixture("permanent"),
    printOptions: { title: "Permanent chart", subtitle: "Print fixture", theme: "print" },
  },
];

function normalizeNewlines(text) {
  return text.replace(/\r\n/g, "\n");
}

function hashStyle(relativePath) {
  const text = normalizeNewlines(fs.readFileSync(path.join(rootDir, relativePath), "utf8"));
  return crypto.createHash("sha256").update(text).digest("hex");
}

function withDocument(render) {
  const dom = new JSDOM("<!DOCTYPE html><html><body></body></html>");
  const previousDocument = globalThis.document;
  const previousSvg = globalThis.SVGElement;
  globalThis.document = dom.window.document;
  globalThis.SVGElement = dom.window.SVGElement;
  try {
    return render();
  } finally {
    if (previousDocument === undefined) delete globalThis.document;
    else globalThis.document = previousDocument;
    if (previousSvg === undefined) delete globalThis.SVGElement;
    else globalThis.SVGElement = previousSvg;
  }
}

function renderScene(scene) {
  const produce = () => {
    const body =
      scene.kind === "print"
        ? getPrintMarkup({ state: scene.state }, scene.printOptions)
        : generateStandaloneSvg(scene.state, scene.options, {}, scene.extra ?? {});
    const text = normalizeNewlines(body);
    if (!text.includes("<svg")) {
      throw new Error(`${scene.file} did not render an SVG document`);
    }
    return text.endsWith("\n") ? text : `${text}\n`;
  };
  return scene.symbol ? withDocument(produce) : produce();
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
  const expected = new Set(scenes.map((scene) => scene.file));
  for (const entry of fs.readdirSync(baselineDir)) {
    if (entry === "styles.json") continue;
    if (!expected.has(entry)) {
      failed = true;
      console.error(`Stale visual baseline: visual/baselines/${entry}`);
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
