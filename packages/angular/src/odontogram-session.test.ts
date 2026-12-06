import { afterEach, describe, expect, it, vi } from "vitest";
import type { Odontogram } from "@odontogram/core";
import { svgPlugin } from "@odontogram/svg";
import {
  OdontogramComponentSession,
  type OdontogramAdapterEvents,
  type OdontogramAdapterInput,
} from "./odontogram-session.js";

const caries = {
  id: "demo-caries",
  tooth: "16",
  surfaces: ["O"],
  type: "caries",
  status: "existing",
};

const restoration = {
  id: "external-restoration",
  tooth: "11",
  surfaces: ["M"],
  type: "restoration",
  status: "existing",
};

function chartInput(overrides: Partial<OdontogramAdapterInput> = {}): OdontogramAdapterInput {
  return {
    plugins: [svgPlugin],
    readOnly: false,
    options: { initialView: "permanent", height: 420 },
    ...overrides,
  };
}

function clickSurface(host: HTMLElement, tooth: string, surface: string): void {
  const target = host.querySelector(
    `.odontogram-surface[data-tooth="${tooth}"][data-surface="${surface}"] path`,
  );
  expect(target).toBeTruthy();
  target?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
}

describe("Angular odontogram session", () => {
  let host: HTMLElement;
  let session: OdontogramComponentSession;

  afterEach(() => {
    session?.destroy();
    host?.remove();
  });

  function mount(
    input: OdontogramAdapterInput = chartInput(),
    events: OdontogramAdapterEvents = {},
  ): Odontogram {
    host = document.createElement("div");
    document.body.append(host);
    session = new OdontogramComponentSession();
    session.sync(host, input, events);
    const chart = session.api;
    if (!chart) throw new Error("Chart did not mount");
    return chart;
  }

  it("applies external marks, then a later payload, on the same instance", () => {
    const chart = mount(chartInput({ data: { marks: [caries] } }));
    expect(chart.getMarks().map((mark) => mark.id)).toEqual(["demo-caries"]);
    expect(host.querySelector('[data-tooth="16"]')).toBeTruthy();

    session.sync(host, chartInput({ data: { marks: [restoration] } }), {});

    expect(session.api).toBe(chart);
    expect(chart.getMarks().map((mark) => mark.id)).toEqual(["external-restoration"]);
    expect(chart.getOption("height")).toBe(420);
  });

  it("selects from the chart and ignores an echoed state write", () => {
    const stateChange = vi.fn();
    const selectionChange = vi.fn();
    const chart = mount(chartInput(), { stateChange, selectionChange });

    clickSurface(host, "17", "O");

    expect(chart.getSelection().surfaces).toContainEqual({ tooth: "17", surface: "O" });
    expect(selectionChange).toHaveBeenCalledTimes(1);
    expect(stateChange).toHaveBeenCalledTimes(1);
    const revision = chart.getRevision();

    session.sync(host, chartInput({ data: chart.getState() }), { stateChange, selectionChange });

    expect(session.api).toBe(chart);
    expect(chart.getRevision()).toBe(revision);
    expect(stateChange).toHaveBeenCalledTimes(1);
    expect(selectionChange).toHaveBeenCalledTimes(1);
  });

  it("blocks chart selection while readOnly and keeps imperative access", () => {
    const chart = mount(chartInput({ readOnly: true }));
    expect(chart.getOption("readOnly")).toBe(true);

    clickSurface(host, "17", "O");
    expect(chart.getSelection().surfaces).toEqual([]);

    session.sync(host, chartInput({ readOnly: false }), {});
    expect(session.api).toBe(chart);
    expect(chart.getOption("readOnly")).toBe(false);

    clickSurface(host, "17", "O");
    expect(chart.getSelection().surfaces).toContainEqual({ tooth: "17", surface: "O" });
    chart.addMark({
      id: "demo-caries",
      tooth: "16",
      surfaces: ["O"],
      type: "caries",
      status: "existing",
    });
    expect(chart.getMarks().map((mark) => mark.id)).toEqual(["demo-caries"]);
  });

  it("updates mutable options in place and recreates when the initial view changes", () => {
    const chart = mount();
    session.sync(host, chartInput({ options: { initialView: "permanent", height: 480 } }), {});
    expect(session.api).toBe(chart);
    expect(chart.getOption("height")).toBe(480);

    session.sync(host, chartInput({ options: { initialView: "deciduous", height: 480 } }), {});
    expect(session.api).not.toBe(chart);
    expect(session.api?.getState().view).toBe("deciduous");
    expect(host.querySelectorAll(".odontogram-host")).toHaveLength(1);
  });

  it("aborts a pending loader and drops callbacks on destroy", async () => {
    const dataLoadFail = vi.fn();
    const selectionChange = vi.fn();
    let signal: AbortSignal | undefined;
    const chart = mount(
      chartInput({
        loader: (context) =>
          new Promise((resolve) => {
            signal = context.signal;
            context.signal.addEventListener("abort", () => resolve(undefined));
          }),
      }),
      { dataLoadFail, selectionChange },
    );

    expect(signal?.aborted).toBe(false);
    session.destroy();
    chart.selectTooth("16");
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(signal?.aborted).toBe(true);
    expect(session.api).toBeNull();
    expect(dataLoadFail).not.toHaveBeenCalled();
    expect(selectionChange).not.toHaveBeenCalled();
    expect(host.querySelector(".odontogram-host")).toBeNull();
  });
});
