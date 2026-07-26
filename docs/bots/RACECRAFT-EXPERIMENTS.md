# Racecraft experiments (`1.2.0-bots.8`)

Difficulty v2 is promoted to the production `control` profile.
Lift-and-coast ships first as test-only `coast-natural` (`?test=1&botExperiment=coast-natural`).
`?test=1&botExperiment=difficulty-v2` remains as a compatibility alias for old
benchmarks and replay URLs.
Benchmark report format **7**, deterministic hash **v2**. Replay remains v1.

## Difficulty v2 (`bots.8` / `difficulty-v2`)

- Effective profile shift: Easy ← old Medium, Medium ← old Hard, Hard ← old Expert.
- New Expert uses the generic `RacingLinePlanner` phases `ENTRY` / `APEX` / `EXIT`.
- Expert-only pressure phases are `NONE` / `APPROACH` / `CONTACT` / `CLEAR`.
- Physical pressure is limited to 24 contact ticks, 2.25 m/s speed advantage,
  2.75 m/s closing speed, 0.06 m touch depth, 0.08 m separation, 0.90 risk,
  0.40 m edge clearance, and a 75-tick pair cooldown.
- All shifted profiles use real `COAST`; recovery and pressure disable it and
  emergency braking remains authoritative.
- Debug state exposes `racingLinePhase`, `plannedRacingOffset`, `pressurePhase`,
  `pressureTargetId`, and `pressureAbortReason`.
- Telemetry reports qualified coast episodes, pressure attempts/completions,
  contact-assisted overtakes (120-tick window), and longest controlled contact.

The v7 report records acceptance failures for both production `control` and its
`difficulty-v2` compatibility alias.

## Lift-and-coast (`bots.7` / `coast-natural`)

- Longitudinal modes: `DRIVE` / `COAST` / `BRAKE`
- Coast only when a real upcoming limit exists (`CURVE` / `TRACK_LIMIT` / `TACTICAL` / `TRAFFIC`)
- Free-roll model: `v(t)=v0·exp(-1.6t)`, `coastDistance=(v0−vLimit)/1.6`
- Expert uses a softer `coastLateralAccelerationScale` (race grip stays at 80) so corners still trigger lifts
- No random throttle pulsing on open straights; audio still uses real `vehicle.inputZ`
- Recovery always overrides coast
- E2E notes: Medium/Hard target coastRatio ≥5.5%; Expert on the default map is closer to ≥1.2% while keeping solo ≤10 s

## Stationary bypass (`bots.6`, in `control`)

- Split clearances + predictive bypass speed limits
- Parallel same-side streams with `laneLeaderId`
- Wired `bypassPeerContact*`

Do **not** promote failed bots.4 recovery/contact experiments.

## Benchmark families

| Family | Flag | Notes |
|--------|------|--------|
| `overtaking` | default | 5 bots, inactive player |
| `stationary-player-race` | `--player-active` | standing player obstacle |
| `solo` | `--opponents 1 --family solo` | single-bot flying laps |

```bash
# bots.6 baselines (control, coast disabled)
npm run test:bot:race-benchmark -- --experiment control --full --experiments-dir --label bots6-race
npm run test:bot:race-benchmark -- --experiment control --full --player-active --family stationary-player-race --label bots6-stationary
npm run test:bot:race-benchmark -- --experiment control --full --opponents 1 --family solo --label bots6-solo

# coast-natural screening
npm run test:bot:race-benchmark -- --experiment coast-natural --screening

# Official Difficulty v2 solo and traffic gates
npm run test:bot:race-benchmark -- --experiment control --full --opponents 1 --family solo --difficulties expert
npm run test:bot:race-benchmark -- --experiment difficulty-v2 --full --opponents 1 --family solo --difficulties expert
npm run test:bot:race-benchmark -- --experiment difficulty-v2 --full --opponents 5 --difficulties expert
```

URL benchmarks require `mode=race` (solo mode forces opponents to 0).

E2E: `tests/e2e/bots/bot-coasting.spec.js`, `tests/e2e/bots/stationary-obstacle.spec.js`

## Historical lift-and-coast promotion gates

- Median flying lap ≤ bots.6 +3%; Expert solo ≤10.00 s
- ≥2 valid coast episodes / flying lap (Medium/Hard/Expert); coastRatio 6–25%
- Full-throttle share down ≥15% vs bots.6; no recovery/reset/harmful regression
- Difficulty v2 production `control` now includes real coast parameters
  (`longitudinalCoastEnabled: true`).
