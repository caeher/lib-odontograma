import { Component, signal, viewChild } from "@angular/core";
import type { SelectionState, StateChangeArg } from "@odontogram/core";
import { svgPlugin } from "@odontogram/svg";
import {
  OdontogramComponent,
  type OdontogramAdapterData,
  type OdontogramComponentOptions,
} from "@odontogram/angular";

const plugins = [svgPlugin];

const options: OdontogramComponentOptions = {
  initialView: "permanent",
  height: 420,
  toothColor: "#f7f4ef",
  surfaceColor: "#e7e1d8",
  markColors: { caries: "#c62828", restoration: "#1565c0" },
};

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

@Component({
  selector: "app-root",
  standalone: true,
  imports: [OdontogramComponent],
  template: `
    <main>
      <h1>Angular example</h1>
      <p>
        Synthetic permanent chart through the Angular adapter. Selection, marks, read-only mode, and
        an external snapshot stay on one instance. Angular 19.2 and TypeScript 5.7. No patient
        record is stored.
      </p>
      <div class="toolbar">
        <button type="button" (click)="readOnly.set(!readOnly())">
          {{ readOnly() ? "Make editable" : "Make read-only" }}
        </button>
        <button type="button" (click)="loadExternal()">Load external chart</button>
        <button type="button" (click)="addMark()">Add mark</button>
      </div>
      <p class="status">
        <span
          >Selection <strong>{{ selectionLabel() }}</strong></span
        >
        <span
          >Marks <strong>{{ marksLabel() }}</strong></span
        >
        <span>{{ readOnly() ? "Read-only" : "Editable" }}</span>
      </p>
      <odontogram-chart
        [plugins]="plugins"
        [data]="data()"
        [readOnly]="readOnly()"
        [options]="options"
        (stateChange)="onState($event)"
      />
    </main>
  `,
})
export class AppComponent {
  protected readonly plugins = plugins;
  protected readonly options = options;
  protected readonly data = signal<OdontogramAdapterData>(initialData);
  protected readonly readOnly = signal(false);
  protected readonly selectionLabel = signal("none");
  protected readonly marksLabel = signal("demo-caries");
  private readonly chart = viewChild(OdontogramComponent);

  protected loadExternal(): void {
    this.data.set(externalData);
    this.selectionLabel.set(formatSelection(externalData.selection ?? { teeth: [], surfaces: [] }));
    this.marksLabel.set(formatMarks((externalData.marks ?? []).map((mark) => String(mark.id))));
  }

  protected addMark(): void {
    this.chart()?.api?.addMark({
      id: "api-watch",
      tooth: "26",
      surfaces: ["O"],
      type: "caries",
      status: "existing",
    });
  }

  protected onState(arg: StateChangeArg): void {
    this.data.set(arg.state);
    this.selectionLabel.set(formatSelection(arg.state.selection));
    this.marksLabel.set(formatMarks(arg.state.marks.map((mark) => mark.id)));
  }
}
