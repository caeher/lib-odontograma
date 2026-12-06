# Changelog

All notable changes to `@odontogram/core`, `@odontogram/dentition`, and `@odontogram/svg` are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Versions follow the policy in [Versioning and compatibility](versioning.md).

## [Unreleased]

### Added

- Optional `@odontogram/react` adapter: one chart component with controlled and uncontrolled data, callbacks, a ref to the core instance, and unmount cleanup for callbacks and in-flight loaders. Server rendering and hydration emit an empty host; the chart is created after hydration. It is not a 1.0 release and is not published to npm.
- Optional `@odontogram/vue` adapter: one chart component with typed props, events, `v-model`, an exposed instance, and unmount cleanup for callbacks and in-flight loaders. It is not a 1.0 release and is not published to npm.
- Optional `@odontogram/angular` adapter: one chart component with typed inputs, outputs, instance access, and destroy cleanup for callbacks and in-flight loaders. It is not a 1.0 release and is not published to npm.
- Rendered selection reads `readOnly`, `disabled`, and `selectable` on each interaction, so those options apply after the chart is mounted.
- Quality suites for model validation, marking undo/redo, permanent/primary/mixed visual snapshots, performance budgets, bundle limits, and a Chromium, Firefox, and WebKit touch pass. Issue #32 is no longer a 1.0 blocker. The manual browser matrix is still open.
- CSS class reference and configurable visual presets in the API reference.
- Guides for SVG and plugin authoring, accessibility integration, server rendering, and saving a chart from state callbacks.
- JavaScript quick start and buildable React 19.3, Vue 3.5, and Angular 19.2 examples.
- Interactive gallery for dentitions, per-tooth and per-surface styles, symbols, editing, read-only mode, localization, export, and visual presets.
- 1.0 criteria record that the issue #33 documentation and gallery are present. The public API is not frozen.
- Continuous integration runs typecheck, lint, tests, build, SVG validation, public API review, visual baseline review, and tarball installation checks.
- Reviewed public API snapshot and visual baselines. Changes to either surface fail CI until the committed artifact is updated.
- SemVer, changelog, deprecation, and cross-package compatibility policy.
- Packed-tarball checks for exports, declarations, CSS and SVG assets, tree-shaking, peer dependencies, the Apache-2.0 license, and attributions.
- A provenance npm publish workflow with installation smoke tests. It does not publish while 1.0 blockers are open.
- 1.0 release criteria with an explicit blocker list.

## [0.1.0]

Current development line. The packages are not published to npm.
