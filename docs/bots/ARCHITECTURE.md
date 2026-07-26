# Bot architecture

The bot runtime is a deterministic, CPU-only driving system. It does not use
reinforcement learning, a per-track recording, a backend, or a separate vehicle
simulation.

## Tick data flow

Every fixed simulation tick follows this boundary:

```text
VehicleRegistry
    ↓
progress for every active vehicle
    ↓
one immutable BotWorldSnapshot
    ↓
BotSystem decisions in ascending stable botId order
    ↓
buffered BotInput values
    ↓
BotDriver
    ↓
VehicleEntity → Vehicle → crashcat physics
```

All bots decide from the same snapshot. `BotManager` does not apply any bot's
input until every bot has completed its decision. Rendering and the debug
overlay are downstream observers and cannot affect this flow.

## Vehicle boundary

The player and bots are both created by `VehicleFactory`, registered in
`VehicleRegistry`, and run the same `Vehicle` implementation and crashcat rigid
body. The only driving command a bot can produce is:

```js
{
  throttle,     // 0..1
  brake,        // 0..1
  steer,        // -1..1
  handbrake,    // boolean
  resetRequest  // boolean; catastrophic out-of-world recovery only
}
```

The input is normalized before it reaches the vehicle. Bot code must not change
a vehicle transform, velocity, force, power, grip, mass, braking, or collision
rules. Difficulty profiles change driver decisions only.

Audio is a downstream observer: `GameApp` drives per-vehicle `GameAudio` voices
from post-update `Vehicle` state (engine, skid, impacts). It does not feed the
decision loop.

## Module responsibilities

| Area | Responsibility |
|------|----------------|
| `BotManager` | Stable roster, shared snapshot, ordered decisions, buffered input application, telemetry, hashes, replay |
| `BotSystem` | Per-bot orchestration and state |
| `BotWorldSnapshotBuilder` | Immutable observation of all registered vehicles |
| `track/` | Topology validation, distance-sampled path, curvature, speed profile, projection, `TrackHash` |
| `progress/` | Path cursor, longitudinal progress, lap and wrong-way tracking |
| `control/` | Path following, target speed, throttle/brake, stability |
| `tactics/` | Opponent prediction, collision risk, local trajectories, follow/overtake/avoid states |
| `tactics/ContactPolicy.js` | Classifies pass corridors as `SAFE`, `CONTROLLED_CONTACT`, or `FORBIDDEN` |
| `recovery/` | Stuck detection, reverse, realignment, return to path; cause-specific detect thresholds |
| `config/BotExperiments.js` | Official `control` profile plus test-only decision-parameter overlays (`botExperiment`) |
| `debug/` | Read-only visualization, tick telemetry, state hashing, replay |
| `drivers/BotDriver.js` | Stores normalized bot input for the shared vehicle layer |
| `vehicles/` | Common player/bot entity, factory, registry and lifecycle |

## Experiment overlay

Under `?test=1&botExperiment=<id>`, `resolveBotProfile()` merges a frozen
decision-parameter overlay onto the base difficulty profile. The overlay may
tighten recovery detect/phase budgets, allow controlled contact, or enable
fight-only traffic styles. It never changes vehicle physics or collision
shapes. Production and missing/invalid ids resolve to the official Difficulty
v2 `control` profile. Easy always stays on `control`. See
[Racecraft experiments](RACECRAFT-EXPERIMENTS.md).

## Stable identity and spawning

The player ID is `0`. Bot IDs are `1001` through `1005`. The spawn grid is
generated in the stable order player, then ascending bot ID. Each bot receives a
seed derived from `(globalSeed, botId, raceId)` without consuming another bot's
PRNG stream.

## Recovery boundary

Ordinary mistakes never teleport a bot. Recovery progresses through braking,
reverse, realignment, return-to-path, and cooldown states. Detect patience is
cause-specific (`wrongWay`, `noProgress`, `collisionStall`, `offTrack`) when an
experiment overlay supplies those thresholds; `control` uses the promoted
Difficulty v2 mapping. If an attempt fails, the bot repeats the physical maneuver
with the deterministic steering direction alternated.

`HARD_RESET_REQUESTED` is reserved for a rigid body that has physically fallen
below the playable world. `GameApp`, not `BotSystem`, performs that emergency
mutation, and the destination is the bot's own starting grid slot. There is no
mid-track reset pose.

## Failure behavior

An invalid track prevents bot creation but does not prevent the player from
using the game. A decision exception is recorded in telemetry and produces the
safe input `{ throttle: 0, brake: 1, steer: 0, handbrake: false,
resetRequest: false }`.

Related contracts:

- [Track navigation](TRACK-NAVIGATION-CONTRACT.md)
- [Determinism](DETERMINISM.md)
- [Difficulty profiles](DIFFICULTY-PROFILES.md)
- [Racecraft experiments](RACECRAFT-EXPERIMENTS.md)
- [Debugging](DEBUGGING.md)
- [Replay format](REPLAY-FORMAT.md)
- [Known limitations](KNOWN-LIMITATIONS.md)
