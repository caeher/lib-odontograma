# Persistence through callbacks

The host owns storage. The library emits state changes and can turn the current chart into a JSON document. It does not open a database, accept a URL, or store patient identity. Persist the odontogram document only.

`exportDocument()` omits DOM nodes, functions, and selection unless `includeSelection` is set. Pass `includeVisualSettings: true` to keep the color, notation, locale, and zoom fields described in [visual presets](../api.md#visual-presets). The JSON schema is `@odontogram/core/schema/odontogram-document.schema.json`.

Callbacks may read the chart. They must not call `addMark`, `setState`, or `importDocument` before they return. A thrown notification does not roll back the commit. Write to storage after the callback, or from `stateDidChange` without calling back into a mutation.

```ts
import { Odontogram, type OdontogramDocument } from "@odontogram/core";
import { svgPlugin } from "@odontogram/svg";

const charts = new Map<string, OdontogramDocument>();
const chartId = "synthetic-chart";

const chart = new Odontogram(container, {
  plugins: [svgPlugin],
  initialView: "permanent",
  stateDidChange: ({ source }) => {
    if (source === "import" || source === "external") return;
    const document = chart.exportDocument({ includeVisualSettings: true });
    charts.set(chartId, document);
    chart.markClean();
  },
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

`markClean()` sets the baseline used by `isDirty()` and `hasPendingEdits()`. Call it after the host has accepted the snapshot. `refetch()` refuses to replace a dirty chart unless `force` is set.

To load on the next visit, pass the stored document as `initialData`, or call `importDocument` once the instance exists. `importDocument` validates before it replaces state. It also rejects prototype keys (`__proto__`, `constructor`, `prototype`), circular values, and documents past `IMPORT_LIMITS` from `@odontogram/core`. A rejection leaves the previous revision untouched and does not echo the document in the error.

```ts
const saved = charts.get(chartId);
if (saved) {
  chart.importDocument(saved, { applyVisualSettings: true });
}
```

In controlled mode the host is the source of truth. UI clicks only fire `toothClick` and `surfaceClick`. Apply the next snapshot with `setState(next, { source: "external", revision })` from the host's store, not from inside the click callback. Use one `setState` for a compound update. The same `exportDocument` payload is the stored shape.

The sample above uses a process-local `Map` and a fixed chart id. Replace the `Map` with the host's own store. Do not add patient, appointment, or billing fields to the document in order to make the odontogram persist them; keep those in the host and store the chart document beside them.
