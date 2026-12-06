## Summary

## Review gates

- [ ] If `api/public-api.json` changed, a reviewer accepts the public API diff before merge.
- [ ] If `visual/baselines/` changed, a reviewer accepts the visual regression diff before merge.
- [ ] User-visible changes are recorded in `CHANGELOG.md`.

## Tests

- [ ] `npm test`, `npm run typecheck`, and `npm run lint` pass.
- [ ] `npm run verify:pack` passes when packaging or exports change.
