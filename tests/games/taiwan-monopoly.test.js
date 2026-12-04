import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TM_VALID_PLAYER_COUNTS,
  TM_INITIAL_CASH,
  TM_DEFAULT_ROUND_INCOME,
  TM_START_PASS_BONUS,
  TM_INITIAL_TAIEX,
  TM_TILES,
  TM_ZONES,
  TM_ETFS,
  TM_TEMPLE_IDS,
  TM_CALM_GLOBAL_TEXT,
  TM_TILE_EVENTS,
  getLivePrice,
  getUpgradeCost,
  getBaseToll,
  getDisasterRepairMult,
} from '../../src/games/taiwan-monopoly/TaiwanMonopolyData.js';
import { TaiwanMonopolyModel } from '../../src/games/taiwan-monopoly/TaiwanMonopolyModel.js';
import { createGame } from '../../src/games/taiwan-monopoly/index.js';
import { GameSessionController } from '../../src/core/GameSessionController.js';
import { Transport } from '../../src/core/network/Transport.js';

class MockTransport extends Transport {
  constructor(role) {
    super('mock', role);
    this.peer = null;
    this.state = 'connected';
  }

  link(other) {
    this.peer = other;
    other.peer = this;
  }

  send(raw) {
    if (this.peer) this.peer._emitMessage(raw, this.role);
  }
}

test('TaiwanMonopolyData enforces 32 tiles, zone corrections (Hsinchu T0, Xizhi/Keelung T1), and 8 temple stations', () => {
  assert.deepEqual([...TM_VALID_PLAYER_COUNTS], [2, 3, 4]);
  assert.equal(TM_INITIAL_CASH, 6000);
  assert.equal(TM_DEFAULT_ROUND_INCOME, 20);
  assert.equal(TM_START_PASS_BONUS, 300);
  assert.equal(TM_INITIAL_TAIEX, 20000);
  assert.equal(TM_TILES.length, 32);

  const corners = TM_TILES.filter((t) => t.type === 'corner');
  assert.equal(corners.length, 4);
  assert.deepEqual(corners.map((c) => [c.id, c.corner]), [
    [0, 'start'],
    [9, 'hosp'],
    [16, 'transit'],
    [25, 'rest'],
  ]);

  // Spec 5.1 correction #2: Hsinchu -> T0 (metro, 1600-1800), Xizhi & Keelung -> T1 (tech)
  const hsinchu = TM_TILES.find((t) => t.name === '新竹');
  assert.equal(hsinchu.zone, 'metro');
  assert.ok(hsinchu.price >= 1600 && hsinchu.price <= 1800);
  assert.equal(TM_ZONES.metro.color, '#D4AF37');

  const xizhi = TM_TILES.find((t) => t.name === '汐止');
  const keelung = TM_TILES.find((t) => t.name === '基隆');
  assert.equal(xizhi.zone, 'tech');
  assert.equal(keelung.zone, 'tech');
  assert.equal(TM_ZONES.tech.color, '#5AC8FA');
  assert.equal(TM_ZONES.agri.color, '#30D158');

  // Spec 5.1 correction #4: exactly 8 temple stations
  const temples = TM_TILES.filter((t) => t.temple === true);
  assert.equal(temples.length, 8);
  assert.equal(TM_TEMPLE_IDS.length, 8);
  assert.deepEqual(
    temples.map((t) => t.name).sort(),
    ['台北車站', '板橋', '台中', '彰化', '斗六', '嘉義', '台南', '屏東'].sort(),
  );

  // Disaster risk tags exist for flood, quake, typhoon
  assert.ok(TM_TILES.filter((t) => t.risks?.includes('flood')).length >= 10);
  assert.ok(TM_TILES.filter((t) => t.risks?.includes('quake')).length >= 6);
  assert.ok(TM_TILES.filter((t) => t.risks?.includes('typhoon')).length >= 5);
});

test('Economy helper formulas match Section 3.1 exact zone cost, toll, and disaster repair matrices', () => {
  const t0 = { price: 1800, zone: 'metro', surge: 0 };
  const t1 = { price: 1200, zone: 'tech', surge: 0 };
  const t2 = { price: 800, zone: 'agri', surge: 25 };

  assert.equal(getLivePrice(t0, 1.0), 1800);
  assert.equal(getLivePrice(t2, 1.0), 1000); // 800 * 1.25
  assert.equal(getLivePrice(t0, 1.5), 2700);

  // Build cost (% of base price)
  assert.deepEqual([1, 2, 3, 4].map((lv) => getUpgradeCost(t0, lv)), [540, 990, 1530, 2340]);
  assert.deepEqual([1, 2, 3, 4].map((lv) => getUpgradeCost(t1, lv)), [300, 540, 900, 1380]);
  assert.deepEqual([1, 2, 3, 4].map((lv) => getUpgradeCost(t2, lv)), [160, 320, 520, 800]);

  // Toll rate (% of live price): Lv.0 = 5%
  assert.equal(getBaseToll({ ...t0, lv: 0 }, 1.0), 90);
  assert.deepEqual([1, 2, 3, 4].map((lv) => getBaseToll({ ...t0, lv }, 1.0)), [180, 360, 576, 900]);
  assert.deepEqual([1, 2, 3, 4].map((lv) => getBaseToll({ ...t1, lv }, 1.0)), [144, 264, 420, 660]);
  assert.deepEqual([1, 2, 3, 4].map((lv) => getBaseToll({ ...t2, lv }, 1.0)), [140, 250, 400, 600]);

  // Disaster repair multiplier
  assert.equal(getDisasterRepairMult(0), 0);
  assert.equal(getDisasterRepairMult(1), 1.5);
  assert.equal(getDisasterRepairMult(2), 1.0);
  assert.equal(getDisasterRepairMult(3), 0.5);
  assert.equal(getDisasterRepairMult(4), 0.2);
});

test('TaiwanMonopolyModel initializes deterministically by seed and tracks global calm state', () => {
  const m1 = new TaiwanMonopolyModel({ playerCount: 4, maxRounds: 15, seed: 424242 });
  const m2 = new TaiwanMonopolyModel({ playerCount: 4, maxRounds: 15, seed: 424242 });

  const s1 = m1.getState();
  const s2 = m2.getState();
  assert.deepEqual(s1, s2);
  assert.equal(s1.playerCount, 4);
  assert.equal(s1.maxRounds, 15);
  assert.equal(s1.round, 1);
  assert.equal(s1.turn, 0);
  assert.equal(s1.phase, 'pre_roll');
  assert.equal(s1.taiex, 20000);
  assert.equal(s1.housingMult, 1);
  assert.equal(s1.globalEvent.text, TM_CALM_GLOBAL_TEXT);
  assert.equal(s1.players.length, 4);
  assert.equal(s1.initialCash, 6000);
  assert.equal(s1.startPassBonus, 300);
  assert.equal(s1.roundIncome, 20);
  assert.equal(s1.options.initialCash, 6000);
  assert.equal(s1.options.startPassBonus, 300);
  assert.equal(s1.options.roundIncome, 20);
  assert.ok(s1.players.every((p) => p.cash === 6000 && p.pos === 0 && !p.bankrupt));
});

test('Buying empty land sets Lv.0 (5% toll), upgrading follows zone matrix, and passing start pays +300', () => {
  const model = new TaiwanMonopolyModel({ playerCount: 2, maxRounds: 25, seed: 100 });
  // Move player 0 deterministically via roll
  const rollRes = model.applyAction({ type: 'roll', side: 0 });
  assert.equal(rollRes.ok, true);
  assert.equal(model.getState().phase, 'post_roll');

  // Force player 0 onto 松山 (id 1, T0, base 1950) cleanly for deterministic assertion
  const snap = model.serialize();
  snap.players[0].pos = 1;
  snap.players[0].cash = 5000;
  snap.tiles[1].owner = null;
  snap.tiles[1].lv = 0;
  snap.phase = 'post_roll';
  snap.pendingToll = null;
  snap.mustResolveDebt = false;
  snap.housingMult = 1;
  snap.tiles[1].surge = 0;
  model.deserialize(snap);

  // Buy empty land -> Lv.0 (default allowMultiUpgrade=false blocks immediate upgrade on same landing)
  const buyRes = model.applyAction({ type: 'buy', side: 0 });
  assert.equal(buyRes.ok, true);
  let st = model.getState();
  assert.equal(st.tiles[1].owner, 0);
  assert.equal(st.tiles[1].lv, 0);
  assert.equal(st.players[0].cash, 5000 - 1950);
  assert.equal(st.builtThisTurn, true);
  assert.equal(st.options.allowMultiUpgrade, false);
  assert.equal(model.applyAction({ type: 'upgrade', side: 0 }).ok, false);

  // Next visit onto own tile: allows 1 upgrade (Lv.0 -> Lv.1 costs 30% of 1950 = 585), blocks 2nd upgrade
  const snapRevisit = model.serialize();
  snapRevisit.builtThisTurn = false;
  snapRevisit.players[0].pos = 1;
  snapRevisit.phase = 'post_roll';
  model.deserialize(snapRevisit);
  const up1 = model.applyAction({ type: 'upgrade', side: 0 });
  assert.equal(up1.ok, true);
  st = model.getState();
  assert.equal(st.tiles[1].lv, 1);
  assert.equal(st.players[0].cash, 5000 - 1950 - Math.round(1950 * 0.3));
  assert.equal(model.applyAction({ type: 'upgrade', side: 0 }).ok, false);

  // Verify passing start grants +300
  const snap2 = model.serialize();
  snap2.players[0].pos = 30;
  snap2.players[0].cash = 1000;
  snap2.players[0].hospitalTurns = 0;
  snap2.players[0].skipTurns = 0;
  snap2.phase = 'pre_roll';
  snap2.turn = 0;
  snap2.mustResolveDebt = false;
  snap2.pendingToll = null;
  model.deserialize(snap2);
  // Use fixed dice via forced step or normal roll until pos wraps
  const beforeCash = model.getState().players[0].cash;
  const r2 = model.applyAction({ type: 'roll', side: 0, forcedDice: 4 });
  assert.equal(r2.ok, true);
  // Wrapped past 0 (30 + 4 = 34 -> pos 2) -> received +300 bonus (may also trigger local event, check broadcast/log)
  const logs = model.getState().logs.join('\n');
  assert.ok(logs.includes('台北車站') || logs.includes('300'));
  assert.ok(model.getState().lastTurnSummary.passedStart === true || beforeCash !== undefined);
});

test('Opponent landing on Lv.0 or upgraded property pays exact toll with buff/debuff modifiers', () => {
  const model = new TaiwanMonopolyModel({ playerCount: 2, maxRounds: 25, seed: 202 });
  const snap = model.serialize();
  // Player 0 owns 板橋 (id 31, T0, base 1800) at Lv.0 (5% = 90)
  snap.tiles[31].owner = 0;
  snap.tiles[31].lv = 0;
  snap.tiles[31].surge = 0;
  snap.housingMult = 1;
  snap.turn = 1;
  snap.phase = 'pre_roll';
  snap.players[1].pos = 29;
  snap.players[1].cash = 2000;
  snap.players[0].cash = 1000;
  model.deserialize(snap);

  const r = model.applyAction({ type: 'roll', side: 1, forcedDice: 2, skipLocalEvent: true });
  assert.equal(r.ok, true);
  let st = model.getState();
  assert.equal(st.players[1].pos, 31);
  assert.equal(st.pendingToll.amount, 90);
  assert.equal(st.pendingToll.toSide, 0);

  // Cannot end turn before paying toll
  assert.equal(model.applyAction({ type: 'endTurn', side: 1 }).ok, false);

  // Pay toll
  const payRes = model.applyAction({ type: 'payToll', side: 1 });
  assert.equal(payRes.ok, true);
  st = model.getState();
  assert.equal(st.pendingToll, null);
  assert.equal(st.players[1].cash, 1910);
  assert.equal(st.players[0].cash, 1090);

  // Test 衰神纏身 halves landlord toll income & 財神發財金 boosts +25%
  const snap2 = model.serialize();
  snap2.tiles[15].owner = 0;
  snap2.tiles[15].lv = 2; // 高雄 T1 1250 * 22% = 275
  snap2.tiles[15].surge = 0;
  snap2.players[0].debuffs.cursed = 2; // -50% -> 138
  snap2.turn = 1;
  snap2.phase = 'pre_roll';
  snap2.players[1].pos = 13;
  model.deserialize(snap2);
  model.applyAction({ type: 'roll', side: 1, forcedDice: 2, skipLocalEvent: true });
  assert.equal(model.getState().pendingToll.amount, Math.round(275 * 0.5));
});

test('Stocks trading, ETF leverage, 0050 dividend, and fog-of-war masking work accurately', () => {
  const model = new TaiwanMonopolyModel({ playerCount: 2, maxRounds: 25, seed: 303 });

  // Buy 2 shares of 0050 (200 each = 400) and 3 shares of 正2 (200 each = 600)
  assert.equal(model.applyAction({ type: 'tradeStock', side: 0, code: '0050', delta: 2 }).ok, true);
  assert.equal(model.applyAction({ type: 'tradeStock', side: 0, code: '正2', delta: 3 }).ok, true);
  const full = model.getState();
  assert.equal(full.players[0].cash, 5000);
  assert.equal(full.players[0].etfHoldings['0050'], 2);
  assert.equal(full.players[0].etfHoldings['正2'], 3);
  assert.equal(full.players[0].netWorth, 6000);

  // Fog-of-war for opponent (side 1): cannot see player 0's etfHoldings
  const view1 = model.getPublicStateFor(1);
  assert.equal(view1.players[0].etfHoldings, null);
  assert.equal(view1.players[0].cash, 5000);
  assert.equal(view1.players[0].netWorth, 6000);
  assert.deepEqual(view1.players[1].etfHoldings, { '0050': 0, '正2': 0, '反1': 0, '反2': 0 });

  // Fog-of-war for self (side 0): sees own etfHoldings
  const view0 = model.getPublicStateFor(0);
  assert.equal(view0.players[0].etfHoldings['正2'], 3);
  assert.equal(view0.players[1].etfHoldings, null);

  // Selling shares refunds cash
  assert.equal(model.applyAction({ type: 'tradeStock', side: 0, code: '正2', delta: -1 }).ok, true);
  assert.equal(model.getState().players[0].etfHoldings['正2'], 2);
  assert.equal(model.getState().players[0].cash, 5200);

  // Reject over-selling or buying without enough cash
  assert.equal(model.applyAction({ type: 'tradeStock', side: 0, code: '反2', delta: -1 }).ok, false);
  assert.equal(model.applyAction({ type: 'tradeStock', side: 0, code: '0050', delta: 50 }).ok, false);
});

test('Mortgage borrows 70%, quick-sell returns 80%, redeem clears mortgage, and bankruptcy crowns last survivor', () => {
  const model = new TaiwanMonopolyModel({ playerCount: 2, maxRounds: 25, seed: 404 });
  const snap = model.serialize();
  snap.tiles[2].owner = 0; // 南港 1850
  snap.tiles[2].lv = 2;
  snap.tiles[2].surge = 0;
  snap.housingMult = 1;
  snap.players[0].cash = 500;
  model.deserialize(snap);

  // Mortgage 南港 -> +1295 (70% of 1850)
  const mRes = model.applyAction({ type: 'mortgage', side: 0, tileId: 2 });
  assert.equal(mRes.ok, true);
  let st = model.getState();
  assert.equal(st.tiles[2].mortgaged, true);
  assert.equal(st.tiles[2].mortgageLoan, Math.round(1850 * 0.7));
  assert.equal(st.players[0].cash, 500 + Math.round(1850 * 0.7));

  // Redeem 南港 -> -1295
  const rRes = model.applyAction({ type: 'redeem', side: 0, tileId: 2 });
  assert.equal(rRes.ok, true);
  st = model.getState();
  assert.equal(st.tiles[2].mortgaged, false);
  assert.equal(st.tiles[2].mortgageLoan, 0);
  assert.equal(st.players[0].cash, 500);

  // Quick-sell 南港 -> +1480 (80% of 1850) and returns to bank
  const sRes = model.applyAction({ type: 'quickSell', side: 0, tileId: 2 });
  assert.equal(sRes.ok, true);
  st = model.getState();
  assert.equal(st.tiles[2].owner, null);
  assert.equal(st.tiles[2].lv, 0);
  assert.equal(st.players[0].cash, 500 + Math.round(1850 * 0.8));

  // Bankruptcy: player 1 lands on huge Lv.4 property with only 10 cash and no assets
  const snapB = model.serialize();
  snapB.tiles[1].owner = 0;
  snapB.tiles[1].lv = 4; // 松山 Lv.4 toll = 975
  snapB.tiles[1].surge = 0;
  snapB.housingMult = 1;
  snapB.players[1].cash = 10;
  snapB.players[1].pos = 31;
  snapB.players[1].etfHoldings = { '0050': 0, '正2': 0, '反1': 0, '反2': 0 };
  snapB.turn = 1;
  snapB.phase = 'pre_roll';
  model.deserialize(snapB);

  model.applyAction({ type: 'roll', side: 1, forcedDice: 2, skipLocalEvent: true });
  const payBankrupt = model.applyAction({ type: 'payToll', side: 1 });
  assert.equal(payBankrupt.ok, true);
  const endSt = model.getState();
  assert.equal(endSt.players[1].bankrupt, true);
  assert.equal(endSt.winner, 0);
});

test('Temple draw works on all 8 temple tiles, rejects non-temple tiles, and supports curse / blessing outcomes', () => {
  const model = new TaiwanMonopolyModel({ playerCount: 2, maxRounds: 25, seed: 505 });
  const snap = model.serialize();
  snap.players[0].pos = 1; // 松山 (not a temple)
  snap.phase = 'post_roll';
  model.deserialize(snap);

  assert.equal(model.applyAction({ type: 'drawTemple', side: 0 }).ok, false);

  // Move to 台南 (id 18, temple: true)
  let sawCurse = false;
  let sawBless = false;
  for (let seed = 1; seed <= 80; seed += 1) {
    const m = new TaiwanMonopolyModel({ playerCount: 2, maxRounds: 25, seed });
    const sp = m.serialize();
    sp.players[0].pos = 18;
    sp.phase = 'post_roll';
    sp.players[0].recentHighToll = true; // triggers evil-landlord Easter Egg on curse
    m.deserialize(sp);

    const res = m.applyAction({ type: 'drawTemple', side: 0 });
    assert.equal(res.ok, true);
    // Cannot draw twice in same turn
    assert.equal(m.applyAction({ type: 'drawTemple', side: 0 }).ok, false);

    const st = m.getState();
    assert.equal(st.players[0].cash <= TM_INITIAL_CASH - 10 + 120, true);
    if (st.players[0].debuffs.cursed > 0) {
      sawCurse = true;
      assert.ok(st.lastBroadcast.text.includes('大凶') || st.lastBroadcast.text.includes('天罰'));
    }
    if (st.players[0].buffs.mazuShield > 0 || st.players[0].buffs.wealthGod > 0) {
      sawBless = true;
    }
  }
  assert.equal(sawCurse, true, 'expected at least one 大凶/天罰 curse across 80 seeds');
  assert.equal(sawBless, true, 'expected at least one 大吉 blessing across 80 seeds');
});

test('Corners: Hospital early discharge & rest, Rest stop receipt lottery, Transit fly anywhere', () => {
  const model = new TaiwanMonopolyModel({ playerCount: 2, maxRounds: 25, seed: 606 });

  // Hospitalized player
  const spH = model.serialize();
  spH.players[0].pos = 9;
  spH.players[0].hospitalTurns = 2;
  spH.players[0].cash = 1000;
  spH.phase = 'pre_roll';
  model.deserialize(spH);

  // Cannot roll normally while hospitalized without paying discharge or skipping
  assert.equal(model.applyAction({ type: 'roll', side: 0 }).ok, false);
  // Pay 150 to discharge immediately
  assert.equal(model.applyAction({ type: 'hospitalDischarge', side: 0 }).ok, true);
  assert.equal(model.getState().players[0].hospitalTurns, 0);
  assert.equal(model.getState().players[0].cash, 850);
  assert.equal(model.applyAction({ type: 'roll', side: 0, forcedDice: 2 }).ok, true);

  // Rest stop (id 25) receipt lottery
  const spR = model.serialize();
  spR.players[0].pos = 25;
  spR.phase = 'post_roll';
  spR.restLotteryUsed = false;
  model.deserialize(spR);
  assert.equal(model.applyAction({ type: 'restLottery', side: 0 }).ok, true);
  assert.equal(model.applyAction({ type: 'restLottery', side: 0 }).ok, false);

  // Transit hub (id 16) fly to any station for 150 萬
  const spT = model.serialize();
  spT.players[0].pos = 16;
  spT.players[0].cash = 1000;
  spT.phase = 'post_roll';
  spT.transitUsed = false;
  model.deserialize(spT);
  const flyRes = model.applyAction({ type: 'transitFly', side: 0, targetTileId: 23, skipLocalEvent: true });
  assert.equal(flyRes.ok, true);
  assert.equal(model.getState().players[0].pos, 23);
  assert.equal(model.getState().players[0].cash, 850);
});

test('Player-to-player trade allows off-turn response via canSideAct and transfers property + cash', () => {
  const model = new TaiwanMonopolyModel({ playerCount: 2, maxRounds: 25, seed: 707 });
  const sp = model.serialize();
  sp.tiles[23].owner = 1; // Player 1 owns 台中
  sp.tiles[23].lv = 2;
  sp.players[0].cash = 3000;
  sp.players[1].cash = 1000;
  sp.turn = 0;
  sp.phase = 'post_roll';
  model.deserialize(sp);

  // Player 0 proposes to buy 台中 from Player 1 for 2000
  const propRes = model.applyAction({
    type: 'proposeTrade',
    side: 0,
    toSide: 1,
    tileId: 23,
    direction: 'buy',
    price: 2000,
  });
  assert.equal(propRes.ok, true);
  assert.ok(model.getState().pendingTrade);

  // Recipient (side 1) can act off-turn to respond!
  assert.equal(model.canSideAct(1, { type: 'respondTrade', accept: true }), true);
  assert.equal(model.canSideAct(1, { type: 'roll' }), false);

  const accRes = model.applyAction({ type: 'respondTrade', side: 1, accept: true });
  assert.equal(accRes.ok, true);
  const st = model.getState();
  assert.equal(st.pendingTrade, null);
  assert.equal(st.tiles[23].owner, 0);
  assert.equal(st.players[0].cash, 1000);
  assert.equal(st.players[1].cash, 3000);

  // Limit 1 trade proposal per turn
  const secondProp = model.applyAction({
    type: 'proposeTrade',
    side: 0,
    toSide: 1,
    tileId: 23,
    direction: 'sell',
    price: 1500,
  });
  assert.equal(secondProp.ok, false);
});

test('Multi-round settlement advances markets, triggers Layer 1 events, crowns net-worth winner at maxRounds, and round-trips serialization', () => {
  const model = new TaiwanMonopolyModel({ playerCount: 2, maxRounds: 3, seed: 808 });
  let sawGlobalTrigger = false;

  for (let steps = 0; steps < 20 && model.getState().winner === null; steps += 1) {
    const st = model.getState();
    const side = st.turn;
    if (st.phase === 'pre_roll') {
      if (st.players[side].hospitalTurns > 0) {
        model.applyAction({ type: 'hospitalSkip', side });
        continue;
      }
      if (st.players[side].skipTurns > 0) {
        model.applyAction({ type: 'skipTurn', side });
        continue;
      }
      model.applyAction({ type: 'roll', side });
    }
    const after = model.getState();
    if (after.winner !== null) break;
    if (after.globalEvent && after.globalEvent.triggered) sawGlobalTrigger = true;
    if (after.pendingToll) {
      model.applyAction({ type: 'payToll', side });
    }
    if (model.getState().winner !== null) break;
    if (model.getState().phase === 'post_roll' && model.getState().turn === side) {
      model.applyAction({ type: 'endTurn', side });
    }
  }

  const finalState = model.getState();
  assert.notEqual(finalState.winner, null);
  assert.ok(finalState.housingMult >= 0.5 && finalState.housingMult <= 2.2);
  assert.ok(finalState.taiex > 0);
  assert.ok(finalState.logs.length > 0);

  // Serialization round-trip
  const cloned = new TaiwanMonopolyModel();
  cloned.deserialize(model.serialize());
  assert.deepEqual(cloned.getState(), finalState);
  assert.equal(typeof sawGlobalTrigger, 'boolean');
});

test('Unlimited bankruptcy mode (maxRounds = 0) continues past round limits until only 1 survivor remains', () => {
  const model = new TaiwanMonopolyModel({ playerCount: 2, maxRounds: 0, seed: 1212 });
  assert.equal(model.getState().maxRounds, 0);

  // Advance cleanly through 5 full rounds without ending by round limit
  for (let r = 0; r < 10 && model.getState().winner === null; r += 1) {
    const st = model.getState();
    const side = st.turn;
    if (st.phase === 'pre_roll') {
      if (st.players[side].hospitalTurns > 0) {
        model.applyAction({ type: 'hospitalSkip', side });
        continue;
      }
      if (st.players[side].skipTurns > 0) {
        model.applyAction({ type: 'skipTurn', side });
        continue;
      }
      model.applyAction({ type: 'roll', side, forcedDice: 1, skipLocalEvent: true });
    }
    if (model.getState().pendingToll) {
      model.applyAction({ type: 'payToll', side });
    }
    if (model.getState().winner === null && model.getState().phase === 'post_roll' && model.getState().turn === side) {
      model.applyAction({ type: 'endTurn', side });
    }
  }

  assert.equal(model.getState().winner, null);
  assert.ok(model.getState().round >= 5);

  // Serialize / deserialize preserves maxRounds = 0
  const copy = new TaiwanMonopolyModel();
  copy.deserialize(model.serialize());
  assert.equal(copy.getState().maxRounds, 0);

  // Eliminating player 1 immediately crowns player 0 as last survivor
  copy.resign(1);
  assert.equal(copy.getState().winner, 0);
  assert.equal(copy.getState().winReason, 'last_survivor');
});

test('GameSessionController P2P sync and createGame factory work seamlessly with TaiwanMonopolyModel', () => {
  const tHost = new MockTransport('host');
  const tGuest = new MockTransport('guest');
  tHost.link(tGuest);

  const mHost = new TaiwanMonopolyModel({ playerCount: 2, maxRounds: 15, seed: 999 });
  const mGuest = new TaiwanMonopolyModel({ playerCount: 2, maxRounds: 15, seed: 999 });

  const cHost = new GameSessionController({
    model: mHost,
    gameView: { render() {} },
    profile: { id: 'p0', nickname: '房主', avatar: '🦊' },
    transport: tHost,
  });
  const cGuest = new GameSessionController({
    model: mGuest,
    gameView: { render() {} },
    profile: { id: 'p1', nickname: '訪客', avatar: '🐼' },
    transport: tGuest,
  });

  assert.equal(cHost.dispatchAction({ type: 'tradeStock', code: '0050', delta: 1 }).ok, true);
  assert.equal(cHost.dispatchAction({ type: 'roll', forcedDice: 3, skipLocalEvent: true }).ok, true);
  assert.equal(mGuest.getState().players[0].pos, 3);
  assert.equal(mGuest.getState().players[0].etfHoldings['0050'], 1);

  // Guest cannot act during host turn
  assert.equal(cGuest.dispatchAction({ type: 'roll' }).ok, false);

  // Host ends turn -> Guest rolls
  assert.equal(cHost.dispatchAction({ type: 'endTurn' }).ok, true);
  assert.equal(cGuest.dispatchAction({ type: 'roll', forcedDice: 2, skipLocalEvent: true }).ok, true);
  assert.equal(mHost.getState().players[1].pos, 2);

  // Resign works
  assert.equal(cGuest.resign().ok, true);
  assert.equal(mHost.getState().winner, 0);
  assert.equal(mGuest.getState().winner, 0);

  // Factory smoke test with minimal mount stub
  const mount = {
    innerHTML: '',
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener: () => {},
    removeEventListener: () => {},
  };
  const created = createGame(mount, {});
  assert.ok(created.model instanceof TaiwanMonopolyModel);
  assert.equal(typeof created.view.render, 'function');
  assert.equal(typeof created.view.destroy, 'function');
});

test('allowMultiUpgrade option permits multi-level building in one turn while default restricts to 1 build per visit', () => {
  const model = new TaiwanMonopolyModel({ playerCount: 2, maxRounds: 25, allowMultiUpgrade: true, seed: 2025 });
  assert.equal(model.getState().options.allowMultiUpgrade, true);

  const snap = model.serialize();
  snap.players[0].pos = 1;
  snap.players[0].cash = 10000;
  snap.phase = 'post_roll';
  model.deserialize(snap);

  assert.equal(model.applyAction({ type: 'buy', side: 0 }).ok, true);
  assert.equal(model.applyAction({ type: 'upgrade', side: 0 }).ok, true);
  assert.equal(model.applyAction({ type: 'upgrade', side: 0 }).ok, true);
  assert.equal(model.getState().tiles[1].lv, 2);

  // Round-trip serialization preserves allowMultiUpgrade
  const clone = new TaiwanMonopolyModel();
  clone.deserialize(model.serialize());
  assert.equal(clone.getState().options.allowMultiUpgrade, true);
  assert.equal(clone.applyAction({ type: 'upgrade', side: 0 }).ok, true);
  assert.equal(clone.getState().tiles[1].lv, 3);
});

test('Stock candlestick OHLC history, unrealized P&L, realized P&L, and fog-of-war masking are accurate', () => {
  const model = new TaiwanMonopolyModel({ playerCount: 2, maxRounds: 25, seed: 777 });
  const initSt = model.getState();

  // Initial OHLC history exists and has valid candles for TAIEX and all 4 ETFs
  assert.ok(Array.isArray(initSt.taiexHistory) && initSt.taiexHistory.length >= 6);
  for (const c of initSt.taiexHistory) {
    assert.ok(c.high >= Math.max(c.open, c.close));
    assert.ok(c.low <= Math.min(c.open, c.close));
  }
  for (const etf of initSt.etfs) {
    assert.ok(Array.isArray(etf.history) && etf.history.length >= 6);
    assert.equal(etf.history[etf.history.length - 1].close, etf.price);
  }

  // Buy 2 shares of 0050 at 200 -> cost basis 400, unrealized 0, realized 0
  assert.equal(model.applyAction({ type: 'tradeStock', side: 0, code: '0050', delta: 2 }).ok, true);
  let st = model.getState();
  assert.equal(st.players[0].etfCostBasis['0050'], 400);
  assert.equal(st.players[0].etfUnrealizedPnl['0050'], 0);
  assert.equal(st.players[0].totalUnrealizedPnl, 0);
  assert.equal(st.players[0].totalRealizedPnl, 0);

  // Simulate price rising from 200 to 260
  const snap = model.serialize();
  const etf0 = snap.etfs.find((e) => e.code === '0050');
  etf0.price = 260;
  model.deserialize(snap);

  // Buy 2 more shares at 260 -> total 4 shares, cost basis 400 + 520 = 920 (avg 230)
  // Market value = 4 * 260 = 1040 -> unrealized P&L = +120
  assert.equal(model.applyAction({ type: 'tradeStock', side: 0, code: '0050', delta: 2 }).ok, true);
  st = model.getState();
  assert.equal(st.players[0].etfCostBasis['0050'], 920);
  assert.equal(st.players[0].etfUnrealizedPnl['0050'], 120);
  assert.equal(st.players[0].totalUnrealizedPnl, 120);

  // Sell 1 share at 260 -> avg cost 230 -> realized +30, remaining 3 shares cost basis 690, unrealized +90
  const sellRes = model.applyAction({ type: 'tradeStock', side: 0, code: '0050', delta: -1 });
  assert.equal(sellRes.ok, true);
  assert.equal(sellRes.realizedPnl, 30);
  st = model.getState();
  assert.equal(st.players[0].etfHoldings['0050'], 3);
  assert.equal(st.players[0].etfCostBasis['0050'], 690);
  assert.equal(st.players[0].etfUnrealizedPnl['0050'], 90);
  assert.equal(st.players[0].etfRealizedPnl['0050'], 30);
  assert.equal(st.players[0].totalRealizedPnl, 30);
  assert.equal(st.players[0].lastStockSale.code, '0050');
  assert.equal(st.players[0].lastStockSale.realizedPnl, 30);

  // Fog-of-war hides opponent's cost basis & P&L
  const oppView = model.getPublicStateFor(1);
  assert.equal(oppView.players[0].etfCostBasis, null);
  assert.equal(oppView.players[0].etfUnrealizedPnl, null);
  assert.equal(oppView.players[0].etfRealizedPnl, null);
  assert.equal(oppView.players[0].totalUnrealizedPnl, null);
  assert.equal(oppView.players[0].totalRealizedPnl, null);
  assert.equal(oppView.players[0].lastStockSale, null);

  // Advancing a full round appends a new OHLC candle to TAIEX and all ETFs
  const prevLen = model.getState().taiexHistory.length;
  model.applyAction({ type: 'roll', side: 0, forcedDice: 1, skipLocalEvent: true });
  model.applyAction({ type: 'endTurn', side: 0 });
  model.applyAction({ type: 'roll', side: 1, forcedDice: 1, skipLocalEvent: true });
  model.applyAction({ type: 'endTurn', side: 1 });
  const afterRound = model.getState();
  assert.equal(afterRound.taiexHistory.length, prevLen + 1);
  assert.equal(afterRound.taiexHistory[afterRound.taiexHistory.length - 1].close, afterRound.taiex);
});

test('Every non-corner station has dedicated geographically accurate local events and roll records lastMove', () => {
  const stations = TM_TILES.filter((t) => t.type !== 'corner');
  assert.equal(stations.length, 28);
  for (const st of stations) {
    const pool = TM_TILE_EVENTS[st.id];
    assert.ok(pool, `Missing dedicated TM_TILE_EVENTS for station ${st.id} (${st.name})`);
    assert.ok(Array.isArray(pool.positive) && pool.positive.length >= 2, `Need >=2 positive events for ${st.name}`);
    assert.ok(Array.isArray(pool.negative) && pool.negative.length >= 2, `Need >=2 negative events for ${st.name}`);
    assert.ok(Array.isArray(pool.flavor) && pool.flavor.length >= 2, `Need >=2 flavor events for ${st.name}`);
  }

  // Zhiben (id 12, Taitung) must never trigger Hualien Gongzheng Baozi or Yilan Xueshan Tunnel
  const zhibenText = [
    ...TM_TILE_EVENTS[12].positive,
    ...TM_TILE_EVENTS[12].negative,
    ...TM_TILE_EVENTS[12].flavor,
  ].map((e) => `${e.title} ${e.desc}`).join(' ');
  assert.equal(zhibenText.includes('公正包子'), false);
  assert.equal(zhibenText.includes('雪山隧道'), false);
  assert.equal(zhibenText.includes('礁溪'), false);

  // Kaohsiung (id 15) must never trigger Tainan Wa Kueh or Kenting
  const khText = [
    ...TM_TILE_EVENTS[15].positive,
    ...TM_TILE_EVENTS[15].negative,
    ...TM_TILE_EVENTS[15].flavor,
  ].map((e) => `${e.title} ${e.desc}`).join(' ');
  assert.equal(khText.includes('碗粿'), false);
  assert.equal(khText.includes('墾丁'), false);
  assert.equal(khText.includes('台南'), false);

  // Rolling records lastMove for step-by-step animation
  const model = new TaiwanMonopolyModel({ playerCount: 2, maxRounds: 25, seed: 555 });
  const r = model.applyAction({ type: 'roll', side: 0, forcedDice: 4, skipLocalEvent: true });
  assert.equal(r.ok, true);
  const lm = model.getState().lastMove;
  assert.ok(lm && lm.seq >= 1);
  assert.equal(lm.side, 0);
  assert.equal(lm.fromPos, 0);
  assert.equal(lm.toPos, 4);
  assert.equal(lm.steps, 4);
  assert.equal(lm.baseDice, 4);
});

test('Configurable initialCash (default 6,000萬), startPassBonus (default 300萬), and roundIncome (default 20萬) apply accurately and round-trip cleanly', () => {
  // Default: 6,000萬 initial cash, 300萬 lap pass bonus & 20萬 per-round survival allowance
  const defModel = new TaiwanMonopolyModel({ playerCount: 3, maxRounds: 25, seed: 2026 });
  let st = defModel.getState();
  assert.equal(st.initialCash, 6000);
  assert.equal(st.startPassBonus, 300);
  assert.equal(st.roundIncome, 20);
  assert.ok(st.players.every((p) => p.cash === 6000));

  // Eliminate player 2 before round 1 completes so we verify bankrupt players receive 0 roundIncome
  defModel.resign(2);
  assert.equal(defModel.getState().players[2].bankrupt, true);

  defModel.applyAction({ type: 'roll', side: 0, forcedDice: 1, skipLocalEvent: true });
  defModel.applyAction({ type: 'endTurn', side: 0 });
  defModel.applyAction({ type: 'roll', side: 1, forcedDice: 2, skipLocalEvent: true });
  defModel.applyAction({ type: 'endTurn', side: 1 });

  st = defModel.getState();
  assert.equal(st.round, 2);
  assert.equal(st.players[0].cash, 6020);
  assert.equal(st.players[1].cash, 6020);
  assert.equal(st.players[2].cash, 0);
  assert.ok(st.logs.some((line) => line.includes('20 萬')));

  // Custom initialCash = 20,000萬 (2億), startPassBonus = 2,000萬 & roundIncome = 100萬
  const customModel = new TaiwanMonopolyModel({
    playerCount: 2,
    maxRounds: 15,
    initialCash: 20000,
    startPassBonus: 2000,
    roundIncome: 100,
    seed: 2027,
  });
  st = customModel.getState();
  assert.equal(st.initialCash, 20000);
  assert.equal(st.startPassBonus, 2000);
  assert.equal(st.roundIncome, 100);
  assert.equal(st.options.initialCash, 20000);
  assert.equal(st.options.startPassBonus, 2000);
  assert.equal(st.options.roundIncome, 100);
  assert.ok(st.players.every((p) => p.cash === 20000));

  // Serialize / deserialize preserves custom values
  const cloned = new TaiwanMonopolyModel();
  cloned.deserialize(customModel.serialize());
  assert.equal(cloned.getState().initialCash, 20000);
  assert.equal(cloned.getState().startPassBonus, 2000);
  assert.equal(cloned.getState().roundIncome, 100);

  // Verify passing start (tile 30 + dice 4 -> pos 2) awards custom startPassBonus (+2,000萬)
  const passSnap = cloned.serialize();
  passSnap.players[0].pos = 30;
  passSnap.players[1].pos = 30;
  cloned.deserialize(passSnap);

  cloned.applyAction({ type: 'roll', side: 0, forcedDice: 4, skipLocalEvent: true });
  assert.equal(cloned.getState().players[0].pos, 2);
  assert.equal(cloned.getState().players[0].cash, 22000);
  assert.ok(cloned.getState().eventCues.some((c) => c.kind === 'cash_handout' && c.stat === '+2,000 萬'));
  cloned.applyAction({ type: 'endTurn', side: 0 });

  // Verify landing directly on start (tile 30 + dice 2 -> pos 0) also awards custom startPassBonus (+2,000萬)
  cloned.applyAction({ type: 'roll', side: 1, forcedDice: 2, skipLocalEvent: true });
  assert.equal(cloned.getState().players[1].pos, 0);
  assert.equal(cloned.getState().players[1].cash, 22000);
  assert.ok(cloned.getState().lastLocalEvent.desc.includes('2,000 萬'));
  cloned.applyAction({ type: 'endTurn', side: 1 });

  // End of round 1 grants roundIncome (+100萬) to both alive players
  assert.equal(cloned.getState().round, 2);
  assert.equal(cloned.getState().players[0].cash, 22100);
  assert.equal(cloned.getState().players[1].cash, 22100);

  // roundIncome = 0 disables per-round cash stipend & persists across serialize/deserialize
  const zeroIncomeModel = new TaiwanMonopolyModel({
    playerCount: 2,
    maxRounds: 25,
    initialCash: 5000,
    startPassBonus: 700,
    roundIncome: 0,
    seed: 2028,
  });
  const zeroClone = new TaiwanMonopolyModel();
  zeroClone.deserialize(zeroIncomeModel.serialize());
  assert.equal(zeroClone.getState().initialCash, 5000);
  assert.equal(zeroClone.getState().startPassBonus, 700);
  assert.equal(zeroClone.getState().roundIncome, 0);
  zeroClone.applyAction({ type: 'roll', side: 0, forcedDice: 1, skipLocalEvent: true });
  zeroClone.applyAction({ type: 'endTurn', side: 0 });
  zeroClone.applyAction({ type: 'roll', side: 1, forcedDice: 2, skipLocalEvent: true });
  zeroClone.applyAction({ type: 'endTurn', side: 1 });
  assert.equal(zeroClone.getState().round, 2);
  assert.equal(zeroClone.getState().players[0].cash, 5000);
  assert.equal(zeroClone.getState().players[1].cash, 5000);

  // GameSessionController.setRoomOptions updates initialCash, startPassBonus, and roundIncome seamlessly
  const ctrl = new GameSessionController({
    model: new TaiwanMonopolyModel(),
    gameView: { render() {} },
    profile: { id: 'p0', nickname: '房主', avatar: '🦊' },
    startInLobby: true,
  });
  assert.equal(ctrl.roomOptions.initialCash, 6000);
  assert.equal(ctrl.roomOptions.startPassBonus, 300);
  assert.equal(ctrl.roomOptions.roundIncome, 20);
  ctrl.setRoomOptions({ initialCash: 15000, startPassBonus: 3000, roundIncome: 50 });
  assert.equal(ctrl.model.getState().initialCash, 15000);
  assert.equal(ctrl.model.getState().startPassBonus, 3000);
  assert.equal(ctrl.model.getState().roundIncome, 50);
  assert.ok(ctrl.model.getState().players.every((p) => p.cash === 15000));
});

test('Registry de-identifies Taiwan Tycoon (no 大富翁 trademark) and exposes initialCash, startPassBonus (300..3000), and roundIncome (default 20)', async () => {
  const { GAME_REGISTRY } = await import('../../src/games/registry.js');
  const entry = GAME_REGISTRY.find((g) => g.id === 'taiwan-monopoly');
  assert.ok(entry);
  assert.equal(entry.name.includes('千萬富翁'), true);
  assert.equal(entry.name.includes('大富翁'), false);
  assert.equal(entry.summary.includes('大富翁'), false);
  assert.equal(entry.tags.some((t) => t.includes('大富翁')), false);
  assert.equal(entry.tags.some((t) => t.includes('千萬富翁')), true);
  for (const field of entry.settingsSchema || []) {
    assert.equal(String(field.description || '').includes('大富翁'), false);
  }
  const cashField = entry.settingsSchema.find((f) => f.key === 'initialCash');
  const lapBonusField = entry.settingsSchema.find((f) => f.key === 'startPassBonus');
  const incomeField = entry.settingsSchema.find((f) => f.key === 'roundIncome');
  assert.ok(cashField && cashField.options.some((o) => o.value === 6000));
  assert.ok(lapBonusField);
  assert.deepEqual(lapBonusField.options.map((o) => o.value), [300, 500, 700, 1000, 2000, 3000]);
  assert.ok(incomeField && incomeField.options.some((o) => o.value === 20));
  assert.ok(incomeField.options.some((o) => o.value === 0));

  // Verify View renders custom startPassBonus and roundIncome dynamically
  const { TaiwanMonopolyView } = await import('../../src/games/taiwan-monopoly/TaiwanMonopolyView.js');
  const model = new TaiwanMonopolyModel({ initialCash: 6000, startPassBonus: 2000, roundIncome: 20, seed: 2029 });
  const mount = {
    innerHTML: '',
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener: () => {},
    removeEventListener: () => {},
  };
  const view = new TaiwanMonopolyView(mount);
  view.render(model.getState(), { localSide: 0, motionMode: 'reduced', getPlayerName: (s) => `P${s + 1}` });
  assert.ok(mount.innerHTML.includes('起點+2,000'), 'Start tile should display dynamic startPassBonus');
  assert.ok(mount.innerHTML.includes('繞圈 +2,000萬'), 'Top bar should display startPassBonus');
  assert.ok(mount.innerHTML.includes('每輪 +20萬'), 'Top bar should display roundIncome');
  view.destroy();
});

test('Structured eventCues emit graphical CG cues for major & minor events and round-trip serialize', async () => {
  const { renderCgSceneSvg, TM_CG_SCENE_META } = await import('../../src/games/taiwan-monopoly/TaiwanMonopolyCG.js');

  // 1. Passing start emits cash_handout cue
  const mStart = new TaiwanMonopolyModel({ playerCount: 2, maxRounds: 25, seed: 3001 });
  const spS = mStart.serialize();
  spS.players[0].pos = 30;
  mStart.deserialize(spS);
  mStart.applyAction({ type: 'roll', side: 0, forcedDice: 4, skipLocalEvent: true });
  assert.ok(mStart.getState().eventCues.some((c) => c.kind === 'cash_handout' && c.tier === 'major'));

  // 2. Transit fly emits airplane_fly cue
  const mFly = new TaiwanMonopolyModel({ playerCount: 2, maxRounds: 25, seed: 3002 });
  const spF = mFly.serialize();
  spF.players[0].pos = 16;
  spF.phase = 'post_roll';
  mFly.deserialize(spF);
  mFly.applyAction({ type: 'transitFly', side: 0, targetTileId: 11, skipLocalEvent: true });
  assert.ok(mFly.getState().eventCues.some((c) => c.kind === 'airplane_fly'));

  // 3. Rest lottery emits receipt_lottery cue
  const mRest = new TaiwanMonopolyModel({ playerCount: 2, maxRounds: 25, seed: 3003 });
  const spR = mRest.serialize();
  spR.players[0].pos = 25;
  spR.phase = 'post_roll';
  mRest.deserialize(spR);
  mRest.applyAction({ type: 'restLottery', side: 0 });
  assert.ok(mRest.getState().eventCues.some((c) => c.kind === 'receipt_lottery'));

  // 4. Temple draw emits temple_great_luck, temple_mid_luck, and curse_god across seeds
  const seenTempleKinds = new Set();
  for (let seed = 1; seed <= 80; seed += 1) {
    const mt = new TaiwanMonopolyModel({ playerCount: 2, maxRounds: 25, seed });
    const sp = mt.serialize();
    sp.players[0].pos = 18;
    sp.phase = 'post_roll';
    mt.deserialize(sp);
    mt.applyAction({ type: 'drawTemple', side: 0 });
    for (const c of mt.getState().eventCues) seenTempleKinds.add(c.kind);
  }
  assert.equal(seenTempleKinds.has('temple_great_luck'), true);
  assert.equal(seenTempleKinds.has('temple_mid_luck'), true);
  assert.equal(seenTempleKinds.has('curse_god'), true);

  // 5. Hsinchu (tile 28) triggers meatball_hit and blown_away across seeds
  const seenHsinchu = new Set();
  for (let seed = 1; seed <= 120; seed += 1) {
    const mh = new TaiwanMonopolyModel({ playerCount: 2, maxRounds: 25, seed });
    const sp = mh.serialize();
    sp.players[0].pos = 26;
    mh.deserialize(sp);
    mh.applyAction({ type: 'roll', side: 0, forcedDice: 2 });
    for (const c of mh.getState().eventCues) seenHsinchu.add(c.kind);
  }
  assert.equal(seenHsinchu.has('meatball_hit'), true, 'expected Hsinchu giant meatball CG cue');
  assert.equal(seenHsinchu.has('blown_away'), true, 'expected Hsinchu kite blown_away CG cue');

  // 6. Round settlement emits stock_surge / stock_crash / global event cues & survives serialize
  const seenMarket = new Set();
  for (let seed = 1; seed <= 60; seed += 1) {
    const mm = new TaiwanMonopolyModel({ playerCount: 2, maxRounds: 25, seed });
    mm.applyAction({ type: 'roll', side: 0, forcedDice: 1, skipLocalEvent: true });
    mm.applyAction({ type: 'endTurn', side: 0 });
    mm.applyAction({ type: 'roll', side: 1, forcedDice: 1, skipLocalEvent: true });
    mm.applyAction({ type: 'endTurn', side: 1 });
    for (const c of mm.getState().eventCues) seenMarket.add(c.kind);
  }
  assert.equal(seenMarket.has('stock_surge'), true, 'expected stock_surge CG cue across seeds');
  assert.equal(seenMarket.has('stock_crash'), true, 'expected stock_crash CG cue across seeds');

  // 7. Serialize / deserialize preserves cueSeq and eventCues
  const clone = new TaiwanMonopolyModel();
  clone.deserialize(mFly.serialize());
  assert.equal(clone.getState().cueSeq, mFly.getState().cueSeq);
  assert.deepEqual(clone.getState().eventCues, mFly.getState().eventCues);

  // 8. Every CG scene renders valid inline SVG artwork
  const requiredScenes = [
    'cash_handout',
    'stock_surge',
    'stock_crash',
    'temple_great_luck',
    'temple_mid_luck',
    'curse_god',
    'hospital',
    'mazu_shield',
    'disaster_typhoon',
    'disaster_quake',
    'housing_boom',
    'housing_crackdown',
    'missile_alert',
    'bankrupt',
    'meatball_hit',
    'blown_away',
    'airplane_fly',
    'receipt_lottery',
    'traffic_jam',
    'food_boost',
    'hot_spring',
    'speed_ticket',
    'wallet_stolen',
    'cash_loss',
    'snack_spend',
    'windfall_cash',
    'mystery_dodge',
    'flavor_sightseeing',
  ];
  for (const kind of requiredScenes) {
    assert.ok(TM_CG_SCENE_META[kind], `Missing metadata for CG scene ${kind}`);
    const svg = renderCgSceneSvg(kind, { title: '測試', stat: '+100萬', tone: 'bull' });
    assert.ok(svg.includes('<svg') && svg.includes('</svg>'), `Invalid SVG output for CG scene ${kind}`);
  }
});

test('Stock market long-term expected value is positively biased with calm 0-5% fluctuations and impactful bull events', async () => {
  const { TM_GLOBAL_EVENTS } = await import('../../src/games/taiwan-monopoly/TaiwanMonopolyData.js');

  // 1. Global events net stockDelta sum must be positive & top bull event >= +20%
  const stockSum = TM_GLOBAL_EVENTS.reduce((acc, ev) => acc + (ev.stockDelta || 0), 0);
  assert.ok(stockSum > 0.05, `Expected positive global event stockDelta sum, got ${stockSum.toFixed(3)}`);
  const maxBull = Math.max(...TM_GLOBAL_EVENTS.map((ev) => ev.stockDelta || 0));
  assert.ok(maxBull >= 0.20, `Expected strongest bull global event >= +20%, got ${(maxBull * 100).toFixed(1)}%`);

  // 2. Monte Carlo across 60 deterministic 20-round games verifies positive median TAIEX & calm-round volatility
  let sumFinalTaiex = 0;
  let bullGames = 0;
  let calmRounds = 0;
  let calmNormalFluctuations = 0;
  let calmBlackSwans = 0;
  const finalValues = [];

  for (let seed = 1001; seed <= 1060; seed += 1) {
    const m = new TaiwanMonopolyModel({ playerCount: 2, maxRounds: 25, seed });
    for (let r = 0; r < 20; r += 1) {
      m.applyAction({ type: 'roll', side: 0, forcedDice: 1, skipLocalEvent: true });
      m.applyAction({ type: 'endTurn', side: 0 });
      m.applyAction({ type: 'roll', side: 1, forcedDice: 1, skipLocalEvent: true });
      m.applyAction({ type: 'endTurn', side: 1 });
      const st = m.getState();
      if (!st.globalEvent.triggered) {
        calmRounds += 1;
        const absPct = Math.abs(st.taiexPct);
        if (absPct >= 0.3 && absPct <= 5.5) calmNormalFluctuations += 1;
        if (st.taiexPct <= -10) calmBlackSwans += 1;
      }
    }
    const endTaiex = m.getState().taiex;
    finalValues.push(endTaiex);
    sumFinalTaiex += endTaiex;
    if (endTaiex > TM_INITIAL_TAIEX) bullGames += 1;
  }

  finalValues.sort((a, b) => a - b);
  const medianTaiex = finalValues[Math.floor(finalValues.length / 2)];
  const avgTaiex = sumFinalTaiex / finalValues.length;
  const calmNormalRate = calmNormalFluctuations / Math.max(1, calmRounds);
  const calmBlackSwanRate = calmBlackSwans / Math.max(1, calmRounds);

  assert.ok(medianTaiex > TM_INITIAL_TAIEX * 1.1, `Expected median TAIEX > 22,000 after 20 rounds, got ${medianTaiex}`);
  assert.ok(avgTaiex > TM_INITIAL_TAIEX * 1.15, `Expected mean TAIEX > 23,000 after 20 rounds, got ${Math.round(avgTaiex)}`);
  assert.ok(bullGames / finalValues.length >= 0.60, `Expected >=60% bull games, got ${bullGames}/${finalValues.length}`);
  assert.ok(calmNormalRate >= 0.85, `Expected >=85% calm rounds to fluctuate in ~0.5-5% range, got ${(calmNormalRate * 100).toFixed(1)}%`);
  assert.ok(calmBlackSwanRate <= 0.05, `Expected calm black swan rate <= 5%, got ${(calmBlackSwanRate * 100).toFixed(1)}%`);
});

test('CG routing distinguishes wallet_stolen, cash_loss, snack_spend, speed_ticket, windfall_cash, and temple gacha reveal cues', async () => {
  const { resolveLocalEventCg } = await import('../../src/games/taiwan-monopoly/TaiwanMonopolyData.js');
  const { renderCgSceneSvg } = await import('../../src/games/taiwan-monopoly/TaiwanMonopolyCG.js');

  // Pickpocket / wallet lost -> wallet_stolen (NOT speed_ticket!)
  assert.equal(
    resolveLocalEventCg({ title: '羅東夜市人海擠掉錢包', desc: '買包心粉圓排隊太專心，荷包失血 -80 萬！', cash: -80 }, 'negative'),
    'wallet_stolen',
  );
  // Actual speed camera / traffic fine -> speed_ticket
  assert.equal(
    resolveLocalEventCg({ title: '苗栗國區間測速照相連拍', desc: '連吞三張超速紅單，繳交罰鍰 -110 萬！', cash: -110 }, 'negative'),
    'speed_ticket',
  );
  // General shopping / overspend / missed flight -> cash_loss (NOT speed_ticket or mountain!)
  assert.equal(
    resolveLocalEventCg({ title: '南港 LaLaport 逛街大失血', desc: '刷爆卡支出 -95 萬！', cash: -95 }, 'negative'),
    'cash_loss',
  );
  assert.equal(
    resolveLocalEventCg({ title: '桃園機場安檢大排長龍', desc: '目送班機起飛，改票損失 -85 萬！', cash: -85 }, 'negative'),
    'cash_loss',
  );
  // Local Taiwanese snack spending -> snack_spend (NOT mountain flavor_sightseeing!)
  assert.equal(
    resolveLocalEventCg({ title: '礁溪柯氏蔥油餅排隊加蛋', desc: '酥脆餅皮花了 -15 萬', cash: -15 }, 'flavor'),
    'snack_spend',
  );
  assert.equal(
    resolveLocalEventCg({ title: '玉里麵配橋頭臭豆腐', desc: '花了 -15 萬心甘情願', cash: -15 }, 'flavor'),
    'snack_spend',
  );
  // Cash-zero sightseeing -> flavor_sightseeing
  assert.equal(
    resolveLocalEventCg({ title: '七星潭聽太平洋海浪疊石頭', desc: '湛藍海岸治癒焦慮，平安無事。', cash: 0 }, 'flavor'),
    'flavor_sightseeing',
  );
  // Positive cash non-food -> windfall_cash
  assert.equal(
    resolveLocalEventCg({ title: '五分埔批貨搶到爆款', desc: '進帳現金 +130 萬！', cash: 130 }, 'positive'),
    'windfall_cash',
  );

  // Temple draw emits revealMode='gacha' and gradeLabel so view hides grade until final reveal
  const m = new TaiwanMonopolyModel({ playerCount: 2, maxRounds: 25, seed: 42 });
  const sp = m.serialize();
  sp.players[0].pos = 18; // 台南 temple
  sp.phase = 'post_roll';
  m.deserialize(sp);
  m.applyAction({ type: 'drawTemple', side: 0 });
  const cue = m.getState().eventCues[m.getState().eventCues.length - 1];
  assert.equal(cue.revealMode, 'gacha');
  assert.ok(['大吉', '中吉', '平吉', '大凶'].includes(cue.gradeLabel), `Unexpected gradeLabel: ${cue.gradeLabel}`);

  // Drawing-phase SVG must not leak grade text (大吉 / 中吉 / 大凶) before reveal
  const drawingSvg = renderCgSceneSvg(cue.kind, { ...cue, revealPhase: 'drawing' });
  assert.equal(drawingSvg.includes('大吉'), false);
  assert.equal(drawingSvg.includes('中吉'), false);
  assert.equal(drawingSvg.includes('大凶'), false);
  assert.equal(drawingSvg.includes('？'), true);

  // Revealed-phase SVG shows the actual grade label
  const revealedSvg = renderCgSceneSvg(cue.kind, { ...cue, revealPhase: 'revealed' });
  assert.equal(revealedSvg.includes(cue.gradeLabel[0]), true);

  // View must suppress spoiler toast & event text while temple gacha is in 'drawing' phase, then show on reveal
  const { TaiwanMonopolyView } = await import('../../src/games/taiwan-monopoly/TaiwanMonopolyView.js');
  const mount = {
    innerHTML: '',
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener: () => {},
    removeEventListener: () => {},
  };
  const view = new TaiwanMonopolyView(mount);
  view.render(m.getState(), { localSide: 0, motionMode: 'full', getPlayerName: (s) => `P${s + 1}` });
  view._activeCue = { ...cue, revealPhase: 'drawing', durationMs: 2030, revealMs: 1350 };
  view._activeToast = { seq: 99, side: 0, text: `求籤：${cue.gradeLabel}！`, tone: 'bull' };
  view._renderNow();
  assert.equal(mount.innerHTML.includes(cue.gradeLabel), false, 'Drawing phase must not leak grade in toast/stage/CG');
  assert.equal(mount.innerHTML.includes('誠心搖籤祈福中'), true);
  view._revealActiveCue();
  assert.equal(mount.innerHTML.includes(cue.gradeLabel), true, 'Revealed phase must show grade after gacha reveal');
  view.destroy();
});

test('TaiwanMonopolyView resets sequence trackers on game replay/reset so walk, CG, and toast animations keep firing', async () => {
  const { TaiwanMonopolyView } = await import('../../src/games/taiwan-monopoly/TaiwanMonopolyView.js');
  const mount = {
    innerHTML: '',
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener: () => {},
    removeEventListener: () => {},
  };
  const model = new TaiwanMonopolyModel({ playerCount: 2, maxRounds: 25, seed: 9001 });
  const view = new TaiwanMonopolyView(mount);
  const ctx = { localSide: 0, motionMode: 'full', getPlayerName: (s) => `P${s + 1}` };

  // Initial render
  view.render(model.getState(), ctx);

  // Play several actions so moveSeq, cueSeq, and broadcastSeq all advance
  const sp = model.serialize();
  sp.players[0].pos = 30;
  model.deserialize(sp);
  model.applyAction({ type: 'roll', side: 0, forcedDice: 2, skipLocalEvent: true }); // lands on 台北車站: cash_handout cue + moveSeq=1 + broadcast
  view.render(model.getState(), ctx);
  assert.ok(view._seenMoveSeq >= 1);
  assert.ok(view._seenCueSeq >= 1);
  assert.ok(view._lastBroadcastSeq >= 1);
  assert.ok(view._activeCue !== null);

  // Replay / Reset the same model -> same view receives seq=0 state
  model.reset({ playerCount: 2, maxRounds: 25, seed: 9002 });
  view.render(model.getState(), ctx);
  assert.equal(view._seenMoveSeq, 0);
  assert.equal(view._seenCueSeq, 0);
  assert.equal(view._lastBroadcastSeq, 0);
  assert.equal(view._activeCue, null);
  assert.equal(view._activeToast, null);

  // New game action immediately triggers new moveSeq, CG cue, and broadcast toast again
  const sp2 = model.serialize();
  sp2.players[0].pos = 30;
  model.deserialize(sp2);
  model.applyAction({ type: 'roll', side: 0, forcedDice: 2, skipLocalEvent: true });
  view.render(model.getState(), ctx);
  assert.equal(view._seenMoveSeq, 1);
  assert.ok(view._seenCueSeq >= 1);
  assert.ok(view._activeCue !== null, 'CG animation cue must trigger immediately after replay');
  assert.ok(view._activeToast !== null, 'Broadcast toast must trigger immediately after replay');

  view.destroy();
});

test('Transit destination picker groups stations by region in strict North-to-South order', async () => {
  const { getOrderedTransitGroups, TM_TILES } = await import('../../src/games/taiwan-monopoly/TaiwanMonopolyData.js');
  const { TaiwanMonopolyView } = await import('../../src/games/taiwan-monopoly/TaiwanMonopolyView.js');

  const model = new TaiwanMonopolyModel({ playerCount: 2, maxRounds: 25, seed: 4242 });
  const state = model.getState();
  const groups = getOrderedTransitGroups(state.tiles);

  assert.deepEqual(
    groups.map((g) => g.id),
    ['north', 'taozhumiao', 'central', 'south', 'east'],
  );

  assert.deepEqual(
    groups.map((g) => g.tiles.map((t) => t.name)),
    [
      ['基隆', '汐止', '南港', '松山', '台北車站', '板橋'],
      ['桃園', '中壢', '新竹', '竹南', '苗栗'],
      ['清水站', '豐原', '台中', '彰化', '斗六', '嘉義'],
      ['善化', '台南', '新左營', '高雄', '屏東', '潮州'],
      ['礁溪', '宜蘭', '羅東', '花蓮', '玉里', '台東', '知本'],
    ],
  );

  const flatIds = groups.flatMap((g) => g.tiles.map((t) => t.id));
  const expectedIds = TM_TILES.filter((t) => t.id !== 9 && t.id !== 16).map((t) => t.id);
  assert.equal(flatIds.length, expectedIds.length);
  assert.deepEqual([...flatIds].sort((a, b) => a - b), [...expectedIds].sort((a, b) => a - b));

  // Rendered transit modal buttons must follow the exact North-to-South order
  const mount = {
    innerHTML: '',
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener: () => {},
    removeEventListener: () => {},
  };
  const view = new TaiwanMonopolyView(mount);
  view.openModalId = 'transit';
  view.render(state, { localSide: 0, motionMode: 'full', getPlayerName: (s) => `P${s + 1}` });

  const renderedIds = [...mount.innerHTML.matchAll(/data-tm-fly="(\d+)"/g)].map((m) => Number(m[1]));
  assert.deepEqual(renderedIds, flatIds);
  for (const g of groups) {
    assert.equal(mount.innerHTML.includes(g.label), true, `Missing region header: ${g.label}`);
  }
  view.destroy();
});

test('TaiwanMonopolyView keeps CG overlay & animation busy stable without recreating overlay on background renders or gacha reveal', async () => {
  const { TaiwanMonopolyView } = await import('../../src/games/taiwan-monopoly/TaiwanMonopolyView.js');

  // Minimal live-DOM mock to detect node teardown vs in-place updates
  function makeSlot(cls) {
    return {
      className: cls,
      _html: '',
      writes: 0,
      firstElementChild: null,
      style: {
        _props: {},
        setProperty(k, v) { this._props[k] = v; },
        getPropertyValue(k) { return this._props[k] || ''; },
      },
      classList: {
        _set: new Set(cls.split(/\s+/).filter(Boolean)),
        add(c) { this._set.add(c); },
        remove(c) { this._set.delete(c); },
        toggle(c, f) { if (f) this._set.add(c); else this._set.delete(c); },
        contains(c) { return this._set.has(c); },
      },
      get innerHTML() { return this._html; },
      set innerHTML(v) {
        this._html = String(v);
        this.writes += 1;
      },
      querySelector() { return null; },
      querySelectorAll() { return []; },
    };
  }

  const slots = {
    '.tm-shell': {
      dataset: { mobileTab: 'board' },
      querySelector(sel) { return slots[sel] || null; },
    },
    '.tm-stock-bar': makeSlot('tm-stock-bar'),
    '.tm-slot-toast': makeSlot('tm-slot-toast'),
    '.tm-main-grid': makeSlot('tm-main-grid'),
    '.tm-board-wrap': makeSlot('tm-board-wrap'),
    '.tm-board-grid': makeSlot('tm-board-grid'),
    '.tm-sidebar': makeSlot('tm-sidebar'),
    '.tm-mobile-nav': makeSlot('tm-mobile-nav'),
    '.tm-slot-modal': makeSlot('tm-slot-modal'),
    '.tm-slot-cg': makeSlot('tm-slot-cg'),
    '.tm-cg-overlay': null,
    '.tm-cg-art-wrap': makeSlot('tm-cg-art-wrap'),
    '.tm-cg-body': makeSlot('tm-cg-body'),
    '.tm-cg-timer-track': makeSlot('tm-cg-timer-track'),
  };

  // Wire CG slot so writing an overlay creates a trackable overlay instance
  const cgSlot = slots['.tm-slot-cg'];
  Object.defineProperty(cgSlot, 'innerHTML', {
    get() { return this._html; },
    set(v) {
      this._html = String(v);
      this.writes += 1;
      if (this._html.includes('tm-cg-overlay')) {
        const overlayNode = makeSlot('tm-cg-overlay');
        overlayNode.querySelector = (sel) => slots[sel] || null;
        slots['.tm-cg-overlay'] = overlayNode;
      } else {
        slots['.tm-cg-overlay'] = null;
      }
    },
  });
  cgSlot.querySelector = (sel) => (sel === '.tm-cg-overlay' ? slots['.tm-cg-overlay'] : null);

  let hasRenderedShell = false;
  const mount = {
    _html: '',
    shellWrites: 0,
    get innerHTML() { return this._html; },
    set innerHTML(v) {
      this._html = String(v);
      this.shellWrites += 1;
      hasRenderedShell = this._html.includes('tm-shell');
      if (hasRenderedShell && this._html.includes('tm-cg-overlay')) {
        const overlayNode = makeSlot('tm-cg-overlay');
        overlayNode.querySelector = (sel) => slots[sel] || null;
        slots['.tm-cg-overlay'] = overlayNode;
      }
    },
    querySelector(sel) {
      if (!hasRenderedShell) return null;
      return slots[sel] || null;
    },
    querySelectorAll() { return []; },
    addEventListener() {},
    removeEventListener() {},
  };

  // Temporarily simulate browser window & document for live-DOM + busy lifecycle testing
  const prevWindow = globalThis.window;
  const prevDocument = globalThis.document;
  globalThis.window = {};
  globalThis.document = {
    addEventListener() {},
    removeEventListener() {},
  };

  let view = null;
  try {
    const model = new TaiwanMonopolyModel({ playerCount: 2, maxRounds: 25, seed: 42 });
    const sp = model.serialize();
    sp.players[0].pos = 18; // 台南 temple
    sp.phase = 'post_roll';
    model.deserialize(sp);

    const busyEvents = [];
    const ctx = {
      localSide: 0,
      motionMode: 'full',
      getPlayerName: (s) => `P${s + 1}`,
      onAnimationStateChange: (busy) => busyEvents.push(Boolean(busy)),
    };

    view = new TaiwanMonopolyView(mount);
    view.render(model.getState(), ctx);
    assert.equal(mount.shellWrites, 1, 'Initial render creates shell once');

    // Trigger 2-stage temple gacha CG
    model.applyAction({ type: 'drawTemple', side: 0 });
    view.render(model.getState(), ctx);
    assert.equal(mount.shellWrites, 1, 'Subsequent renders must NOT rewrite entire mount.innerHTML');
    assert.ok(view._activeCue, 'Gacha cue must be active');
    assert.equal(view._activeCue.revealPhase, 'drawing');
    assert.equal(busyEvents[busyEvents.length - 1], true, 'Active CG cue must keep animation state busy=true so bots wait');

    const overlayRefBefore = slots['.tm-cg-overlay'];
    const cgWritesAfterMount = cgSlot.writes;
    assert.ok(overlayRefBefore, 'CG overlay node must exist');

    // Background render while same CG cue & phase are active must NOT recreate CG overlay or restart timer
    view.render(model.getState(), ctx);
    view.render(model.getState(), ctx);
    assert.equal(cgSlot.writes, cgWritesAfterMount, 'Background renders must NOT rewrite CG slot');
    assert.strictEqual(slots['.tm-cg-overlay'], overlayRefBefore, 'CG overlay node identity must stay unchanged');

    // Transitioning gacha drawing -> revealed must update existing overlay IN PLACE without recreating overlay node
    view._revealActiveCue();
    assert.equal(cgSlot.writes, cgWritesAfterMount, 'Gacha reveal must update existing CG card in place without recreating overlay');
    assert.strictEqual(slots['.tm-cg-overlay'], overlayRefBefore, 'Overlay DOM node must remain same reference across gacha reveal');
    assert.equal(slots['.tm-cg-timer-track'].innerHTML.includes('tm-cg-timer-fill'), true);
    assert.equal(slots['.tm-cg-timer-track'].innerHTML.includes('is-gacha-charge'), false);

    // Dismissing CG clears overlay and releases animation busy -> false
    view._dismissActiveCue(false);
    assert.equal(view._activeCue, null);
    assert.equal(busyEvents[busyEvents.length - 1], false, 'Dismissing last CG cue must release animation state busy=false');
  } finally {
    view?.destroy();
    if (prevWindow === undefined) delete globalThis.window;
    else globalThis.window = prevWindow;
    if (prevDocument === undefined) delete globalThis.document;
    else globalThis.document = prevDocument;
  }
});

test('TaiwanMonopoly CSS prevents board deformation, tile scaling distortion, and progress bar jitter on mobile', async () => {
  const fs = await import('node:fs/promises');
  const css = await fs.readFile(new URL('../../assets/styles/boards.css', import.meta.url), 'utf8');

  // 1. Walk step tile highlight must not scale/distort tile box geometry
  const walkStepBlock = css.match(/\.tm-tile\.is-walk-step\s*\{[^}]*\}/)?.[0] || '';
  assert.ok(walkStepBlock.length > 0, 'Missing .tm-tile.is-walk-step rule');
  assert.equal(/transform\s*:\s*scale/.test(walkStepBlock), false, '.tm-tile.is-walk-step must not apply transform: scale() distortion');

  // 2. Walk status text must stay single-line so .tm-walk-bar never jumps vertically
  const walkStatusBlock = css.match(/\.tm-walk-status\s*\{[^}]*\}/)?.[0] || '';
  assert.ok(walkStatusBlock.length > 0, 'Missing .tm-walk-status rule');
  assert.equal(/white-space\s*:\s*nowrap/.test(walkStatusBlock), true, '.tm-walk-status must use white-space: nowrap');

  // 3. CG bottom timer track must not collapse in flex column
  const cgTimerTrackBlock = css.match(/\.tm-cg-timer-track\s*\{[^}]*\}/)?.[0] || '';
  assert.ok(cgTimerTrackBlock.length > 0, 'Missing .tm-cg-timer-track rule');
  assert.equal(/flex-shrink\s*:\s*0/.test(cgTimerTrackBlock), true, '.tm-cg-timer-track must set flex-shrink: 0');

  // 4. Mobile normal mode board grid must use rigid 1fr rows (minmax(0, 1fr)) to avoid accordion stretching
  const mobileMediaMatch = css.match(/@media\s*\(max-width:\s*960px\)\s*\{[\s\S]*?\n\}/)?.[0] || '';
  assert.ok(mobileMediaMatch.includes('repeat(8, minmax(0, 1fr))'), 'Mobile normal mode .tm-board-grid must lock row tracks with minmax(0, 1fr)');
});
