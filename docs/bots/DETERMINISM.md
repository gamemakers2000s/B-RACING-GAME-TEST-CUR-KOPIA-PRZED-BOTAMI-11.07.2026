# Bot determinism

## Guaranteed scope

Bot decision determinism is tested for identical:

- source/build version,
- Playwright Chromium version,
- browser/platform environment,
- crashcat and Three.js versions,
- track data and `TrackHash`,
- vehicle roster and spawn poses,
- fixed timestep,
- player inputs,
- bot count, difficulty, race ID, and seed.

Within that environment, repeated runs must produce the same bot inputs, state
transitions, recovery timing, tactical choices, and state-hash series.

Bit-identical simulation is not promised across browser engines, CPU
architectures, dependency versions, or development versus production builds.
Playwright Chromium is the official comparison environment.

## Rules

- Simulation uses the fixed `1/60 s` tick supplied by `SimulationClock`.
- Stable IDs are player `0`, then bots `1001..1005`.
- Bots and hash records are explicitly sorted by ascending ID.
- One immutable world snapshot is shared by all decisions in a tick.
- All decisions are buffered before any input is applied.
- Each bot seed is derived from `(globalSeed, botId, raceId)`.
- Equal-score choices use stable deterministic tie-breaking and commitment.
- Curvature, speed planning, reaction delay, and recovery use tick counts.
- Test mode does not load or persist cosmetic drift marks, so a reload starts
  from the same rendered state. Normal play continues to persist them.

AI decision code must not use:

- `Math.random()`;
- `Date.now()`;
- `performance.now()`;
- `requestAnimationFrame` delta;
- runtime-generated UUIDs;
- asynchronous completion order;
- renderer traversal or draw order.

`performance.now()` is permitted only in the external benchmark script, never
as an AI input.

## Hashing

`BotStateHasher` hashes an explicit field sequence for each bot:

- position at `1e-4`,
- horizontal velocity at `1e-4`,
- progress at `1e-5`,
- path cursor,
- tactical and recovery states,
- throttle, brake, and steer at `1e-5`.

The current hash is produced every tick and a checkpoint is retained every 30
ticks. Non-finite values fail immediately instead of being serialized.

Read hashes through:

```js
window.__GAME_DEBUG__.getBotStateHash()
// { current: "2bfed1f5", series: [{ tick, hash }, ...] }
```

## Replay

Replay metadata pins the track hash, bot configuration, build version, fixed
step, roster, and spawns. Input mode reads recorded controls; decision mode
compares regenerated decisions and state labels. A replay with another
`TrackHash` is rejected.

See [Replay format](REPLAY-FORMAT.md).

## Verification

```bash
npm run test:bot:determinism
```

The E2E scenario runs a fixed tick count, reloads with the same configuration,
and compares the hash series. It also repeats the run with the read-only
`botDebug=1` renderer to prove that visualization does not affect decisions.

General game determinism remains covered separately by:

```bash
npm run test:determinism
```
