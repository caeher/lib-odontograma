# Server rendering

`Odontogram` is a client view over a plain state object. Constructing it does not require a DOM element. `render()`, `print()`, and PNG export do. Create the instance after the browser has painted the container, and call `destroy()` when that container goes away.

```ts
const chart = new Odontogram(null, {
  plugins: [svgPlugin],
  initialView: "permanent",
  initialData: savedDocument,
});
```

Passing `null` keeps the instance headless. `getState()`, `exportDocument()`, `importDocument()`, and `validateOdontogramDocument()` do not mount a chart. `exportSvg()` from `@odontogram/svg` builds markup as a string for the built-in schematic. Custom symbol and anatomy renderers call `document` when a document exists, so run those renders in the browser. `exportPng()` and `print()` need a browser canvas and `window.print`.

## Framework mount points

The examples under `examples/react`, `examples/vue`, and `examples/angular` use the same rule: one instance per component, created when the host element exists, destroyed with the component. The React example uses `@odontogram/react`, the Vue example uses `@odontogram/vue`, and the Angular example uses `@odontogram/angular`. Each adapter applies that rule inside the component. Versions and peer ranges are listed in [the quick start](../quickstart.md), [the React guide](react.md), [the Vue guide](vue.md), and [the Angular guide](angular.md).

| Framework | Create the instance                                        | Destroy it                                                          |
| --------- | ---------------------------------------------------------- | ------------------------------------------------------------------- |
| React     | `@odontogram/react` in `useEffect` after hydration         | cleanup drops callbacks, aborts loaders, then `destroy()`           |
| Vue       | `@odontogram/vue` in `onMounted`                           | `onBeforeUnmount` drops callbacks, aborts loaders, then `destroy()` |
| Angular   | `@odontogram/angular` after the browser has a host element | `DestroyRef` drops callbacks, aborts loaders, then `destroy()`      |

`@odontogram/react` pre-renders an empty host. That markup is what hydrates. The SVG is inserted after hydration, when the effect runs. Do not expect tooth markup in the server HTML.

Do not construct the chart in a module scope, a server component body, or a render function. A server request must not share an instance with another request. Serialize the chart with `exportDocument()` and pass that JSON into the client as `initialData` or through `importDocument()` after mount.

CSS imports (`@odontogram/core/style.css` and `@odontogram/svg/style.css`) belong in the client bundle. The packages do not read the DOM when they are imported.
