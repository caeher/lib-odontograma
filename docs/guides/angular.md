# Angular adapter

`@odontogram/angular` is an optional adapter. It hosts one `Odontogram` and bridges Angular inputs and outputs to that instance. It does not add patients, visits, or a backend. Nothing here publishes `1.0.0` or uploads the package to npm.

The working example is `examples/angular` (`odontogram-angular-example`). It loads a synthetic mark, selects from the chart, toggles read-only, replaces the chart with an external snapshot, and adds a mark through `api`.

## Compatibility

| Peer               | Range     | What this repository builds with |
| ------------------ | --------- | -------------------------------- |
| `@angular/core`    | `^19.2.0` | `19.2.25`                        |
| `@odontogram/core` | `0.1.0`   | `0.1.0`                          |

The example also uses TypeScript `>= 5.5` and `< 5.9` (the repository uses `5.7`), `zone.js` `0.15`, and `rxjs` `7.8`. Those follow Angular. The adapter does not import them.

`@odontogram/svg` is not a dependency. Pass `svgPlugin` in the `plugins` input so the same core instance can use another renderer later.

Install the peers from the application. Do not bundle `@odontogram/core` into the adapter. In this repository the example depends on the workspace packages at `0.1.0`:

```json
{
  "dependencies": {
    "@angular/core": "19.2.25",
    "@odontogram/angular": "0.1.0",
    "@odontogram/core": "0.1.0",
    "@odontogram/svg": "0.1.0"
  }
}
```

Before `1.0.0`, core may break in a minor release. The adapter peer stays on the exact core version it was built with.

## Inputs, outputs, and the instance

```ts
import { Component, viewChild } from "@angular/core";
import { svgPlugin } from "@odontogram/svg";
import { OdontogramComponent } from "@odontogram/angular";

@Component({
  selector: "app-chart",
  standalone: true,
  imports: [OdontogramComponent],
  template: `
    <odontogram-chart
      [plugins]="plugins"
      [data]="data"
      [readOnly]="readOnly"
      [options]="options"
      [loader]="loader"
      (selectionChange)="onSelection($event)"
      (marksChange)="onMarks($event)"
      (stateChange)="onState($event)"
    />
  `,
})
export class ChartHost {
  readonly plugins = [svgPlugin];
  readonly options = { initialView: "permanent" as const, height: 420 };
  data = { marks: [] as unknown[] };
  readOnly = false;
  loader = undefined;
  private readonly chart = viewChild(OdontogramComponent);

  save(): string {
    return JSON.stringify(this.chart()?.api?.exportDocument() ?? null);
  }
}
```

| Input                                                                                  | Update                                                                                                     |
| -------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `plugins`                                                                              | New instance. Core registers plugins only at construction.                                                 |
| `options.initialView`, `mode`, `instanceId`, `toothResources`, `toothResourceFallback` | New instance.                                                                                              |
| `data`                                                                                 | `setOption("data")` when the payload differs from the chart. A write-back of the current state is ignored. |
| `readOnly`                                                                             | `setOption("readOnly")`. Rendered edits stop. `api.addMark` and the other instance methods still run.      |
| `loader`                                                                               | `setOption("loader")`. The previous request is aborted.                                                    |
| other `options`                                                                        | `setOption` inside one `batchRendering` call. Unchanged keys are left alone.                               |

Outputs are `selectionChange`, `marksChange`, `stateChange`, `toothClick`, `surfaceClick`, `dataLoadingChange`, `dataLoad`, and `dataLoadFail`. They map to the core callbacks of the same names (`marksChange` maps to `marksSet`). They emit inside `NgZone`, then the adapter marks the view for check. They do not emit while an input is being applied, so `(stateChange)="data = $event.state"` does not loop.

`api` is the core instance after the browser mounts the host. It is `null` before that paint and after destroy. Keep `plugins` and option callbacks on a stable reference so change detection does not rebuild the chart.

## Server rendering and client mounting

Importing `@odontogram/angular`, `@odontogram/core`, or `@odontogram/svg` does not read `document` or `window`. The component renders an empty host during server rendering. The chart is constructed only when the platform id is `browser` and the host element exists. A server request must not share an instance with another request.

Pass a saved document in the `data` input. The client applies it after mount. Put `@odontogram/core/style.css` and `@odontogram/svg/style.css` in the client bundle, as `examples/angular/src/styles.css` does.

On destroy, the adapter clears the callbacks it registered, aborts an in-flight loader, and calls `destroy()`. A loader that settles after that does not emit `dataLoad` or `dataLoadFail`.

## Build

The package is compiled with the Angular compiler (`ngc`) in partial compilation mode. `examples/angular` is the consumer that links that output. Build the workspace with `npm run build`. The example script is `npm run build -w odontogram-angular-example`.
