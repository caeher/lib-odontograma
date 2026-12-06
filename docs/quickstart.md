# Quick start

These snippets install nothing from npm. The packages stay unpublished until the [1.0 criteria](release-1.0.md) are met. In this repository the examples depend on the workspace packages at `0.1.0`.

The chart is an odontogram only. The samples use synthetic marks on canonical tooth ids. They do not create patients, visits, or invoices. Colors and labels are [visual presets](api.md#visual-presets) passed as options.

Node.js `>= 18` and npm `>= 9` match the repository. TypeScript consumers need TypeScript `>= 5.0`. The examples below are built with the versions in each `package.json`.

| Example    | Workspace package               | Versions the example builds with                                                                        |
| ---------- | ------------------------------- | ------------------------------------------------------------------------------------------------------- |
| JavaScript | `odontogram-javascript-example` | Vite `6`, native ESM                                                                                    |
| TypeScript | `odontogram-vanilla-example`    | TypeScript `5.7`, Vite `6`                                                                              |
| React      | `odontogram-react-example`      | `react` and `react-dom` `19.3.1`, `@odontogram/react` `0.1.0`, `@vitejs/plugin-react` `4.7.0`, Vite `6` |
| Vue        | `odontogram-vue-example`        | `vue` `3.5.47`, `@vitejs/plugin-vue` `6.1.1`, Vite `6`                                                  |
| Angular    | `odontogram-angular-example`    | `@angular/core` `19.2.25`, TypeScript `>= 5.5` and `< 5.9`, `zone.js` `0.15`, `rxjs` `7.8`              |

React's row is the example; the adapter is `@odontogram/react`. Vue's row is the example; the adapter is `@odontogram/vue`. Angular's row is the example; the adapter is `@odontogram/angular`. Packaging rules are in [versioning](versioning.md). Mount and hydration rules are in [server rendering](guides/ssr.md), [the React guide](guides/react.md), [the Vue guide](guides/vue.md), and [the Angular guide](guides/angular.md).

## JavaScript

`examples/javascript` is the runnable copy.

```html
<div id="odontogram"></div>
```

```js
import { Odontogram } from "@odontogram/core";
import { svgPlugin } from "@odontogram/svg";
import "@odontogram/core/style.css";
import "@odontogram/svg/style.css";

const el = document.querySelector("#odontogram");
const chart = new Odontogram(el, {
  plugins: [svgPlugin],
  initialView: "permanent",
  notation: "fdi",
  height: 420,
  toothColor: "#f7f4ef",
  surfaceColor: "#e7e1d8",
  markColors: { caries: "#c62828" },
});

chart.render();
chart.addMark({
  id: "demo-caries",
  tooth: "16",
  surfaces: ["O"],
  type: "caries",
  status: "existing",
});
```

## TypeScript

`examples/vanilla` is the larger interactive copy. A minimal script:

```ts
import { Odontogram } from "@odontogram/core";
import { svgPlugin } from "@odontogram/svg";
import "@odontogram/core/style.css";
import "@odontogram/svg/style.css";

const el = document.querySelector<HTMLDivElement>("#odontogram");
if (!el) throw new Error("Missing #odontogram");

const chart = new Odontogram(el, {
  plugins: [svgPlugin],
  initialView: "permanent",
  notation: "fdi",
  height: 420,
});

chart.render();
chart.addMark({
  id: "demo-caries",
  tooth: "16",
  surfaces: ["O"],
  type: "caries",
  status: "existing",
});
```

## React

`examples/react` uses `@odontogram/react`. React `19.3.1` and `react-dom` `19.3.1` build with the repository TypeScript `5.7`, Vite `6`, and `@vitejs/plugin-react` `4.7.0`. The adapter renders an empty host during server rendering and hydration, creates the chart in `useEffect`, and destroys it in the effect cleanup. Peer ranges, the prop list, and hydration are in [the React guide](guides/react.md).

```tsx
import { useRef } from "react";
import { svgPlugin } from "@odontogram/svg";
import { OdontogramChart, type OdontogramChartHandle } from "@odontogram/react";

const plugins = [svgPlugin];

export function Chart() {
  const chart = useRef<OdontogramChartHandle>(null);

  return (
    <OdontogramChart
      ref={chart}
      plugins={plugins}
      defaultData={{
        marks: [
          { id: "demo-caries", tooth: "16", surfaces: ["O"], type: "caries", status: "existing" },
        ],
      }}
      readOnly={false}
      options={{ initialView: "permanent", height: 420 }}
    />
  );
}
```

Call `chart.current.api` for `addMark`, `getState`, and the rest of the core instance. The example toggles the theme and read-only mode, loads a second external snapshot, and adds a mark through `api`. Import `@odontogram/core/style.css` and `@odontogram/svg/style.css` from the component, as `examples/react/src/main.tsx` does.

## Vue

`examples/vue` uses `@odontogram/vue`. Vue `3.5.47` builds with the repository TypeScript `5.7` and Vite `6`. The adapter mounts the chart in `onMounted` and destroys it before unmount. Peer ranges, SSR import, and the prop list are in [the Vue guide](guides/vue.md).

```vue
<script setup lang="ts">
import { ref } from "vue";
import { svgPlugin } from "@odontogram/svg";
import { OdontogramChart, type OdontogramChartExpose } from "@odontogram/vue";

const plugins = [svgPlugin];
const chart = ref<OdontogramChartExpose | null>(null);
const data = ref({
  marks: [{ id: "demo-caries", tooth: "16", surfaces: ["O"], type: "caries", status: "existing" }],
});
const options = { initialView: "permanent" as const, height: 420 };
</script>

<template>
  <OdontogramChart
    ref="chart"
    v-model="data"
    :plugins="plugins"
    :read-only="false"
    :options="options"
  />
</template>
```

Call `chart.api` on the template ref for `addMark`, `getState`, and the rest of the core instance. The example toggles the theme and read-only mode, loads a second external snapshot, and adds a mark through `api`. Import `@odontogram/core/style.css` and `@odontogram/svg/style.css` from the component, as `examples/vue/src/App.vue` does.

## Angular

`examples/angular` uses `@odontogram/angular`. `@angular/core` `19.2.25` builds with the repository TypeScript `5.7` (`>= 5.5` and `< 5.9`). The adapter mounts the chart in the browser and destroys it with the component. Peer ranges, SSR import, and the input list are in [the Angular guide](guides/angular.md).

```ts
import { Component } from "@angular/core";
import { svgPlugin } from "@odontogram/svg";
import { OdontogramComponent } from "@odontogram/angular";

@Component({
  selector: "app-root",
  standalone: true,
  imports: [OdontogramComponent],
  template: `
    <odontogram-chart
      [plugins]="plugins"
      [data]="data"
      [readOnly]="false"
      [options]="options"
      (selectionChange)="onSelection($event)"
    />
  `,
})
export class AppComponent {
  readonly plugins = [svgPlugin];
  readonly options = { initialView: "permanent" as const, height: 420 };
  readonly data = {
    marks: [
      { id: "demo-caries", tooth: "16", surfaces: ["O"], type: "caries", status: "existing" },
    ],
  };

  onSelection(arg: { selection: { teeth: string[] } }): void {
    console.log(arg.selection.teeth.join(", "));
  }
}
```

Call `chart.api` on a `viewChild(OdontogramComponent)` for `addMark`, `getState`, and the rest of the core instance. The example toggles read-only, loads a second external snapshot, and adds a mark through `api`. Import `@odontogram/core/style.css` and `@odontogram/svg/style.css` from the global stylesheet (`src/styles.css`).

## Gallery

`examples/gallery` (`npm run dev -w odontogram-gallery`) is one chart with synthetic marks. It switches dentition, per-tooth and per-surface classes, symbol legend and bridge symbol, editing, read-only mode, English and Spanish interface text, and SVG, PNG, print, and JSON export. The visual preset control writes the color options documented above. It does not load a patient record.
