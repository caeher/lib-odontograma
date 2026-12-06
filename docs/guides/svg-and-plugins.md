# SVG resources and plugins

Use this guide to add a tooth drawing or an odontogram extension. The normative shape of a tooth file is the [SVG contract](../svg-contract.md). The editor workflow is [SVG resource authoring](../svg-resource-authoring.md). Plugin types are in the [API reference](../api.md#createplugin).

Everything in an extension stays inside the odontogram: geometry, marks, symbols, tools, and numbering. Do not put patient identity, appointments, or billing in plugin state.

## Tooth SVG

1. Copy `packages/svg/resources/template/tooth-occlusal-schematic.template.svg` and its JSON sidecar.
2. Keep `viewBox="0 0 44 52"`, the required layer groups, the outline, and the three anchors.
3. Bind only the clinical surfaces that apply to that tooth class. Posterior teeth use occlusal (`O`); anterior teeth use incisal (`I`).
4. Validate from the repository root:

```bash
npm run validate:svg -- path/to/tooth.svg
```

A host can pass one validated file without publishing a catalog. Keys are canonical FDI ids. The renderer treats that markup as untrusted: it must pass the [SVG security policy](../svg-contract.md#security), and the anatomy is sanitized again before it is embedded. Invalid markup uses the built-in schematic unless `toothResourceFallback` is `"error"`. The error names rule ids only.

```ts
import { readFileSync } from "node:fs";
import { Odontogram } from "@odontogram/core";
import { svgPlugin } from "@odontogram/svg";

const chart = new Odontogram(container, {
  plugins: [svgPlugin],
  toothResources: {
    "16": readFileSync(new URL("./tooth-16.svg", import.meta.url), "utf8"),
  },
});
```

In a browser bundle, import the SVG as raw text instead of reading the filesystem. The drawing is still a tooth resource, not a clinical record.

## Plugin

`createPlugin` requires a stable `id`, a semantic `version`, and an `apiCompatibility` range that includes `ODONTOGRAM_PLUGIN_API_VERSION` (`1.0.0` on this line). Register the SVG plugin first when the extension depends on `@odontogram/svg`.

```ts
import { createPlugin, Odontogram } from "@odontogram/core";
import { svgPlugin } from "@odontogram/svg";

const marker = createPlugin({
  id: "@example/molar-marker",
  version: "1.0.0",
  apiCompatibility: "^1.0.0",
  dependencies: [{ id: "@odontogram/svg", version: "^0.1.0" }],
  dentalRenderers: [
    {
      id: "example-molar-marker",
      matches: (tooth) => tooth === "16",
      render: ({ element, bounds }) => {
        const dot = document.createElementNS("http://www.w3.org/2000/svg", "circle");
        dot.setAttribute("cx", String(bounds.x + bounds.width / 2));
        dot.setAttribute("cy", String(bounds.y + bounds.height / 2));
        dot.setAttribute("r", "3");
        dot.setAttribute("fill", "#6d4c41");
        element.append(dot);
      },
    },
  ],
});

const chart = new Odontogram(container, {
  plugins: [svgPlugin, marker],
});
```

Contributions:

- **Dental renderers** draw inside a tooth's anatomy layer. The first matching renderer wins for that tooth.
- **Symbols** draw multi-tooth marks. `markTypes` selects them.
- **Tools** appear in the integrated toolbar and call `executeCommand`.
- **Notations** add a numbering system. Set `notation` to the notation `id`. Built-in FDI, Universal, and Palmer adapters stay in `@odontogram/dentition`.

Runnable samples: [`examples/plugins/custom-bridge-plugin.ts`](../../examples/plugins/custom-bridge-plugin.ts) and [`examples/plugins/custom-haderup-notation-plugin.ts`](../../examples/plugins/custom-haderup-notation-plugin.ts). Load a plugin only on the screen that needs it, then call `registerPlugin`. `unregisterPlugin` runs the cleanup returned from `onRegister`.

A renderer that calls `document` runs in the browser. See [server rendering](ssr.md) before calling it during a server render.
