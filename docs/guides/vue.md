# Vue adapter

`@odontogram/vue` is an optional adapter. It hosts one `Odontogram` and bridges Vue props, events, and `v-model` to that instance. It does not add patients, visits, or a backend. Nothing here publishes `1.0.0` or uploads the package to npm.

The working example is `examples/vue` (`odontogram-vue-example`). It loads a synthetic mark, selects from the chart, toggles the theme and read-only mode, replaces the chart with an external snapshot, and adds a mark through `api`.

## Compatibility

| Peer               | Range    | What this repository builds with |
| ------------------ | -------- | -------------------------------- |
| `vue`              | `^3.5.0` | `3.5.47`                         |
| `@odontogram/core` | `0.1.0`  | `0.1.0`                          |

The example also uses TypeScript `5.7`, Vite `6`, and `@vitejs/plugin-vue` `6.1.1`. The adapter does not import Vite. `@vue/server-renderer` is not a peer; server rendering uses the component as a normal Vue component.

`@odontogram/svg` is not a dependency. Pass `svgPlugin` in the `plugins` prop so the same core instance can use another renderer later.

Install the peers from the application. Do not bundle `@odontogram/core` into the adapter. In this repository the example depends on the workspace packages at `0.1.0`:

```json
{
  "dependencies": {
    "vue": "3.5.47",
    "@odontogram/vue": "0.1.0",
    "@odontogram/core": "0.1.0",
    "@odontogram/svg": "0.1.0"
  }
}
```

Before `1.0.0`, core may break in a minor release. The adapter peer stays on the exact core version it was built with.

## Props, events, model, and the instance

```vue
<script setup lang="ts">
import { ref } from "vue";
import { svgPlugin } from "@odontogram/svg";
import {
  OdontogramChart,
  type OdontogramAdapterData,
  type OdontogramChartExpose,
} from "@odontogram/vue";

const plugins = [svgPlugin];
const chart = ref<OdontogramChartExpose | null>(null);
const data = ref<OdontogramAdapterData>({ marks: [] });
const readOnly = ref(false);
const options = { initialView: "permanent" as const, height: 420 };

function save(): string {
  return JSON.stringify(chart.value?.api?.exportDocument() ?? null);
}
</script>

<template>
  <OdontogramChart
    ref="chart"
    v-model="data"
    :plugins="plugins"
    :read-only="readOnly"
    :options="options"
    @selection-change="onSelection"
  />
</template>
```

| Prop                                                                                   | Update                                                                                                     |
| -------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `plugins`                                                                              | New instance when the list is not deeply equal. Core registers plugins only at construction.               |
| `options.initialView`, `mode`, `instanceId`, `toothResources`, `toothResourceFallback` | New instance.                                                                                              |
| `v-model` / `modelValue`                                                               | `setOption("data")` when the payload differs from the chart. A write-back of the current state is ignored. |
| `readOnly`                                                                             | `setOption("readOnly")`. Rendered edits stop. `api.addMark` and the other instance methods still run.      |
| `loader`                                                                               | `setOption("loader")`. The previous request is aborted.                                                    |
| other `options`                                                                        | `setOption` inside one `batchRendering` call. Unchanged keys are left alone.                               |

The prop watch lists `plugins`, `modelValue`, `readOnly`, `options`, and `loader`. It is not deep. Replacing `options` or `modelValue` publishes the change. Mutating `options.toothColor` on the same object does not. Keep `plugins` on a stable reference so a render does not rebuild the chart when the plugin objects themselves change identity.

Events are `selectionChange`, `marksChange`, `stateChange`, `toothClick`, `surfaceClick`, `dataLoadingChange`, `dataLoad`, and `dataLoadFail`. In templates they are `selection-change`, `marks-change`, and the same kebab-case form. They map to the core callbacks of the same names (`marksChange` maps to `marksSet`). `stateChange` also emits `update:modelValue` with the next state, which is what `v-model` writes. Events do not fire while a prop is being applied, so `v-model` of that state does not call `setOption("data")` again and does not loop.

`api` on the template ref is the core instance after `onMounted`, and `null` before that and after unmount. `defineExpose` publishes that instance, so `chart.api.addMark` and `chart.api.exportDocument` are the core methods.

## Server rendering and client mounting

Importing `@odontogram/vue`, `@odontogram/core`, or `@odontogram/svg` does not read `document` or `window`. Server rendering runs setup and the render function, which return an empty host. `onMounted` does not run on the server, so the chart is constructed only in the browser, after the host element exists. A server request must not share an instance with another request.

Pass a saved document as `v-model`. The client applies it after mount. Put `@odontogram/core/style.css` and `@odontogram/svg/style.css` in the client bundle, as `examples/vue/src/App.vue` does.

On unmount, the adapter clears the callbacks it registered, aborts an in-flight loader, and calls `destroy()`. A loader that settles after that does not emit `dataLoad` or `dataLoadFail`.

## Build

The package is compiled with `tsc`. `examples/vue` is the consumer that links that output. Build the workspace with `npm run build`. The example script is `npm run build -w odontogram-vue-example`.
