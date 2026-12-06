# 1.0 release criteria

Version `1.0.0` is not tagged and not published from this change. The [publish workflow](publishing.md) refuses a real publish while any blocker below is open. Checking an item here is a separate, reviewed change after the evidence exists.

## Documented API

The public surface is described in [api.md](api.md): options, methods, callbacks, types, CSS, plugins, SVG, numbering, JSON documents, the state model, and visual presets. [quickstart.md](quickstart.md) has JavaScript and TypeScript quick starts and React, Vue, and Angular examples pinned to the versions those examples build with. Guides cover [SVG and plugins](guides/svg-and-plugins.md), [accessibility](guides/accessibility.md), [server rendering](guides/ssr.md), and [persistence through callbacks](guides/persistence.md). The interactive gallery is `examples/gallery`.

Issue #33 delivered that documentation and gallery. The export list in [`api/public-api.json`](../api/public-api.json) is still the 0.1 reference. It is not a frozen 1.0 contract, so this criterion is not met.

## Dental review of resources

Canonical tooth ids, surfaces, notation, orientation, and the SVG catalog stay provisional until the checklist in [dental-review.md](dental-review.md) has a named professional sign-off. The status there is pending. This criterion is not met.

## Accessibility

Keyboard behavior, names, and text equivalents are specified in [accessibility.md](accessibility.md). Automated coverage lives in `packages/svg/src/view-navigation.test.ts`. A manual pass with NVDA and Firefox, and with VoiceOver and Safari, is still required. This criterion is not met.

## Browser matrix

Run these checks on a published release candidate, record the browser version and date, and link the notes from this document.

| Browser | Versions             | Checks                                                                                        | Result  |
| ------- | -------------------- | --------------------------------------------------------------------------------------------- | ------- |
| Chrome  | current and previous | Render permanent, deciduous, and mixed charts; keyboard navigation; SVG export; print preview | not run |
| Edge    | current              | Same checks                                                                                   | not run |
| Firefox | current and ESR      | Same checks, plus the NVDA pass                                                               | not run |
| Safari  | current and previous | Same checks, plus the VoiceOver pass                                                          | not run |

Touch targets are judged at the example chart size. A failure in any cell blocks 1.0.

## Approved examples

An example is approved when `npm run build -w <package>` succeeds, the example imports only public exports, and a reviewer records their name and date in this table.

| Example             | Package                       | Build                  | Approval |
| ------------------- | ----------------------------- | ---------------------- | -------- |
| Vanilla chart       | `odontogram-vanilla-example`  | `examples/vanilla`     | pending  |
| Controls            | `odontogram-controls-example` | `examples/controls`    | pending  |
| SVG catalog gallery | `odontogram-svg-gallery`      | `examples/svg-gallery` | pending  |

## Blockers

<!-- release-blockers -->

- [ ] Public API frozen for 1.0
- [ ] Dental professional sign-off recorded in docs/dental-review.md
- [ ] Manual accessibility review recorded for NVDA and VoiceOver
- [ ] Browser matrix results recorded for Chrome, Edge, Firefox, and Safari
- [ ] Examples vanilla, controls, and svg-gallery approved for 1.0
- [ ] Visual-regression and performance suites from issue #32 running in CI

<!-- /release-blockers -->

`npm run release:check` prints this list. `node scripts/check-release-ready.mjs --require-clear` exits with a failure while any box is open. CI runs the report so a malformed list fails the build. It does not fail merely because the boxes are still open.

## Out of scope for 1.0

React and Vue adapters are not required. Their compatibility rules are already defined in [versioning.md](versioning.md). Patient records, scheduling, billing, and diagnosis stay outside the library.
