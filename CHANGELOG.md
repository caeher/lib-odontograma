# Changelog

All notable changes to `@odontogram/core`, `@odontogram/dentition`, and `@odontogram/svg` are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Versions follow the policy in [Versioning and compatibility](versioning.md).

## [Unreleased]

### Added

- Continuous integration runs typecheck, lint, tests, build, SVG validation, public API review, visual baseline review, and tarball installation checks.
- Reviewed public API snapshot and visual baselines. Changes to either surface fail CI until the committed artifact is updated.
- SemVer, changelog, deprecation, and cross-package compatibility policy.
- Packed-tarball checks for exports, declarations, CSS and SVG assets, tree-shaking, peer dependencies, the Apache-2.0 license, and attributions.
- A provenance npm publish workflow with installation smoke tests. It does not publish while 1.0 blockers are open.
- 1.0 release criteria with an explicit blocker list.

## [0.1.0]

Current development line. The packages are not published to npm.
