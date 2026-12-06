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
  selector: "app-root",
  standalone: true,
  template: `
    <main>
      <h1>Angular example</h1>
      <p>
        Synthetic permanent chart, created with afterNextRender and destroyed with the component.
        Angular 19.2 and TypeScript 5.7. No patient record is stored.
      </p>
      <div #host></div>
    </main>
  `,
})
export class AppComponent {
  private readonly host = viewChild.required<ElementRef<HTMLElement>>("host");
  private readonly destroyRef = inject(DestroyRef);

  constructor() {
    afterNextRender(() => {
      const chart = new Odontogram(this.host().nativeElement, {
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
      this.destroyRef.onDestroy(() => {
        chart.destroy();
      });
    });
  }
}
