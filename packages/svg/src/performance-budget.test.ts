import { afterEach, describe, expect, it } from "vitest";
import { Odontogram } from "@odontogram/core";
import type { SurfaceId, ToothId } from "@odontogram/core";
import { svgPlugin } from "./index.js";

/** Local jsdom measurements sit well under these ceilings. CI variance stays inside them. */
const BUDGETS = {
  mountMs: 800,
  selectionMs: 250,
  singleMarkUpdateMs: 400,
  manyMarkLoadMs: 1500,
  multipleInstancesMs: 2000,
} as const;

const MANY_MARK_COUNT = 100;
const POSTERIOR: ToothId[] = [
  "16",
  "17",
  "18",
  "26",
  "27",
  "28",
  "36",
  "37",
  "38",
  "46",
  "47",
  "48",
];

function expectWithin(label: string, durationMs: number, budgetMs: number): void {
  expect(durationMs, `${label} took ${durationMs.toFixed(1)} ms`).toBeLessThan(budgetMs);
}

function manyMarks(count: number) {
  return Array.from({ length: count }, (_, index) => {
    const tooth = POSTERIOR[index % POSTERIOR.length] ?? "16";
    const surface: SurfaceId = "O";
    return {
      id: `load-${index}`,
      tooth,
      surfaces: [surface],
      type: index % 2 === 0 ? "caries" : "restoration",
    };
  });
}

describe("performance budgets and mount cycles", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  function mountChart(width = 960): { container: HTMLElement; chart: Odontogram } {
    const container = document.createElement("div");
    document.body.append(container);
    const chart = new Odontogram(container, {
      plugins: [svgPlugin],
      initialView: "permanent",
      width,
      height: 480,
    });
    return { container, chart };
  }

  it("mounts a permanent chart within budget", () => {
    const { container, chart } = mountChart();
    const start = performance.now();
    chart.render();
    const durationMs = performance.now() - start;
    expect(container.querySelectorAll(".odontogram-tooth").length).toBe(32);
    expectWithin("mount", durationMs, BUDGETS.mountMs);
    chart.destroy();
  });

  it("selects one surface within budget", () => {
    const { chart } = mountChart();
    chart.render();
    const start = performance.now();
    chart.selectSurface("16", "O");
    const durationMs = performance.now() - start;
    expect(chart.getSelection().surfaces).toEqual([{ tooth: "16", surface: "O" }]);
    expectWithin("selection", durationMs, BUDGETS.selectionMs);
    chart.destroy();
  });

  it("updates one mark within budget", () => {
    const { container, chart } = mountChart();
    chart.render();
    chart.addMark({ id: "m1", tooth: "16", surfaces: ["O"], type: "caries" });
    const start = performance.now();
    chart.updateMark("m1", { type: "restoration", status: "completed" });
    const durationMs = performance.now() - start;
    expect(chart.getMark("m1")?.type).toBe("restoration");
    expect(
      container
        .querySelector('.odontogram-surface[data-tooth="16"][data-surface="O"]')
        ?.getAttribute("data-mark-types"),
    ).toContain("restoration");
    expectWithin("single-mark update", durationMs, BUDGETS.singleMarkUpdateMs);
    chart.destroy();
  });

  it("loads many marks from a reproducible fixture within budget", () => {
    const marks = manyMarks(MANY_MARK_COUNT);
    const { chart } = mountChart();
    chart.render();
    const start = performance.now();
    chart.setState({ marks });
    const durationMs = performance.now() - start;
    expect(chart.getMarks()).toHaveLength(MANY_MARK_COUNT);
    expect(chart.getMark("load-0")?.tooth).toBe("16");
    expect(chart.getMark(`load-${MANY_MARK_COUNT - 1}`)?.surfaces).toEqual(["O"]);
    expectWithin("many-mark load", durationMs, BUDGETS.manyMarkLoadMs);
    chart.destroy();
  }, 20000);

  it("mounts several charts within budget and keeps their marks apart", () => {
    const instances: Odontogram[] = [];
    const start = performance.now();
    for (let index = 0; index < 3; index += 1) {
      const { chart } = mountChart(640);
      chart.render();
      chart.addMark({ id: `instance-${index}`, tooth: "16", surfaces: ["O"], type: "sealant" });
      instances.push(chart);
    }
    const durationMs = performance.now() - start;
    expect(document.querySelectorAll(".odontogram-host")).toHaveLength(3);
    expect(instances[0]?.getMark("instance-1")).toBeUndefined();
    expect(instances[2]?.getMark("instance-2")?.type).toBe("sealant");
    expectWithin("multiple instances", durationMs, BUDGETS.multipleInstancesMs);
    for (const chart of instances) chart.destroy();
    expect(document.querySelectorAll(".odontogram-host")).toHaveLength(0);
  });

  it("does not leak hosts, teeth, or labels across mount and unmount cycles", () => {
    const { container, chart } = mountChart();
    for (let cycle = 0; cycle < 12; cycle += 1) {
      chart.render();
      chart.addMark({ id: `cycle-${cycle}`, tooth: "16", surfaces: ["M"], type: "caries" });
      expect(
        container
          .querySelector('.odontogram-surface[data-tooth="16"][data-surface="M"]')
          ?.getAttribute("data-face"),
      ).toBe("right");
      expect(
        container.querySelector(".odontogram-tooth[data-tooth='16']")?.getAttribute("aria-label"),
      ).toMatch(/16/);
      chart.destroy();
      expect(container.querySelector(".odontogram-host")).toBeNull();
      expect(container.childElementCount).toBe(0);
    }
    expect(document.querySelectorAll(".odontogram-svg").length).toBe(0);
    expect(document.querySelectorAll(".odontogram-text-summary").length).toBe(0);
  });
});
