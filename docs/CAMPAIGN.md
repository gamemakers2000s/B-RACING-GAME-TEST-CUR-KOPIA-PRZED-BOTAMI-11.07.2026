# Campaign / Season MVP

## Player flow

Campaign is the third action in Lobby → Race setup. The hub owns exactly three
save slots. An empty slot opens setup, an active slot opens the season overview,
a corrupted slot is fail-closed and can only be deleted, and a completed slot
whose archive write failed exposes Retry archive.

The season overview shows the four-round calendar and current standings. Round
preview shows the stored grid before navigating to the race. Escape moves back
one campaign screen at a time, then returns to ordinary race setup.

## Locked season contract

- Field: player `0`, Vex `1001`, Rook `1002`, Nova `1003`, Mako `1004`, Jinx `1005`.
- Calendar: `sprint-straight` (1 sprint), deterministic order of `default` and
  `default1` (3 laps each), then `default2` (5 laps).
- Points: `10 / 7 / 5 / 3 / 2 / 1`.
- Ties: points, wins, second places, third places, latest-round finish, lower ID.
- Round one puts the player last. Later rounds use reverse championship order.
- Default roster difficulty is Expert / Hard / Hard / Medium / Easy. Uniform
  Easy, Medium, Hard and Expert presets are also available.
- Round seed, per-bot seeds, grid, car models and difficulty are persisted and
  reused. Campaign code does not use `Math.random()`.

A campaign race always uses Race mode and five bots. The standard Solo and Race
contracts remain unchanged.

## Finish and classification

When the player finishes, their input is locked to neutral. Bots continue for up
to 10 seconds of simulation time; the race finalizes sooner if every driver has
finished. Finishers rank by finish order. Remaining drivers are classified by
race distance when the window expires. Points are committed once.

## Persistence and recovery

Normal storage keys start with `racing.campaign.`; `?test=1` uses
`racing.test.campaign.`. Saves include `schemaVersion`, rules/scoring/roster
versions, campaign ID, slot, deterministic calendar, results and standings.
Unknown versions, malformed JSON and invalid IDs/grids/classifications are
rejected instead of partially loaded.

Completion writes and verifies the immutable archive entry before deleting the
slot. If archive storage fails, the slot remains `completed-pending-archive` and
Retry archive is available. Round commits and successful archive lookups are
idempotent.

## Round deep links

A launch URL contains only the canonical campaign identity fields (plus benign
flags such as test/debug):

```text
?campaignSlot=1&campaignId=campaign-...&campaignRound=0
```

At boot these values are checked against the current save. Missing, stale,
completed or hand-edited links fail closed to the campaign hub before a track is
loaded. Valid links force the stored track, layout, laps, grid, bot roster,
models, difficulty and seeds.

## Main modules and tests

- Domain and persistence: `js/campaign/`
- Campaign UI: `js/ui/campaign/`, integrated by `js/ui/lobby/Lobby.js`
- Gameplay integration: `js/app/GameApp.js`, `js/race/RaceSession.js`
- Unit coverage: `tests/unit/campaign-*.test.js` and RaceSession/BotConfig tests
- Browser flow: `npm run test:campaign`