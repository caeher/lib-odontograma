import type { Odontogram, OdontogramOptions } from "@odontogram/core";

/** Chart callbacks the adapter owns so they can be dropped on unmount. */
export const OUTPUT_CALLBACKS = [
  "selectionDidChange",
  "marksSet",
  "stateDidChange",
  "toothClick",
  "surfaceClick",
  "dataLoadingDidChange",
  "dataDidLoad",
  "dataLoadDidFail",
] as const satisfies readonly (keyof OdontogramOptions)[];

export type OutputCallback = (typeof OUTPUT_CALLBACKS)[number];

function clearCallback(chart: Odontogram, key: OutputCallback): void {
  switch (key) {
    case "selectionDidChange":
      chart.setOption("selectionDidChange", undefined);
      return;
    case "marksSet":
      chart.setOption("marksSet", undefined);
      return;
    case "stateDidChange":
      chart.setOption("stateDidChange", undefined);
      return;
    case "toothClick":
      chart.setOption("toothClick", undefined);
      return;
    case "surfaceClick":
      chart.setOption("surfaceClick", undefined);
      return;
    case "dataLoadingDidChange":
      chart.setOption("dataLoadingDidChange", undefined);
      return;
    case "dataDidLoad":
      chart.setOption("dataDidLoad", undefined);
      return;
    case "dataLoadDidFail":
      chart.setOption("dataLoadDidFail", undefined);
      return;
    default: {
      const unexpected: never = key;
      throw new Error(`Unhandled odontogram callback: ${String(unexpected)}`);
    }
  }
}

/**
 * Drop adapter callbacks, abort an in-flight loader, then destroy the chart.
 * Callbacks go first so a pending source cannot notify a host that is leaving.
 */
export function releaseOdontogram(chart: Odontogram): void {
  try {
    chart.batchRendering(() => {
      for (const key of OUTPUT_CALLBACKS) clearCallback(chart, key);
      if (chart.getOption("loader") !== undefined) chart.setOption("loader", undefined);
    });
  } finally {
    chart.destroy();
  }
}
