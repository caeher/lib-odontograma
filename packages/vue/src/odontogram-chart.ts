import {
  defineComponent,
  h,
  onBeforeUnmount,
  onMounted,
  ref,
  shallowRef,
  watch,
  type PropType,
} from "vue";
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
 * Template-ref surface. `api` is unwrapped, so `chart.value.api` is the core
 * instance after the browser mounts the host, and null before that and after unmount.
 */
export interface OdontogramChartExpose {
  readonly api: Odontogram | null;
}

function hasPayload(value: unknown): boolean {
  return value !== undefined;
}

/**
 * One odontogram chart for a Vue view.
 *
 * Props write into the existing instance. `plugins`, `initialView`, `mode`,
 * `instanceId`, `toothResources`, and `toothResourceFallback` create a new
 * instance because core only accepts them at construction. Every other option,
 * `modelValue`, `readOnly`, and `loader` calls `setOption` inside `batchRendering`.
 * Events are not emitted for that write, so `v-model` of the emitted state does not loop.
 *
 * The watch reads each prop's identity and does not deep-traverse `options` or
 * `modelValue`. Replace the object to publish a change. Mutating a nested field
 * in place is ignored.
 *
 * The chart is created in `onMounted`, which does not run during server rendering.
 * `onBeforeUnmount` drops callbacks, aborts a pending loader, and calls `destroy()`.
 */
export const OdontogramChart = defineComponent({
  name: "OdontogramChart",
  props: {
    /** View plugins. Pass `[svgPlugin]` from `@odontogram/svg`; the adapter does not import it. */
    plugins: {
      type: Array as PropType<readonly OdontogramPlugin[]>,
      default: () => [],
    },
    /** External chart snapshot or saved document. Bound with `v-model`. */
    modelValue: {
      type: Object as PropType<OdontogramAdapterData | undefined>,
      default: undefined,
    },
    /** Blocks rendered edits. Imperative calls on `api` stay available. */
    readOnly: {
      type: Boolean,
      default: false,
    },
    /** Mutable chart options. Replace the object to publish a change. */
    options: {
      type: Object as PropType<OdontogramComponentOptions>,
      default: () => ({}),
    },
    /** Async source. Replacing or clearing it aborts the previous request. */
    loader: {
      type: Function as PropType<OdontogramDataLoader | undefined>,
      default: undefined,
    },
  },
  emits: {
    "update:modelValue": (value: OdontogramAdapterData) => hasPayload(value),
    selectionChange: (value: SelectionChangeArg) => hasPayload(value),
    marksChange: (value: MarksSetArg) => hasPayload(value),
    stateChange: (value: StateChangeArg) => hasPayload(value),
    toothClick: (value: ToothClickArg) => hasPayload(value),
    surfaceClick: (value: SurfaceClickArg) => hasPayload(value),
    dataLoadingChange: (value: DataLoadingChangeArg) => hasPayload(value),
    dataLoad: (value: DataLoadSuccessArg) => hasPayload(value),
    dataLoadFail: (value: DataLoadFailArg) => hasPayload(value),
  },
  setup(props, { emit, expose }) {
    const host = ref<HTMLElement | null>(null);
    const api = shallowRef<Odontogram | null>(null);
    const session = new OdontogramComponentSession();
    let active = false;

    const events: OdontogramAdapterEvents = {
      selectionChange: (arg) => emit("selectionChange", arg),
      marksChange: (arg) => emit("marksChange", arg),
      stateChange: (arg) => {
        emit("stateChange", arg);
        emit("update:modelValue", arg.state);
      },
      toothClick: (arg) => emit("toothClick", arg),
      surfaceClick: (arg) => emit("surfaceClick", arg),
      dataLoadingChange: (arg) => emit("dataLoadingChange", arg),
      dataLoad: (arg) => emit("dataLoad", arg),
      dataLoadFail: (arg) => emit("dataLoadFail", arg),
    };

    function syncFromProps(): void {
      const element = host.value;
      if (!active || !element) return;
      session.sync(
        element,
        {
          plugins: props.plugins,
          data: props.modelValue,
          readOnly: props.readOnly,
          options: props.options,
          loader: props.loader,
        },
        events,
      );
      api.value = session.api;
    }

    watch(
      [
        () => props.plugins,
        () => props.modelValue,
        () => props.readOnly,
        () => props.options,
        () => props.loader,
      ],
      () => {
        syncFromProps();
      },
      { deep: false },
    );

    onMounted(() => {
      active = true;
      syncFromProps();
    });

    onBeforeUnmount(() => {
      active = false;
      api.value = null;
      session.destroy();
    });

    expose({ api });

    return () =>
      h("div", {
        ref: host,
        class: "odontogram-chart",
        style: { display: "block" },
      });
  },
});
