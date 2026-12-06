<script setup lang="ts">
import { computed, ref } from "vue";
import type { SelectionState, StateChangeArg } from "@odontogram/core";
import { svgPlugin } from "@odontogram/svg";
import {
  OdontogramChart,
  type OdontogramAdapterData,
  type OdontogramChartExpose,
  type OdontogramComponentOptions,
} from "@odontogram/vue";
import "@odontogram/core/style.css";
import "@odontogram/svg/style.css";

const plugins = [svgPlugin];
const chart = ref<OdontogramChartExpose | null>(null);

const palettes = [
  { name: "Warm", toothColor: "#f7f4ef", surfaceColor: "#e7e1d8" },
  { name: "Sage", toothColor: "#e7f0e4", surfaceColor: "#d5e3d1" },
] as const;

const themeIndex = ref(0);
const options = computed<OdontogramComponentOptions>(() => {
  const palette = palettes[themeIndex.value] ?? palettes[0];
  return {
    initialView: "permanent",
    height: 420,
    toothColor: palette.toothColor,
    surfaceColor: palette.surfaceColor,
    markColors: { caries: "#c62828", restoration: "#1565c0" },
  };
});

const initialData = {
  marks: [
    {
      id: "demo-caries",
      tooth: "16",
      surfaces: ["O"],
      type: "caries",
      status: "existing",
    },
  ],
} satisfies OdontogramAdapterData;

const externalData = {
  view: "permanent" as const,
  marks: [
    {
      id: "external-restoration",
      tooth: "11",
      surfaces: ["M"],
      type: "restoration",
      status: "existing",
    },
  ],
  selection: { teeth: ["11"], surfaces: [] },
  teeth: {},
} satisfies OdontogramAdapterData;

const data = ref<OdontogramAdapterData>(initialData);
const readOnly = ref(false);
const selectionLabel = ref("none");
const marksLabel = ref("demo-caries");

function formatSelection(selection: SelectionState): string {
  const teeth = selection.teeth.join(", ");
  const surfaces = selection.surfaces.map((item) => `${item.tooth}/${item.surface}`).join(", ");
  if (teeth && surfaces) return `${teeth}; ${surfaces}`;
  return teeth || surfaces || "none";
}

function formatMarks(ids: readonly string[]): string {
  return ids.length > 0 ? ids.join(", ") : "none";
}

function toggleTheme(): void {
  themeIndex.value = themeIndex.value === 0 ? 1 : 0;
}

function loadExternal(): void {
  data.value = externalData;
  selectionLabel.value = formatSelection(externalData.selection ?? { teeth: [], surfaces: [] });
  marksLabel.value = formatMarks((externalData.marks ?? []).map((mark) => String(mark.id)));
}

function addMark(): void {
  chart.value?.api?.addMark({
    id: "api-watch",
    tooth: "26",
    surfaces: ["O"],
    type: "caries",
    status: "existing",
  });
}

function onState(arg: StateChangeArg): void {
  selectionLabel.value = formatSelection(arg.state.selection);
  marksLabel.value = formatMarks(arg.state.marks.map((mark) => mark.id));
}
</script>

<template>
  <main>
    <h1>Vue example</h1>
    <p>
      Synthetic permanent chart through the Vue adapter. Selection, marks, theme, read-only mode,
      and an external snapshot stay on one instance. Vue 3.5 and Vite 6. No patient record is
      stored.
    </p>
    <div class="toolbar">
      <button type="button" @click="readOnly = !readOnly">
        {{ readOnly ? "Make editable" : "Make read-only" }}
      </button>
      <button type="button" @click="toggleTheme">Theme {{ palettes[themeIndex]?.name }}</button>
      <button type="button" @click="loadExternal">Load external chart</button>
      <button type="button" @click="addMark">Add mark</button>
    </div>
    <p class="status">
      <span
        >Selection <strong>{{ selectionLabel }}</strong></span
      >
      <span
        >Marks <strong>{{ marksLabel }}</strong></span
      >
      <span>{{ readOnly ? "Read-only" : "Editable" }}</span>
    </p>
    <OdontogramChart
      ref="chart"
      v-model="data"
      :plugins="plugins"
      :read-only="readOnly"
      :options="options"
      @state-change="onState"
    />
  </main>
</template>

<style>
body {
  font-family: system-ui, sans-serif;
  margin: 2rem;
  color: #1c2430;
  background: #f4f1ea;
}

h1 {
  font-size: 1.5rem;
}

p {
  max-width: 40rem;
}

.toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin: 1rem 0;
}

button {
  font: inherit;
  color: inherit;
  background: #fff;
  border: 1px solid #d9d0c3;
  border-radius: 999px;
  padding: 0.45rem 0.9rem;
  cursor: pointer;
}

button:hover {
  border-color: #1c2430;
}

button:focus-visible {
  outline: 2px solid #1c2430;
  outline-offset: 2px;
}

.status {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem 1.5rem;
  color: #5c564c;
}

.odontogram-chart {
  background: #fff;
  border: 1px solid #e4ddd2;
  border-radius: 12px;
  padding: 1rem;
}
</style>
