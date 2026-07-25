# Bot difficulty profiles

All profiles use the same `Vehicle`, crashcat body, collision shapes, power,
braking, mass, and grip. Difficulty is data applied to perception and driver
control only. There is no rubber-banding or hidden physics multiplier.

`medium` is the default reference profile.

| Profile | Target pace | Reaction delay | Control noise | Driving character |
|---------|-------------|----------------|---------------|-------------------|
| Easy | `0.66×` | 8 ticks | `0.035` | Conservative speed, wide safety margins, patient recovery |
| Medium | `0.82×` | 3 ticks | `0.012` | Balanced reference behavior |
| Hard | `0.94×` | 1 tick | `0.005` | Later braking, stronger racing-line use, more overtaking |
| Expert | `1.00×` | 0 ticks | `0` | Maximum legal vehicle pace, deterministic racing line |

Racecraft is configured separately from free pace. The controller always
calculates the unobstructed speed plan first, then decides whether the available
pace advantage justifies an attack.

| Profile | Attack distance | Minimum pace advantage | Risk limit | Prepare | Lane change |
|---------|----------------:|-----------------------:|-----------:|--------:|------------:|
| Easy | 12 m | 1.00 m/s | 0.48 | 18 ticks | 1.10 s |
| Medium | 15 m | 0.60 m/s | 0.58 | 12 ticks | 0.90 s |
| Hard | 17 m | 0.35 m/s | 0.66 | 6 ticks | 0.75 s |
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

The complete immutable parameter data is in
`js/ai/config/BotDifficultyProfiles.js`. Its main groups are:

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
- Expert is tuned so its best clean flying lap on the default map is at most
  `10.00 s`.

The Expert target deliberately measures a clean flying lap: the bot has already
crossed the line once and the stationary player test vehicle is moved outside
the race. The standing-start lap includes grid acceleration and is not the
10-second acceptance metric.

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

Test-only experiment overlay (ignored outside `?test=1`; production = `control`):

```text
?test=1&botExperiment=recovery-maneuver&botDifficulty=hard&botSeed=100
```

See [Racecraft experiments](RACECRAFT-EXPERIMENTS.md).

Normal settings persist count and difficulty. In `?test=1`, explicitly supplied
URL values are authoritative and the corresponding controls are locked.
