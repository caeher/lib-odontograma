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
});

onBeforeUnmount(() => {
  chart?.destroy();
  chart = null;
});
</script>

<template>
  <main>
    <h1>Vue example</h1>
    <p>
      Synthetic permanent chart, created in onMounted and destroyed before unmount. Vue 3.5 and Vite
      6. No patient record is stored.
    </p>
    <div ref="host"></div>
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

main > div {
  background: #fff;
  border: 1px solid #e4ddd2;
  border-radius: 12px;
  padding: 1rem;
}
</style>
