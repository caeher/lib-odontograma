# Quick start

These snippets install nothing from npm. The packages stay unpublished until the [1.0 criteria](release-1.0.md) are met. In this repository the examples depend on the workspace packages at `0.1.0`.

The chart is an odontogram only. The samples use synthetic marks on canonical tooth ids. They do not create patients, visits, or invoices. Colors and labels are [visual presets](api.md#visual-presets) passed as options.

Node.js `>= 18` and npm `>= 9` match the repository. TypeScript consumers need TypeScript `>= 5.0`. The examples below are built with the versions in each `package.json`.

| Example    | Workspace package               | Versions the example builds with                                                           |
| ---------- | ------------------------------- | ------------------------------------------------------------------------------------------ |
| JavaScript | `odontogram-javascript-example` | Vite `6`, native ESM                                                                       |
| TypeScript | `odontogram-vanilla-example`    | TypeScript `5.7`, Vite `6`                                                                 |
| React      | `odontogram-react-example`      | `react` and `react-dom` `19.3.1`, `@vitejs/plugin-react` `4.7.0`, Vite `6`                 |
| Vue        | `odontogram-vue-example`        | `vue` `3.5.47`, `@vitejs/plugin-vue` `6.1.1`, Vite `6`                                     |
| Angular    | `odontogram-angular-example`    | `@angular/core` `19.2.25`, TypeScript `>= 5.5` and `< 5.9`, `zone.js` `0.15`, `rxjs` `7.8` |

React, Vue, and Angular packages in this table are examples, not `@odontogram/react` or `@odontogram/vue` adapters. Adapter packaging rules are in [versioning](versioning.md). Mount and destroy rules are in [server rendering](guides/ssr.md).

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

`examples/react`. Create the instance in `useEffect` and destroy it in the cleanup. React `19.3` and the Vite `6` plugin `4.7` are the versions this example builds with.

```tsx
import { useEffect, useRef } from "react";
import { Odontogram } from "@odontogram/core";
import { svgPlugin } from "@odontogram/svg";
import "@odontogram/core/style.css";
import "@odontogram/svg/style.css";

export function OdontogramChart() {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = host.current;
    if (!element) return undefined;
    const chart = new Odontogram(element, {
      plugins: [svgPlugin],
      initialView: "permanent",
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
    return () => chart.destroy();
  }, []);

  return <div ref={host} />;
}
```

## Vue

`examples/vue`. Vue `3.5` and `@vitejs/plugin-vue` `6` are the versions this example builds with.

```vue
<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import { Odontogram } from "@odontogram/core";
import { svgPlugin } from "@odontogram/svg";
import "@odontogram/core/style.css";
import "@odontogram/svg/style.css";

const host = ref<HTMLElement | null>(null);
let chart: Odontogram | null = null;

onMounted(() => {
  if (!host.value) return;
  chart = new Odontogram(host.value, {
    plugins: [svgPlugin],
    initialView: "permanent",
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
});

onBeforeUnmount(() => {
  chart?.destroy();
  chart = null;
});
</script>

<template>
  <div ref="host"></div>
</template>
```

## Angular

`examples/angular`. `@angular/core` `19.2.25` builds with the repository TypeScript `5.7` (`>= 5.5` and `< 5.9`). `afterNextRender` runs in the browser.

```ts
import {
  afterNextRender,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  viewChild,
} from "@angular/core";
import { Odontogram } from "@odontogram/core";
import { svgPlugin } from "@odontogram/svg";

@Component({
  selector: "odontogram-chart",
  standalone: true,
  template: "<div #host></div>",
})
export class OdontogramChart {
  private readonly host = viewChild.required<ElementRef<HTMLElement>>("host");
  private readonly destroyRef = inject(DestroyRef);

  constructor() {
    afterNextRender(() => {
      const chart = new Odontogram(this.host().nativeElement, {
        plugins: [svgPlugin],
        initialView: "permanent",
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
      this.destroyRef.onDestroy(() => chart.destroy());
    });
  }
}
```

Import `@odontogram/core/style.css` and `@odontogram/svg/style.css` from the global stylesheet. The Angular example does that in `src/styles.css`.

## Gallery

`examples/gallery` (`npm run dev -w odontogram-gallery`) is one chart with synthetic marks. It switches dentition, per-tooth and per-surface classes, symbol legend and bridge symbol, editing, read-only mode, English and Spanish interface text, and SVG, PNG, print, and JSON export. The visual preset control writes the color options documented above. It does not load a patient record.
