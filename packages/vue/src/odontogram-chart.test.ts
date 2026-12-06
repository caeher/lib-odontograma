import { afterEach, describe, expect, it, vi } from "vitest";
import { createApp, createSSRApp, h, nextTick, ref } from "vue";
import { renderToString } from "@vue/server-renderer";
import type { Odontogram, OdontogramDataLoader } from "@odontogram/core";
import { svgPlugin } from "@odontogram/svg";
import {
  OdontogramChart,
  type OdontogramAdapterData,
  type OdontogramChartExpose,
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

function isChartExpose(value: unknown): value is OdontogramChartExpose {
  return typeof value === "object" && value !== null && "api" in value;
}

describe("Vue odontogram chart", () => {
  let stop: (() => void) | undefined;

  afterEach(() => {
    stop?.();
    stop = undefined;
  });

  function mount(
    initial: {
      data?: OdontogramAdapterData;
      readOnly?: boolean;
      options?: OdontogramComponentOptions;
      loader?: OdontogramDataLoader;
    } = {},
  ) {
    const model = ref<OdontogramAdapterData | undefined>(initial.data);
    const readOnly = ref(initial.readOnly ?? false);
    const options = ref<OdontogramComponentOptions>(initial.options ?? baseOptions);
    const loader = ref<OdontogramDataLoader | undefined>(initial.loader);
    const chart = ref<OdontogramChartExpose | null>(null);
    const plugins = [svgPlugin];
    const selectionChange = vi.fn();
    const marksChange = vi.fn();
    const stateChange = vi.fn();
    const dataLoadFail = vi.fn();
    const root = document.createElement("div");
    document.body.append(root);

    const app = createApp({
      name: "ChartHost",
      setup() {
        return () =>
          h(OdontogramChart, {
            ref: chart,
            plugins,
            modelValue: model.value,
            "onUpdate:modelValue": (value: OdontogramAdapterData) => {
              model.value = value;
            },
            readOnly: readOnly.value,
            options: options.value,
            loader: loader.value,
            onSelectionChange: selectionChange,
            onMarksChange: marksChange,
            onStateChange: stateChange,
            onDataLoadFail: dataLoadFail,
          });
      },
    });
    app.config.warnHandler = (message) => {
      throw new Error(message);
    };
    stop = () => {
      app.unmount();
      root.remove();
    };
    app.mount(root);

    return {
      model,
      readOnly,
      options,
      loader,
      chart,
      root,
      selectionChange,
      marksChange,
      stateChange,
      dataLoadFail,
    };
  }

  function apiOf(chart: { readonly value: unknown }): Odontogram {
    const value = chart.value;
    if (!isChartExpose(value) || !value.api) throw new Error("Chart did not mount");
    return value.api;
  }

  it("renders an empty host during server rendering", async () => {
    const app = createSSRApp({
      name: "ServerChartHost",
      setup() {
        return () =>
          h(OdontogramChart, {
            plugins: [svgPlugin],
            options: baseOptions,
          });
      },
    });
    const html = await renderToString(app);
    expect(html).toContain("odontogram-chart");
    expect(html).not.toContain("odontogram-host");
  });

  it("applies external marks, then a later payload, on the same instance", async () => {
    const handles = mount({ data: { marks: [caries] } });
    const chart = apiOf(handles.chart);
    expect(chart.getMarks().map((mark) => mark.id)).toEqual(["demo-caries"]);
    expect(handles.root.querySelector('[data-tooth="16"]')).toBeTruthy();

    handles.model.value = { marks: [restoration] };
    await nextTick();

    expect(handles.chart.value?.api).toBe(chart);
    expect(chart.getMarks().map((mark) => mark.id)).toEqual(["external-restoration"]);
    expect(chart.getOption("height")).toBe(420);
  });

  it("selects from the chart and ignores an echoed v-model write", async () => {
    const handles = mount();
    const chart = apiOf(handles.chart);

    clickSurface(handles.root, "17", "O");

    expect(chart.getSelection().surfaces).toContainEqual({ tooth: "17", surface: "O" });
    expect(handles.selectionChange).toHaveBeenCalledTimes(1);
    expect(handles.stateChange).toHaveBeenCalledTimes(1);
    const revision = chart.getRevision();

    await nextTick();

    expect(handles.chart.value?.api).toBe(chart);
    expect(chart.getRevision()).toBe(revision);
    expect(handles.stateChange).toHaveBeenCalledTimes(1);
    expect(handles.selectionChange).toHaveBeenCalledTimes(1);
    expect(handles.model.value).toMatchObject({
      selection: { surfaces: [{ tooth: "17", surface: "O" }] },
    });
  });

  it("edits through the exposed instance and publishes the mark", async () => {
    const handles = mount();
    const chart = apiOf(handles.chart);

    chart.addMark({
      id: "demo-caries",
      tooth: "16",
      surfaces: ["O"],
      type: "caries",
      status: "existing",
    });
    await nextTick();

    expect(handles.marksChange).toHaveBeenCalledTimes(1);
    expect(chart.getMarks().map((mark) => mark.id)).toEqual(["demo-caries"]);
    expect(handles.model.value).toMatchObject({ marks: [{ id: "demo-caries" }] });
    expect(handles.chart.value?.api).toBe(chart);
  });

  it("updates a replaced theme in place and ignores a nested mutation", async () => {
    const handles = mount();
    const chart = apiOf(handles.chart);
    expect(toothFill(handles.root, "17")).toBe("#f7f4ef");

    handles.options.value.toothColor = "#010101";
    await nextTick();
    expect(chart.getOption("toothColor")).toBe("#f7f4ef");
    expect(toothFill(handles.root, "17")).toBe("#f7f4ef");

    handles.options.value = {
      initialView: "permanent",
      height: 480,
      toothColor: "#112233",
      markColors: { caries: "#aa0000" },
    };
    await nextTick();

    expect(handles.chart.value?.api).toBe(chart);
    expect(chart.getOption("toothColor")).toBe("#112233");
    expect(chart.getOption("height")).toBe(480);
    expect(chart.getOption("markColors")).toEqual({ caries: "#aa0000" });
    expect(toothFill(handles.root, "17")).toBe("#112233");
    const themeEvents = handles.stateChange.mock.calls.length;
    await nextTick();
    expect(handles.stateChange.mock.calls.length).toBe(themeEvents);

    handles.options.value = {
      initialView: "deciduous",
      height: 480,
      toothColor: "#112233",
    };
    await nextTick();

    expect(handles.chart.value?.api).not.toBe(chart);
    expect(handles.chart.value?.api?.getState().view).toBe("deciduous");
    expect(handles.root.querySelectorAll(".odontogram-host")).toHaveLength(1);
  });

  it("blocks chart selection while readOnly and keeps imperative edits", async () => {
    const handles = mount({ readOnly: true });
    const chart = apiOf(handles.chart);
    expect(chart.getOption("readOnly")).toBe(true);

    clickSurface(handles.root, "17", "O");
    expect(chart.getSelection().surfaces).toEqual([]);

    chart.addMark({
      id: "demo-caries",
      tooth: "16",
      surfaces: ["O"],
      type: "caries",
      status: "existing",
    });
    expect(chart.getMarks().map((mark) => mark.id)).toEqual(["demo-caries"]);

    handles.readOnly.value = false;
    await nextTick();
    expect(handles.chart.value?.api).toBe(chart);
    expect(chart.getOption("readOnly")).toBe(false);

    clickSurface(handles.root, "17", "O");
    expect(chart.getSelection().surfaces).toContainEqual({ tooth: "17", surface: "O" });
  });

  it("aborts a pending loader and drops callbacks on unmount", async () => {
    let signal: AbortSignal | undefined;
    const handles = mount({
      loader: (context) =>
        new Promise((resolve) => {
          signal = context.signal;
          context.signal.addEventListener("abort", () => resolve(undefined));
        }),
    });
    const chart = apiOf(handles.chart);

    expect(signal?.aborted).toBe(false);
    stop?.();
    stop = undefined;
    chart.selectTooth("16");
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(signal?.aborted).toBe(true);
    expect(handles.chart.value).toBeNull();
    expect(handles.dataLoadFail).not.toHaveBeenCalled();
    expect(handles.selectionChange).not.toHaveBeenCalled();
    expect(handles.root.querySelector(".odontogram-host")).toBeNull();
  });
});
