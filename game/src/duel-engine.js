// BotArena duel engine: sealed-bid delivery orders, exactly as briefed.
// 30 orders (size 1-5, ceiling 8-28), each bot starts each leg with 24
// capacity, cost is 3 points per unit, a bid must be an integer above cost
// and not above the ceiling, the lowest valid bid wins, equal bids go to
// seat A (fixed priority, shown in the UI), the winner spends capacity and
// earns bid minus cost. The same orders are played twice, seats swapped.
// An order with no valid bid goes to nobody. Pure and deterministic.

export const ORDERS_PER_DUEL = 30;
export const START_CAPACITY = 24;
export const COST_PER_UNIT = 3;
export const TIE_PRIORITY_SEAT = 'A';

export function hashSeedText(text) {
  let h = 2166136261 >>> 0;
  const s = String(text);
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function seededRandom(seedText) {
  let state = hashSeedText(seedText) || 1;
  return function nextRandom() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateOrders(seed) {
  const rnd = seededRandom('orders:' + seed);
  const orders = [];
  for (let i = 0; i < ORDERS_PER_DUEL; i++) {
    orders.push({
      index: i + 1,
      size: 1 + Math.floor(rnd() * 5),
      ceiling: 8 + Math.floor(rnd() * 21),
    });
  }
  return orders;
}

export function bidValidity(bid, order, capacityLeft) {
  const cost = COST_PER_UNIT * order.size;
  if (bid === null || bid === undefined) return { valid: false, reason: 'pass' };
  if (!Number.isInteger(bid)) return { valid: false, reason: 'not an integer bid' };
  if (capacityLeft < order.size) return { valid: false, reason: 'not enough capacity' };
  if (bid <= cost) return { valid: false, reason: 'at or below cost ' + cost };
  if (bid > order.ceiling) return { valid: false, reason: 'above ceiling ' + order.ceiling };
  return { valid: true, reason: 'valid: cost ' + cost + ' < bid ' + bid + ' <= ceiling ' + order.ceiling };
}

function playLeg(seed, orders, seatABot, seatBBot, leg) {
  const seats = [
    { seat: 'A', bot: seatABot, capacity: START_CAPACITY, score: 0, won: 0 },
    { seat: 'B', bot: seatBBot, capacity: START_CAPACITY, score: 0, won: 0 },
  ];
  const rows = [];
  for (const order of orders) {
    const cost = COST_PER_UNIT * order.size;
    const bids = seats.map((s) => {
      const visibleState = {
        seed, leg, orderIndex: order.index, ordersLeft: ORDERS_PER_DUEL - order.index,
        orderSize: order.size, ceiling: order.ceiling, cost,
        capacityLeft: s.capacity, score: s.score, seat: s.seat,
      };
      let bid = null;
      try { bid = s.bot.bid(visibleState); } catch { bid = null; }
      const check = bidValidity(bid, order, s.capacity);
      return { seat: s.seat, botId: s.bot.id, bid: bid ?? null, ...check };
    });
    const valid = bids.filter((b) => b.valid);
    let winner = null;
    let why;
    if (valid.length === 0) {
      why = 'No valid bid, so this order goes to nobody.';
    } else {
      const lowest = Math.min(...valid.map((b) => b.bid));
      const tied = valid.filter((b) => b.bid === lowest);
      winner = tied.find((b) => b.seat === TIE_PRIORITY_SEAT) || tied[0];
      why = tied.length > 1
        ? 'Equal lowest bids at ' + lowest + ': fixed seat priority gives it to seat A.'
        : 'Lowest valid bid wins: ' + lowest + ' beats ' +
          (valid.length > 1 ? Math.max(...valid.map((b) => b.bid)) : 'a pass / invalid bid') + '.';
    }
    let profit = 0;
    if (winner) {
      const s = seats.find((x) => x.seat === winner.seat);
      profit = winner.bid - cost;
      s.capacity -= order.size;
      s.score += profit;
      s.won += 1;
      why += ' Winner earns bid ' + winner.bid + ' - cost ' + cost + ' = +' + profit +
        ' and spends ' + order.size + ' capacity.';
    }
    rows.push({
      leg, order: order.index, size: order.size, ceiling: order.ceiling, cost,
      bids, winnerSeat: winner ? winner.seat : null,
      winnerBotId: winner ? winner.botId : null, profit, why,
      capacityAfter: { A: seats[0].capacity, B: seats[1].capacity },
      scoreAfter: { A: seats[0].score, B: seats[1].score },
    });
  }
  return {
    leg,
    seatA: seatABot.id, seatB: seatBBot.id,
    scoreA: seats[0].score, scoreB: seats[1].score,
    capacityLeftA: seats[0].capacity, capacityLeftB: seats[1].capacity,
    ordersWonA: seats[0].won, ordersWonB: seats[1].won,
    rows,
  };
}

export function runDuel(seed, botX, botY) {
  const orders = generateOrders(seed);
  const leg1 = playLeg(seed, orders, botX, botY, 1);
  const leg2 = playLeg(seed, orders, botY, botX, 2);
  const totalX = leg1.scoreA + leg2.scoreB;
  const totalY = leg1.scoreB + leg2.scoreA;
  const log = {
    format: 'botarena-duel/1', seed: String(seed),
    botX: botX.id, botY: botY.id, tiePrioritySeat: TIE_PRIORITY_SEAT,
    orders, legs: [leg1, leg2], totalX, totalY,
    winner: totalX > totalY ? botX.id : totalY > totalX ? botY.id : 'draw',
  };
  log.hash = duelLogHash(log);
  return log;
}

export function duelLogHash(log) {
  const { hash, ...rest } = log;
  const text = JSON.stringify(rest);
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const ch = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h2 >>> 0).toString(16).padStart(8, '0') + (h1 >>> 0).toString(16).padStart(8, '0');
}
