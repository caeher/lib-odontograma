import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { getNotationAdapter } from "@odontogram/dentition";
import { OdontogramValidationError } from "./errors.js";
import { Odontogram } from "./odontogram.js";
import { createPlugin } from "./plugin.js";
import type { OdontogramState, ViewRenderContext } from "./types.js";
import { validateOdontogramState } from "./validation.js";

function loadFixture(name: string): OdontogramState {
  const file = resolve(process.cwd(), "quality/fixtures", `${name}.json`);
  return JSON.parse(readFileSync(file, "utf8")) as OdontogramState;
}

describe("quality flows for marks, state, and adapters", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  describe("model and validation", () => {
    it("accepts the permanent, primary, mixed, and symbol fixtures", () => {
      for (const name of ["permanent", "primary", "mixed", "symbols"]) {
        const result = validateOdontogramState(loadFixture(name));
        expect(result.valid, name).toBe(true);
        expect(result.errors, name).toEqual([]);
      }
    });

    it("rejects a primary incisor occlusal mark without changing a valid chart", () => {
      const fixture = loadFixture("primary");
      const invalid: OdontogramState = {
        ...fixture,
        marks: [
          ...fixture.marks,
          {
            id: "bad-occlusal",
            type: "caries",
            target: { kind: "surface", tooth: "51", surfaces: ["O"] },
            tooth: "51",
            surfaces: ["O"],
          },
        ],
      };
      const result = validateOdontogramState(invalid);
      expect(result.valid).toBe(false);
      expect(result.errors.some((issue) => issue.toothId === "51")).toBe(true);

      const chart = new Odontogram(null);
      chart.setState(fixture);
      expect(() =>
        chart.addMark({ id: "bad-occlusal", tooth: "51", surfaces: ["O"], type: "caries" }),
      ).toThrow(OdontogramValidationError);
      expect(chart.getMarks().map((mark) => mark.id)).toEqual(["crown-54"]);
      expect(chart.canUndo()).toBe(true);
      expect(chart.undo()).toBe(true);
      expect(chart.getMarks()).toEqual([]);
    });
  });

  describe("API state and undo/redo", () => {
    it("loads a fixture, records one history step, and restores it", () => {
      const fixture = loadFixture("permanent");
      const chart = new Odontogram(null);
      const revision = chart.getRevision();
      chart.setState(fixture);
      expect(chart.getState().view).toBe("permanent");
      expect(chart.getState().teeth["18"]?.presence).toBe("missing");
      expect(chart.getMarks().map((mark) => mark.id)).toEqual([
        "restoration-16-mod",
        "caries-26-o",
      ]);
      expect(chart.getRevision()).toBe(revision + 1);
      expect(chart.undo()).toBe(true);
      expect(chart.getMarks()).toEqual([]);
      expect(chart.getState().teeth).toEqual({});
      expect(chart.redo()).toBe(true);
      expect(chart.getMark("caries-26-o")?.surfaces).toEqual(["O"]);
    });

    it("undoes and redoes a selection mark command as one step", () => {
      const chart = new Odontogram(null);
      chart.setSelection({ surfaces: [{ tooth: "16", surface: "O" }] });
      const applied = chart.executeCommand({
        type: "apply-mark",
        mark: { id: "occlusal-caries", type: "caries", status: "existing" },
      });
      expect(applied.ok).toBe(true);
      expect(chart.getMark("occlusal-caries")?.target).toMatchObject({
        tooth: "16",
        surfaces: ["O"],
      });
      expect(chart.undo()).toBe(true);
      expect(chart.hasMark("occlusal-caries")).toBe(false);
      expect(chart.getSelection().surfaces).toEqual([{ tooth: "16", surface: "O" }]);
      expect(chart.redo()).toBe(true);
      expect(chart.getMark("occlusal-caries")?.type).toBe("caries");
    });
  });

  describe("adapter contract", () => {
    it("round-trips permanent and primary ids through every built-in notation adapter", () => {
      const notations = ["fdi", "universal", "palmer"] as const;
      for (const notation of notations) {
        const adapter = getNotationAdapter(notation);
        expect(adapter.id).toBe(notation);
        expect(typeof adapter.format).toBe("function");
        for (const tooth of ["16", "54"] as const) {
          const label = adapter.format(tooth);
          const accessible = adapter.formatAccessible?.(tooth) ?? "";
          expect(label.length).toBeGreaterThan(0);
          expect(accessible.length).toBeGreaterThan(0);
          expect(adapter.parse?.(label)).toBe(tooth);
          expect(adapter.isValid?.(label)).toBe(true);
        }
      }
      expect(getNotationAdapter("universal").format("16")).not.toBe("16");
      expect(getNotationAdapter("palmer").format("54")).not.toBe("54");
    });

    it("calls view render, update, and destroy across mark undo and redo", () => {
      const calls: string[] = [];
      const plugin = createPlugin({
        id: "quality-view-adapter",
        version: "1.0.0",
        apiCompatibility: "^1.0.0",
        views: [
          {
            type: "permanent",
            render(ctx: ViewRenderContext) {
              calls.push("render");
              const node = document.createElement("div");
              node.dataset.adapter = "chart";
              node.textContent = String(ctx.state.marks.length);
              ctx.el.append(node);
            },
            update(ctx: ViewRenderContext) {
              calls.push("update");
              const node = ctx.el.querySelector("[data-adapter='chart']");
              if (node) node.textContent = String(ctx.state.marks.length);
            },
            destroy(ctx: ViewRenderContext) {
              calls.push("destroy");
              ctx.el.replaceChildren();
            },
          },
        ],
      });
      const container = document.createElement("div");
      document.body.append(container);
      const chart = new Odontogram(container, { plugins: [plugin], initialView: "permanent" });
      chart.render();
      chart.addMark({ id: "m1", tooth: "16", surfaces: ["O"], type: "caries" });
      expect(container.querySelector("[data-adapter='chart']")?.textContent).toBe("1");
      expect(chart.undo()).toBe(true);
      expect(container.querySelector("[data-adapter='chart']")?.textContent).toBe("0");
      expect(chart.redo()).toBe(true);
      expect(container.querySelector("[data-adapter='chart']")?.textContent).toBe("1");
      chart.destroy();
      expect(calls[0]).toBe("render");
      expect(calls.filter((call) => call === "update").length).toBeGreaterThanOrEqual(3);
      expect(calls[calls.length - 1]).toBe("destroy");
      expect(container.childElementCount).toBe(0);
      container.remove();
    });
  });
});
