import { afterEach, describe, expect, it, vi } from "vitest";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
import {
  act,
  createElement,
  createRef,
  StrictMode,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { createRoot, hydrateRoot, type Root } from "react-dom/client";
import { renderToString } from "react-dom/server";
import type { Odontogram, OdontogramDataLoader, StateChangeArg } from "@odontogram/core";
import { svgPlugin } from "@odontogram/svg";
import {
  OdontogramChart,
  type OdontogramAdapterData,
  type OdontogramChartHandle,
  type OdontogramChartProps,
  type OdontogramComponentOptions,
} from "./index.js";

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

const plugins = [svgPlugin];

const baseOptions = {
  initialView: "permanent" as const,
  height: 420,
  toothColor: "#f7f4ef",
};

function clickSurface(root: HTMLElement, tooth: string, surface: string): void {
  const target = root.querySelector(
    `.odontogram-surface[data-tooth="${tooth}"][data-surface="${surface}"] path`,
  );
  expect(target).toBeTruthy();
  target?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
}

function toothFill(root: HTMLElement, tooth: string): string | null {
  return root.querySelector(`[id$="tooth-${tooth}-outline"]`)?.getAttribute("fill") ?? null;
}

function apiOf(handle: RefObject<OdontogramChartHandle | null>): Odontogram {
  const api = handle.current?.api ?? null;
  if (!api) throw new Error("Chart did not mount");
  return api;
}

describe("React odontogram chart", () => {
  let container: HTMLElement | undefined;
  let root: Root | undefined;

  afterEach(() => {
    act(() => {
      root?.unmount();
    });
    root = undefined;
    container?.remove();
    container = undefined;
  });

  function mount(props: OdontogramChartProps = {}) {
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
    const handle = createRef<OdontogramChartHandle>();
    const current = { ...props, ref: handle };
    const render = (next: OdontogramChartProps = props) => {
      act(() => {
        root?.render(createElement(OdontogramChart, { ...next, ref: handle }));
      });
    };
    render(current);
    return { handle, render };
  }

  it("hydrates an empty host, then mounts one SVG chart and destroys it", () => {
    const props = { plugins, options: baseOptions, defaultData: { marks: [caries] } };
    const html = renderToString(createElement(OdontogramChart, props));
    expect(html).toContain("odontogram-chart");
    expect(html).not.toContain("odontogram-host");
    expect(html).not.toContain("<svg");

    container = document.createElement("div");
    document.body.append(container);
    container.innerHTML = html;
    const handle = createRef<OdontogramChartHandle>();
    act(() => {
      root = hydrateRoot(container!, createElement(OdontogramChart, { ...props, ref: handle }));
    });

    const chart = apiOf(handle);
    expect(container.querySelectorAll(".odontogram-host")).toHaveLength(1);
    expect(container.querySelector("svg")).toBeTruthy();
    expect(chart.getMarks().map((mark) => mark.id)).toEqual(["demo-caries"]);

    act(() => {
      root?.unmount();
    });
    root = undefined;
    expect(handle.current).toBeNull();
    expect(container.querySelector(".odontogram-host")).toBeNull();
    expect(container.querySelector("svg")).toBeNull();
  });

  it("applies controlled marks, then a later payload, on the same instance", () => {
    const { handle, render } = mount({
      plugins,
      options: baseOptions,
      data: { marks: [caries] },
    });
    const chart = apiOf(handle);
    expect(chart.getMarks().map((mark) => mark.id)).toEqual(["demo-caries"]);
    expect(container?.querySelector('[data-tooth="16"]')).toBeTruthy();

    render({ plugins, options: baseOptions, data: { marks: [restoration] } });

    expect(handle.current?.api).toBe(chart);
    expect(chart.getMarks().map((mark) => mark.id)).toEqual(["external-restoration"]);
    expect(chart.getOption("height")).toBe(420);
  });

  it("keeps uncontrolled edits when defaultData is rendered again", () => {
    const onDataChange = vi.fn();
    const { handle, render } = mount({
      plugins,
      options: baseOptions,
      defaultData: { marks: [caries] },
      onDataChange,
    });
    const chart = apiOf(handle);
    expect(chart.getMarks().map((mark) => mark.id)).toEqual(["demo-caries"]);

    act(() => {
      chart.addMark({
        id: "api-watch",
        tooth: "26",
        surfaces: ["O"],
        type: "caries",
        status: "existing",
      });
    });
    expect(onDataChange).toHaveBeenCalledTimes(1);

    render({
      plugins,
      options: baseOptions,
      defaultData: { marks: [restoration] },
      onDataChange,
    });

    expect(handle.current?.api).toBe(chart);
    expect(chart.getMarks().map((mark) => mark.id)).toEqual(["demo-caries", "api-watch"]);
    expect(onDataChange).toHaveBeenCalledTimes(1);
  });

  it("selects from the chart and ignores an echoed data write", async () => {
    const stateChange = vi.fn();
    const handle = createRef<OdontogramChartHandle>();
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);

    function EchoHost(): ReactNode {
      const [data, setData] = useState<OdontogramAdapterData>({ marks: [] });
      return createElement(OdontogramChart, {
        ref: handle,
        plugins,
        options: baseOptions,
        data,
        onDataChange: setData,
        onStateChange: (arg: StateChangeArg) => {
          stateChange(arg);
        },
      });
    }

    act(() => {
      root?.render(createElement(EchoHost));
    });
    const chart = apiOf(handle);
    const host = container;

    await act(async () => {
      clickSurface(host, "17", "O");
    });

    expect(chart.getSelection().surfaces).toContainEqual({ tooth: "17", surface: "O" });
    expect(stateChange).toHaveBeenCalledTimes(1);
    const revision = chart.getRevision();

    await act(async () => {
      await Promise.resolve();
    });

    expect(handle.current?.api).toBe(chart);
    expect(chart.getRevision()).toBe(revision);
    expect(stateChange).toHaveBeenCalledTimes(1);
  });

  it("edits through the exposed instance and publishes the mark", () => {
    const marksChange = vi.fn();
    const { handle } = mount({ plugins, options: baseOptions, onMarksChange: marksChange });
    const chart = apiOf(handle);

    act(() => {
      chart.addMark({
        id: "demo-caries",
        tooth: "16",
        surfaces: ["O"],
        type: "caries",
        status: "existing",
      });
    });

    expect(marksChange).toHaveBeenCalledTimes(1);
    expect(chart.getMarks().map((mark) => mark.id)).toEqual(["demo-caries"]);
    expect(handle.current?.api).toBe(chart);
    expect(container?.querySelector('[data-tooth="16"]')).toBeTruthy();
  });

  it("updates a replaced theme in place and ignores a nested mutation", () => {
    const options: OdontogramComponentOptions = { ...baseOptions };
    const { handle, render } = mount({ plugins, options });
    const chart = apiOf(handle);
    expect(toothFill(container!, "17")).toBe("#f7f4ef");

    options.toothColor = "#010101";
    render({ plugins, options });
    expect(chart.getOption("toothColor")).toBe("#f7f4ef");
    expect(toothFill(container!, "17")).toBe("#f7f4ef");

    const stateChange = vi.fn();
    render({
      plugins,
      onStateChange: stateChange,
      options: {
        initialView: "permanent",
        height: 480,
        toothColor: "#112233",
        markColors: { caries: "#aa0000" },
      },
    });

    expect(handle.current?.api).toBe(chart);
    expect(chart.getOption("toothColor")).toBe("#112233");
    expect(chart.getOption("height")).toBe(480);
    expect(chart.getOption("markColors")).toEqual({ caries: "#aa0000" });
    expect(toothFill(container!, "17")).toBe("#112233");
    expect(stateChange).not.toHaveBeenCalled();

    render({
      plugins,
      options: { initialView: "deciduous", height: 480, toothColor: "#112233" },
    });

    expect(handle.current?.api).not.toBe(chart);
    expect(handle.current?.api?.getState().view).toBe("deciduous");
    expect(container?.querySelectorAll(".odontogram-host")).toHaveLength(1);
  });

  it("blocks chart selection while readOnly and keeps imperative edits", () => {
    const { handle, render } = mount({ plugins, options: baseOptions, readOnly: true });
    const chart = apiOf(handle);
    expect(chart.getOption("readOnly")).toBe(true);

    clickSurface(container!, "17", "O");
    expect(chart.getSelection().surfaces).toEqual([]);

    act(() => {
      chart.addMark({
        id: "demo-caries",
        tooth: "16",
        surfaces: ["O"],
        type: "caries",
        status: "existing",
      });
    });
    expect(chart.getMarks().map((mark) => mark.id)).toEqual(["demo-caries"]);

    render({ plugins, options: baseOptions, readOnly: false });
    expect(handle.current?.api).toBe(chart);
    expect(chart.getOption("readOnly")).toBe(false);

    clickSurface(container!, "17", "O");
    expect(chart.getSelection().surfaces).toContainEqual({ tooth: "17", surface: "O" });
  });

  it("uses the latest callback once when the parent replaces it", () => {
    const first = vi.fn();
    const second = vi.fn();
    const { handle, render } = mount({
      plugins,
      options: baseOptions,
      onSelectionChange: first,
    });
    const chart = apiOf(handle);

    render({ plugins, options: baseOptions, onSelectionChange: second });
    clickSurface(container!, "17", "O");

    expect(handle.current?.api).toBe(chart);
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
  });

  it("mounts one chart under Strict Mode and again after a later mount", async () => {
    const selectionChange = vi.fn();
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
    const handle = createRef<OdontogramChartHandle>();
    const props = {
      plugins,
      options: baseOptions,
      onSelectionChange: selectionChange,
    };

    await act(async () => {
      root?.render(
        createElement(StrictMode, null, createElement(OdontogramChart, { ...props, ref: handle })),
      );
    });

    expect(container.querySelectorAll(".odontogram-host")).toHaveLength(1);
    const chart = apiOf(handle);
    await act(async () => {
      clickSurface(container!, "17", "O");
    });
    expect(selectionChange).toHaveBeenCalledTimes(1);
    expect(chart.getSelection().surfaces).toContainEqual({ tooth: "17", surface: "O" });

    await act(async () => {
      root?.render(null);
    });
    expect(handle.current).toBeNull();
    expect(container.querySelector(".odontogram-host")).toBeNull();
    chart.selectTooth("16");
    expect(selectionChange).toHaveBeenCalledTimes(1);

    selectionChange.mockClear();
    await act(async () => {
      root?.render(
        createElement(StrictMode, null, createElement(OdontogramChart, { ...props, ref: handle })),
      );
    });

    expect(container.querySelectorAll(".odontogram-host")).toHaveLength(1);
    expect(handle.current?.api).not.toBe(chart);
    await act(async () => {
      clickSurface(container!, "17", "O");
    });
    expect(selectionChange).toHaveBeenCalledTimes(1);
  });

  it("aborts a pending loader and drops callbacks on unmount", async () => {
    let signal: AbortSignal | undefined;
    const dataLoadFail = vi.fn();
    const selectionChange = vi.fn();
    const loader: OdontogramDataLoader = (context) =>
      new Promise((resolve) => {
        signal = context.signal;
        context.signal.addEventListener("abort", () => resolve(undefined));
      });
    const { handle } = mount({
      plugins,
      options: baseOptions,
      loader,
      onDataLoadFail: dataLoadFail,
      onSelectionChange: selectionChange,
    });
    const chart = apiOf(handle);

    expect(signal?.aborted).toBe(false);
    act(() => {
      root?.unmount();
    });
    root = undefined;
    chart.selectTooth("16");
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(signal?.aborted).toBe(true);
    expect(handle.current).toBeNull();
    expect(dataLoadFail).not.toHaveBeenCalled();
    expect(selectionChange).not.toHaveBeenCalled();
    expect(container?.querySelector(".odontogram-host")).toBeNull();
  });
});
