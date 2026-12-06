# React adapter

`@odontogram/react` is an optional adapter. It hosts one `Odontogram` and bridges React props, callbacks, and a ref to that instance. It does not add patients, visits, or a backend. Nothing here publishes `1.0.0` or uploads the package to npm.

The working example is `examples/react` (`odontogram-react-example`). It loads a synthetic mark, selects from the chart, toggles the theme and read-only mode, replaces the chart with an external snapshot, and adds a mark through `api`. The chart plugin is `svgPlugin`.

## Compatibility

| Peer               | Range     | What this repository builds with |
| ------------------ | --------- | -------------------------------- |
| `react`            | `^19.3.0` | `19.3.1`                         |
| `react-dom`        | `^19.3.0` | `19.3.1`                         |
| `@odontogram/core` | `0.1.0`   | `0.1.0`                          |

The example also uses TypeScript `5.7`, Vite `6`, and `@vitejs/plugin-react` `4.7.0`. The adapter does not import Vite. `react-dom` is a peer because the host renders the empty div and, for server rendering, calls `renderToString` or `hydrateRoot`.

`@odontogram/svg` is not a dependency. Pass `svgPlugin` in the `plugins` prop so the same core instance can use another renderer later.

Install the peers from the application. Do not bundle `@odontogram/core` into the adapter. In this repository the example depends on the workspace packages at `0.1.0`:

```json
{
  "dependencies": {
    "react": "19.3.1",
    "react-dom": "19.3.1",
    "@odontogram/react": "0.1.0",
    "@odontogram/core": "0.1.0",
    "@odontogram/svg": "0.1.0"
  }
}
```

Before `1.0.0`, core may break in a minor release. The adapter peer stays on the exact core version it was built with.

The package starts with the `"use client"` directive. A React Server Component file can import it, and the bundler keeps the chart on the client boundary. The server still pre-renders the empty host.

## Props, callbacks, and the instance

```tsx
import { useRef, useState } from "react";
import { svgPlugin } from "@odontogram/svg";
import {
  OdontogramChart,
  type OdontogramAdapterData,
  type OdontogramChartHandle,
} from "@odontogram/react";

const plugins = [svgPlugin];

export function Chart() {
  const chart = useRef<OdontogramChartHandle>(null);
  const [data, setData] = useState<OdontogramAdapterData>({ marks: [] });

  return (
    <OdontogramChart
      ref={chart}
      plugins={plugins}
      data={data}
      onDataChange={setData}
      readOnly={false}
      options={{ initialView: "permanent", height: 420 }}
      onSelectionChange={(arg) => {
        console.log(arg.selection.teeth.join(", "));
      }}
    />
  );
}
```

| Prop                                                                                   | Update                                                                                                     |
| -------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `plugins`                                                                              | New instance when the list is not deeply equal. Core registers plugins only at construction.               |
| `options.initialView`, `mode`, `instanceId`, `toothResources`, `toothResourceFallback` | New instance.                                                                                              |
| `data`                                                                                 | Controlled snapshot. `setOption("data")` when the payload differs from the chart. A write-back is ignored. |
| `defaultData`                                                                          | Uncontrolled initial snapshot, used only while `data` is omitted and only when the instance is created.    |
| `readOnly`                                                                             | `setOption("readOnly")`. Rendered edits stop. `api.addMark` and the other instance methods still run.      |
| `loader`                                                                               | `setOption("loader")`. The previous request is aborted.                                                    |
| other `options`                                                                        | `setOption` inside one `batchRendering` call. Unchanged keys are left alone.                               |

`data={undefined}` means the chart keeps its own data. It is not an empty controlled value. Pass an object, including `{ marks: [] }`, to control the chart. Passing both `data` and `defaultData` uses `data`.

The effect that copies props compares `plugins`, `data`, `readOnly`, `options`, and `loader` by reference. Replacing `options` or `data` publishes the change. Mutating `options.toothColor` on the same object does not. Keep `plugins` on a stable reference so a render does not rebuild the chart when the plugin objects themselves change identity.

Callbacks are `onDataChange`, `onSelectionChange`, `onMarksChange`, `onStateChange`, `onToothClick`, `onSurfaceClick`, `onDataLoadingChange`, `onDataLoad`, and `onDataLoadFail`. They map to the core callbacks of the same names (`onMarksChange` maps to `marksSet`, `onDataChange` receives the next state). `onStateChange` and `onDataChange` fire for the same state update. They do not fire while a prop is being applied, so `onDataChange={setData}` with `data={data}` does not call `setOption("data")` again and does not loop.

`ref.current.api` is the core instance after the client effect, and `null` before that. Unmount clears `ref.current`. `addMark`, `getState`, and `exportDocument` are the core methods.

## Server rendering and hydration

Importing `@odontogram/react`, `@odontogram/core`, or `@odontogram/svg` does not read `document` or `window`. The component render returns an empty `<div class="odontogram-chart">`. `useEffect` does not run on the server, so the chart is not constructed during that render. A server request must not share an instance with another request.

Hydration compares that empty host and matches it. The SVG is not part of the server HTML and is not part of the hydrated markup. After hydration, the effect creates one `Odontogram`, calls `render()`, and the plugin paints into the host. Pass a saved document as `data` or `defaultData`. The client applies it in that effect. Put `@odontogram/core/style.css` and `@odontogram/svg/style.css` in the client bundle, as `examples/react/src/main.tsx` does.

Strict Mode runs the effect, runs its cleanup, and runs the effect again on the same component instance. Each run owns a new session. The cleanup drops the callbacks it registered, aborts an in-flight loader, and calls `destroy()` before the next run, so the page keeps one host and one set of handlers.

On unmount, the same cleanup runs. A loader that settles after that does not emit `onDataLoad` or `onDataLoadFail`. Calling a method on the instance captured before unmount does not notify the component that left.

## Build

The package is compiled with `tsc`. `examples/react` is the consumer that links that output. Build the workspace with `npm run build`. The example script is `npm run build -w odontogram-react-example`.
