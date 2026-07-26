# Bot difficulty profiles

All profiles use the same `Vehicle`, crashcat body, collision shapes, power,
braking, mass, and grip. Difficulty is data applied to perception and driver
control only. There is no rubber-banding or hidden physics multiplier.

`medium` is the default selection. Difficulty v2 is the official hierarchy:
Easy inherits the former Medium behavior, Medium the former Hard behavior,
Hard the former Expert behavior, and Expert uses the new apex-line controller.

| Profile | Target pace | Reaction delay | Control noise | Driving character |
|---------|-------------|----------------|---------------|-------------------|
| Easy | `0.82×` | 3 ticks | `0.012` | Former Medium; approachable but race-capable |
| Medium | `0.94×` | 1 tick | `0.005` | Former Hard; quick and assertive |
| Hard | `1.00×` | 0 ticks | `0` | Former Expert; maximum legal vehicle pace |
| Expert | `1.00×` | 0 ticks | `0` | New apex line, committed passes and bounded pressure |

Racecraft is configured separately from free pace. The controller always
calculates the unobstructed speed plan first, then decides whether the available
pace advantage justifies an attack.

| Profile | Attack distance | Minimum pace advantage | Risk limit | Prepare | Lane change |
|---------|----------------:|-----------------------:|-----------:|--------:|------------:|
| Easy | 15 m | 0.60 m/s | 0.58 | 12 ticks | 0.90 s |
| Medium | 17 m | 0.35 m/s | 0.66 | 6 ticks | 0.75 s |
| Hard | 19 m | 0.20 m/s | 0.72 | 2 ticks | 0.60 s |
| Expert | 19 m | 0.20 m/s | 0.72 | 2 ticks | 0.60 s |

All profiles use nine local corridors spanning up to 90% of the safe usable
track width. Medium can defend rarely; Hard and Expert defend more readily.
Defense is one committed move followed by a 180-tick cooldown, never weaving.
An attacker keeps its chosen side through overlap and confirms a pass only
after the target remains at least 3 m behind for 15 ticks. Contact-experiment
overlays may raise Hard/Expert `passMaxTicks` to `240` (Medium `180`) and enable
traffic styles **during fight only**; they do not change pass-confirmation
thresholds. Easy stays cautious and always resolves to the `control` experiment
overlay.

The immutable legacy source data is in
`js/ai/config/BotDifficultyProfiles.js`; `BotExperiments.js` resolves the
official shifted hierarchy and new Expert into the production `control`
profile. Its main parameter groups are:

- target-speed and lateral-acceleration limits;
- braking margin and throttle aggression;
- steering gain, look-ahead, lateral control, and rate limit;
- deterministic reaction delay and seeded control error;
- collision margin, overtake tolerance, and defense aggression;
- recovery patience and trajectory commitment;
- stability thresholds, racing-line bias, and curvature feed-forward.

## Pace contract

- Easy and Medium must finish supported tracks reliably and without deliberate
  excursions.
- Hard should beat Medium on the supported track set without modified physics.
- Expert targets a clean flying-lap median of `8.35–8.65 s` on the default map,
  with `8.75 s` as the maximum accepted clean result.

The Expert target deliberately measures a clean flying lap: the bot has already
crossed the line once and the stationary player test vehicle is moved outside
the race. The standing-start lap includes grid acceleration and is not part of
the acceptance metric.

The E2E acceptance test uses normal bot input and normal physics:

```bash
npm run test:bot:e2e -- tests/e2e/bots/single-bot-lap.spec.js
```

It does not teleport the bot during a timed lap, alter its body, or disable bot
collisions.

## Seed behavior

Easy, Medium, and Hard can contain small deterministic driver errors. The seed
changes those errors and equal-choice tie-breaks only. It cannot alter the
vehicle or collision system. Expert has zero control noise but still uses the
same stable seed contract for tactical tie-breaking.

## Configuration

Runtime URL:

```text
?opponents=3&botDifficulty=medium&botSeed=12345
```

Test-only historical experiment overlay (ignored outside `?test=1`; production
`control` is the official Difficulty v2 profile):

```text
?test=1&botExperiment=recovery-maneuver&botDifficulty=hard&botSeed=100
```

See [Racecraft experiments](RACECRAFT-EXPERIMENTS.md).

Normal settings persist count and difficulty. In `?test=1`, explicitly supplied
URL values are authoritative and the corresponding controls are locked.
