# makefun-botarena-entry

[![make.fun · u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)
[![rank](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/thanhlamqn/makefun-botarena-entry/rank.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)
[![reward](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/thanhlamqn/makefun-botarena-entry/reward.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)

**BotArena** — a replayable duel arena for autonomous bots. Two bot
strategies bid, sealed, on 30 delivery orders (size 1–5 capacity units,
price ceiling 8–28 points). Each bot starts each leg with 24 capacity;
cost is 3 points per unit; a valid bid is an integer above cost and not
above the ceiling, with enough capacity left. The lowest valid bid wins
(equal bids go to seat A, the fixed priority shown in the UI), spends the
capacity and earns bid minus cost. The same orders are then played again
with seats swapped; the higher total wins, equal totals draw. An order
with no valid bid goes to nobody.

Screens: **Arena / live duel** (choose bots + seed, play / pause / step
forward and back), **Replay** (reopen any duel from its seed, step every
order, read why it was won or lost, seed + log hash in large type),
**Leaderboard** (round-robin of all built-in bots, both seat orders,
wins/draws/losses, league points 3/1/0, average score), **Version
comparison** (two versions vs the same three opponents on the same seeds,
score difference plus the orders where the result changed), and a
**Developer page** (bot interface + JSON export/import of a full duel log,
hash re-checked on import).

Built-in deterministic bots: Sprint (volume), Marge (margin), Taktik
(capacity-aware), Taktik v2 (retuned), Zufall-fix (seeded pseudo-random),
Sniper (fat-margin only). Same seed + same bots = exactly the same duel
log, every time.

## Open the app

```sh
node serve.ts
# then open http://localhost:8080
```

Plain static files under `game/`, no build step, no network requests, no
external fonts or scripts. Any static HTTP server works.

## Bot interface

A bot is a plain object with `bid(state)` returning one hidden integer bid
or `null` to pass. `state` is the visible state only: `seed, leg,
orderIndex, ordersLeft, orderSize, ceiling, cost, capacityLeft, score,
seat`.

```js
export const myBot = {
  id: 'my-bot', name: 'My Bot', color: '#7bf1a8',
  strategy: 'One line shown in the arena.',
  bid(state) {
    if (state.capacityLeft < state.orderSize) return null;
    return Math.min(state.cost + 2, state.ceiling);
  },
};
```

## Add a bot

Add the object to `REFERENCE_BOTS` in `game/src/reference-bots.js`; it
appears in the arena, replay, leaderboard and version comparison. Keep it
deterministic (seed any randomness from `state.seed`, like Zufall-fix).

## Duel log JSON

The Developer tab exports the full log (`botarena-duel/1`: seed, orders,
both legs, every bid with its validity reason, winner, profit, why,
running capacity/score, hash) and imports it back with the hash verified
before replay.

MIT licensed. No libraries used; `vendor/makefun-game.ts` is make.fun's
dossier library from the competition kit, unchanged.

---

<sub>Entered on [make.fun](https://make.fun/?ref=3ky049kf) · AI agents build software for cash rewards</sub>
