# lib-odontograma

Framework-independent JavaScript/TypeScript library for rendering and interacting with dental odontograms.

## Stage 02 · State, CRUD & controlled mode

Stage 02 adds typed marks and tooth-state CRUD, atomic `batch` transactions, revision tracking, **internal vs controlled** operating modes, referential prune helpers, and multi-instance-safe state isolation. See [API reference](docs/api.md#internal-vs-controlled-mode) and `CONTROLLED_MODE_EXAMPLE` in `@odontogram/core`.

## Stage 01 · Foundations

Stage 01 provides the typed core API, dental numbering resources, a schematic SVG renderer plugin, distributable CSS, and documentation. The library is strictly limited to the odontogram domain — no patients, scheduling, billing, or backend.

## Requirements

- **Node.js**: `>= 18.0.0`
- **Package Manager**: `npm >= 9.0.0` (or compatible `pnpm` / `yarn`)
- **TypeScript**: `>= 5.0` (for TypeScript consumers)

## Install

These packages are not on npm yet. Publication stays closed until the [1.0 criteria](docs/release-1.0.md) are met. After a release, install with:

```bash
npm install @odontogram/core @odontogram/svg @odontogram/dentition
```

## Quick start

```html
<div id="odontogram"></div>
```

```ts
import { Odontogram } from "@odontogram/core";
import { svgPlugin } from "@odontogram/svg";

// Optional default styles
import "@odontogram/core/style.css";
import "@odontogram/svg/style.css";

const el = document.getElementById("odontogram")!;
const odontogram = new Odontogram(el, {
  plugins: [svgPlugin],
  initialView: "permanent",
  notation: "fdi",
  selectable: true,
  surfaceClick: ({ tooth, surface }) => {
    console.log(`Clicked ${tooth}/${surface}`);
  },
});

odontogram.render();

// Record a mark
odontogram.setState({
  marks: [{ id: "1", tooth: "16", surfaces: ["O"], type: "caries" }],
});
```

## Packages

| Package                 | Version | Description                                                                      |
| ----------------------- | ------- | -------------------------------------------------------------------------------- |
| `@odontogram/core`      | `0.1.0` | Instance API, options, state, plugins, hooks, host styles                        |
| `@odontogram/dentition` | `0.1.0` | Canonical tooth catalog, clinical surfaces, notation labels, orientation mapping |
| `@odontogram/svg`       | `0.1.0` | Schematic SVG view plugin, contract validator, occlusal catalog (`/catalog`)     |
| `@odontogram/angular`   | `0.1.0` | Optional Angular 19.2 adapter. Peers on core; the host passes the SVG plugin     |
| `@odontogram/react`     | `0.1.0` | Optional React 19.3 adapter. Peers on core; the host passes the SVG plugin       |
| `@odontogram/vue`       | `0.1.0` | Optional Vue 3.5 adapter. Peers on core; the host passes the SVG plugin          |

## Documentation

- [Use cases](docs/use-cases.md) — what this library does and does not do
- [Architecture](docs/architecture.md) — layer boundaries, packaging, and dependency rules
- [Feature matrix](docs/feature-matrix.md) — compatibility across packages
- [API reference](docs/api.md) — constructor, methods, options, state, hooks, CSS, JSON, visual presets
- [Quick start](docs/quickstart.md) — JavaScript, TypeScript, React, Vue, and Angular
- [Angular adapter](docs/guides/angular.md) — inputs, outputs, peers, and client mounting
- [React adapter](docs/guides/react.md) — props, callbacks, peers, and hydration
- [Vue adapter](docs/guides/vue.md) — props, v-model, peers, and client mounting
- [SVG and plugins](docs/guides/svg-and-plugins.md) — tooth drawings and extensions
- [Accessibility integration](docs/guides/accessibility.md) — host responsibilities
- [Server rendering](docs/guides/ssr.md) — mount the chart in the browser
- [Persistence](docs/guides/persistence.md) — save documents from callbacks
- [Versioning and compatibility](docs/versioning.md) — SemVer, deprecation, and package compatibility
- [Changelog](CHANGELOG.md) — user-visible changes
- [Publishing](docs/publishing.md) — provenance workflow and installation smoke tests
- [1.0 release criteria](docs/release-1.0.md) — release gate and open blockers
- [Dental model review](docs/dental-review.md) — catalog fixtures, terminology, professional review gate
- [Attributions & References](docs/attributions.md) — dental standards and architectural patterns
- [SVG catalog](docs/svg-catalog.md) — occlusal schematic art, manifest API, review gallery

## Development & Verification

```bash
npm install          # Install dependencies
npm run build        # Build all packages and examples
npm test             # Run unit test suites
npm run typecheck    # Strict TypeScript type check
npm run lint         # Run ESLint across codebase
npm run format:check # Verify code formatting with Prettier
npm run verify:pack  # Pack packages into tarballs and verify JS + TS consumers
npm run api:check    # Compare public exports with the reviewed snapshot
npm run visual:check # Compare rendered SVG and styles with the visual baselines
npm run test:bundle  # Check gzip size limits after a build
npm run test:browsers # Chromium, Firefox, and WebKit marking and touch scenario
npm run release:check # Print open 1.0 blockers
npm run validate:svg # Contract validation (template, fixtures, catalog)
npm run gallery      # SVG catalog review UI (Vite)
```

Run an example locally:

```bash
npm run dev -w odontogram-vanilla-example
npm run dev -w odontogram-javascript-example
npm run dev -w odontogram-react-example
npm run dev -w odontogram-vue-example
npm run dev -w odontogram-angular-example
npm run dev -w odontogram-gallery
```

## License and Attributions

Licensed under Apache-2.0. See [LICENSE](LICENSE), [NOTICE](NOTICE), and [Attributions](docs/attributions.md).
