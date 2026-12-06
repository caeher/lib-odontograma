#!/usr/bin/env node

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import esbuild from "esbuild";
import { chromium, firefox, webkit } from "playwright";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const engines = [
  { name: "chromium", browserType: chromium },
  { name: "firefox", browserType: firefox },
  { name: "webkit", browserType: webkit },
];

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function bundleHarness() {
  const result = await esbuild.build({
    entryPoints: [path.join(rootDir, "quality/browser/harness.js")],
    bundle: true,
    format: "iife",
    platform: "browser",
    target: "es2021",
    write: false,
    legalComments: "none",
    alias: {
      "@odontogram/core": path.join(rootDir, "packages/core/src/index.ts"),
      "@odontogram/dentition": path.join(rootDir, "packages/dentition/src/index.ts"),
      "@odontogram/svg": path.join(rootDir, "packages/svg/src/index.ts"),
    },
  });
  const output = result.outputFiles[0];
  if (!output) throw new Error("Browser harness bundle was empty.");
  return output.text.replaceAll("</script", "<\\/script");
}

function pageHtml(script) {
  const coreCss = fs.readFileSync(path.join(rootDir, "packages/core/src/style.css"), "utf8");
  const svgCss = fs.readFileSync(path.join(rootDir, "packages/svg/src/style.css"), "utf8");
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <style>
    html, body { margin: 0; background: #fff; }
    #chart { width: 1100px; height: 640px; }
    ${coreCss}
    ${svgCss}
  </style>
</head>
<body>
  <div id="chart"></div>
  <script>${script}</script>
</body>
</html>`;
}

async function runEngine(engine, html) {
  const browser = await engine.browserType.launch();
  const pageErrors = [];
  try {
    const context = await browser.newContext({
      hasTouch: true,
      viewport: { width: 1280, height: 800 },
    });
    const page = await context.newPage();
    page.setDefaultTimeout(15000);
    page.on("pageerror", (error) => {
      pageErrors.push(error.message);
    });
    await page.setContent(html, { waitUntil: "load" });
    await page.waitForSelector(".odontogram-tooth[data-tooth='16']");
    assert(pageErrors.length === 0, `${engine.name} page error: ${pageErrors.join("\n")}`);

    const initial = await page.evaluate(() => window.__odontogramMatrix.readChart());
    assert(initial.toothCount === 32, `${engine.name} permanent tooth count ${initial.toothCount}`);
    assert(initial.ariaLabel.includes("16"), `${engine.name} missing accessible tooth name`);
    assert(initial.summary.includes("16"), `${engine.name} missing text equivalent`);
    assert(initial.mesialFace === "right", `${engine.name} mesial face ${initial.mesialFace}`);

    const box = await page.evaluate(() => window.__odontogramMatrix.surfaceBox("16", "O"));
    assert(box.width > 0 && box.height > 0, `${engine.name} occlusal target has no box`);
    const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    const hit = await page.evaluate((target) => {
      const node = document.elementFromPoint(target.x, target.y);
      const surface = node && node.closest ? node.closest(".odontogram-surface") : null;
      return {
        tooth: surface ? surface.getAttribute("data-tooth") : "",
        surface: surface ? surface.getAttribute("data-surface") : "",
      };
    }, point);
    assert(
      hit.tooth === "16" && hit.surface === "O",
      `${engine.name} touch point hit ${hit.tooth}/${hit.surface}`,
    );

    await page.touchscreen.tap(point.x, point.y);
    const selected = await page.evaluate(() => window.__odontogramMatrix.readChart());
    assert(
      selected.selection.surfaces.some((item) => item.tooth === "16" && item.surface === "O"),
      `${engine.name} touch tap did not select 16/O`,
    );

    const applied = await page.evaluate(() => window.__odontogramMatrix.applyMark());
    assert(applied.ok === true, `${engine.name} mark command failed`);
    const marked = await page.evaluate(() => window.__odontogramMatrix.readChart());
    assert(marked.hasCaries, `${engine.name} missing touch mark`);
    assert(marked.markTypes.includes("caries"), `${engine.name} mark was not painted`);

    await page.evaluate(() => window.__odontogramMatrix.addSymbol());
    const withSymbol = await page.evaluate(() => window.__odontogramMatrix.readChart());
    assert(withSymbol.hasSymbol, `${engine.name} bridge symbol was not drawn`);

    assert(
      await page.evaluate(() => window.__odontogramMatrix.undo()),
      `${engine.name} undo symbol failed`,
    );
    assert(
      await page.evaluate(() => window.__odontogramMatrix.undo()),
      `${engine.name} undo mark failed`,
    );
    const undone = await page.evaluate(() => window.__odontogramMatrix.readChart());
    assert(!undone.hasSymbol && !undone.hasCaries, `${engine.name} undo left a mark or symbol`);
    assert(undone.mesialFace === "right", `${engine.name} anatomy changed after undo`);
    assert(undone.ariaLabel.includes("16"), `${engine.name} accessible name changed after undo`);

    assert(
      await page.evaluate(() => window.__odontogramMatrix.redo()),
      `${engine.name} redo mark failed`,
    );
    const redone = await page.evaluate(() => window.__odontogramMatrix.readChart());
    assert(redone.hasCaries, `${engine.name} redo did not restore the mark`);

    const primary = await page.evaluate(() => window.__odontogramMatrix.showPrimary());
    assert(primary.hasPrimary, `${engine.name} primary view is missing tooth 54`);
    assert(!primary.hasPermanentOnPrimary, `${engine.name} primary view still shows tooth 16`);

    const mixed = await page.evaluate(() => window.__odontogramMatrix.showMixed());
    assert(
      mixed.hasMixedPermanent && mixed.hasMixedPrimary,
      `${engine.name} mixed view is incomplete`,
    );

    const restored = await page.evaluate(() => window.__odontogramMatrix.showPermanent());
    assert(restored.mesialFace === "right", `${engine.name} anatomy changed after view switches`);
    const cleared = await page.evaluate(() => window.__odontogramMatrix.destroy());
    assert(cleared.hosts === 0, `${engine.name} left a host mounted`);
    console.log(
      `${engine.name} passed (touch target ${box.width.toFixed(1)}x${box.height.toFixed(1)})`,
    );
  } catch (error) {
    if (pageErrors.length > 0) console.error(pageErrors.join("\n"));
    throw error;
  } finally {
    await browser.close();
  }
}

const html = pageHtml(await bundleHarness());
for (const engine of engines) {
  console.log(`browser matrix: ${engine.name}`);
  await runEngine(engine, html);
}
console.log("Chromium, Firefox, and WebKit passed the marking and touch scenario.");
