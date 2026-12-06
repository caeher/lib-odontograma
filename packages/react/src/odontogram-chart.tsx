"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef, type ReactNode } from "react";
import type {
  DataLoadFailArg,
  DataLoadSuccessArg,
  DataLoadingChangeArg,
  MarksSetArg,
  Odontogram,
  OdontogramDataLoader,
  OdontogramPlugin,
  SelectionChangeArg,
  StateChangeArg,
  SurfaceClickArg,
  ToothClickArg,
} from "@odontogram/core";
import {
  OdontogramComponentSession,
  type OdontogramAdapterData,
  type OdontogramAdapterEvents,
  type OdontogramAdapterInput,
  type OdontogramComponentOptions,
} from "./odontogram-session.js";

/**
 * Imperative handle. `api` is the core instance after the client effect runs,
 * and null before that. Unmount clears the ref.
 */
export interface OdontogramChartHandle {
  readonly api: Odontogram | null;
}

/**
 * Declarative chart props.
 *
 * Omit `data` to leave the chart in control after mount. `defaultData` is read
 * only when that instance is created. Pass `data` as an object to control it.
 * `data={undefined}` is the uncontrolled mode, not an empty controlled value.
 */
export interface OdontogramChartProps {
  /** View plugins. Pass `[svgPlugin]` from `@odontogram/svg`; the adapter does not import it. */
  plugins?: readonly OdontogramPlugin[];
  /** Controlled chart snapshot or saved document. Omit to keep the chart's own data. */
  data?: OdontogramAdapterData;
  /** Initial snapshot for an uncontrolled chart. Ignored when `data` is passed, and after mount. */
  defaultData?: OdontogramAdapterData;
  /** Blocks rendered edits. Imperative calls on `api` stay available. */
  readOnly?: boolean;
  /** Mutable chart options. Replace the object to publish a change. */
  options?: OdontogramComponentOptions;
  /** Async source. Replacing or clearing it aborts the previous request. */
  loader?: OdontogramDataLoader;
  /** Next controlled snapshot. Fires with `onStateChange`, and stays quiet while props are applied. */
  onDataChange?: (value: OdontogramAdapterData) => void;
  onSelectionChange?: (value: SelectionChangeArg) => void;
  onMarksChange?: (value: MarksSetArg) => void;
  onStateChange?: (value: StateChangeArg) => void;
  onToothClick?: (value: ToothClickArg) => void;
  onSurfaceClick?: (value: SurfaceClickArg) => void;
  onDataLoadingChange?: (value: DataLoadingChangeArg) => void;
  onDataLoad?: (value: DataLoadSuccessArg) => void;
  onDataLoadFail?: (value: DataLoadFailArg) => void;
}

const EMPTY_PLUGINS: readonly OdontogramPlugin[] = [];
const EMPTY_OPTIONS: OdontogramComponentOptions = {};

function readInput(props: OdontogramChartProps, initial: boolean): OdontogramAdapterInput {
  const controlled = props.data !== undefined;
  let data: OdontogramAdapterData | undefined;
  if (controlled) {
    data = props.data;
  } else if (initial) {
    data = props.defaultData;
  }
  return {
    plugins: props.plugins ?? EMPTY_PLUGINS,
    data,
    readOnly: props.readOnly ?? false,
    options: props.options ?? EMPTY_OPTIONS,
    loader: props.loader,
  };
}

/**
 * One odontogram chart for a React view.
 *
 * Props write into the existing instance. `plugins`, `initialView`, `mode`,
 * `instanceId`, `toothResources`, and `toothResourceFallback` create a new
 * instance because core only accepts them at construction. Every other option,
 * `data`, `readOnly`, and `loader` calls `setOption` inside `batchRendering`.
 * Callbacks are not fired for that write, so storing `onDataChange` back into
 * `data` does not loop.
 *
 * The render function returns an empty host. It does not read `window`,
 * `document`, or the chart. Server rendering and hydration both see that host.
 * `useEffect` runs after hydration, constructs the instance, and the cleanup
 * drops callbacks, aborts a pending loader, and calls `destroy()`.
 *
 * The session lives inside the effect. Strict Mode runs that effect, cleans it
 * up, and runs it again on the same component instance. Each run owns one
 * session, so handlers are not registered twice.
 *
 * Keep `plugins` on a stable reference. Replacing the object publishes a change.
 * Mutating `options.toothColor` on the same object does not.
 */
export const OdontogramChart = forwardRef<OdontogramChartHandle, OdontogramChartProps>(
  function OdontogramChart(props, ref): ReactNode {
    const hostRef = useRef<HTMLDivElement>(null);
    const sessionRef = useRef<OdontogramComponentSession | null>(null);
    const propsRef = useRef(props);
    const publishRef = useRef<(() => void) | null>(null);
    propsRef.current = props;
    const plugins = props.plugins ?? EMPTY_PLUGINS;
    const data = props.data;
    const readOnly = props.readOnly ?? false;
    const options = props.options ?? EMPTY_OPTIONS;
    const loader = props.loader;

    useImperativeHandle(
      ref,
      () => ({
        get api() {
          return sessionRef.current?.api ?? null;
        },
      }),
      [],
    );

    useEffect(() => {
      const element = hostRef.current;
      if (!element) return undefined;
      const session = new OdontogramComponentSession();
      sessionRef.current = session;
      const events: OdontogramAdapterEvents = {
        selectionChange: (arg) => {
          propsRef.current.onSelectionChange?.(arg);
        },
        marksChange: (arg) => {
          propsRef.current.onMarksChange?.(arg);
        },
        stateChange: (arg) => {
          const current = propsRef.current;
          current.onStateChange?.(arg);
          current.onDataChange?.(arg.state);
        },
        toothClick: (arg) => {
          propsRef.current.onToothClick?.(arg);
        },
        surfaceClick: (arg) => {
          propsRef.current.onSurfaceClick?.(arg);
        },
        dataLoadingChange: (arg) => {
          propsRef.current.onDataLoadingChange?.(arg);
        },
        dataLoad: (arg) => {
          propsRef.current.onDataLoad?.(arg);
        },
        dataLoadFail: (arg) => {
          propsRef.current.onDataLoadFail?.(arg);
        },
      };

      session.sync(element, readInput(propsRef.current, true), events);
      publishRef.current = () => {
        session.sync(element, readInput(propsRef.current, false), events);
      };

      return () => {
        publishRef.current = null;
        sessionRef.current = null;
        session.destroy();
      };
    }, []);

    useEffect(() => {
      publishRef.current?.();
    }, [plugins, data, readOnly, options, loader]);

    return <div ref={hostRef} className="odontogram-chart" style={{ display: "block" }} />;
  },
);

OdontogramChart.displayName = "OdontogramChart";
