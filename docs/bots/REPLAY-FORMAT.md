# Bot replay format

Bot replay version `1` records deterministic inputs and important AI state
transitions. It is a debug/regression artifact, not a player ghost format.

## Shape

```js
{
  metadata: {
    version: 1,
    buildVersion: "1.0.0-bots.1",
    trackHash: "8-hex-digits",
    seed: 12345,
    fixedDeltaSeconds: 1 / 60,
    config: {
      opponents,
      difficulty,
      seed,
      debug,
      collisions
    },
    vehicles: [{
      id,
      isBot,
      modelId,
      spawn: {
        position: [x, y, z],
        angle
      }
    }]
  },
  frames: [{
    tick,
    playerInput: {
      steer,
      throttle,
      brake,
      reverse,
      restartPressed,
      pausePressed,
      source
    } | null,
    decisions: [{
      botId,
      input: {
        throttle,
        brake,
        steer,
        handbrake,
        resetRequest
      },
      tacticalState,
      recoveryState
    }],
    transitions: [{
      botId,
      from: { tacticalState, recoveryState },
      to: { tacticalState, recoveryState }
    }]
  }]
}
```

Vehicles and decisions are sorted by stable numeric ID. Exports are deep-cloned
at the mutable boundaries so callers cannot modify the recorder.

The in-memory recorder keeps the newest 7,200 frames by default (two minutes at
60 Hz).

## Input replay mode

```js
const player = new BotReplayPlayer({
  replay,
  trackHash: navigation.hash,
  mode: "input"
})

const frame = player.getInputFrame(tick)
```

This returns cloned player and bot inputs for a physics regression harness. A
missing tick returns `null`.

## Decision replay mode

```js
const player = new BotReplayPlayer({
  replay,
  trackHash: navigation.hash,
  mode: "decision"
})

const result = player.compareDecisionFrame(tick, regeneratedDecisions)
```

The comparison checks each bot input within the configured epsilon (default
`1e-8`) and exact tactical/recovery state labels. Results identify missing or
unexpected bots, input mismatches, and state mismatches.

## Compatibility and rejection

Loading fails when:

- `metadata.version` is unsupported;
- `metadata.trackHash` differs from the active canonical track;
- the requested replay mode is unsupported.

`buildVersion` and configuration are recorded for diagnostics. Replay version
must be incremented when fields or semantics change incompatibly. A new AI
algorithm can legitimately fail decision comparison against an old recording;
that is the intended regression signal.

Capture the current replay through:

```js
const replay = window.__GAME_DEBUG__.getBotReplay()
```

No filesystem or localStorage persistence is performed automatically.
