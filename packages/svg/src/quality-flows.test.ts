import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { createPlugin, Odontogram } from "@odontogram/core";
import type { OdontogramState } from "@odontogram/core";
import { mapSurfaceToFace } from "@odontogram/dentition";
import { svgPlugin } from "./index.js";

function loadFixture(name: string): OdontogramState {
  const file = resolve(process.cwd(), "quality/fixtures", `${name}.json`);
  return JSON.parse(readFileSync(file, "utf8")) as OdontogramState;
}

function pointer(type: string, clientX: number, clientY: number): Event {
  const event = new Event(type, { bubbles: true }) as PointerEvent;
  Object.defineProperties(event, {
    pointerId: { value: 4 },
    pointerType: { value: "touch" },
    clientX: { value: clientX },
    clientY: { value: clientY },
    button: { value: 0 },
  });
  return event;
}

describe("mounted marking, undo/redo, and touch activation", () => {
  let container: HTMLElement;

  afterEach(() => {
    document.body.innerHTML = "";
  });

  function mount(fixture?: OdontogramState): Odontogram {
    container = document.createElement("div");
    document.body.append(container);
    const chart = new Odontogram(container, {
      plugins: [svgPlugin],
      initialView: "permanent",
      width: 960,
      height: 520,
    });
    chart.render();
    if (fixture) chart.setState(fixture);
    return chart;
  }

  it("selects a surface, applies a mark, and undoes and redoes both steps", () => {
    const chart = mount(loadFixture("permanent"));
    const mesial = container.querySelector(
      '.odontogram-surface[data-tooth="16"][data-surface="M"]',
    );
    expect(mapSurfaceToFace("16", "M")).toBe("right");
    expect(mesial?.getAttribute("data-face")).toBe("right");
    expect(
      container.querySelector(".odontogram-tooth[data-tooth='16']")?.getAttribute("aria-label"),
    ).toMatch(/16/);

    const surface = container.querySelector(
      '.odontogram-surface[data-tooth="17"][data-surface="O"]',
    );
    surface?.querySelector("path")?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    expect(chart.getSelection().surfaces).toContainEqual({ tooth: "17", surface: "O" });
    expect(surface?.getAttribute("aria-pressed")).toBe("true");

    const applied = chart.executeCommand({
      type: "apply-mark",
      mark: { id: "caries-17-o", type: "caries", status: "existing" },
    });
    expect(applied.ok).toBe(true);
    expect(surface?.getAttribute("data-mark-types")).toContain("caries");

    expect(chart.undo()).toBe(true);
    expect(chart.hasMark("caries-17-o")).toBe(false);
    expect(surface?.getAttribute("data-mark-types")).toBeNull();
    expect(chart.getSelection().surfaces).toContainEqual({ tooth: "17", surface: "O" });

    expect(chart.undo()).toBe(true);
    expect(chart.getSelection().surfaces).toEqual([]);
    expect(surface?.getAttribute("aria-pressed")).toBe("false");

    expect(chart.redo()).toBe(true);
    expect(chart.redo()).toBe(true);
    expect(chart.getMark("caries-17-o")?.type).toBe("caries");
    expect(surface?.getAttribute("data-mark-types")).toContain("caries");
    expect(mesial?.getAttribute("data-face")).toBe("right");
    expect(
      container.querySelector(".odontogram-tooth[data-tooth='16']")?.getAttribute("aria-label"),
    ).toMatch(/16/);
    expect(container.querySelector(".odontogram-text-summary")?.textContent).toMatch(/16/);
    chart.destroy();
  });

  it("renders primary and mixed fixtures without dropping the other dentition", () => {
    const chart = mount();
    chart.setState(loadFixture("primary"));
    expect(container.querySelector('.odontogram-tooth[data-tooth="54"]')).toBeTruthy();
    expect(container.querySelector('.odontogram-tooth[data-tooth="16"]')).toBeNull();
    expect(
      container.querySelector('.odontogram-tooth[data-tooth="54"]')?.getAttribute("aria-label"),
    ).toMatch(/54/);

    chart.setState(loadFixture("mixed"));
    expect(container.querySelector('.odontogram-tooth[data-tooth="16"]')).toBeTruthy();
    expect(container.querySelector('.odontogram-tooth[data-tooth="55"]')).toBeTruthy();
    expect(
      container
        .querySelector('.odontogram-surface[data-tooth="55"][data-surface="M"]')
        ?.getAttribute("data-mark-types"),
    ).toContain("caries");
    chart.destroy();
  });

  it("keeps a touch contact at zoom 1 on the click selection path", () => {
    const chart = mount();
    const svg = container.querySelector<SVGSVGElement>(".odontogram-svg");
    expect(svg).toBeTruthy();
    const viewBox = svg?.getAttribute("viewBox");
    svg?.dispatchEvent(pointer("pointerdown", 120, 80));
    svg?.dispatchEvent(pointer("pointerup", 120, 80));
    expect(svg?.getAttribute("viewBox")).toBe(viewBox);

    const surface = container.querySelector(
      '.odontogram-surface[data-tooth="16"][data-surface="O"]',
    );
    surface?.querySelector("path")?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    expect(chart.getSelection().surfaces).toContainEqual({ tooth: "16", surface: "O" });
    expect(surface?.getAttribute("aria-pressed")).toBe("true");
    chart.destroy();
  });

  it("mounts a custom bridge symbol and removes it on undo", () => {
    const symbol = createPlugin({
      id: "quality-bridge-symbol",
      version: "1.0.0",
      apiCompatibility: "^1.0.0",
      symbols: [
        {
          id: "bridge-arc",
          markTypes: ["bridge"],
          render(context) {
            const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
            path.setAttribute("data-symbol", "bridge-arc");
            path.setAttribute("fill", "none");
            path.setAttribute("stroke", context.color);
            path.setAttribute(
              "d",
              context.targets
                .map((target, index) => `${index === 0 ? "M" : "L"} ${target.x} ${target.y}`)
                .join(" "),
            );
            context.element.appendChild(path);
          },
        },
      ],
    });
    container = document.createElement("div");
    document.body.append(container);
    const chart = new Odontogram(container, {
      plugins: [svgPlugin, symbol],
      initialView: "permanent",
    });
    chart.render();
    chart.setState(loadFixture("symbols"));
    const drawn = container.querySelector("[data-symbol='bridge-arc']");
    expect(drawn).toBeTruthy();
    expect(drawn?.getAttribute("d")).toMatch(/^M /);
    expect(
      container.querySelector(".odontogram-annotation-bridge")?.getAttribute("aria-label"),
    ).toMatch(/14/);
    expect(chart.undo()).toBe(true);
    expect(container.querySelector("[data-symbol='bridge-arc']")).toBeNull();
    expect(chart.redo()).toBe(true);
    expect(container.querySelector("[data-symbol='bridge-arc']")).toBeTruthy();
    expect(
      container
        .querySelector('.odontogram-surface[data-tooth="16"][data-surface="M"]')
        ?.getAttribute("data-face"),
    ).toBe("right");
    chart.destroy();
  });
});
