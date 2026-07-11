# Tasks backlog

Items deferred from strict tooling or follow-up plans. Not blockers for Plan 02 unless noted.

## Typecheck tightening (post–Plan 02)

- [ ] Enable `strict: true` in `tsconfig.json` incrementally
- [ ] Add JSDoc `@param` / `@returns` to public exports in `js/` where `checkJs` still infers `any`
- [ ] Resolve implicit `any` on crashcat rigid-body handles without changing physics behaviour

## Platform integration (deferred)

- [ ] Integrate Poki SDK via `js/platform/`
- [ ] Integrate CrazyGames SDK via `js/platform/`
- [ ] Playwright tests for commercial / rewarded breaks
- [ ] Playwright tests for cloud save round-trip

## Testing (Plan 03+)

- [x] Playwright smoke tests for dev and preview (collision, audio gesture, editor map round-trip)
- [ ] Headless screenshot regression against `.logs/` baselines

## Repository

- [ ] Rename npm package from `racing-game-test---cur` to `starter-kit-racing` when publishing is decided
- [ ] Set `package.json` `author` field

## Notes

Do **not** disable `checkJs` or add file-wide lint suppressions to clear these items.
