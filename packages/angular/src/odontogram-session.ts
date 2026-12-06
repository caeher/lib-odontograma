import {
  Odontogram,
  deepClone,
  isDeepEqual,
  normalizeMarks,
  type DataLoadFailArg,
  type DataLoadSuccessArg,
  type DataLoadingChangeArg,
  type MarksSetArg,
  type OdontogramDataLoader,
  type OdontogramOptions,
  type OdontogramPlugin,
  type OdontogramState,
  type SelectionChangeArg,
  type StateChangeArg,
  type SurfaceClickArg,
  type ToothClickArg,
} from "@odontogram/core";
import { type OutputCallback, releaseOdontogram } from "./release-odontogram.js";

/** Static or document payload pushed into the chart from the host. */
export type OdontogramAdapterData = NonNullable<OdontogramOptions["data"]>;

/**
 * Options that can change on the live instance.
 * Plugins, data, readOnly, and the loader are separate inputs.
 * Selection, marks, state, clicks, and loader results are outputs.
 */
export type OdontogramComponentOptions = Omit<
  OdontogramOptions,
  | "plugins"
  | "data"
  | "initialData"
  | "readOnly"
  | "loader"
  | "selectionDidChange"
  | "marksSet"
  | "stateDidChange"
  | "toothClick"
  | "surfaceClick"
  | "dataLoadingDidChange"
  | "dataDidLoad"
  | "dataLoadDidFail"
>;

export interface OdontogramAdapterInput {
  plugins: readonly OdontogramPlugin[];
  data?: OdontogramAdapterData;
  readOnly: boolean;
  options: OdontogramComponentOptions;
  loader?: OdontogramDataLoader;
}

export interface OdontogramAdapterEvents {
  selectionChange?: (arg: SelectionChangeArg) => void;
  marksChange?: (arg: MarksSetArg) => void;
  stateChange?: (arg: StateChangeArg) => void;
  toothClick?: (arg: ToothClickArg) => void;
  surfaceClick?: (arg: SurfaceClickArg) => void;
  dataLoadingChange?: (arg: DataLoadingChangeArg) => void;
  dataLoad?: (arg: DataLoadSuccessArg) => void;
  dataLoadFail?: (arg: DataLoadFailArg) => void;
}

/** Options that core accepts only when the instance is created. */
const RECREATE_KEYS = [
  "initialView",
  "mode",
  "instanceId",
  "toothResources",
  "toothResourceFallback",
] as const satisfies readonly (keyof OdontogramComponentOptions)[];

type Emit = <T>(listener: ((value: T) => void) | undefined, value: T) => void;

function isRecreateKey(key: keyof OdontogramComponentOptions): boolean {
  return (RECREATE_KEYS as readonly string[]).includes(key);
}

function snapshotInput(input: OdontogramAdapterInput): OdontogramAdapterInput {
  return {
    plugins: [...input.plugins],
    data: input.data === undefined ? undefined : deepClone(input.data),
    readOnly: input.readOnly,
    options: deepClone(input.options),
    loader: input.loader,
  };
}

function assignOption(
  chart: Odontogram,
  key: keyof OdontogramOptions,
  value: OdontogramOptions[keyof OdontogramOptions],
): void {
  chart.setOption(key, value as never);
}

function marksMatch(incoming: unknown, state: OdontogramState): boolean {
  if (!Array.isArray(incoming)) return false;
  try {
    return isDeepEqual(normalizeMarks(incoming), state.marks);
  } catch {
    return false;
  }
}

/**
 * True when the host payload already describes the chart.
 * Repeating it must not call setOption("data"): core treats that write as
 * external and clears undo history even when the chart did not change.
 */
function dataMatchesState(data: OdontogramAdapterData, state: OdontogramState): boolean {
  if (!data || typeof data !== "object") return false;
  const record = data as Record<string, unknown>;
  if (record.view !== undefined && record.view !== state.view) return false;
  if (record.marks !== undefined && !marksMatch(record.marks, state)) return false;
  if (record.selection !== undefined && !isDeepEqual(record.selection, state.selection)) {
    return false;
  }
  if (record.teeth !== undefined && !isDeepEqual(record.teeth, state.teeth)) return false;
  return (
    record.view !== undefined ||
    record.marks !== undefined ||
    record.selection !== undefined ||
    record.teeth !== undefined ||
    typeof record.schemaVersion === "string"
  );
}

function bindOutputCallbacks(
  events: OdontogramAdapterEvents,
  emit: Emit,
): Pick<OdontogramOptions, OutputCallback> {
  return {
    selectionDidChange: (arg) => emit(events.selectionChange, arg),
    marksSet: (arg) => emit(events.marksChange, arg),
    stateDidChange: (arg) => emit(events.stateChange, arg),
    toothClick: (arg) => emit(events.toothClick, arg),
    surfaceClick: (arg) => emit(events.surfaceClick, arg),
    dataLoadingDidChange: (arg) => emit(events.dataLoadingChange, arg),
    dataDidLoad: (arg) => emit(events.dataLoad, arg),
    dataLoadDidFail: (arg) => emit(events.dataLoadFail, arg),
  };
}

/**
 * Owns one Odontogram for the Angular host.
 * Data and mutable options update that instance. Immutable options recreate it.
 * Outputs stay quiet while an input is being applied, so a parent that writes
 * the emitted state back into `data` does not loop.
 */
export class OdontogramComponentSession {
  private chart: Odontogram | null = null;
  private applied: OdontogramAdapterInput | null = null;
  private closed = false;
  private syncing = false;

  /** Live instance after mount. Null before the first sync and after destroy. */
  get api(): Odontogram | null {
    return this.chart;
  }

  sync(host: HTMLElement, input: OdontogramAdapterInput, events: OdontogramAdapterEvents): void {
    if (this.closed) return;
    if (!this.chart || this.needsRecreate(input)) {
      this.replace(host, input, events);
      return;
    }
    this.apply(input);
  }

  destroy(): void {
    if (this.closed) return;
    this.closed = true;
    this.syncing = true;
    try {
      this.releaseChart();
    } finally {
      this.syncing = false;
    }
  }

  private emit<T>(listener: ((value: T) => void) | undefined, value: T): void {
    if (this.closed || this.syncing || !listener) return;
    listener(value);
  }

  private needsRecreate(input: OdontogramAdapterInput): boolean {
    const previous = this.applied;
    if (!previous) return true;
    if (!isDeepEqual(previous.plugins, input.plugins)) return true;
    for (const key of RECREATE_KEYS) {
      if (!isDeepEqual(previous.options[key], input.options[key])) return true;
    }
    return false;
  }

  private replace(
    host: HTMLElement,
    input: OdontogramAdapterInput,
    events: OdontogramAdapterEvents,
  ): void {
    this.syncing = true;
    let created: Odontogram | null = null;
    try {
      this.releaseChart();
      created = new Odontogram(host, this.toOptions(input, events));
      created.render();
      this.chart = created;
      this.applied = snapshotInput(input);
      created = null;
    } finally {
      this.syncing = false;
      if (created) releaseOdontogram(created);
    }
  }

  private apply(input: OdontogramAdapterInput): void {
    const chart = this.chart;
    const previous = this.applied;
    if (!chart || !previous) return;
    this.syncing = true;
    try {
      chart.batchRendering(() => {
        if (previous.readOnly !== input.readOnly) chart.setOption("readOnly", input.readOnly);
        if (previous.loader !== input.loader) chart.setOption("loader", input.loader);
        this.applyOptions(chart, previous.options, input.options);
        this.applyData(chart, previous.data, input.data);
      });
      this.applied = snapshotInput(input);
    } finally {
      this.syncing = false;
    }
  }

  private applyOptions(
    chart: Odontogram,
    previous: OdontogramComponentOptions,
    next: OdontogramComponentOptions,
  ): void {
    const keys = new Set<keyof OdontogramComponentOptions>([
      ...(Object.keys(previous) as (keyof OdontogramComponentOptions)[]),
      ...(Object.keys(next) as (keyof OdontogramComponentOptions)[]),
    ]);
    for (const key of keys) {
      if (isRecreateKey(key)) continue;
      if (isDeepEqual(previous[key], next[key])) continue;
      assignOption(chart, key, next[key]);
    }
  }

  private applyData(
    chart: Odontogram,
    previous: OdontogramAdapterData | undefined,
    next: OdontogramAdapterData | undefined,
  ): void {
    if (next === undefined || isDeepEqual(previous, next)) return;
    if (dataMatchesState(next, chart.getState())) return;
    chart.setOption("data", next);
  }

  private toOptions(
    input: OdontogramAdapterInput,
    events: OdontogramAdapterEvents,
  ): OdontogramOptions {
    const options: OdontogramOptions = {
      ...input.options,
      plugins: [...input.plugins],
      readOnly: input.readOnly,
      ...bindOutputCallbacks(events, (listener, value) => this.emit(listener, value)),
    };
    if (input.data !== undefined) options.data = input.data;
    if (input.loader !== undefined) options.loader = input.loader;
    return options;
  }

  private releaseChart(): void {
    const chart = this.chart;
    this.chart = null;
    this.applied = null;
    if (!chart) return;
    releaseOdontogram(chart);
  }
}
