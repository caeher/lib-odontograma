import {
  ChangeDetectorRef,
  Component,
  DestroyRef,
  ElementRef,
  NgZone,
  PLATFORM_ID,
  effect,
  inject,
  input,
  output,
  untracked,
  viewChild,
  type OutputEmitterRef,
} from "@angular/core";
import type {
  DataLoadFailArg,
  DataLoadSuccessArg,
  DataLoadingChangeArg,
  MarksSetArg,
  Odontogram,
  OdontogramDataLoader,
  OdontogramPlugin,
  SelectionChangeArg,
  StateChangeArg,
  SurfaceClickArg,
  ToothClickArg,
} from "@odontogram/core";
import {
  OdontogramComponentSession,
  type OdontogramAdapterData,
  type OdontogramAdapterEvents,
  type OdontogramComponentOptions,
} from "./odontogram-session.js";

/**
 * One odontogram chart for an Angular view.
 *
 * Inputs write into the existing instance. `plugins`, `initialView`, `mode`,
 * `instanceId`, `toothResources`, and `toothResourceFallback` create a new
 * instance because core only accepts them at construction. Every other option,
 * `data`, `readOnly`, and `loader` calls `setOption` inside `batchRendering`.
 * Outputs are not emitted for that write, so feeding `stateChange` back into
 * `data` does not loop.
 *
 * The chart is created only in the browser. Destroy drops callbacks, aborts a
 * pending loader, and calls `Odontogram.destroy()`. `api` is that instance
 * until destroy, then null.
 */
@Component({
  selector: "odontogram-chart",
  standalone: true,
  template: "<div #host></div>",
  styles: [":host { display: block; }"],
})
export class OdontogramComponent {
  /** View plugins. Pass `[svgPlugin]` from `@odontogram/svg`; the adapter does not import it. */
  readonly plugins = input<readonly OdontogramPlugin[]>([]);
  /** External chart snapshot or saved document. Omit to leave the current chart data in place. */
  readonly data = input<OdontogramAdapterData | undefined>(undefined);
  /** Blocks rendered edits. Imperative calls on `api` stay available. */
  readonly readOnly = input(false);
  /** Mutable chart options. Keep callback identities stable across change detection. */
  readonly options = input<OdontogramComponentOptions>({});
  /** Async source. Replacing or clearing it aborts the previous request. */
  readonly loader = input<OdontogramDataLoader | undefined>(undefined);

  readonly selectionChange = output<SelectionChangeArg>();
  readonly marksChange = output<MarksSetArg>();
  readonly stateChange = output<StateChangeArg>();
  readonly toothClick = output<ToothClickArg>();
  readonly surfaceClick = output<SurfaceClickArg>();
  readonly dataLoadingChange = output<DataLoadingChangeArg>();
  readonly dataLoad = output<DataLoadSuccessArg>();
  readonly dataLoadFail = output<DataLoadFailArg>();

  private readonly host = viewChild<ElementRef<HTMLElement>>("host");
  private readonly zone = inject(NgZone);
  private readonly changeDetector = inject(ChangeDetectorRef);
  private readonly browser = inject(PLATFORM_ID) === "browser";
  private readonly session = new OdontogramComponentSession();
  private destroyed = false;

  private readonly events: OdontogramAdapterEvents = {
    selectionChange: (arg) => this.emit(this.selectionChange, arg),
    marksChange: (arg) => this.emit(this.marksChange, arg),
    stateChange: (arg) => this.emit(this.stateChange, arg),
    toothClick: (arg) => this.emit(this.toothClick, arg),
    surfaceClick: (arg) => this.emit(this.surfaceClick, arg),
    dataLoadingChange: (arg) => this.emit(this.dataLoadingChange, arg),
    dataLoad: (arg) => this.emit(this.dataLoad, arg),
    dataLoadFail: (arg) => this.emit(this.dataLoadFail, arg),
  };

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.destroyed = true;
      this.session.destroy();
    });

    effect(() => {
      const request = {
        plugins: this.plugins(),
        data: this.data(),
        readOnly: this.readOnly(),
        options: this.options(),
        loader: this.loader(),
      };
      const element = this.host()?.nativeElement;
      untracked(() => {
        if (this.destroyed || !this.browser || !element) return;
        this.session.sync(element, request, this.events);
      });
    });
  }

  /** Core instance after the browser mounts the host, or null once the view is destroyed. */
  get api(): Odontogram | null {
    return this.session.api;
  }

  private emit<T>(emitter: OutputEmitterRef<T>, value: T): void {
    this.zone.run(() => {
      emitter.emit(value);
      this.changeDetector.markForCheck();
    });
  }
}
