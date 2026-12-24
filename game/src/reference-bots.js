// Built-in deterministic reference bots. A bot is an object with an id, a
// name, a one-line strategy, and bid(visibleState) returning an integer bid
// or null to pass. visibleState: { seed, leg, orderIndex, ordersLeft,
// orderSize, ceiling, cost, capacityLeft, score, seat }.
import { seededRandom } from './duel-engine.js';

function clampBid(state, wanted) {
  if (state.capacityLeft < state.orderSize) return null;
  const bid = Math.min(state.ceiling, Math.max(state.cost + 1, Math.round(wanted)));
  return bid > state.cost && bid <= state.ceiling ? bid : null;
}

export const sprintBot = {
  id: 'sprint', name: 'Sprint', color: '#ff7847',
  strategy: 'Bids cost + 1 to win volume before capacity runs out.',
  bid: (s) => clampBid(s, s.cost + 1),
};

export const margeBot = {
  id: 'marge', name: 'Marge', color: '#ffd166',
  strategy: 'Bids for margin: about 62% of the ceiling, never thin.',
  bid: (s) => (s.ceiling - s.cost < 3 ? null : clampBid(s, s.ceiling * 0.62)),
};

export const taktikBot = {
  id: 'taktik', name: 'Taktik', color: '#4cc9f0',
  strategy: 'Adapts to capacity left vs orders left: scarce capacity bids up, spare capacity bids down.',
  bid: (s) => {
    const pressure = s.ordersLeft === 0 ? 0 : s.capacityLeft / (s.ordersLeft + 1);
    const share = pressure > 1.1 ? 0.38 : pressure > 0.65 ? 0.52 : 0.72;
    return clampBid(s, s.cost + (s.ceiling - s.cost) * share);
  },
};

export const taktikV2Bot = {
  id: 'taktik-v2', name: 'Taktik v2', color: '#4361ee',
  strategy: 'Taktik retuned: values profit per capacity unit and passes on thin large orders.',
  bid: (s) => {
    const marginPerUnit = (s.ceiling - s.cost) / s.orderSize;
    if (marginPerUnit < 1.2 && s.ordersLeft > 6) return null;
    const pressure = s.ordersLeft === 0 ? 0 : s.capacityLeft / (s.ordersLeft + 1);
    const share = pressure > 1.0 ? 0.30 : pressure > 0.6 ? 0.46 : 0.66;
    return clampBid(s, s.cost + (s.ceiling - s.cost) * share);
  },
};

export const zufallFixBot = {
  id: 'zufall-fix', name: 'Zufall-fix', color: '#b8f135',
  strategy: 'Seeded pseudo-random bid between cost + 1 and the ceiling. Same seed, same bids.',
  bid: (s) => {
    const rnd = seededRandom(['zufall', s.seed, s.leg, s.orderIndex, s.seat].join(':'));
    if (rnd() < 0.12) return null;
    return clampBid(s, s.cost + 1 + rnd() * Math.max(0, s.ceiling - s.cost - 1));
  },
};

export const sniperBot = {
  id: 'sniper', name: 'Sniper', color: '#f72585',
  strategy: 'Passes unless the ceiling leaves fat margin per unit, then bids to take it.',
  bid: (s) => {
    const marginPerUnit = (s.ceiling - s.cost) / s.orderSize;
    if (marginPerUnit < 2.4 && s.ordersLeft > 4) return null;
    return clampBid(s, s.cost + (s.ceiling - s.cost) * 0.45);
  },
};

export const REFERENCE_BOTS = [sprintBot, margeBot, taktikBot, zufallFixBot, sniperBot, taktikV2Bot];
export const VERSION_BOTS = [taktikBot, taktikV2Bot, sprintBot, margeBot];

export function botById(id) {
  return REFERENCE_BOTS.find((b) => b.id === id) || taktikBot;
}
