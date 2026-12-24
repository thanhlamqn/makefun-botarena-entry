// Leaderboard (round-robin) and version comparison, both driven by the
// real duel engine on fixed seed sets so every number is reproducible.
import { runDuel } from './duel-engine.js';
import { REFERENCE_BOTS, botById } from './reference-bots.js';

export const LEAGUE_SEEDS = ['league-1', 'league-2', 'league-3'];
export const COMPARE_SEEDS = ['cmp-1', 'cmp-2', 'cmp-3', 'cmp-4', 'cmp-5'];

export function runRoundRobinLeaderboard(bots = REFERENCE_BOTS, seeds = LEAGUE_SEEDS) {
  const table = new Map(bots.map((b) => [b.id, {
    bot: b, played: 0, wins: 0, draws: 0, losses: 0, points: 0, scoreSum: 0,
  }]));
  const duels = [];
  for (let i = 0; i < bots.length; i++) {
    for (let j = i + 1; j < bots.length; j++) {
      for (const seed of seeds) {
        // Each duel already plays both seat orders (leg 2 swaps seats).
        const log = runDuel(seed, bots[i], bots[j]);
        duels.push(log);
        const a = table.get(bots[i].id), b = table.get(bots[j].id);
        a.played++; b.played++;
        a.scoreSum += log.totalX; b.scoreSum += log.totalY;
        if (log.winner === 'draw') { a.draws++; b.draws++; a.points += 1; b.points += 1; }
        else if (log.winner === bots[i].id) { a.wins++; b.losses++; a.points += 3; }
        else { b.wins++; a.losses++; b.points += 3; }
      }
    }
  }
  const rows = [...table.values()]
    .map((r) => ({ ...r, avgScore: r.played ? r.scoreSum / r.played : 0 }))
    .sort((x, y) => y.points - x.points || y.avgScore - x.avgScore || x.bot.name.localeCompare(y.bot.name));
  return { rows, duels, seeds };
}

export function compareBotVersions(versionX, versionY, opponentIds, seeds = COMPARE_SEEDS) {
  const perOpponent = [];
  const changedOrders = [];
  let totals = { xWins: 0, yWins: 0, draws: 0, xScore: 0, yScore: 0, duels: 0 };
  for (const oppId of opponentIds) {
    const opp = botById(oppId);
    const row = { opponent: opp, xWins: 0, yWins: 0, draws: 0, xScore: 0, yScore: 0 };
    for (const seed of seeds) {
      const logX = runDuel(seed, versionX, opp);
      const logY = runDuel(seed, versionY, opp);
      totals.duels++; totals.xScore += logX.totalX; totals.yScore += logY.totalX;
      row.xScore += logX.totalX; row.yScore += logY.totalX;
      const xWon = logX.winner === versionX.id, yWon = logY.winner === versionY.id;
      if (xWon && !yWon) { row.xWins++; totals.xWins++; }
      else if (yWon && !xWon) { row.yWins++; totals.yWins++; }
      else { row.draws++; totals.draws++; }
      for (let leg = 0; leg < 2; leg++) {
        for (let k = 0; k < 30; k++) {
          const rx = logX.legs[leg].rows[k], ry = logY.legs[leg].rows[k];
          const xTook = rx.winnerBotId === versionX.id, yTook = ry.winnerBotId === versionY.id;
          if (xTook !== yTook || (xTook && rx.profit !== ry.profit)) {
            changedOrders.push({
              seed, opponent: opp.name, leg: leg + 1, order: rx.order,
              size: rx.size, ceiling: rx.ceiling,
              xResult: xTook ? 'won +' + rx.profit : 'lost/passed',
              yResult: yTook ? 'won +' + ry.profit : 'lost/passed',
            });
          }
        }
      }
    }
    perOpponent.push(row);
  }
  return { versionX, versionY, seeds, perOpponent, changedOrders, totals };
}
