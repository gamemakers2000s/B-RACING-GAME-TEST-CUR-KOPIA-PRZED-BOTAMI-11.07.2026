# Tasks backlog

Deferred improvements. Not blockers for day-to-day development.

## Typecheck tightening

- [ ] Enable `strict: true` in `tsconfig.json` incrementally
- [ ] Add JSDoc `@param` / `@returns` to public exports in `js/` where `checkJs` still infers `any`
- [ ] Resolve implicit `any` on crashcat rigid-body handles without changing physics behaviour

## Platform integration (deferred)

- [ ] Playwright tests for commercial / rewarded breaks
- [ ] Playwright tests for cloud save round-trip

## Testing

- [x] Playwright smoke tests for dev and preview (collision, audio gesture, editor map round-trip)
- [ ] Headless screenshot regression baselines

## Repository

- [ ] Rename npm package from `racing-game-test---cur` to `starter-kit-racing` when publishing is decided
- [ ] Set `package.json` `author` field

## Notes

Do **not** disable `checkJs` or add file-wide lint suppressions to clear these items.
