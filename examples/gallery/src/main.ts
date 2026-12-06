import { Odontogram } from "@odontogram/core";
import type { OdontogramOptions } from "@odontogram/core";
import { svgPlugin } from "@odontogram/svg";
import { customBridgePlugin } from "../../plugins/custom-bridge-plugin";
import "@odontogram/core/style.css";
import "@odontogram/svg/style.css";
import "./style.css";

const SCENARIOS = [
  "dentitions",
  "styles",
  "symbols",
  "editing",
  "readonly",
  "locale",
  "export",
] as const;

type ScenarioId = (typeof SCENARIOS)[number];

interface VisualPreset {
  id: "clinical" | "contrast" | "blueprint";
  label: string;
  toothColor: string;
  surfaceColor: string;
  selectionColor: string;
  markColors: Record<string, string>;
  statusColors: Record<string, string>;
}

const PRESETS: readonly VisualPreset[] = [
  {
    id: "clinical",
    label: "Clinical",
    toothColor: "#f7f4ef",
    surfaceColor: "#e7e1d8",
    selectionColor: "#90caf9",
    markColors: { caries: "#c62828", restoration: "#1565c0", bridge: "#6d4c41" },
    statusColors: { existing: "#c62828", completed: "#2e7d32", planned: "#ef6c00" },
  },
  {
    id: "contrast",
    label: "High contrast",
    toothColor: "#ffffff",
    surfaceColor: "#f5f5f5",
    selectionColor: "#ffeb3b",
    markColors: { caries: "#000000", restoration: "#0d47a1", bridge: "#4e342e" },
    statusColors: { existing: "#000000", completed: "#1b5e20", planned: "#e65100" },
  },
  {
    id: "blueprint",
    label: "Blueprint",
    toothColor: "#e3f2fd",
    surfaceColor: "#bbdefb",
    selectionColor: "#fff59d",
    markColors: { caries: "#b71c1c", restoration: "#01579b", bridge: "#4a148c" },
    statusColors: { existing: "#b71c1c", completed: "#1b5e20", planned: "#e65100" },
  },
];

const DENTITIONS = ["permanent", "deciduous", "mixed"] as const;
type DentitionView = (typeof DENTITIONS)[number];

function requiredElement<T extends Element>(selector: string): T {
  const element = document.querySelector<T>(selector);
  if (!element) {
    throw new Error(`Missing ${selector}`);
  }
  return element;
}

const chartHost = requiredElement<HTMLElement>("#chart");
const nav = requiredElement<HTMLElement>("#scenario-nav");
const title = requiredElement<HTMLElement>("#scenario-title");
const text = requiredElement<HTMLElement>("#scenario-text");
const controls = requiredElement<HTMLElement>("#scenario-controls");
const status = requiredElement<HTMLElement>("#status");
const presetSelect = requiredElement<HTMLSelectElement>("#preset");
const pngPreview = requiredElement<HTMLImageElement>("#png-preview");
const exportOutput = requiredElement<HTMLElement>("#export-output");

let scenario: ScenarioId = "dentitions";
let dentition: DentitionView = "permanent";
let localeTag = "es";

const chart = new Odontogram(chartHost, {
  plugins: [svgPlugin, customBridgePlugin],
  initialView: "permanent",
  notation: "fdi",
  locale: "en",
  height: 460,
  width: "100%",
  selectable: true,
  toolbar: false,
  legend: false,
  markCatalog: [
    { type: "caries", status: "existing", label: "Caries", symbol: "×", color: "#c62828" },
    {
      type: "restoration",
      status: "completed",
      label: "Restoration",
      symbol: "●",
      color: "#1565c0",
    },
    { type: "bridge", status: "planned", label: "Bridge", symbol: "⌒", color: "#6d4c41" },
  ],
  toothClassNames: ({ tooth }) =>
    Number(tooth.charAt(1)) >= 4 ? "gallery-tooth-posterior" : "gallery-tooth-anterior",
  surfaceClassNames: ({ surface }) => `gallery-surface-${surface.toLowerCase()}`,
  surfaceClick: ({ tooth, surface }) => {
    status.textContent = `Surface ${tooth}/${surface}`;
    if (scenario !== "editing" || chart.getOption("readOnly")) return;
    window.setTimeout(() => {
      if (chart.getOption("readOnly")) return;
      chart.selectSurface(tooth, surface);
      chart.executeCommand({
        type: "apply-mark",
        mark: { type: "caries", status: "existing" },
      });
    }, 0);
  },
});

chart.render();
chart.addMarks([
  {
    id: "demo-caries-16",
    tooth: "16",
    surfaces: ["O"],
    type: "caries",
    status: "existing",
  },
  {
    id: "demo-restoration-26",
    tooth: "26",
    surfaces: ["O"],
    type: "restoration",
    status: "completed",
  },
  {
    id: "demo-bridge-14-16",
    type: "bridge",
    status: "planned",
    text: "Synthetic three-unit span",
    target: {
      kind: "teeth",
      teeth: ["14", "15", "16"],
      targets: [
        { tooth: "14", role: "support", anchor: "anchor-distal" },
        { tooth: "15", role: "pontic", anchor: "anchor-center" },
        { tooth: "16", role: "support", anchor: "anchor-mesial" },
      ],
    },
  },
]);

function scenarioLabel(id: ScenarioId): string {
  switch (id) {
    case "dentitions":
      return "Dentitions";
    case "styles":
      return "Tooth and surface styles";
    case "symbols":
      return "Symbols";
    case "editing":
      return "Editing";
    case "readonly":
      return "Read-only";
    case "locale":
      return "Localization";
    case "export":
      return "Export";
    default: {
      const exhaustive: never = id;
      return exhaustive;
    }
  }
}

function scenarioDescription(id: ScenarioId): string {
  switch (id) {
    case "dentitions":
      return "Permanent, deciduous, and mixed views keep the same marks. Mixed view sets tooth 15 to unerupted while 55 stays present. Hidden teeth stay in the model.";
    case "styles":
      return "Posterior and anterior teeth, and each clinical surface, receive their own class. The visual preset still supplies the base colors.";
    case "symbols":
      return "The legend lists catalog symbols. The bridge mark uses the sample plugin symbol across teeth 14, 15, and 16.";
    case "editing":
      return "Click a surface to select it and record a synthetic caries mark. Undo and clear affect only this chart.";
    case "readonly":
      return "Read-only charts still report clicks and keep their data. Pointer selection and the integrated mutation controls do not change the chart.";
    case "locale":
      return "Interface text follows the locale. Marks, tooth ids, and the visual preset stay as they are. The chart itself remains left to right.";
    case "export":
      return "SVG, PNG, print, and JSON use the current view. JSON includes the visual preset and omits any patient identity because none is stored.";
    default: {
      const exhaustive: never = id;
      return exhaustive;
    }
  }
}

function toolbarFor(id: ScenarioId): OdontogramOptions["toolbar"] {
  switch (id) {
    case "symbols":
    case "editing":
    case "locale":
    case "readonly":
      return { position: "top" };
    case "dentitions":
    case "styles":
    case "export":
      return false;
    default: {
      const exhaustive: never = id;
      return exhaustive;
    }
  }
}

function applyPreset(preset: VisualPreset): void {
  chart.batchRendering(() => {
    chart.setOption("toothColor", preset.toothColor);
    chart.setOption("surfaceColor", preset.surfaceColor);
    chart.setOption("selectionColor", preset.selectionColor);
    chart.setOption("markColors", preset.markColors);
    chart.setOption("statusColors", preset.statusColors);
  });
}

function selectedPreset(): VisualPreset {
  const found = PRESETS.find((preset) => preset.id === presetSelect.value);
  return found ?? PRESETS[0];
}

function button(label: string, onClick: () => void): HTMLButtonElement {
  const element = document.createElement("button");
  element.type = "button";
  element.textContent = label;
  element.addEventListener("click", onClick);
  return element;
}

function hideExportPreview(): void {
  pngPreview.hidden = true;
  pngPreview.removeAttribute("src");
  exportOutput.hidden = true;
  exportOutput.textContent = "";
}

function showDentitionControls(): void {
  controls.replaceChildren();
  for (const view of DENTITIONS) {
    const element = button(dentitionLabel(view), () => {
      dentition = view;
      chart.changeView(view);
      if (view === "mixed") {
        chart.setTeethState({ "55": "present", "15": "unerupted" });
      }
      status.textContent = `View: ${dentitionLabel(view)}. Marks on the chart: ${chart.getMarks().length}.`;
      showDentitionControls();
    });
    element.setAttribute("aria-pressed", String(dentition === view));
    controls.append(element);
  }
}

function dentitionLabel(view: DentitionView): string {
  switch (view) {
    case "permanent":
      return "Permanent";
    case "deciduous":
      return "Deciduous";
    case "mixed":
      return "Mixed";
    default: {
      const exhaustive: never = view;
      return exhaustive;
    }
  }
}

function showLocaleControls(): void {
  const select = document.createElement("select");
  select.setAttribute("aria-label", "Interface language");
  for (const tag of ["en", "es"] as const) {
    const option = document.createElement("option");
    option.value = tag;
    option.textContent = tag === "en" ? "English" : "Español";
    option.selected = localeTag === tag;
    select.append(option);
  }
  select.addEventListener("change", () => {
    localeTag = select.value === "es" ? "es" : "en";
    chart.setOption("locale", localeTag);
    status.textContent = `Locale ${localeTag}. Marks remain ${chart.getMarks().length}.`;
  });
  controls.append(select);
}

function showEditingControls(): void {
  controls.append(
    button("Undo", () => {
      chart.undo();
      status.textContent = `Marks: ${chart.getMarks().length}.`;
    }),
    button("Clear marks", () => {
      chart.clearMarks();
      status.textContent = "Marks cleared. The teeth remain.";
    }),
  );
}

async function exportPng(): Promise<void> {
  const result = await chart.exportPng({
    scale: 2,
    format: "data-url",
    background: "#ffffff",
    title: "Synthetic odontogram",
    legend: true,
  });
  const src = typeof result === "string" ? result : URL.createObjectURL(result);
  pngPreview.src = src;
  pngPreview.alt = "PNG export of the synthetic odontogram";
  pngPreview.hidden = false;
  exportOutput.hidden = true;
  status.textContent = "PNG export of the current view.";
}

function showExportControls(): void {
  controls.append(
    button("Download SVG", () => {
      const markup = chart.exportSvg({
        scope: "current",
        theme: "light",
        background: "#ffffff",
        title: "Synthetic odontogram",
        legend: true,
      });
      exportOutput.hidden = false;
      exportOutput.textContent = markup.slice(0, 1500);
      pngPreview.hidden = true;
      const file = new Blob([markup], { type: "image/svg+xml" });
      const url = URL.createObjectURL(file);
      const link = document.createElement("a");
      link.href = url;
      link.download = "synthetic-odontogram.svg";
      link.click();
      URL.revokeObjectURL(url);
      status.textContent = "SVG download started. A short prefix is shown below.";
    }),
    button("Export PNG", () => {
      void exportPng().catch((error: unknown) => {
        status.textContent = error instanceof Error ? error.message : "PNG export failed";
      });
    }),
    button("Print", () => {
      chart.print({
        scope: "current",
        title: "Synthetic odontogram",
        legend: true,
      });
    }),
    button("Show JSON", () => {
      const payload = chart.exportDocument({ includeVisualSettings: true });
      exportOutput.hidden = false;
      exportOutput.textContent = JSON.stringify(payload, null, 2);
      pngPreview.hidden = true;
      status.textContent = "Document JSON with the visual preset. Selection is omitted.";
    }),
  );
}

function renderControls(id: ScenarioId): void {
  controls.replaceChildren();
  hideExportPreview();
  switch (id) {
    case "dentitions":
      showDentitionControls();
      return;
    case "styles":
    case "symbols":
    case "readonly":
      return;
    case "editing":
      showEditingControls();
      return;
    case "locale":
      showLocaleControls();
      return;
    case "export":
      showExportControls();
      return;
    default: {
      const exhaustive: never = id;
      throw new Error(exhaustive);
    }
  }
}

function applyScenario(id: ScenarioId): void {
  scenario = id;
  chartHost.dataset.scenario = id;
  chart.batchRendering(() => {
    chart.setOption("readOnly", id === "readonly");
    chart.setOption("locale", id === "locale" ? localeTag : "en");
    chart.setOption("toolbar", toolbarFor(id));
    chart.setOption("legend", id === "symbols" || id === "export" ? { label: "Symbols" } : false);
    if (id === "dentitions") chart.changeView(dentition);
  });
  title.textContent = scenarioLabel(id);
  text.textContent = scenarioDescription(id);
  status.textContent = "";
  renderControls(id);
  for (const item of nav.querySelectorAll<HTMLButtonElement>("button")) {
    const current = item.dataset.scenario === id;
    if (current) item.setAttribute("aria-current", "true");
    else item.removeAttribute("aria-current");
  }
}

for (const preset of PRESETS) {
  const option = document.createElement("option");
  option.value = preset.id;
  option.textContent = preset.label;
  presetSelect.append(option);
}
presetSelect.addEventListener("change", () => {
  applyPreset(selectedPreset());
  status.textContent = `Visual preset: ${selectedPreset().label}.`;
});

for (const id of SCENARIOS) {
  const item = button(scenarioLabel(id), () => applyScenario(id));
  item.dataset.scenario = id;
  nav.append(item);
}

const initialPreset = PRESETS[0];
if (!initialPreset) {
  throw new Error("Gallery presets are empty");
}
applyPreset(initialPreset);
applyScenario("dentitions");
