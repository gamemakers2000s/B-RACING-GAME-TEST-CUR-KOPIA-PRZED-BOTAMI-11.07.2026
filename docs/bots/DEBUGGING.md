# Bot debugging

Use a deterministic test URL:

```text
http://127.0.0.1:4173/?test=1&debug=1&mute=1&opponents=3&botDifficulty=medium&botSeed=12345&botDebug=1
```

Optional historical racecraft experiment (test mode only; production uses the
official Difficulty v2 `control` profile):

```text
&botExperiment=recovery-maneuver
```

`botDebug=1` enables the selected-bot scene visualization and diagnostics panel.
It is off by default.

## Overlay

The read-only overlay shows:

- the full reference path;
- local trajectory candidates and the selected trajectory;
- nearest and look-ahead markers;
- bot ID and derived seed;
- path cursor and progress;
- current/target speed and target offset;
- throttle, brake, and steer;
- lateral and heading error;
- collision risk;
- current opponent/pass target, longitudinal gap, and chosen pass side;
- left/right corridor risk and pass-confirmation ticks;
- tactical and recovery states.

Colors are constants in `BotDebugRenderer.js`; no random color generation is
used. Enabling the overlay is covered by a hash-equivalence E2E test.

Select another bot without changing simulation state:

```js
window.__GAME_DEBUG__.setSelectedBot(1002)
```

## DebugBridge v8 bot API

| Method | Result |
|--------|--------|
| `getBots()` | Stable bot roster with ID, profile, seed, model |
| `getBotState(id)` | Current AI/control/tactical/recovery state |
| `getBotInput(id)` | Last normalized `BotInput` |
| `getBotTelemetry(id)` | Tick-derived lap, recovery, contact, error and driving metrics |
| `getTrackNavigation()` | Debug JSON for the immutable canonical track |
| `getSimulationTick()` | Fixed simulation frame |
| `getBotStateHash()` | Current hash and 30-tick checkpoint series |
| `getBotReplay()` | Cloned replay metadata and frames |
| `setSelectedBot(id)` | Choose the visualized bot |

All getters and `setSelectedBot()` are simulation read-only.

Two mutation helpers exist only under `?test=1`:

- `setBotTrackPoseForTest(id, s, lateralOffset, yawOffset)` creates a controlled
  recovery precondition;
- `setPlayerActiveForTest(false)` moves the player test vehicle off-map for a
  clean solo pace measurement.

They throw outside test mode and must not be used as gameplay recovery.

### `getBotState` racecraft fields

In addition to progress, speed, trajectory, and tactical/recovery state:

| Field | Meaning |
|-------|---------|
| `passPhase` | Current pass/tactical phase |
| `contactIntent` | Whether a controlled-contact budget is active |
| `contactTargetId` | Opponent id for intentional contact, else `null` |
| `contactBudgetRemaining` | Remaining contact budget ticks |
| `relativeClosingSpeed` | Self speed minus target speed along the chase |
| `candidateClass` | `SAFE` / `CONTROLLED_CONTACT` / `FORBIDDEN` |
| `recoveryStateTicks` | Ticks in the current recovery state |
| `recoveryTotalTicks` | Ticks since this recovery episode began |
| `recoveryAttempt` | Attempt count for the current recovery episode |

### `getBotTelemetry` racecraft fields

In addition to lap, reset/recovery/contact counts, and pass metrics:

| Field | Meaning |
|-------|---------|
| `contactEpisodes` | Distinct contact episodes |
| `controlledContactEpisodes` | Episodes while `contactIntent` was true |
| `productiveContacts` | Contacts that advanced a pass |
| `harmfulContacts` | Contacts scored as harmful |
| `longestContactTime` | Longest continuous contact (seconds) |
| `sideBySideTime` | Side-by-side racing time |
| `stalledPassTime` | Time spent in a stalled pass |
| `recoveryByReason` | Per-reason counts and detect-to-normal percentiles |
| `recoveryDurations` | Completed recovery durations (seconds) |
| `maxRecoveryTime` | Longest recovery duration (seconds) |

## Telemetry

Telemetry uses fixed ticks and reports lap times, reset/recovery/contact counts,
off-track time, average and maximum lateral error, full-throttle/braking time,
overtake preparations, attempts, confirmed completions, aborts and times passed,
plus FOLLOW/overtake/avoid/defense/single-file time, tactical-state changes, and
caught AI errors. `completedOvertakes` is no longer a state-transition proxy: it
increments only after the target stayed 3 m behind for 15 ticks.

For a normal successful recovery, expect `recoveryCount > 0` and
`resetCount === 0`. A non-zero reset count means the body crossed the
catastrophic out-of-world threshold and was returned to its own grid slot.

## Useful checks

```bash
npm run test:bot:determinism
npm run test:bot:recovery
npm run test:bot:multi
npm run test:bot:perf
```

See [Racecraft experiments](RACECRAFT-EXPERIMENTS.md) for experiment presets and
benchmark screening. See the general [Debug API](../DEBUG-API.md) for lifecycle,
renderer, player, ghost, and fixed-step helpers.
