# Publishing

This workflow prepares an npm release. It does not publish one. `@odontogram/core`, `@odontogram/dentition`, and `@odontogram/svg` stay at `0.1.0` and off the registry until the [1.0 criteria](release-1.0.md) are complete.

## What CI already proves

Every push to `main` and every pull request runs [`.github/workflows/ci.yml`](../.github/workflows/ci.yml): typecheck, lint, unit tests, build, SVG contract validation, the public API snapshot, visual baselines, the 1.0 blocker report, and `npm run verify:pack`.

`verify:pack` is the installation smoke test. It builds the packages, packs tarballs, checks exports, declarations, CSS, SVG assets, tree-shaking, peer dependencies, the Apache-2.0 license, and attributions, then installs those tarballs into clean JavaScript and TypeScript consumers.

## Release workflow

[`.github/workflows/publish.yml`](../.github/workflows/publish.yml) runs only from a manual dispatch.

1. The default `dry_run` input is true. That run repeats the install smoke test and executes `npm publish --dry-run` for dentition, then core, then svg. It does not upload anything.
2. A real publish sets `dry_run` to false. The `publish` job uses the GitHub environment `npm`, so environment protection rules (required reviewers) can block it.
3. The publish job checks out the selected ref and installs npm 11. Provenance and trusted publishing need that CLI. The library still supports Node.js 18 at runtime.
4. `scripts/check-publish-tag.mjs` accepts only a `vX.Y.Z` tag whose version equals all three package versions. Dispatch the workflow on that tag, not on a moving branch.
5. `scripts/check-release-ready.mjs --require-clear` refuses the job while any blocker in [release criteria](release-1.0.md) is open. A 1.0 tag cannot be published early.
6. The job builds again, reruns the installation smoke test, and publishes dentition, core, then svg with `npm publish --access public --provenance`.

No npm token is stored in this repository. Do not add an `NPM_TOKEN` secret. An empty or long-lived token would bypass the intended credential and can skip provenance. The credential is GitHub OIDC for the workflow file `.github/workflows/publish.yml` and the `npm` environment.

Before the first real publish, configure each package on npmjs.com as a trusted publisher for `caeher/lib-odontograma`, workflow `publish.yml`, and environment `npm`. Create the `npm` environment with required reviewers. Until that exists, a real publish fails closed.

Publish order matters: svg depends on the exact version of dentition and core, so those two must exist on the registry first. The workflow publishes them in that order from the same commit the tag points at.
