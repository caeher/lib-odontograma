# Versioning and compatibility

`@odontogram/core`, `@odontogram/dentition`, and `@odontogram/svg` share one version and are released together. The current version is `0.1.0`. Nothing in this document publishes that version.

## Semantic Versioning

Package versions are [`MAJOR.MINOR.PATCH`](https://semver.org/).

- Before `1.0.0`, the library is unstable. `MINOR` may include breaking changes. `PATCH` is limited to backward-compatible fixes.
- From `1.0.0`, `MAJOR` is a breaking change, `MINOR` adds backward-compatible behavior, and `PATCH` is a fix.
- The three packages always carry the same version. `@odontogram/svg` depends on that exact version of `@odontogram/core` and `@odontogram/dentition`.

User-visible changes go in [`CHANGELOG.md`](../CHANGELOG.md) under `## [Unreleased]` in the same change that introduces them. A release moves that section to the version heading. There is no separate changelog per package.

## Deprecation

Mark a replaced export with a `@deprecated` JSDoc tag that names the replacement, and record it in the changelog.

- Before `1.0.0`, a deprecated export stays available for at least one later `MINOR` before it is removed.
- From `1.0.0`, a deprecated export stays available until the next `MAJOR`.

Deprecated today:

| Export                                                | Replacement                                                     |
| ----------------------------------------------------- | --------------------------------------------------------------- |
| `createPlugin({ name, views })` on `@odontogram/core` | `createPlugin` with `id`, `version`, and `apiCompatibility`     |
| `getArch` from `@odontogram/dentition`                | `getLayoutArch`, or `getAnatomicalArch` for the anatomical arch |

## Compatibility surfaces

These numbers are independent. A package patch does not by itself bump the document schema or the plugin API.

| Surface           | Where it lives                                                       | Compatible change                                                      | Breaking change                                                                          |
| ----------------- | -------------------------------------------------------------------- | ---------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Packages          | npm version of core, dentition, and svg                              | Patch, or minor after 1.0, as defined above                            | Package major. Before 1.0, a minor may also break                                        |
| Dental resources  | `@odontogram/dentition` catalogs, fixtures, and notation tables      | New optional metadata that does not change an existing id              | Changing a canonical tooth id, surface set, successor link, or built-in notation mapping |
| Plugins           | `ODONTOGRAM_PLUGIN_API_VERSION` and each plugin's `apiCompatibility` | Plugin range still matches the core API                                | Plugin API major. After package 1.0.0 this also requires a package major                 |
| Saved documents   | `CURRENT_SCHEMA_VERSION` and document migrations                     | New optional fields, with a migration when older documents must change | Shipping a schema the installed package cannot migrate                                   |
| SVG resources     | catalog `contractVersion` and `catalogVersion`                       | New catalog family that passes the current contract                    | Contract change that rejects previously valid tooth SVG                                  |
| Notation adapters | `registerNotation`                                                   | New notation id whose adapter still reads and writes canonical FDI ids | Changing the meaning of an existing canonical id                                         |
| Adapters          | `@odontogram/angular`, `@odontogram/react`, `@odontogram/vue`        | Peer range accepts the installed core and the host framework           | Core major released without a matching adapter                                           |

Core does not depend on dentition, svg, or adapters. Dentition does not depend on core or svg. Svg depends on the same version of core and dentition. Host applications compose the packages.

### Plugins

`ODONTOGRAM_PLUGIN_API_VERSION` is `1.0.0` today, while the packages are still `0.1.0`. The plugin API version describes the registration contract, not the npm release. Core rejects a plugin whose `apiCompatibility` range does not include that version. Before package `1.0.0`, a breaking plugin-contract change may ship in a package minor, bumps the plugin API major, and is listed in the changelog. After package `1.0.0`, that change requires a package major.

### Documents and resources

Saved odontogram documents use `CURRENT_SCHEMA_VERSION` (`1.0.0`). Older documents load through the migration registry. A package release must keep migrating every schema it previously accepted.

Tooth identities and the built-in FDI, Universal, and Palmer adapters are a compatibility contract of `@odontogram/dentition`. SVG files in `@odontogram/svg` follow the tooth SVG contract. Changing `contractVersion` so that existing catalog files fail validation is a breaking release of the svg package, and therefore of the lockstep version.

### Adapters

`@odontogram/angular`, `@odontogram/react`, and `@odontogram/vue` are optional adapters on the same `0.1.0` version as core. They are not a 1.0 gate and they are not published from this repository.

An adapter sets `"odontogram": { "role": "adapter" }` in its `package.json`, declares `@odontogram/core` and the host framework as `peerDependencies`, and does not put `@odontogram/core` in `dependencies`. The pack check rejects an adapter that bundles core. An adapter's peer range must accept the core version it claims to support. The Angular adapter peers on `@angular/core` `^19.2.0` and `@odontogram/core` `0.1.0`. The React adapter peers on `react` and `react-dom` `^19.3.0` and `@odontogram/core` `0.1.0`. The Vue adapter peers on `vue` `^3.5.0` and `@odontogram/core` `0.1.0`. Details are in [the Angular guide](guides/angular.md), [the React guide](guides/react.md), and [the Vue guide](guides/vue.md).

## Packaging contract

The pack check reads [`scripts/distribution-policy.json`](../scripts/distribution-policy.json).

- Public entry points are the `exports` map. Each `types` and `import` target is present, non-empty, and ESM. Declarations contain exports. JavaScript entries do not call `require`.
- CSS is published at `@odontogram/core/style.css` and `@odontogram/svg/style.css`. Dentition sets `"sideEffects": false`. Core and svg limit side effects to `dist/style.css`, so a bundler can tree-shake JavaScript imports. The pack check bundles one export from core, dentition, and `@odontogram/svg/contract`, runs that bundle, and fails if an unused export such as `palmerAdapter`, `ODONTOGRAM_PLUGIN_API_VERSION`, or `prefixElementIds` is still in it.
- `@odontogram/svg` ships the occlusal catalog SVG files, their metadata, and the schematic template. Dentition ships its fixtures.
- Peer dependencies of core, dentition, and svg stay empty. Svg's dependency on core and dentition is a direct, exact-version dependency, not a peer. `@odontogram/angular` peers on `@angular/core` and `@odontogram/core`. `@odontogram/react` peers on `react`, `react-dom`, and `@odontogram/core`. `@odontogram/vue` peers on `vue` and `@odontogram/core`. None of the adapters lists core under `dependencies`.
- Each tarball includes the Apache-2.0 `LICENSE` and the repository `NOTICE`. Attributions for FDI, Universal, Palmer, and the architectural references live in [`attributions.md`](attributions.md) and in `NOTICE`.

## Review gates

[`api/public-api.json`](../api/public-api.json) is the reviewed list of public export names. [`visual/baselines/`](../visual/baselines/) holds rendered SVG for a single tooth and quadrant 1, plus hashes of the package stylesheets. CI fails when either artifact is stale.

Update them with `npm run api:snapshot` or `npm run visual:snapshot` in the same change as the API or renderer, and review that diff. Pull requests use the checklist in [`.github/pull_request_template.md`](../.github/pull_request_template.md). Regenerating a snapshot without looking at the diff is not a review.
