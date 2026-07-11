# Architecture decisions

## ADR-001 — Vite over CDN import maps (Plan 01)

**Context:** Upstream served Three.js and crashcat from CDN import maps.

**Decision:** Pin `three` and `crashcat` in `package.json`; bundle with Vite; copy static assets to `public/`.

**Consequences:** `npm ci` required; `check:no-cdn` guards against regression.

## ADR-002 — AudioWorklet static copy (Plan 01)

**Context:** Production build cannot load worklet from bundled module path alone.

**Decision:** Copy `EngineWorklet.js` to `public/js/`; resolve URL via `import.meta.env.BASE_URL` in `Audio.js`; defer `AudioContext` until user gesture.

**Consequences:** Minimal `Audio.js` change only; gameplay modules untouched.

## ADR-003 — checkJs without TS migration (Plan 02)

**Context:** Game code stays plain JavaScript per porting goals.

**Decision:** Use TypeScript as a checker only (`allowJs` + `checkJs`, `noEmit`, `strict: false` initially).

**Consequences:** Gradual JSDoc improvements tracked in `TASKS.md`; no `.ts` game files.

## ADR-004 — AGENTS.md as canonical contract (Plan 02)

**Context:** Cursor and Codex need identical rules.

**Decision:** Root `AGENTS.md` is canonical; `.cursor/rules/00-repository.mdc` points to it without duplicating content.

**Consequences:** Update `AGENTS.md` when workflow changes; keep Cursor rule as a short pointer.
