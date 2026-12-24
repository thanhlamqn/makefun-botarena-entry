// Developer interface: JSON export and import of a full duel log.
// Export is the exact log object the engine produced (seed, orders, both
// legs, every bid, winner, profit, why, running capacity and score, hash).
// Import validates the shape and re-checks the hash before replaying it.
import { duelLogHash } from './duel-engine.js';

export function exportDuelLogJson(log) {
  return JSON.stringify(log, null, 2);
}

export function importDuelLogJson(text) {
  let log;
  try { log = JSON.parse(text); } catch { throw new Error('Not valid JSON.'); }
  if (!log || log.format !== 'botarena-duel/1') throw new Error('Missing format "botarena-duel/1".');
  if (!Array.isArray(log.orders) || log.orders.length !== 30) throw new Error('A duel log holds exactly 30 orders.');
  if (!Array.isArray(log.legs) || log.legs.length !== 2) throw new Error('A duel log holds two legs (seats swapped).');
  for (const leg of log.legs) {
    if (!Array.isArray(leg.rows) || leg.rows.length !== 30) throw new Error('Each leg holds 30 order rows.');
  }
  if (typeof log.seed !== 'string' || !log.botX || !log.botY) throw new Error('Log needs seed, botX and botY.');
  const recomputed = duelLogHash(log);
  if (log.hash && log.hash !== recomputed) {
    throw new Error('Hash mismatch: log says ' + log.hash + ', content hashes to ' + recomputed + '.');
  }
  log.hash = recomputed;
  return log;
}

export const BOT_INTERFACE_EXAMPLE = [
  '// A bot is a plain object. bid() sees only the visible state:',
  '// order size, ceiling, cost, own capacity, orders left, seat, seed.',
  'export const myBot = {',
  "  id: 'my-bot', name: 'My Bot', color: '#7bf1a8',",
  "  strategy: 'One line shown in the arena.',",
  '  bid(state) {',
  '    if (state.capacityLeft < state.orderSize) return null; // pass',
  '    const wanted = state.cost + 2;      // integer, above cost',
  '    return Math.min(wanted, state.ceiling);',
  '  },',
  '};',
  '// Add it to REFERENCE_BOTS in src/reference-bots.js and it appears',
  '// in the arena, replay, leaderboard and version comparison.',
].join('\n');
