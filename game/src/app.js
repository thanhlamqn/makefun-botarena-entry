// BotArena UI: arena, replay, leaderboard, version comparison, developer.
// Every screen renders from runDuel() logs - no hard-coded results.
import { runDuel, START_CAPACITY } from './duel-engine.js';
import { REFERENCE_BOTS, VERSION_BOTS, botById } from './reference-bots.js';
import { runRoundRobinLeaderboard, compareBotVersions, LEAGUE_SEEDS, COMPARE_SEEDS } from './league-and-compare.js';
import { exportDuelLogJson, importDuelLogJson, BOT_INTERFACE_EXAMPLE } from './duel-log-export-import.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

let duel = null;       // current arena/replay log
let step = 0;          // 0..60 orders revealed
let timer = null;

function fillSelect(el, bots, value) {
  el.innerHTML = bots.map((b) => '<option value="' + b.id + '">' + esc(b.name) + '</option>').join('');
  el.value = value;
}
fillSelect($('sel-x'), REFERENCE_BOTS, 'taktik');
fillSelect($('sel-y'), REFERENCE_BOTS, 'sprint');
fillSelect($('rep-x'), REFERENCE_BOTS, 'taktik');
fillSelect($('rep-y'), REFERENCE_BOTS, 'sprint');
fillSelect($('cmp-x'), VERSION_BOTS, 'taktik');
fillSelect($('cmp-y'), VERSION_BOTS, 'taktik-v2');

function flatRows(log) { return [...log.legs[0].rows, ...log.legs[1].rows]; }

function botCard(log, row, seat) {
  const leg = log.legs[row ? row.leg - 1 : 0];
  const botId = seat === 'A' ? leg.seatA : leg.seatB;
  const bot = botById(botId);
  const bid = row ? row.bids.find((b) => b.seat === seat) : null;
  const cap = row ? row.capacityAfter[seat] : START_CAPACITY;
  const score = row ? row.scoreAfter[seat] : 0;
  const total = botId === log.botX
    ? (step > 30 ? log.legs[0].scoreA + (row ? row.scoreAfter.B : 0) : score)
    : (step > 30 ? log.legs[0].scoreB + (row ? row.scoreAfter.A : 0) : score);
  const isWinner = row && row.winnerSeat === seat;
  return '<div class="botcard' + (isWinner ? ' winner' : '') + '" style="border-top-color:' + bot.color + '">' +
    '<div class="seat">Seat ' + seat + (seat === 'A' ? ' · tie priority' : '') + ' · leg ' + leg.leg + (leg.leg === 2 ? ' (seats swapped)' : '') + '</div>' +
    '<div class="name" style="color:' + bot.color + '">' + esc(bot.name) + '</div>' +
    '<div class="strat">' + esc(bot.strategy) + '</div>' +
    '<div class="bid">' + (bid ? (bid.bid === null ? 'PASS' : bid.bid) : '—') +
    ' <small>' + (bid ? (bid.valid ? 'valid bid' : esc(bid.reason)) : 'sealed bid') + '</small></div>' +
    '<div class="meter"><i style="width:' + Math.round(cap / START_CAPACITY * 100) + '%;background:' + bot.color + '"></i></div>' +
    '<div class="stats"><span>Capacity left <b>' + cap + '</b>/24</span>' +
    '<span>Leg score <b>' + score + '</b></span><span>Duel total <b>' + total + '</b></span></div></div>';
}

function stageHtml(log, row) {
  const order = row
    ? '<div class="ordercard"><div class="lbl">Order ' + row.order + ' / 30 · leg ' + row.leg + '</div>' +
      '<div class="big">' + row.size + ' units</div>' +
      '<div>ceiling <b>' + row.ceiling + '</b> · cost <b>' + row.cost + '</b> (3/unit)</div>' +
      '<div class="lbl" style="margin-top:8px">' +
      (row.winnerSeat ? '→ seat ' + row.winnerSeat + ' wins +' + row.profit : '→ nobody (no valid bid)') +
      '</div></div>'
    : '<div class="ordercard"><div class="lbl">Ready</div><div class="big">30 orders</div>' +
      '<div>Press play or step forward.<br>Lowest valid bid wins each order.</div></div>';
  return '<div class="stage">' + botCard(log, row, 'A') + order + botCard(log, row, 'B') + '</div>';
}

function rowsTable(log, upto, lastN) {
  const rows = flatRows(log).slice(0, upto).slice(-lastN);
  if (!rows.length) return '<p class="sub">No orders revealed yet.</p>';
  const name = (id) => esc(botById(id).name);
  return '<table><tr><th>Leg</th><th>#</th><th>Size</th><th>Ceiling</th><th>Cost</th>' +
    '<th>Seat A bid</th><th>Seat B bid</th><th>Winner</th><th>Profit</th><th>Capacity A/B</th><th>Score A/B</th></tr>' +
    rows.map((r, i) => '<tr' + (i === rows.length - 1 ? ' class="now"' : '') + '><td>' + r.leg + '</td><td>' + r.order +
      '</td><td>' + r.size + '</td><td>' + r.ceiling + '</td><td>' + r.cost + '</td><td>' +
      (r.bids[0].bid ?? 'pass') + '</td><td>' + (r.bids[1].bid ?? 'pass') + '</td><td>' +
      (r.winnerBotId ? name(r.winnerBotId) + ' (' + r.winnerSeat + ')' : 'nobody') + '</td><td>' +
      (r.winnerSeat ? '+' + r.profit : '0') + '</td><td>' + r.capacityAfter.A + ' / ' + r.capacityAfter.B +
      '</td><td>' + r.scoreAfter.A + ' / ' + r.scoreAfter.B + '</td></tr>').join('') + '</table>';
}

function stripHtml(log, upto) {
  const rows = flatRows(log);
  return rows.map((r, i) => {
    let cls = '';
    if (i < upto) cls = r.winnerSeat === 'A' ? 'done-a' : r.winnerSeat === 'B' ? 'done-b' : 'done-none';
    if (i === upto - 1) cls += ' now';
    return '<i class="' + cls + '">' + (i % 30 + 1) + '</i>';
  }).join('');
}

function verdict(log) {
  if (step < 60) return 'Order ' + step + ' / 60 revealed';
  return log.winner === 'draw'
    ? 'Draw ' + log.totalX + ' – ' + log.totalY
    : botById(log.winner).name + ' wins the duel ' + Math.max(log.totalX, log.totalY) + ' – ' + Math.min(log.totalX, log.totalY);
}

function renderArena() {
  const row = step > 0 ? flatRows(duel)[step - 1] : null;
  $('arena-seed').textContent = duel.seed;
  $('arena-hash').textContent = duel.hash.slice(0, 12);
  $('arena-progress').textContent = verdict(duel);
  $('arena-stage').innerHTML = stageHtml(duel, row);
  $('arena-strip').innerHTML = stripHtml(duel, step);
  $('arena-rows').innerHTML = rowsTable(duel, step, 6);
}
function renderReplay() {
  const row = step > 0 ? flatRows(duel)[step - 1] : null;
  $('replay-seed').textContent = duel.seed;
  $('replay-hash').textContent = duel.hash.slice(0, 12);
  $('replay-progress').textContent = verdict(duel);
  $('rep-slider').value = step;
  $('replay-stage').innerHTML = stageHtml(duel, row);
  $('replay-why').innerHTML = row
    ? '<b>Why order ' + row.order + ' (leg ' + row.leg + ') ended this way:</b> ' + esc(row.why) +
      '<br>Seat A: ' + esc(row.bids[0].reason) + ' · Seat B: ' + esc(row.bids[1].reason) + '.'
    : 'Step forward: each order explains itself — validity, lowest bid, tie priority, profit.';
  $('replay-rows').innerHTML = rowsTable(duel, step, 5);
}
function renderBoth() { renderArena(); renderReplay(); }

function newDuel(seed, xId, yId, atStep) {
  duel = runDuel(seed || 'arena-42', botById(xId), botById(yId));
  step = Math.max(0, Math.min(60, atStep || 0));
  stopPlay();
  renderBoth();
}
function stopPlay() { if (timer) { clearInterval(timer); timer = null; $('btn-play').textContent = '▶ Play'; } }

$('btn-new').onclick = () => newDuel($('inp-seed').value.trim(), $('sel-x').value, $('sel-y').value, 0);
$('btn-fwd').onclick = () => { step = Math.min(60, step + 1); renderBoth(); };
$('btn-back').onclick = () => { step = Math.max(0, step - 1); renderBoth(); };
$('btn-play').onclick = () => {
  if (timer) { stopPlay(); return; }
  if (step >= 60) step = 0;
  $('btn-play').textContent = '⏸ Pause';
  timer = setInterval(() => {
    step = Math.min(60, step + 1); renderBoth();
    if (step >= 60) stopPlay();
  }, 650);
};
$('btn-replay-open').onclick = () => newDuel($('rep-seed').value.trim(), $('rep-x').value, $('rep-y').value, 0);
$('btn-rep-fwd').onclick = () => { step = Math.min(60, step + 1); renderBoth(); };
$('btn-rep-back').onclick = () => { step = Math.max(0, step - 1); renderBoth(); };
$('rep-slider').oninput = (e) => { step = Number(e.target.value); renderBoth(); };

function renderLeague() {
  const { rows, duels } = runRoundRobinLeaderboard();
  $('league-method').textContent = 'Each pair duels on seeds ' + LEAGUE_SEEDS.join(', ') +
    '; every duel plays both seat orders (leg 2 swaps seats). ' + duels.length +
    ' duels. League points: 3 per win, 1 per draw. Average score is duel total (both legs).';
  $('league-table').innerHTML = '<table><tr><th>#</th><th>Bot</th><th>Strategy</th><th>Played</th>' +
    '<th>Wins</th><th>Draws</th><th>Losses</th><th>League points</th><th>Average score</th></tr>' +
    rows.map((r, i) => '<tr><td>' + (i + 1) + '</td><td><b style="color:' + r.bot.color + '">' + esc(r.bot.name) +
      '</b></td><td>' + esc(r.bot.strategy) + '</td><td>' + r.played + '</td><td>' + r.wins + '</td><td>' +
      r.draws + '</td><td>' + r.losses + '</td><td><b>' + r.points + '</b></td><td>' +
      r.avgScore.toFixed(1) + '</td></tr>').join('') + '</table>';
  $('league-devstrip').innerHTML = '<b>Developer:</b> a bot is <code>bid(state) → integer | null</code> ' +
    '(visible state: size, ceiling, cost, capacity, orders left, seat, seed). ' +
    'Full duel logs export / import as JSON on the Developer tab, hash re-checked on import.';
}

function renderCompare() {
  const x = botById($('cmp-x').value), y = botById($('cmp-y').value);
  const opponents = REFERENCE_BOTS.filter((b) => b.id !== x.id && b.id !== y.id).slice(0, 3).map((b) => b.id);
  const c = compareBotVersions(x, y, opponents);
  $('compare-method').textContent = 'vs ' + opponents.map((id) => botById(id).name).join(', ') +
    ' · seeds ' + COMPARE_SEEDS.join(', ');
  const diff = c.totals.yScore - c.totals.xScore;
  $('compare-out').innerHTML =
    '<div class="whybox"><b>' + esc(y.name) + ' vs ' + esc(x.name) + ':</b> total score ' +
    c.totals.yScore + ' vs ' + c.totals.xScore + ' (' + (diff >= 0 ? '+' : '') + diff + '), ' +
    'duels won head-to-head on identical tasks: Y ' + c.totals.yWins + ' · X ' + c.totals.xWins +
    ' · level ' + c.totals.draws + ' of ' + c.totals.duels + ' paired duels. ' +
    c.changedOrders.length + ' orders changed result.</div>' +
    '<table><tr><th>Opponent</th><th>' + esc(x.name) + ' score</th><th>' + esc(y.name) +
    ' score</th><th>Difference</th><th>Paired duels X / level / Y</th></tr>' +
    c.perOpponent.map((r) => '<tr><td><b style="color:' + r.opponent.color + '">' + esc(r.opponent.name) +
      '</b></td><td>' + r.xScore + '</td><td>' + r.yScore + '</td><td>' +
      (r.yScore - r.xScore >= 0 ? '+' : '') + (r.yScore - r.xScore) + '</td><td>' +
      r.xWins + ' / ' + r.draws + ' / ' + r.yWins + '</td></tr>').join('') + '</table>' +
    '<h3>Orders where the result changed (first 8 of ' + c.changedOrders.length + ')</h3>' +
    '<table><tr><th>Seed</th><th>Opponent</th><th>Leg</th><th>Order</th><th>Size</th><th>Ceiling</th><th>' +
    esc(x.name) + '</th><th>' + esc(y.name) + '</th></tr>' +
    c.changedOrders.slice(0, 8).map((o) => '<tr><td>' + esc(o.seed) + '</td><td>' + esc(o.opponent) +
      '</td><td>' + o.leg + '</td><td>' + o.order + '</td><td>' + o.size + '</td><td>' + o.ceiling +
      '</td><td>' + esc(o.xResult) + '</td><td>' + esc(o.yResult) + '</td></tr>').join('') + '</table>';
}
$('btn-compare').onclick = renderCompare;

$('dev-interface').textContent = BOT_INTERFACE_EXAMPLE;
$('btn-export').onclick = () => {
  $('dev-json').value = exportDuelLogJson(duel);
  $('dev-status').textContent = 'Exported seed ' + duel.seed + ' · hash ' + duel.hash.slice(0, 12);
};
$('btn-download').onclick = () => {
  const blob = new Blob([exportDuelLogJson(duel)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'botarena-duel-' + duel.seed + '.json';
  a.click();
  URL.revokeObjectURL(a.href);
};
$('btn-import').onclick = () => {
  try {
    duel = importDuelLogJson($('dev-json').value);
    step = 60;
    $('dev-status').textContent = 'Imported OK · hash verified ' + duel.hash.slice(0, 12);
    renderBoth();
    showScreen('replay');
  } catch (err) {
    $('dev-status').textContent = 'Import refused: ' + err.message;
  }
};

function showScreen(name) {
  document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('on', s.id === 'screen-' + name));
  document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('on', b.dataset.screen === name));
}
document.querySelectorAll('#tabs button').forEach((b) => { b.onclick = () => showScreen(b.dataset.screen); });

// Screenshot / deep-link states: ?shot=arena|replay|league|compare&seed=...
const params = new URLSearchParams(location.search);
const shotSeed = params.get('seed') || 'arena-42';
$('inp-seed').value = shotSeed; $('rep-seed').value = shotSeed;
newDuel(shotSeed, 'taktik', 'sprint', 0);
renderLeague();
renderCompare();
const shot = params.get('shot');
if (shot === 'arena') { step = 17; renderBoth(); showScreen('arena'); }
else if (shot === 'replay') { step = 33; renderBoth(); showScreen('replay'); }
else if (shot === 'league') showScreen('league');
else if (shot === 'compare') showScreen('compare');
else if (shot === 'dev') showScreen('dev');
window.__shotReady = true;
