# Racecraft experiments (`1.1.0-bots.7`)

Production `control` still uses bots.6 longitudinal feed-forward.
Lift-and-coast ships first as test-only `coast-natural` (`?test=1&botExperiment=coast-natural`).
DebugBridge **v8**. Benchmark report format **6**. Replay remains v1.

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
```

URL benchmarks require `mode=race` (solo mode forces opponents to 0).

E2E: `tests/e2e/bots/bot-coasting.spec.js`, `tests/e2e/bots/stationary-obstacle.spec.js`

## Promotion gates (`coast-natural` → `control`)

- Median flying lap ≤ bots.6 +3%; Expert solo ≤10.00 s
- ≥2 valid coast episodes / flying lap (Medium/Hard/Expert); coastRatio 6–25%
- Full-throttle share down ≥15% vs bots.6; no recovery/reset/harmful regression
- Then copy the same coast params into production `control` (`longitudinalCoastEnabled: true`)
