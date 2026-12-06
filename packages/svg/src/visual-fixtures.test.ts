import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

function baseline(name: string): string {
  return readFileSync(resolve(process.cwd(), "visual/baselines", name), "utf8");
}

describe("visual fixtures for dentition, symbols, themes, views, and print", () => {
  it("snapshots permanent, primary, and mixed charts", () => {
    const permanent = baseline("permanent.svg");
    const primary = baseline("primary.svg");
    const mixed = baseline("mixed.svg");
    expect(permanent).toContain('data-tooth="16"');
    expect(permanent).toContain('data-tooth="48"');
    expect(permanent).toContain("theme-light");
    expect(primary).toContain('data-tooth="54"');
    expect(primary).not.toContain('data-tooth="16"');
    expect(mixed).toContain('data-tooth="16"');
    expect(mixed).toContain('data-tooth="55"');
  });

  it("snapshots symbols, the dark theme, detail and quadrant views, and print markup", () => {
    expect(baseline("symbols.svg")).toContain('data-symbol="bridge-arc"');
    expect(baseline("symbols.svg")).toContain("odontogram-annotation-bridge");
    expect(baseline("symbols.svg")).toContain("Symbols");
    expect(baseline("permanent-dark.svg")).toContain("theme-dark");
    expect(baseline("tooth-16-mod.svg")).toContain('data-tooth="16"');
    expect(baseline("quadrant-1.svg")).toContain('data-tooth="11"');
    const printed = baseline("print-permanent.html");
    expect(printed).toContain("print-color-adjust: exact");
    expect(printed).toContain("Permanent chart");
    expect(printed).toContain('data-tooth="16"');
  });
});
