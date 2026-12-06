import { useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import type { SelectionState, StateChangeArg } from "@odontogram/core";
import { svgPlugin } from "@odontogram/svg";
import {
  OdontogramChart,
  type OdontogramAdapterData,
  type OdontogramChartHandle,
  type OdontogramComponentOptions,
} from "@odontogram/react";
import "@odontogram/core/style.css";
import "@odontogram/svg/style.css";
import "./style.css";

const plugins = [svgPlugin];

const palettes = [
  { name: "Warm", toothColor: "#f7f4ef", surfaceColor: "#e7e1d8" },
  { name: "Sage", toothColor: "#e7f0e4", surfaceColor: "#d5e3d1" },
] as const;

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

function formatSelection(selection: SelectionState): string {
  const teeth = selection.teeth.join(", ");
  const surfaces = selection.surfaces.map((item) => `${item.tooth}/${item.surface}`).join(", ");
  if (teeth && surfaces) return `${teeth}; ${surfaces}`;
  return teeth || surfaces || "none";
}

function formatMarks(ids: readonly string[]): string {
  return ids.length > 0 ? ids.join(", ") : "none";
}

function OdontogramExample() {
  const chart = useRef<OdontogramChartHandle>(null);
  const [themeIndex, setThemeIndex] = useState(0);
  const [data, setData] = useState<OdontogramAdapterData>(initialData);
  const [readOnly, setReadOnly] = useState(false);
  const [selectionLabel, setSelectionLabel] = useState("none");
  const [marksLabel, setMarksLabel] = useState("demo-caries");
  const palette = palettes[themeIndex] ?? palettes[0];

  const options = useMemo<OdontogramComponentOptions>(
    () => ({
      initialView: "permanent",
      height: 420,
      toothColor: palette.toothColor,
      surfaceColor: palette.surfaceColor,
      markColors: { caries: "#c62828", restoration: "#1565c0" },
    }),
    [palette],
  );

  function toggleTheme(): void {
    setThemeIndex((current) => (current === 0 ? 1 : 0));
  }

  function loadExternal(): void {
    setData(externalData);
    setSelectionLabel(formatSelection(externalData.selection ?? { teeth: [], surfaces: [] }));
    setMarksLabel(formatMarks((externalData.marks ?? []).map((mark) => String(mark.id))));
  }

  function addMark(): void {
    chart.current?.api?.addMark({
      id: "api-watch",
      tooth: "26",
      surfaces: ["O"],
      type: "caries",
      status: "existing",
    });
  }

  function onState(arg: StateChangeArg): void {
    setSelectionLabel(formatSelection(arg.state.selection));
    setMarksLabel(formatMarks(arg.state.marks.map((mark) => mark.id)));
  }

  return (
    <main>
      <h1>React example</h1>
      <p>
        Synthetic permanent chart through the React adapter. Selection, marks, theme, read-only
        mode, and an external snapshot stay on one instance. React 19.3 and Vite 6. No patient
        record is stored.
      </p>
      <div className="toolbar">
        <button type="button" onClick={() => setReadOnly((current) => !current)}>
          {readOnly ? "Make editable" : "Make read-only"}
        </button>
        <button type="button" onClick={toggleTheme}>
          Theme {palette.name}
        </button>
        <button type="button" onClick={loadExternal}>
          Load external chart
        </button>
        <button type="button" onClick={addMark}>
          Add mark
        </button>
      </div>
      <p className="status">
        <span>
          Selection <strong>{selectionLabel}</strong>
        </span>
        <span>
          Marks <strong>{marksLabel}</strong>
        </span>
        <span>{readOnly ? "Read-only" : "Editable"}</span>
      </p>
      <OdontogramChart
        ref={chart}
        plugins={plugins}
        data={data}
        onDataChange={setData}
        onStateChange={onState}
        readOnly={readOnly}
        options={options}
      />
    </main>
  );
}

const root = document.querySelector("#root");
if (!root) {
  throw new Error("Missing #root");
}

createRoot(root).render(<OdontogramExample />);
