import { BaseGameModel } from '../../core/BaseGameModel.js';
import { createPRNG } from '../../core/prng.js';
import {
  TM_VALID_PLAYER_COUNTS,
  TM_VALID_MAX_ROUNDS,
  TM_INITIAL_CASH,
  TM_INITIAL_CASH_MIN,
  TM_INITIAL_CASH_MAX,
  TM_DEFAULT_ROUND_INCOME,
  TM_ROUND_INCOME_MIN,
  TM_ROUND_INCOME_MAX,
  TM_START_PASS_BONUS,
  TM_START_PASS_BONUS_MIN,
  TM_START_PASS_BONUS_MAX,
  TM_INITIAL_TAIEX,
  TM_HOSPITAL_DISCHARGE_FEE,
  TM_TRANSIT_FEE,
  TM_TEMPLE_FEE,
  TM_HOUSING_MIN,
  TM_HOUSING_MAX,
  TM_CALM_GLOBAL_TEXT,
  TM_PLAYER_COLORS,
  TM_ZONES,
  TM_ETFS,
  TM_TILES,
  TM_GLOBAL_EVENTS,
  TM_LOCAL_EVENTS,
  TM_TILE_EVENTS,
  getLivePrice,
  getUpgradeCost,
  getBaseToll,
  getDisasterRepairMult,
  getBuildingName,
  resolveLocalEventCg,
} from './TaiwanMonopolyData.js';

const MAX_LOGS = 80;
const MAX_CUES = 8;
const MAX_CANDLES = 24;
const PRE_GAME_BARS = 7;

function createZeroEtfMap() {
  return { '0050': 0, '正2': 0, '反1': 0, '反2': 0 };
}

function hashUnit(seed, salt) {
  let h = (Number(seed) ^ Number(salt) ^ 0x9e3779b9) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function makeCandle({ round, label, open, close, seed, salt, minVal = 10 }) {
  const hiBody = Math.max(open, close);
  const loBody = Math.min(open, close);
  const body = Math.abs(close - open);
  const baseUnit = Math.max(1, Math.round(open * 0.012));
  const upSpread = Math.max(baseUnit, Math.round(body * (0.25 + hashUnit(seed, salt * 3 + 1) * 0.65) + open * 0.008 * hashUnit(seed, salt * 3 + 2)));
  const dnSpread = Math.max(baseUnit, Math.round(body * (0.25 + hashUnit(seed, salt * 5 + 3) * 0.65) + open * 0.008 * hashUnit(seed, salt * 5 + 4)));
  const high = Math.max(hiBody, Math.round(hiBody + upSpread));
  const low = Math.max(minVal, Math.min(loBody, Math.round(loBody - dnSpread)));
  const pct = open > 0 ? roundTo(((close - open) / open) * 100, 1) : 0;
  return {
    round,
    label: label || (round > 0 ? `R${round}` : `前${Math.abs(round)}`),
    open: Math.round(open),
    high,
    low,
    close: Math.round(close),
    pct,
  };
}

function buildInitialMarketHistories(seed) {
  const rng = createPRNG(((Number(seed) || 1) ^ 0x5f3759df) >>> 0);
  // Generate 7 pre-game historical TAIEX moves that end cleanly at TM_INITIAL_TAIEX (20,000)
  const rawMoves = [];
  for (let i = 0; i < PRE_GAME_BARS; i += 1) {
    const r = rng();
    const move = r < 0.56 ? (0.008 + rng() * 0.032) : -(0.008 + rng() * 0.034);
    rawMoves.push(move);
  }
  const taiexCloses = new Array(PRE_GAME_BARS + 1);
  taiexCloses[PRE_GAME_BARS] = TM_INITIAL_TAIEX;
  for (let i = PRE_GAME_BARS - 1; i >= 0; i -= 1) {
    taiexCloses[i] = Math.max(8000, Math.round(taiexCloses[i + 1] / (1 + rawMoves[i])));
  }

  const taiexHistory = [];
  for (let i = 0; i < PRE_GAME_BARS; i += 1) {
    const barNum = i - PRE_GAME_BARS; // -7 .. -1
    taiexHistory.push(makeCandle({
      round: barNum,
      label: `前${PRE_GAME_BARS - i}`,
      open: taiexCloses[i],
      close: taiexCloses[i + 1],
      seed,
      salt: 100 + i,
      minVal: 4000,
    }));
  }

  const etfHistories = {};
  TM_ETFS.forEach((def, eIdx) => {
    const closes = new Array(PRE_GAME_BARS + 1);
    closes[PRE_GAME_BARS] = def.basePrice;
    for (let i = PRE_GAME_BARS - 1; i >= 0; i -= 1) {
      const m = clamp(rawMoves[i] * def.mult - def.decay, -0.35, 0.35);
      closes[i] = Math.max(20, Math.round(closes[i + 1] / (1 + m)));
    }
    const list = [];
    for (let i = 0; i < PRE_GAME_BARS; i += 1) {
      const barNum = i - PRE_GAME_BARS;
      list.push(makeCandle({
        round: barNum,
        label: `前${PRE_GAME_BARS - i}`,
        open: closes[i],
        close: closes[i + 1],
        seed,
        salt: 300 + eIdx * 50 + i,
        minVal: 10,
      }));
    }
    etfHistories[def.code] = list;
  });

  return { taiexHistory, etfHistories };
}

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

function roundTo(val, digits = 2) {
  const f = 10 ** digits;
  return Math.round(val * f) / f;
}

function createInitialTiles() {
  return TM_TILES.map((t) => ({
    ...t,
    xy: [...t.xy],
    risks: [...(t.risks || [])],
    owner: null,
    lv: 0,
    mortgaged: false,
    mortgageLoan: 0,
    surge: 0,
  }));
}

function createInitialEtfs(etfHistories = null) {
  return TM_ETFS.map((e) => ({
    code: e.code,
    label: e.label,
    mult: e.mult,
    multLabel: e.multLabel,
    decay: e.decay,
    desc: e.desc,
    price: e.basePrice,
    pct: 0,
    history: etfHistories?.[e.code] ? etfHistories[e.code].map((c) => ({ ...c })) : [],
  }));
}

function createInitialPlayer(side, initialCash = TM_INITIAL_CASH) {
  return {
    side,
    color: TM_PLAYER_COLORS[side % TM_PLAYER_COLORS.length],
    pos: 0,
    cash: initialCash,
    etfHoldings: createZeroEtfMap(),
    etfCostBasis: createZeroEtfMap(),
    etfRealizedPnl: createZeroEtfMap(),
    lastStockSale: null,
    bankrupt: false,
    hospitalTurns: 0,
    skipTurns: 0,
    recentHighToll: false,
    buffs: {
      mazuShield: 0,
      wealthGod: 0,
      survivorLuck: 0,
      buyDiscount: 0,
      diceBonus: 0,
      freeTicket: 0,
    },
    debuffs: {
      cursed: 0,
    },
    doubleRentRegion: null,
  };
}

export class TaiwanMonopolyModel extends BaseGameModel {
  constructor(options = {}) {
    super('taiwan-monopoly');
    this.reset(options);
  }

  _initRng(seed, step = 0) {
    this.seed = Number.isFinite(Number(seed)) ? (Number(seed) >>> 0) || 1 : (Date.now() >>> 0);
    this.rngStep = 0;
    this._rng = createPRNG(this.seed);
    for (let i = 0; i < step; i += 1) {
      this._rng();
      this.rngStep += 1;
    }
  }

  _rand() {
    this.rngStep += 1;
    return this._rng();
  }

  _randInt(min, max) {
    return Math.floor(this._rand() * (max - min + 1)) + min;
  }

  _pick(list) {
    return list[Math.floor(this._rand() * list.length)];
  }

  reset(options = {}) {
    const rawCount = Number(options.playerCount ?? this.playerCount ?? 2);
    this.playerCount = TM_VALID_PLAYER_COUNTS.includes(rawCount) ? rawCount : 2;
    const rawRounds = Number(options.maxRounds ?? this.maxRounds ?? 25);
    // 0 = unlimited rounds (pure bankruptcy survival mode)
    this.maxRounds = Number.isInteger(rawRounds) && rawRounds >= 0 && rawRounds <= 50 ? rawRounds : 25;
    this.allowMultiUpgrade = Boolean(options.allowMultiUpgrade ?? this.allowMultiUpgrade ?? false);
    const rawInitialCash = Number(options.initialCash ?? this.initialCash ?? TM_INITIAL_CASH);
    this.initialCash = Number.isInteger(rawInitialCash)
      && rawInitialCash >= TM_INITIAL_CASH_MIN
      && rawInitialCash <= TM_INITIAL_CASH_MAX
      ? rawInitialCash
      : TM_INITIAL_CASH;
    const rawRoundIncome = Number(options.roundIncome ?? this.roundIncome ?? TM_DEFAULT_ROUND_INCOME);
    this.roundIncome = Number.isInteger(rawRoundIncome)
      && rawRoundIncome >= TM_ROUND_INCOME_MIN
      && rawRoundIncome <= TM_ROUND_INCOME_MAX
      ? rawRoundIncome
      : TM_DEFAULT_ROUND_INCOME;
    const rawStartPassBonus = Number(options.startPassBonus ?? this.startPassBonus ?? TM_START_PASS_BONUS);
    this.startPassBonus = Number.isInteger(rawStartPassBonus)
      && rawStartPassBonus >= TM_START_PASS_BONUS_MIN
      && rawStartPassBonus <= TM_START_PASS_BONUS_MAX
      ? rawStartPassBonus
      : TM_START_PASS_BONUS;

    this._initRng(options.seed ?? Date.now(), 0);

    this.round = 1;
    this.turn = 0;
    this.phase = 'pre_roll'; // 'pre_roll' | 'post_roll'
    this.winner = null;
    this.winReason = '';
    this.resignedSides = [];

    this.taiex = TM_INITIAL_TAIEX;
    this.taiexPct = 0;
    this.housingMult = 1;
    this.housingPct = 0;
    this.globalDoubleZone = null;

    const initHist = buildInitialMarketHistories(this.seed);
    this.taiexHistory = initHist.taiexHistory;

    this.tiles = createInitialTiles();
    this.etfs = createInitialEtfs(initHist.etfHistories);
    this.players = Array.from({ length: this.playerCount }, (_, i) => createInitialPlayer(i, this.initialCash));

    this.lastDice = 5;
    this.lastDiceBonus = 0;
    this.moveSeq = 0;
    this.lastMove = null; // { seq, side, fromPos, toPos, finalPos, steps, baseDice, bonus, passedStart, kind }
    this.stockSaleSeq = 0;
    this.pendingToll = null; // { tileId, toSide, amount }
    this.pendingTrade = null; // { fromSide, toSide, tileId, direction: 'buy'|'sell', price }
    this.mustResolveDebt = false;
    this.builtThisTurn = false;
    this.templeUsed = false;
    this.restLotteryUsed = false;
    this.transitUsed = false;
    this.tradeUsedThisTurn = false;
    this.extraRollThisTurn = false;

    this.globalEvent = {
      triggered: false,
      id: null,
      title: '平盤開出',
      text: TM_CALM_GLOBAL_TEXT,
      tone: 'calm',
    };

    this.lastLocalEvent = null; // { badge, title, desc, tone, tileId }
    this.lastTurnSummary = {
      actor: 0,
      dice: null,
      tileId: 0,
      passedStart: false,
    };

    this.broadcastSeq = 0;
    this.lastBroadcast = null; // { seq, side, text, tone }
    this.cueSeq = 0;
    this.eventCues = []; // bounded queue of structured CG visual cues
    this.logs = [];
    const modeLabel = this.maxRounds === 0 ? '破產淘汰制（無限回合）' : `${this.maxRounds} 回合制`;
    const buildRuleLabel = this.allowMultiUpgrade ? '可連升' : '標準單次升級';
    const startBonusLabel = this.startPassBonus > 0 ? `繞圈 +${this.startPassBonus.toLocaleString()} 萬` : '繞圈獎金關閉';
    const roundIncomeLabel = this.roundIncome > 0 ? `每輪零用金 +${this.roundIncome.toLocaleString()} 萬` : '每輪零用金關閉';
    this._recordLog(`【開局】環島置產與台股大戰開跑！（${this.playerCount} 人 · ${modeLabel} · ${buildRuleLabel} · 起始現金 ${this.initialCash.toLocaleString()} 萬 · ${startBonusLabel} · ${roundIncomeLabel}）`);
  }

  _recordLog(text) {
    this.logs.unshift(text);
    if (this.logs.length > MAX_LOGS) this.logs.length = MAX_LOGS;
  }

  _emitBroadcast(side, text, tone = 'info') {
    this.broadcastSeq += 1;
    this.lastBroadcast = {
      seq: this.broadcastSeq,
      side,
      text,
      tone,
    };
    this._recordLog(`【第${this.round}輪】${text}`);
  }

  _pushCue({
    kind,
    tier = 'minor',
    tone = 'info',
    side = null,
    title = '',
    subtitle = '',
    stat = '',
    stationName = '',
    revealMode = null,
    gradeLabel = '',
  }) {
    if (!kind) return;
    this.cueSeq += 1;
    const cue = {
      seq: this.cueSeq,
      kind,
      tier,
      tone,
      side,
      title,
      subtitle,
      stat,
      stationName,
    };
    if (revealMode) cue.revealMode = revealMode;
    if (gradeLabel) cue.gradeLabel = gradeLabel;
    this.eventCues.push(cue);
    if (this.eventCues.length > MAX_CUES) {
      this.eventCues.splice(0, this.eventCues.length - MAX_CUES);
    }
  }

  _getStockValue(player) {
    if (!player) return 0;
    let sum = 0;
    for (const etf of this.etfs) {
      sum += (player.etfHoldings[etf.code] || 0) * etf.price;
    }
    return Math.round(sum);
  }

  _getPropertyValue(side) {
    let sum = 0;
    for (const t of this.tiles) {
      if (t.owner === side) sum += getLivePrice(t, this.housingMult);
    }
    return sum;
  }

  _getMortgageDebt(side) {
    let sum = 0;
    for (const t of this.tiles) {
      if (t.owner === side && t.mortgaged) sum += t.mortgageLoan;
    }
    return sum;
  }

  _getNetWorth(side) {
    const p = this.players[side];
    if (!p || p.bankrupt) return 0;
    return p.cash + this._getPropertyValue(side) + this._getStockValue(p) - this._getMortgageDebt(side);
  }

  _getMaxRecoverableCash(side) {
    const p = this.players[side];
    if (!p || p.bankrupt) return 0;
    let total = this._getStockValue(p);
    for (const t of this.tiles) {
      if (t.owner === side) {
        const sellVal = Math.round(getLivePrice(t, this.housingMult) * 0.8);
        total += Math.max(0, sellVal - (t.mortgaged ? t.mortgageLoan : 0));
      }
    }
    return total;
  }

  _checkDebtOrBankrupt(side, reason = '現金流斷裂') {
    const p = this.players[side];
    if (!p || p.bankrupt) return false;
    if (p.cash >= 0) {
      if (side === this.turn) this.mustResolveDebt = false;
      return false;
    }
    const maxRec = this._getMaxRecoverableCash(side);
    if (p.cash + maxRec < 0) {
      this._bankruptPlayer(side, reason);
      return true;
    }
    if (side === this.turn) {
      this.mustResolveDebt = true;
    }
    return false;
  }

  _bankruptPlayer(side, reason = '破產淘汰') {
    const p = this.players[side];
    if (!p || p.bankrupt) return;
    p.bankrupt = true;
    p.cash = 0;
    p.etfHoldings = createZeroEtfMap();
    p.etfCostBasis = createZeroEtfMap();
    p.hospitalTurns = 0;
    p.skipTurns = 0;

    for (const t of this.tiles) {
      if (t.owner === side) {
        t.owner = null;
        t.lv = 0;
        t.mortgaged = false;
        t.mortgageLoan = 0;
      }
    }
    if (this.pendingTrade && (this.pendingTrade.fromSide === side || this.pendingTrade.toSide === side)) {
      this.pendingTrade = null;
    }
    if (side === this.turn) {
      this.pendingToll = null;
      this.mustResolveDebt = false;
      this.extraRollThisTurn = false;
    }

    this._emitBroadcast(side, `💀 ${side + 1} 號玩家因「${reason}」宣告破產淘汰，名下房產全數充公！`, 'danger');
    this._pushCue({
      kind: 'bankrupt',
      tier: 'major',
      tone: 'danger',
      side,
      title: `${side + 1} 號玩家破產淘汰！`,
      subtitle: `因「${reason}」資金歸零，名下房產全數充公`,
      stat: '破產退場',
    });
    this._checkSurvivorWin();
  }

  _checkSurvivorWin() {
    if (this.winner !== null) return true;
    const alive = this.players.filter((p) => !p.bankrupt);
    if (alive.length === 1) {
      this.winner = alive[0].side;
      this.winReason = 'last_survivor';
      this._recordLog(`🏆 遊戲結束！${this.winner + 1} 號玩家成為最後存活贏家！`);
      return true;
    }
    if (alive.length === 0) {
      this.winner = 'draw';
      this.winReason = 'all_bankrupt';
      return true;
    }
    return false;
  }

  _settleByNetWorth() {
    const alive = this.players
      .filter((p) => !p.bankrupt)
      .map((p) => ({ side: p.side, net: this._getNetWorth(p.side), cash: p.cash }))
      .sort((a, b) => (b.net !== a.net ? b.net - a.net : b.cash - a.cash));

    if (alive.length === 0) {
      this.winner = 'draw';
      this.winReason = 'max_rounds';
      return;
    }
    if (alive.length >= 2 && alive[0].net === alive[1].net && alive[0].cash === alive[1].cash) {
      this.winner = 'draw';
      this.winReason = 'max_rounds_tie';
    } else {
      this.winner = alive[0].side;
      this.winReason = 'max_rounds';
    }
    this._recordLog(
      this.winner === 'draw'
        ? `🏁 ${this.maxRounds} 回合結算完成，並列總淨值冠軍平手！`
        : `🏆 ${this.maxRounds} 回合結算完成！${this.winner + 1} 號玩家以總淨值 ${alive[0].net.toLocaleString()} 萬奪冠！`,
    );
  }

  _computeToll(tile, ownerSide) {
    if (!tile || tile.type === 'corner' || tile.owner === null || tile.owner === undefined) return 0;
    if (tile.mortgaged) return 0;
    const owner = this.players[ownerSide];
    if (!owner || owner.bankrupt) return 0;

    let amount = getBaseToll(tile, this.housingMult);
    if (this.globalDoubleZone && tile.zone === this.globalDoubleZone) {
      amount = Math.round(amount * 2);
    }
    if (owner.doubleRentRegion && tile.region === owner.doubleRentRegion) {
      amount = Math.round(amount * 2);
    }
    if (owner.buffs.wealthGod > 0) {
      amount = Math.round(amount * 1.25);
    }
    if (owner.debuffs.cursed > 0) {
      amount = Math.round(amount * 0.5);
    }
    return Math.max(0, amount);
  }

  _sendToHospital(player, turns = 1, headline = '意外送醫', cgKind = 'hospital') {
    if (player.buffs.mazuShield > 0) {
      player.buffs.mazuShield -= 1;
      this._emitBroadcast(player.side, `🛡️ ${player.side + 1} 號玩家的「媽祖護身符」發威，成功擋下${headline}！`, 'bull');
      this._pushCue({
        kind: 'mazu_shield',
        tier: 'major',
        tone: 'bull',
        side: player.side,
        title: '媽祖護身符發威！',
        subtitle: `${player.side + 1} 號玩家成功擋下「${headline}」，平安無事！`,
        stat: '免除住院',
      });
      return false;
    }
    player.pos = 9; // 急診室
    player.hospitalTurns = Math.max(player.hospitalTurns, turns);
    player.buffs.survivorLuck = Math.max(player.buffs.survivorLuck, 3);
    this._emitBroadcast(
      player.side,
      `🚑 ${player.side + 1} 號玩家遭遇「${headline}」，送往急診室休養 ${turns} 回合！（獲得「大難不死」Buff）`,
      'danger',
    );
    this._pushCue({
      kind: cgKind || 'hospital',
      tier: 'major',
      tone: 'danger',
      side: player.side,
      title: headline,
      subtitle: `${player.side + 1} 號玩家緊急送往急診室休養 ${turns} 回合！（獲「大難不死」Buff）`,
      stat: `住院 ${turns} 回合`,
      stationName: '急診室',
    });
    return true;
  }

  _handleLanding(player, { passedStart = false, skipLocalEvent = false, dice = null } = {}) {
    const tile = this.tiles[player.pos];
    this.pendingToll = null;
    this.lastTurnSummary = {
      actor: player.side,
      dice,
      tileId: tile.id,
      passedStart,
    };

    if (passedStart && tile.id !== 0 && this.startPassBonus > 0) {
      const bonusStr = this.startPassBonus.toLocaleString();
      player.cash += this.startPassBonus;
      this._recordLog(`【第${this.round}輪】💰 ${player.side + 1} 號玩家經過台北車站，領取繞圈普發獎金 +${bonusStr} 萬！`);
      this._pushCue({
        kind: 'cash_handout',
        tier: 'major',
        tone: 'bull',
        side: player.side,
        title: '政府普發現金！',
        subtitle: `${player.side + 1} 號玩家經過台北車站，領取環島紅包入帳！`,
        stat: `+${bonusStr} 萬`,
        stationName: '台北車站',
      });
    }

    // Corner landing
    if (tile.type === 'corner') {
      if (tile.corner === 'start') {
        const bonusStr = this.startPassBonus.toLocaleString();
        player.cash += this.startPassBonus;
        this.lastLocalEvent = {
          badge: '起點普發',
          title: '🏛️ 抵達台北車站（龍山寺）',
          desc: this.startPassBonus > 0
            ? `領取繞圈普發獎金 +${bonusStr} 萬！亦可順路花 10 萬於龍山寺求籤。`
            : '回到台北車站起點！亦可順路花 10 萬於龍山寺求籤。',
          tone: 'bull',
          tileId: tile.id,
          cgKind: 'cash_handout',
        };
        if (this.startPassBonus > 0) {
          this._emitBroadcast(player.side, `💰 ${player.side + 1} 號玩家抵達台北車站，領取繞圈普發獎金 +${bonusStr} 萬！`, 'bull');
          this._pushCue({
            kind: 'cash_handout',
            tier: 'major',
            tone: 'bull',
            side: player.side,
            title: '政府普發現金！',
            subtitle: `${player.side + 1} 號玩家抵達台北車站，領取環島紅包！`,
            stat: `+${bonusStr} 萬`,
            stationName: '台北車站',
          });
        }
      } else if (tile.corner === 'hosp') {
        this.lastLocalEvent = {
          badge: '急診室',
          title: '🏥 路過急診室探病',
          desc: '只是路過探病平安無事！整理好資產後即可結束回合。',
          tone: 'calm',
          tileId: tile.id,
        };
        this._emitBroadcast(player.side, `🏥 ${player.side + 1} 號玩家路過急診室探病，平安無事。`, 'info');
      } else if (tile.corner === 'rest') {
        this.lastLocalEvent = {
          badge: '福利站點',
          title: '☕ 抵達清水休息站',
          desc: '吃碗熱湯喘口氣！可免費進行一次「雲端發票對獎」試試手氣。',
          tone: 'bull',
          tileId: tile.id,
        };
        this._emitBroadcast(player.side, `☕ ${player.side + 1} 號玩家抵達清水休息站，準備對發票！`, 'info');
      } else if (tile.corner === 'transit') {
        const feeText = player.buffs.freeTicket > 0 ? '持有免費國內線機票（本次 0 萬）' : `票價 ${TM_TRANSIT_FEE} 萬`;
        this.lastLocalEvent = {
          badge: '交通轉運',
          title: '🚅 交通轉運樞紐（高鐵／國內線）',
          desc: `可選擇飛往地圖上任一車站（${feeText}），或直接原地結束回合。`,
          tone: 'info',
          tileId: tile.id,
        };
        this._emitBroadcast(player.side, `🚅 ${player.side + 1} 號玩家抵達高鐵／國內線轉運樞紐！`, 'info');
      }
      return;
    }

    // Station landing -> check toll first or local event
    if (!skipLocalEvent) {
      this._triggerLocalEvent(player, tile);
    } else {
      const live = getLivePrice(tile, this.housingMult);
      this.lastLocalEvent = {
        badge: tile.temple ? `宮廟 · ${tile.templeName}` : '在地站點',
        title: `📍 抵達 ${tile.name}`,
        desc: `即時市值 ${live.toLocaleString()} 萬（實登參考 ${tile.ref}）。`,
        tone: 'calm',
        tileId: tile.id,
      };
    }

    // Re-check current tile (in case local event teleported or hospitalized player!)
    if (player.bankrupt || this.winner !== null) return;
    if (player.hospitalTurns > 0 && player.pos === 9) return;

    const landedTile = this.tiles[player.pos];
    if (
      landedTile.type !== 'corner'
      && landedTile.owner !== null
      && landedTile.owner !== player.side
      && !landedTile.mortgaged
    ) {
      const toll = this._computeToll(landedTile, landedTile.owner);
      if (toll > 0) {
        this.pendingToll = {
          tileId: landedTile.id,
          toSide: landedTile.owner,
          amount: toll,
        };
      }
    }
  }

  _triggerLocalEvent(player, tile) {
    const pool = TM_TILE_EVENTS[tile.id] || TM_LOCAL_EVENTS[tile.region] || TM_LOCAL_EVENTS.north;
    const roll = this._rand();
    const lucky = player.buffs.survivorLuck > 0;

    // Default: 40% flavor, 20% positive, 15% negative, 25% peaceful
    // With 大難不死: 40% positive, 7% negative, 30% flavor, 23% peaceful
    const posCut = lucky ? 0.40 : 0.20;
    const negCut = posCut + (lucky ? 0.07 : 0.15);
    const flaCut = negCut + (lucky ? 0.30 : 0.40);

    let ev = null;
    let category = 'flavor';
    let badge = '在地事件';
    let tone = 'calm';

    if (roll < posCut) {
      ev = this._pick(pool.positive);
      category = 'positive';
      badge = '正面福利';
      tone = 'bull';
    } else if (roll < negCut) {
      ev = this._pick(pool.negative);
      category = 'negative';
      badge = '在地人禍';
      tone = 'danger';
    } else if (roll < flaCut) {
      ev = this._pick(pool.flavor);
      category = 'flavor';
      badge = '在地趣聞';
      tone = 'info';
    } else {
      const live = getLivePrice(tile, this.housingMult);
      this.lastLocalEvent = {
        badge: tile.temple ? `⛩️ ${tile.templeName}` : '平安無事',
        title: tile.temple ? `⛩️ ${tile.name}・${tile.templeName}香火鼎盛` : `📍 平安抵達 ${tile.name}`,
        desc: tile.temple
          ? `一路順風抵達 ${tile.name}！即時市值 ${live.toLocaleString()} 萬，可順路花 10 萬求籤。`
          : `今日風和日麗平安無事。即時市值 ${live.toLocaleString()} 萬（實登 ${tile.ref}）。`,
        tone: 'calm',
        tileId: tile.id,
      };
      this._emitBroadcast(player.side, `📍 ${player.side + 1} 號玩家抵達「${tile.name}」，平安無事。`, 'info');
      return;
    }

    let extraNote = '';
    let cueKind = resolveLocalEventCg(ev, category);
    let cueStat = '';
    let cueTier = 'minor';

    if (ev.cash) {
      player.cash += ev.cash;
      extraNote = ev.cash > 0 ? `現金 +${ev.cash} 萬` : `現金 ${ev.cash} 萬`;
      cueStat = ev.cash > 0 ? `+${ev.cash} 萬` : `${ev.cash} 萬`;
    }
    if (ev.extraRoll) {
      this.extraRollThisTurn = true;
      extraNote = '本回合結束後可額外再擲一次骰子！';
      cueStat = '額外擲骰 +1';
    }
    if (ev.tileSurge) {
      tile.surge = clamp((tile.surge || 0) + ev.tileSurge, -40, 120);
      extraNote = `${tile.name}地價 +${ev.tileSurge}%！`;
      cueStat = `${tile.name} +${ev.tileSurge}%`;
      if (ev.tileSurge >= 20) cueTier = 'major';
    }
    if (ev.skipTurns) {
      if (player.buffs.mazuShield > 0) {
        player.buffs.mazuShield -= 1;
        extraNote = '媽祖護身符發威，順利避開塞車停走！';
        tone = 'bull';
        cueKind = 'mazu_shield';
        cueTier = 'major';
        cueStat = '護身符擋災';
      } else {
        player.skipTurns += ev.skipTurns;
        extraNote = `下回合停走 ${ev.skipTurns} 次`;
        cueStat = `停走 ${ev.skipTurns} 回合`;
      }
    }
    if (ev.doubleRegion) {
      player.doubleRentRegion = ev.doubleRegion;
      extraNote = '本輪區域房產過路費 2 倍！';
      cueStat = '區域租金 ×2';
      cueTier = 'major';
    }
    if (ev.grantMazu) {
      player.buffs.mazuShield += 1;
      extraNote = '獲得「媽祖護身符」×1';
      cueKind = 'mazu_shield';
      cueTier = 'major';
      cueStat = '媽祖護身符 +1';
    }
    if (ev.diceBonus) {
      player.buffs.diceBonus += ev.diceBonus;
      extraNote = `下次擲骰點數 +${ev.diceBonus}`;
      cueStat = `下次骰點 +${ev.diceBonus}`;
    }
    if (ev.grantTicket) {
      player.buffs.freeTicket += 1;
      extraNote = '獲得「免費國內線機票」×1';
      cueKind = 'airplane_fly';
      cueTier = 'major';
      cueStat = '免費機票 +1';
    }
    if (ev.cleanseAndCash) {
      player.debuffs.cursed = 0;
      player.skipTurns = 0;
      player.cash += ev.cleanseAndCash;
      extraNote = `解除所有負面狀態，現金 +${ev.cleanseAndCash} 萬`;
      cueStat = `解厄 +${ev.cleanseAndCash} 萬`;
    }
    if (ev.freeUpgradeOrCash) {
      if (tile.owner === player.side && tile.lv < 4) {
        tile.lv += 1;
        extraNote = `${tile.name}免費升級至 Lv.${tile.lv}！`;
        cueStat = `免費升 Lv.${tile.lv}`;
      } else {
        player.cash += ev.freeUpgradeOrCash;
        extraNote = `獲得老宅補助 +${ev.freeUpgradeOrCash} 萬`;
        cueStat = `+${ev.freeUpgradeOrCash} 萬`;
      }
    }
    if (ev.hospital) {
      const hospCg = resolveLocalEventCg(ev, category);
      this._sendToHospital(player, ev.hospital, ev.title, hospCg);
      this.lastLocalEvent = {
        badge,
        title: `🚑 ${ev.title}`,
        desc: ev.desc,
        tone: 'danger',
        tileId: player.pos,
        cgKind: hospCg,
      };
      return;
    }
    if (ev.gambleHospital) {
      if (this._rand() < ev.gambleHospital) {
        this._sendToHospital(player, 1, ev.title, 'hospital');
        this.lastLocalEvent = {
          badge: '閃避失敗',
          title: `🚑 ${ev.title}`,
          desc: '閃避不及輕微擦傷送醫休養 1 回合（獲大難不死 Buff）！',
          tone: 'danger',
          tileId: player.pos,
          cgKind: 'hospital',
        };
        return;
      }
      extraNote = '身手矯健 70% 成功閃過，虛驚一場！';
      tone = 'bull';
      cueKind = 'mystery_dodge';
      cueStat = '成功閃避！';
    }
    if (ev.randomTeleport) {
      const target = this._randInt(1, 31);
      if (target !== 9) {
        player.pos = target;
        extraNote = `被強風吹飛至「${this.tiles[target].name}」！`;
        cueStat = `吹飛 → ${this.tiles[target].name}`;
      }
      cueKind = 'blown_away';
      cueTier = 'major';
    }
    if (ev.moveForward) {
      const prev = player.pos;
      player.pos = (player.pos + ev.moveForward) % this.tiles.length;
      if (player.pos < prev && this.startPassBonus > 0) {
        player.cash += this.startPassBonus;
      }
      extraNote = `活力充沛多前進 ${ev.moveForward} 格抵達「${this.tiles[player.pos].name}」！`;
      cueStat = `多前進 +${ev.moveForward} 格`;
    }

    this.lastLocalEvent = {
      badge,
      title: ev.title,
      desc: extraNote ? `${ev.desc}（${extraNote}）` : ev.desc,
      tone,
      tileId: player.pos,
      cgKind: cueKind,
    };

    this._emitBroadcast(
      player.side,
      `${player.side + 1} 號玩家於「${tile.name}」觸發【${ev.title}】${extraNote ? `：${extraNote}` : ''}`,
      tone,
    );

    this._pushCue({
      kind: cueKind,
      tier: cueTier,
      tone,
      side: player.side,
      title: ev.title,
      subtitle: extraNote ? `${ev.desc}（${extraNote}）` : ev.desc,
      stat: cueStat || badge,
      stationName: tile.name,
    });

    if (player.cash < 0) {
      this._checkDebtOrBankrupt(player.side, ev.title);
    }
  }

  _advanceToNextTurn() {
    if (this.winner !== null) return;

    const prevTurn = this.turn;
    let next = (this.turn + 1) % this.playerCount;
    let wrapped = next <= prevTurn;
    let safety = 0;

    while (this.players[next].bankrupt && safety < this.playerCount) {
      const cur = next;
      next = (next + 1) % this.playerCount;
      if (next <= cur) wrapped = true;
      safety += 1;
    }

    this.phase = 'pre_roll';
    this.pendingToll = null;
    this.pendingTrade = null;
    this.builtThisTurn = false;
    this.templeUsed = false;
    this.restLotteryUsed = false;
    this.transitUsed = false;
    this.tradeUsedThisTurn = false;
    this.extraRollThisTurn = false;

    if (wrapped) {
      this._settleRound();
      if (this.winner !== null) return;
      // Re-verify next is not bankrupt after round settlement
      let guard = 0;
      while (this.players[next].bankrupt && guard < this.playerCount) {
        next = (next + 1) % this.playerCount;
        guard += 1;
      }
      if (this._checkSurvivorWin()) return;
    }

    this.turn = next;
    // Tick down player's turn-based buffs/debuffs at start of their new turn
    const active = this.players[this.turn];
    active.doubleRentRegion = null;
    this.mustResolveDebt = active.cash < 0;
  }

  _settleRound() {
    // 1. Check round limit (0 = unlimited bankruptcy mode)
    if (this.maxRounds > 0 && this.round >= this.maxRounds) {
      this._settleByNetWorth();
      return;
    }
    this.round += 1;
    this.globalDoubleZone = null;

    // Tick down buffs/debuffs for all alive players
    for (const p of this.players) {
      if (p.bankrupt) continue;
      if (p.buffs.wealthGod > 0) p.buffs.wealthGod -= 1;
      if (p.buffs.survivorLuck > 0) p.buffs.survivorLuck -= 1;
      if (p.debuffs.cursed > 0) p.debuffs.cursed -= 1;
    }

    // 2. Base market dynamics (Housing: slow rise, sharp fall; TAIEX: bull long, bear sharp)
    const hRoll = this._rand();
    let hDelta = 0;
    if (hRoll < 0.75) {
      hDelta = 0.02 + this._rand() * 0.03; // +2% ~ +5%
    } else if (hRoll < 0.95) {
      hDelta = -(0.01 + this._rand() * 0.03); // -1% ~ -4%
    } else {
      hDelta = -(0.15 + this._rand() * 0.10); // -15% ~ -25% black swan
    }

    const sRoll = this._rand();
    let sDelta = 0;
    // Healthy long-term positive EV (~+1.5%/round total):
    // 60% normal bull drift (+0.5% ~ +5.0%), 33% normal pullback (-0.5% ~ -4.5%),
    // 4.5% organic bull rally (+7% ~ +13%), 2.5% rare black swan (-14% ~ -22%).
    if (sRoll < 0.60) {
      sDelta = 0.005 + this._rand() * 0.045;
    } else if (sRoll < 0.93) {
      sDelta = -(0.005 + this._rand() * 0.04);
    } else if (sRoll < 0.975) {
      sDelta = 0.07 + this._rand() * 0.06;
    } else {
      sDelta = -(0.14 + this._rand() * 0.08);
    }

    // 3. Layer 1 Global Event (40% trigger rate, 60% calm normal volatility)
    let triggeredEvent = null;
    let surgeTileName = null;
    if (this._rand() < 0.40) {
      triggeredEvent = this._pick(TM_GLOBAL_EVENTS);
      sDelta += triggeredEvent.stockDelta || 0;
      hDelta += triggeredEvent.housingDelta || 0;

      if (triggeredEvent.surgeRegion) {
        for (const t of this.tiles) {
          if (t.region === triggeredEvent.surgeRegion && t.type !== 'corner') {
            t.surge = clamp((t.surge || 0) + triggeredEvent.surgeDelta, -40, 120);
          }
        }
      }
      if (triggeredEvent.surgeTileIds) {
        for (const id of triggeredEvent.surgeTileIds) {
          const t = this.tiles[id];
          if (t) t.surge = clamp((t.surge || 0) + triggeredEvent.surgeDelta, -40, 120);
        }
      }
      if (triggeredEvent.surgeRandomFrom) {
        const targetId = this._pick(triggeredEvent.surgeRandomFrom);
        const t = this.tiles[targetId];
        if (t) {
          t.surge = clamp((t.surge || 0) + triggeredEvent.surgeDelta, -40, 120);
          surgeTileName = t.name;
        }
      }
      if (triggeredEvent.doubleZone) {
        this.globalDoubleZone = triggeredEvent.doubleZone;
      }

      const headline = surgeTileName
        ? `🌐 全國：${triggeredEvent.title}（${surgeTileName}地價 +${triggeredEvent.surgeDelta}%）`
        : `🌐 全國：${triggeredEvent.title} — ${triggeredEvent.desc}`;
      this.globalEvent = {
        triggered: true,
        id: triggeredEvent.id,
        title: triggeredEvent.title,
        text: headline,
        tone: triggeredEvent.tone,
      };
      this._recordLog(`【第${this.round}輪】${headline}`);
    } else {
      this.globalEvent = {
        triggered: false,
        id: null,
        title: '平盤開出',
        text: TM_CALM_GLOBAL_TEXT,
        tone: 'calm',
      };
    }

    // 4. Apply Housing Mult (clamped 0.5x ~ 2.2x)
    const prevHousing = this.housingMult;
    this.housingMult = roundTo(clamp(this.housingMult * (1 + hDelta), TM_HOUSING_MIN, TM_HOUSING_MAX), 2);
    this.housingPct = roundTo(((this.housingMult - prevHousing) / prevHousing) * 100, 1);

    // 5. Apply TAIEX & ETF prices + append OHLC candles + check >30% stock crash survivor buff
    const prevStockVals = this.players.map((p) => this._getStockValue(p));
    const clampedSDelta = clamp(sDelta, -0.32, 0.32);
    const prevTaiex = this.taiex;
    this.taiex = Math.max(4000, Math.round(this.taiex * (1 + clampedSDelta)));
    this.taiexPct = roundTo(clampedSDelta * 100, 1);

    if (!triggeredEvent) {
      const sign = this.taiexPct > 0 ? '+' : '';
      if (this.taiexPct >= 6.5) {
        this.globalEvent = {
          triggered: false,
          id: null,
          title: '買盤急拉',
          text: `📈 資金買盤湧入！台股無預警急拉 ${sign}${this.taiexPct.toFixed(1)}%`,
          tone: 'bull',
        };
      } else if (this.taiexPct <= -6.5) {
        this.globalEvent = {
          triggered: false,
          id: null,
          title: '突發黑天鵝',
          text: `📉 市場突發黑天鵝！台股急挫 ${this.taiexPct.toFixed(1)}%`,
          tone: 'danger',
        };
      } else {
        this.globalEvent = {
          triggered: false,
          id: null,
          title: '正常開盤',
          text: `今日全台風平浪靜，台股正常波動 ${sign}${this.taiexPct.toFixed(1)}%`,
          tone: 'calm',
        };
      }
    }

    this.taiexHistory.push(makeCandle({
      round: this.round,
      label: `R${this.round}`,
      open: prevTaiex,
      close: this.taiex,
      seed: this.seed,
      salt: 1000 + this.round * 17,
      minVal: 4000,
    }));
    if (this.taiexHistory.length > MAX_CANDLES) {
      this.taiexHistory.splice(0, this.taiexHistory.length - MAX_CANDLES);
    }

    this.etfs.forEach((etf, eIdx) => {
      const etfChange = clamp(clampedSDelta * etf.mult - etf.decay, -0.65, 0.65);
      const prevPrice = etf.price;
      etf.price = Math.max(10, Math.round(etf.price * (1 + etfChange)));
      etf.pct = roundTo(((etf.price - prevPrice) / prevPrice) * 100, 1);
      if (!Array.isArray(etf.history)) etf.history = [];
      etf.history.push(makeCandle({
        round: this.round,
        label: `R${this.round}`,
        open: prevPrice,
        close: etf.price,
        seed: this.seed,
        salt: 2000 + this.round * 31 + eIdx * 7,
        minVal: 10,
      }));
      if (etf.history.length > MAX_CANDLES) {
        etf.history.splice(0, etf.history.length - MAX_CANDLES);
      }
    });

    // Emit Layer 1 Global Event or Big Market Swing CG cue with live TAIEX / Housing figures
    if (triggeredEvent) {
      const pctSign = this.taiexPct >= 0 ? '+' : '';
      const hSign = this.housingPct >= 0 ? '+' : '';
      const statParts = [`台股 ${pctSign}${this.taiexPct.toFixed(1)}%`];
      if (surgeTileName) {
        statParts.push(`${surgeTileName} +${triggeredEvent.surgeDelta}%`);
      } else if (Math.abs(this.housingPct) >= 1) {
        statParts.push(`房價 ${hSign}${this.housingPct.toFixed(1)}%`);
      }
      this._pushCue({
        kind: triggeredEvent.cg || (this.taiexPct >= 0 ? 'stock_surge' : 'stock_crash'),
        tier: 'major',
        tone: triggeredEvent.tone || (this.taiexPct >= 0 ? 'bull' : 'danger'),
        side: null,
        title: triggeredEvent.title,
        subtitle: surgeTileName
          ? `${triggeredEvent.desc}（${surgeTileName}地價 +${triggeredEvent.surgeDelta}%）`
          : triggeredEvent.desc,
        stat: statParts.join(' · '),
        stationName: `第 ${this.round} 輪全國大事`,
      });
    } else if (this.taiexPct >= 6.5) {
      this._pushCue({
        kind: 'stock_surge',
        tier: 'major',
        tone: 'bull',
        side: null,
        title: '台股多頭狂飆大漲！',
        subtitle: `加權指數站上 ${this.taiex.toLocaleString()} 點，多軍正2獲利爆棚！`,
        stat: `TAIEX +${this.taiexPct.toFixed(1)}%`,
        stationName: `第 ${this.round} 輪盤勢`,
      });
    } else if (this.taiexPct <= -6.5) {
      this._pushCue({
        kind: 'stock_crash',
        tier: 'major',
        tone: 'danger',
        side: null,
        title: '台股黑天鵝急挫大跌！',
        subtitle: `加權指數重挫至 ${this.taiex.toLocaleString()} 點，空軍反2逆轉大賺！`,
        stat: `TAIEX ${this.taiexPct.toFixed(1)}%`,
        stationName: `第 ${this.round} 輪盤勢`,
      });
    }

    // 6. Per-round cash stipend & 0050 Dividend every 3 rounds (2%)
    const isDividendRound = this.round % 3 === 0;
    const etf0050 = this.etfs.find((e) => e.code === '0050');

    if (this.roundIncome > 0) {
      for (const p of this.players) {
        if (p.bankrupt) continue;
        p.cash += this.roundIncome;
      }
      this._recordLog(`【第${this.round}輪】💰 每輪存活零用金：存活玩家各領取 +${this.roundIncome.toLocaleString()} 萬！`);
    }

    for (const p of this.players) {
      if (p.bankrupt) continue;

      // Survivor luck if stock portfolio dropped > 30%
      const prevVal = prevStockVals[p.side];
      const nextVal = this._getStockValue(p);
      if (prevVal >= 200 && nextVal < prevVal * 0.7) {
        p.buffs.survivorLuck = Math.max(p.buffs.survivorLuck, 2);
        this._recordLog(`【第${this.round}輪】🔥 ${p.side + 1} 號玩家單輪股市重傷逾 30% 仍存活，觸發「大難不死，必有後福」！`);
        this._pushCue({
          kind: 'mazu_shield',
          tier: 'major',
          tone: 'bull',
          side: p.side,
          title: '大難不死，必有後福！',
          subtitle: `${p.side + 1} 號玩家挺過股災暴擊，接下來幸運機率大幅提升！`,
          stat: '幸運 Buff ×2',
        });
      }

      // 0050 dividend
      if (isDividendRound && p.etfHoldings['0050'] > 0 && etf0050) {
        const div = Math.max(1, Math.round(p.etfHoldings['0050'] * etf0050.price * 0.02));
        p.cash += div;
        this._recordLog(`【第${this.round}輪】💵 ${p.side + 1} 號玩家領取 0050 季配息 +${div} 萬！`);
      }

      // Mortgage interest (3%) & margin call
      let totalInterest = 0;
      let totalMarginCall = 0;
      for (const t of this.tiles) {
        if (t.owner === p.side && t.mortgaged && t.mortgageLoan > 0) {
          totalInterest += Math.max(1, Math.round(t.mortgageLoan * 0.03));
          const maxAllowed = Math.round(getLivePrice(t, this.housingMult) * 0.7);
          if (t.mortgageLoan > maxAllowed) {
            const diff = t.mortgageLoan - maxAllowed;
            t.mortgageLoan = maxAllowed;
            totalMarginCall += diff;
          }
        }
      }
      if (totalInterest > 0) {
        p.cash -= totalInterest;
        this._recordLog(`【第${this.round}輪】🏦 ${p.side + 1} 號玩家繳納房貸利息 -${totalInterest} 萬。`);
      }
      if (totalMarginCall > 0) {
        p.cash -= totalMarginCall;
        this._recordLog(`【第${this.round}輪】⚠️ 房價下跌！銀行向 ${p.side + 1} 號玩家強制追繳房貸差額 -${totalMarginCall} 萬！`);
      }

      // Regional disaster repairs (if Layer 1 triggered flood or quake)
      if (triggeredEvent?.disaster) {
        let repairTotal = 0;
        for (const t of this.tiles) {
          if (t.owner === p.side && t.lv > 0 && t.risks.includes(triggeredEvent.disaster)) {
            repairTotal += Math.round(triggeredEvent.baseRepair * getDisasterRepairMult(t.lv));
          }
        }
        if (repairTotal > 0) {
          if (p.buffs.mazuShield > 0) {
            p.buffs.mazuShield -= 1;
            this._recordLog(`【第${this.round}輪】🛡️ ${p.side + 1} 號玩家的「媽祖護身符」發威，免除本次天災修繕費 ${repairTotal} 萬！`);
            this._pushCue({
              kind: 'mazu_shield',
              tier: 'major',
              tone: 'bull',
              side: p.side,
              title: '媽祖護身符擋下天災！',
              subtitle: `${p.side + 1} 號玩家成功免除天災修繕費 ${repairTotal.toLocaleString()} 萬！`,
              stat: `省下 ${repairTotal.toLocaleString()} 萬`,
            });
          } else {
            if (p.debuffs.cursed > 0) repairTotal = Math.round(repairTotal * 1.5);
            p.cash -= repairTotal;
            this._recordLog(`【第${this.round}輪】🏚️ ${p.side + 1} 號玩家於天災區支付建物修繕費 -${repairTotal} 萬。`);
          }
        }
      }

      if (p.cash < 0) {
        this._checkDebtOrBankrupt(p.side, '結算負債過高');
      }
    }
  }

  canSideAct(side, action = null) {
    if (this.winner !== null) return false;
    if (side === null || side === undefined) return true;
    if (this.pendingTrade && action?.type === 'respondTrade') {
      return side === this.pendingTrade.toSide;
    }
    if (this.players[side]?.bankrupt) return false;
    return side === this.turn;
  }

  applyAction(action) {
    if (!action || typeof action !== 'object') {
      return { ok: false, error: '無效操作' };
    }
    if (this.winner !== null) {
      return { ok: false, error: '對局已結束' };
    }

    const side = action.side !== undefined ? Number(action.side) : this.turn;

    // Trade response can come from recipient off-turn
    if (action.type === 'respondTrade') {
      if (!this.pendingTrade) return { ok: false, error: '目前沒有待處理的交易提案' };
      if (side !== this.pendingTrade.toSide) return { ok: false, error: '僅交易對象可回覆此提案' };
      return this._handleRespondTrade(Boolean(action.accept));
    }

    if (action.type === 'cancelTrade') {
      if (!this.pendingTrade) return { ok: false, error: '目前沒有交易提案' };
      if (side !== this.pendingTrade.fromSide) return { ok: false, error: '僅提案方可取消交易' };
      this.pendingTrade = null;
      this._emitBroadcast(side, `${side + 1} 號玩家取消了交易提案。`, 'info');
      return { ok: true };
    }

    if (side !== this.turn) {
      return { ok: false, error: '目前還沒輪到你的回合' };
    }

    const player = this.players[side];
    if (!player || player.bankrupt) {
      return { ok: false, error: '玩家已破產淘汰' };
    }

    // While a trade proposal is waiting for reply, block other turn actions
    if (this.pendingTrade) {
      return { ok: false, error: '請先等待對手回覆交易提案（或取消提案）' };
    }

    switch (action.type) {
      case 'roll':
        return this._actionRoll(player, action);
      case 'hospitalDischarge':
        return this._actionHospitalDischarge(player);
      case 'hospitalSkip':
        return this._actionHospitalSkip(player);
      case 'skipTurn':
        return this._actionSkipTurn(player);
      case 'buy':
        return this._actionBuy(player);
      case 'upgrade':
        return this._actionUpgrade(player);
      case 'payToll':
        return this._actionPayToll(player);
      case 'drawTemple':
        return this._actionDrawTemple(player);
      case 'restLottery':
        return this._actionRestLottery(player);
      case 'transitFly':
        return this._actionTransitFly(player, action);
      case 'tradeStock':
        return this._actionTradeStock(player, action);
      case 'mortgage':
        return this._actionMortgage(player, action.tileId);
      case 'redeem':
        return this._actionRedeem(player, action.tileId);
      case 'quickSell':
        return this._actionQuickSell(player, action.tileId);
      case 'proposeTrade':
        return this._actionProposeTrade(player, action);
      case 'declareBankrupt':
        if (player.cash >= 0) return { ok: false, error: '目前現金充足，無需破產' };
        this._bankruptPlayer(player.side, '主動宣告破產');
        if (this.winner === null) this._advanceToNextTurn();
        return { ok: true };
      case 'endTurn':
        return this._actionEndTurn(player);
      default:
        return { ok: false, error: `未知操作：${action.type}` };
    }
  }

  _actionRoll(player, action) {
    if (this.phase !== 'pre_roll') return { ok: false, error: '本回合已經擲過骰子了' };
    if (this.mustResolveDebt || player.cash < 0) {
      return { ok: false, error: '現金為負，請先賣股、抵押或急售補足現金！' };
    }
    if (player.hospitalTurns > 0) {
      return { ok: false, error: '住院休養中，請選擇「自費出院」或「休養跳過」' };
    }
    if (player.skipTurns > 0) {
      return { ok: false, error: '目前塞車停走中，請點擊跳過本回合' };
    }

    const baseRoll = Number.isInteger(action.forcedDice) && action.forcedDice >= 1 && action.forcedDice <= 6
      ? action.forcedDice
      : this._randInt(1, 6);
    const bonus = player.buffs.diceBonus > 0 ? player.buffs.diceBonus : 0;
    player.buffs.diceBonus = 0;

    const totalSteps = baseRoll + bonus;
    this.lastDice = baseRoll;
    this.lastDiceBonus = bonus;

    const prevPos = player.pos;
    const nextPos = (prevPos + totalSteps) % this.tiles.length;
    const passedStart = prevPos + totalSteps >= this.tiles.length;
    player.pos = nextPos;

    this.phase = 'post_roll';
    this.builtThisTurn = false;
    this.templeUsed = false;
    this.restLotteryUsed = false;
    this.transitUsed = false;

    this._handleLanding(player, {
      passedStart,
      skipLocalEvent: Boolean(action.skipLocalEvent),
      dice: totalSteps,
    });

    this.moveSeq += 1;
    this.lastMove = {
      seq: this.moveSeq,
      side: player.side,
      fromPos: prevPos,
      toPos: nextPos,
      finalPos: player.pos,
      steps: totalSteps,
      baseDice: baseRoll,
      bonus,
      passedStart,
      kind: 'roll',
    };

    if (player.bankrupt && this.winner === null) {
      this._advanceToNextTurn();
    }
    return { ok: true, dice: totalSteps, pos: player.pos };
  }

  _actionHospitalDischarge(player) {
    if (this.phase !== 'pre_roll' || player.hospitalTurns <= 0) {
      return { ok: false, error: '目前不在住院狀態' };
    }
    if (player.cash < TM_HOSPITAL_DISCHARGE_FEE) {
      return { ok: false, error: `現金不足 ${TM_HOSPITAL_DISCHARGE_FEE} 萬，請先變現或選擇休養` };
    }
    player.cash -= TM_HOSPITAL_DISCHARGE_FEE;
    player.hospitalTurns = 0;
    this._emitBroadcast(player.side, `🏥 ${player.side + 1} 號玩家付費 ${TM_HOSPITAL_DISCHARGE_FEE} 萬自費單人病房，立刻出院繼續環島！`, 'info');
    return { ok: true };
  }

  _actionHospitalSkip(player) {
    if (this.phase !== 'pre_roll' || player.hospitalTurns <= 0) {
      return { ok: false, error: '目前不在住院狀態' };
    }
    player.hospitalTurns -= 1;
    this._emitBroadcast(
      player.side,
      player.hospitalTurns === 0
        ? `🏥 ${player.side + 1} 號玩家完成急診室休養，下回合康復出院！`
        : `🏥 ${player.side + 1} 號玩家在急診室休養中（剩 ${player.hospitalTurns} 回合）。`,
      'info',
    );
    this._advanceToNextTurn();
    return { ok: true };
  }

  _actionSkipTurn(player) {
    if (this.phase !== 'pre_roll' || player.skipTurns <= 0) {
      return { ok: false, error: '目前沒有停走狀態' };
    }
    player.skipTurns -= 1;
    this._emitBroadcast(player.side, `🚗 ${player.side + 1} 號玩家困在車陣中，跳過本回合。`, 'warn');
    this._advanceToNextTurn();
    return { ok: true };
  }

  _actionBuy(player) {
    if (this.phase !== 'post_roll') return { ok: false, error: '請先擲骰子' };
    if (this.pendingToll) return { ok: false, error: '請先支付過路費' };
    const tile = this.tiles[player.pos];
    if (!tile || tile.type === 'corner') return { ok: false, error: '特殊轉角格無法購買' };
    if (tile.owner !== null) return { ok: false, error: '本站已有地主' };

    const rawPrice = getLivePrice(tile, this.housingMult);
    const hasDiscount = player.buffs.buyDiscount > 0;
    const cost = hasDiscount ? Math.round(rawPrice * 0.9) : rawPrice;
    if (player.cash < cost) return { ok: false, error: `現金不足（需 ${cost.toLocaleString()} 萬）` };

    player.cash -= cost;
    if (hasDiscount) player.buffs.buyDiscount -= 1;
    tile.owner = player.side;
    tile.lv = 0; // Spec 5.1 correction #3: empty land starts at Lv.0 (5% toll)
    tile.mortgaged = false;
    tile.mortgageLoan = 0;
    this.builtThisTurn = true;

    this._emitBroadcast(
      player.side,
      `🏷️ ${player.side + 1} 號玩家以 ${cost.toLocaleString()} 萬${hasDiscount ? '（9折券）' : ''}買下「${tile.name}」空地 (Lv.0)！`,
      'bull',
    );
    return { ok: true, cost };
  }

  _actionUpgrade(player) {
    if (this.phase !== 'post_roll') return { ok: false, error: '請先擲骰子' };
    if (this.pendingToll) return { ok: false, error: '請先支付過路費' };
    if (!this.allowMultiUpgrade && this.builtThisTurn) {
      return { ok: false, error: '標準規則每次踩到限建設／升級 1 次（須下次抵達再加蓋）' };
    }
    const tile = this.tiles[player.pos];
    if (!tile || tile.type === 'corner' || tile.owner !== player.side) {
      return { ok: false, error: '僅可升級目前停留的己方車站' };
    }
    if (tile.mortgaged) return { ok: false, error: '抵押中房產無法升級，請先贖回' };
    if (tile.lv >= 4) return { ok: false, error: '已達最高等級 Lv.4' };

    const nextLv = tile.lv + 1;
    const cost = getUpgradeCost(tile, nextLv);
    if (player.cash < cost) return { ok: false, error: `現金不足（升級需 ${cost.toLocaleString()} 萬）` };

    player.cash -= cost;
    tile.lv = nextLv;
    this.builtThisTurn = true;
    const bName = getBuildingName(tile.zone, nextLv);
    this._emitBroadcast(
      player.side,
      `🏗️ ${player.side + 1} 號玩家將「${tile.name}」升級為 Lv.${nextLv} ${bName}（-${cost.toLocaleString()} 萬）！`,
      'bull',
    );
    return { ok: true, cost, lv: nextLv };
  }

  _actionPayToll(player) {
    if (!this.pendingToll) return { ok: false, error: '目前無需支付過路費' };
    const { tileId, toSide, amount } = this.pendingToll;
    const tile = this.tiles[tileId];
    const owner = this.players[toSide];
    this.pendingToll = null;

    player.cash -= amount;
    if (owner && !owner.bankrupt) {
      owner.cash += amount;
      if (amount >= 300) owner.recentHighToll = true;
    }

    this._emitBroadcast(
      player.side,
      `💸 ${player.side + 1} 號玩家於「${tile.name}」支付過路費 ${amount.toLocaleString()} 萬給 ${toSide + 1} 號玩家！`,
      'warn',
    );

    const wentBankrupt = this._checkDebtOrBankrupt(player.side, `付不起 ${tile.name} 過路費`);
    if (wentBankrupt && this.winner === null) {
      this._advanceToNextTurn();
    }
    return { ok: true, amount };
  }

  _actionDrawTemple(player) {
    if (this.phase !== 'post_roll') return { ok: false, error: '請先擲骰子抵達宮廟站點' };
    if (this.pendingToll) return { ok: false, error: '請先支付過路費' };
    const tile = this.tiles[player.pos];
    if (!tile || !tile.temple) return { ok: false, error: '本站沒有宮廟可求籤' };
    if (this.templeUsed) return { ok: false, error: '本回合已求過籤' };
    if (player.cash < TM_TEMPLE_FEE) return { ok: false, error: `香油錢不足 ${TM_TEMPLE_FEE} 萬` };

    player.cash -= TM_TEMPLE_FEE;
    this.templeUsed = true;

    const r = this._rand();
    let resultTitle = '';
    let resultDesc = '';
    let tone = 'info';
    let cgKind = 'temple_mid_luck';
    let cueStat = '';
    let gradeLabel = '中吉';

    // 15% 大吉 / 65% 中吉平籤 / 20% 大凶天罰
    if (r < 0.15) {
      tone = 'bull';
      cgKind = 'temple_great_luck';
      gradeLabel = '大吉';
      if (this._rand() < 0.5) {
        player.buffs.mazuShield += 1;
        resultTitle = '⛩️ 大吉！獲賜「媽祖護身符」';
        resultDesc = '神明保佑！自動抵擋下次天災修繕費或住院意外。';
        cueStat = '媽祖護身符 ×1';
      } else {
        player.buffs.wealthGod += 3;
        resultTitle = '⛩️ 大吉！獲賜「財神發財金」';
        resultDesc = '財源滾滾！未來 3 回合你名下房產過路費收入 +25%！';
        cueStat = '收租 +25% (3回合)';
      }
    } else if (r < 0.80) {
      tone = 'bull';
      cgKind = 'temple_mid_luck';
      if (this._rand() < 0.55) {
        gradeLabel = '中吉';
        const bonus = this._randInt(50, 100);
        player.cash += bonus;
        resultTitle = `⛩️ 中吉！香火發財金 +${bonus} 萬`;
        resultDesc = `平順吉兆，現場領得發財金 +${bonus} 萬！`;
        cueStat = `+${bonus} 萬`;
      } else {
        gradeLabel = '平吉';
        player.buffs.buyDiscount += 1;
        resultTitle = '⛩️ 平吉！獲「購地 9 折券」';
        resultDesc = '下次購買空地享 9 折優惠（自動套用）。';
        cueStat = '購地 9 折券';
      }
    } else {
      tone = 'danger';
      cgKind = 'curse_god';
      gradeLabel = '大凶';
      player.debuffs.cursed = Math.max(player.debuffs.cursed, 2);
      const mortgagedCount = this.tiles.filter((t) => t.owner === player.side && t.mortgaged).length;
      const evilLandlord = player.recentHighToll || mortgagedCount >= 2;
      player.recentHighToll = false;
      resultTitle = evilLandlord ? '⚡ 大凶天罰！神明發現你作惡多端！' : '💀 大凶！衰神纏身 2 回合';
      resultDesc = evilLandlord
        ? '神明察覺你高槓桿炒房又狂收高額過路費，直接降下天罰！獲得「衰神纏身」2 回合（收租減半、修繕費 +50%）。'
        : '運勢低迷，獲得「衰神纏身」2 回合（過路費收入減半、天災修繕費 +50%）。';
      cueStat = '衰神纏身 2 回合';
    }

    this.lastLocalEvent = {
      badge: `宮廟求籤 · ${tile.templeName || '靈廟'}`,
      title: resultTitle,
      desc: resultDesc,
      tone,
      tileId: tile.id,
      cgKind,
      gradeLabel,
    };
    this._emitBroadcast(player.side, `${player.side + 1} 號玩家於 ${tile.name}（${tile.templeName}）求籤：${resultTitle}`, tone);
    this._pushCue({
      kind: cgKind,
      tier: 'major',
      tone,
      side: player.side,
      title: resultTitle.replace(/^[⛩️⚡💀]\s*/, ''),
      subtitle: resultDesc,
      stat: cueStat,
      stationName: `${tile.name}・${tile.templeName || '靈廟'}`,
      revealMode: 'gacha',
      gradeLabel,
    });
    return { ok: true, title: resultTitle, desc: resultDesc };
  }

  _actionRestLottery(player) {
    if (this.phase !== 'post_roll') return { ok: false, error: '請先擲骰子' };
    const tile = this.tiles[player.pos];
    if (!tile || tile.corner !== 'rest') return { ok: false, error: '僅在清水休息站可對發票' };
    if (this.restLotteryUsed) return { ok: false, error: '本回合已對過雲端發票' };

    this.restLotteryUsed = true;
    const lucky = player.buffs.survivorLuck > 0;
    const r = this._rand();
    let prize = 0;
    let label = '銘謝惠顧（差一碼）';
    let tone = 'info';

    if (r < (lucky ? 0.16 : 0.08)) {
      prize = 200;
      label = '雲端發票專屬獎 +200 萬！';
      tone = 'bull';
    } else if (r < (lucky ? 0.44 : 0.25)) {
      prize = 80;
      label = '四獎入袋 +80 萬！';
      tone = 'bull';
    } else if (r < (lucky ? 0.80 : 0.55)) {
      prize = 20;
      label = '普獎小確幸 +20 萬！';
      tone = 'bull';
    }

    if (prize > 0) player.cash += prize;
    this.lastLocalEvent = {
      badge: '雲端發票對獎',
      title: prize > 0 ? `🧾 中獎！${label}` : '🧾 雲端發票對獎：差一碼沒中',
      desc: prize > 0 ? `獎金直接匯入帳戶 +${prize} 萬！` : '別氣餒，喝杯咖啡繼續環島！',
      tone,
      tileId: tile.id,
      cgKind: 'receipt_lottery',
    };
    this._emitBroadcast(player.side, `🧾 ${player.side + 1} 號玩家在清水站對雲端發票：${label}`, tone);
    this._pushCue({
      kind: 'receipt_lottery',
      tier: prize >= 80 ? 'major' : 'minor',
      tone,
      side: player.side,
      title: prize > 0 ? `雲端發票中獎！` : '雲端發票差一碼…',
      subtitle: prize > 0 ? label : '別氣餒，在清水站喝杯熱咖啡繼續環島！',
      stat: prize > 0 ? `+${prize} 萬` : '銘謝惠顧',
      stationName: '清水休息站',
    });
    return { ok: true, prize };
  }

  _actionTransitFly(player, action) {
    if (this.phase !== 'post_roll') return { ok: false, error: '請先擲骰子' };
    const tile = this.tiles[player.pos];
    if (!tile || tile.corner !== 'transit') return { ok: false, error: '僅在交通轉運樞紐可搭乘高鐵／國內線' };
    if (this.transitUsed) return { ok: false, error: '本回合已使用過轉運班次' };

    const targetId = Number(action.targetTileId);
    if (!Number.isInteger(targetId) || targetId < 0 || targetId >= this.tiles.length || targetId === 16 || targetId === 9) {
      return { ok: false, error: '請選擇有效的目標車站（不可飛往急診室或原地）' };
    }

    const useFree = player.buffs.freeTicket > 0;
    const fee = useFree ? 0 : TM_TRANSIT_FEE;
    if (player.cash < fee) return { ok: false, error: `車票／機票費不足 ${TM_TRANSIT_FEE} 萬` };

    const fromPos = player.pos;
    player.cash -= fee;
    if (useFree) player.buffs.freeTicket -= 1;
    this.transitUsed = true;
    this.builtThisTurn = false;
    player.pos = targetId;

    const targetTile = this.tiles[targetId];
    const modeName = targetTile.region === 'east' ? '國內線班機' : '高鐵直達車';
    this._emitBroadcast(
      player.side,
      `✈️ ${player.side + 1} 號玩家搭乘${modeName}${useFree ? '（免費票）' : `（-${fee}萬）`}直飛「${targetTile.name}」！`,
      'info',
    );
    this._pushCue({
      kind: 'airplane_fly',
      tier: 'major',
      tone: 'info',
      side: player.side,
      title: `搭乘${modeName}起飛！`,
      subtitle: `${player.side + 1} 號玩家從高鐵航空樞紐直飛「${targetTile.name}」${useFree ? '（使用免費機票）' : `（票價 -${fee} 萬）`}`,
      stat: `✈ ${targetTile.name}`,
      stationName: '高鐵航空',
    });

    this._handleLanding(player, {
      passedStart: false,
      skipLocalEvent: Boolean(action.skipLocalEvent),
      dice: null,
    });
    this.moveSeq += 1;
    this.lastMove = {
      seq: this.moveSeq,
      side: player.side,
      fromPos,
      toPos: targetId,
      finalPos: player.pos,
      steps: 0,
      baseDice: 0,
      bonus: 0,
      passedStart: false,
      kind: 'transit',
    };
    return { ok: true, pos: targetId };
  }

  _actionTradeStock(player, action) {
    const code = String(action.code || '');
    const delta = Number(action.delta);
    if (!Number.isInteger(delta) || delta === 0) return { ok: false, error: '請輸入有效張數' };
    const etf = this.etfs.find((e) => e.code === code);
    if (!etf) return { ok: false, error: '找不到指定台股 ETF' };

    if (!player.etfCostBasis) player.etfCostBasis = createZeroEtfMap();
    if (!player.etfRealizedPnl) player.etfRealizedPnl = createZeroEtfMap();

    if (delta > 0) {
      if (this.mustResolveDebt || player.cash < 0) return { ok: false, error: '現金不足，請先補齊負債' };
      const cost = etf.price * delta;
      if (player.cash < cost) return { ok: false, error: `現金不足（買進 ${delta} 張需 ${cost.toLocaleString()} 萬）` };
      player.cash -= cost;
      player.etfHoldings[code] = (player.etfHoldings[code] || 0) + delta;
      player.etfCostBasis[code] = (player.etfCostBasis[code] || 0) + cost;
      this._recordLog(`【第${this.round}輪】📈 ${player.side + 1} 號玩家調整了台股部位（持股保密）。`);
      return { ok: true, cost };
    } else {
      const sellQty = Math.abs(delta);
      const held = player.etfHoldings[code] || 0;
      if (held < sellQty) return { ok: false, error: `持有張數不足（目前僅 ${held} 張）` };
      const prevBasis = player.etfCostBasis[code] || 0;
      const avgCost = held > 0 ? prevBasis / held : etf.price;
      const costRemoved = sellQty === held ? prevBasis : Math.round(avgCost * sellQty);
      const proceeds = etf.price * sellQty;
      const realizedPnl = proceeds - costRemoved;

      player.etfHoldings[code] = held - sellQty;
      player.etfCostBasis[code] = Math.max(0, prevBasis - costRemoved);
      player.etfRealizedPnl[code] = (player.etfRealizedPnl[code] || 0) + realizedPnl;
      player.cash += proceeds;
      this.stockSaleSeq += 1;
      player.lastStockSale = {
        seq: this.stockSaleSeq,
        code,
        qty: sellQty,
        price: etf.price,
        avgCost: roundTo(avgCost, 1),
        proceeds,
        realizedPnl,
        round: this.round,
      };
      this._recordLog(`【第${this.round}輪】📉 ${player.side + 1} 號玩家出脫了部分台股部位（持股保密）。`);
      if (player.cash >= 0) this.mustResolveDebt = false;
      return { ok: true, proceeds, realizedPnl, avgCost: roundTo(avgCost, 1) };
    }
  }

  _actionMortgage(player, tileId) {
    const id = Number(tileId);
    const tile = this.tiles[id];
    if (!tile || tile.owner !== player.side) return { ok: false, error: '你未持有此房產' };
    if (tile.mortgaged) return { ok: false, error: '此房產已抵押中' };

    const loan = Math.round(getLivePrice(tile, this.housingMult) * 0.7);
    tile.mortgaged = true;
    tile.mortgageLoan = loan;
    player.cash += loan;
    if (player.cash >= 0) this.mustResolveDebt = false;

    this._emitBroadcast(player.side, `🏦 ${player.side + 1} 號玩家抵押「${tile.name}」，貸出 ${loan.toLocaleString()} 萬！`, 'info');
    return { ok: true, loan };
  }

  _actionRedeem(player, tileId) {
    const id = Number(tileId);
    const tile = this.tiles[id];
    if (!tile || tile.owner !== player.side) return { ok: false, error: '你未持有此房產' };
    if (!tile.mortgaged) return { ok: false, error: '此房產尚未抵押' };

    const loan = tile.mortgageLoan;
    if (player.cash < loan) return { ok: false, error: `現金不足贖回（需 ${loan.toLocaleString()} 萬）` };

    player.cash -= loan;
    tile.mortgaged = false;
    tile.mortgageLoan = 0;

    this._emitBroadcast(player.side, `🔓 ${player.side + 1} 號玩家清償 ${loan.toLocaleString()} 萬，贖回「${tile.name}」！`, 'bull');
    return { ok: true };
  }

  _actionQuickSell(player, tileId) {
    const id = Number(tileId);
    const tile = this.tiles[id];
    if (!tile || tile.owner !== player.side) return { ok: false, error: '你未持有此房產' };

    const sellGross = Math.round(getLivePrice(tile, this.housingMult) * 0.8);
    const net = Math.max(0, sellGross - (tile.mortgaged ? tile.mortgageLoan : 0));

    tile.owner = null;
    tile.lv = 0;
    tile.mortgaged = false;
    tile.mortgageLoan = 0;
    player.cash += net;
    if (player.cash >= 0) this.mustResolveDebt = false;

    this._emitBroadcast(player.side, `🏷️ ${player.side + 1} 號玩家急售「${tile.name}」給銀行，變現 +${net.toLocaleString()} 萬！`, 'warn');
    return { ok: true, proceeds: net };
  }

  _actionProposeTrade(player, action) {
    if (this.tradeUsedThisTurn) return { ok: false, error: '每回合限發起 1 次玩家交易提案' };
    if (this.mustResolveDebt || player.cash < 0) return { ok: false, error: '請先補足負債再發起交易' };

    const toSide = Number(action.toSide);
    const tileId = Number(action.tileId);
    const direction = action.direction === 'sell' ? 'sell' : 'buy';
    const price = Math.round(Number(action.price));

    if (!Number.isInteger(toSide) || toSide < 0 || toSide >= this.playerCount || toSide === player.side) {
      return { ok: false, error: '無效的交易對象' };
    }
    const targetPlayer = this.players[toSide];
    if (!targetPlayer || targetPlayer.bankrupt) return { ok: false, error: '交易對象已破產' };

    const tile = this.tiles[tileId];
    if (!tile || tile.type === 'corner') return { ok: false, error: '無效的車站' };
    if (!Number.isFinite(price) || price < 100 || price > 100000) return { ok: false, error: '開價金額須介於 100～100,000 萬' };

    if (direction === 'buy') {
      if (tile.owner !== toSide) return { ok: false, error: '對方未持有此車站' };
      if (player.cash < price) return { ok: false, error: '你的可用現金不足此開價' };
    } else {
      if (tile.owner !== player.side) return { ok: false, error: '你未持有此車站' };
      if (targetPlayer.cash < price) return { ok: false, error: '對方現金不足以承接此售價' };
    }

    this.tradeUsedThisTurn = true;
    this.pendingTrade = {
      fromSide: player.side,
      toSide,
      tileId,
      direction,
      price,
    };

    const verb = direction === 'buy' ? '收購' : '出售';
    this._emitBroadcast(
      player.side,
      `🤝 ${player.side + 1} 號玩家向 ${toSide + 1} 號玩家提案以 ${price.toLocaleString()} 萬${verb}「${tile.name}」！`,
      'info',
    );
    return { ok: true };
  }

  _handleRespondTrade(accept) {
    const tr = this.pendingTrade;
    this.pendingTrade = null;
    const fromP = this.players[tr.fromSide];
    const toP = this.players[tr.toSide];
    const tile = this.tiles[tr.tileId];

    if (!accept) {
      this._emitBroadcast(tr.toSide, `🚫 ${tr.toSide + 1} 號玩家婉拒了「${tile.name}」的交易提案。`, 'info');
      return { ok: true, accepted: false };
    }

    const buyer = tr.direction === 'buy' ? fromP : toP;
    const seller = tr.direction === 'buy' ? toP : fromP;
    if (tile.owner !== seller.side || buyer.cash < tr.price) {
      return { ok: false, error: '交易條件已變更，無法成交' };
    }

    buyer.cash -= tr.price;
    seller.cash += tr.price;
    tile.owner = buyer.side;

    this._emitBroadcast(
      tr.toSide,
      `🤝 成交！${buyer.side + 1} 號玩家以 ${tr.price.toLocaleString()} 萬購入「${tile.name} (Lv.${tile.lv})」！`,
      'bull',
    );
    return { ok: true, accepted: true };
  }

  _actionEndTurn(player) {
    if (this.phase !== 'post_roll') return { ok: false, error: '請先擲骰子行動' };
    if (this.pendingToll) return { ok: false, error: '請先支付過路費' };
    if (this.mustResolveDebt || player.cash < 0) {
      return { ok: false, error: '現金為負，請先賣股、抵押或急售補足現金！' };
    }

    if (this.extraRollThisTurn) {
      this.extraRollThisTurn = false;
      this.phase = 'pre_roll';
      this.builtThisTurn = false;
      this.templeUsed = false;
      this.restLotteryUsed = false;
      this.transitUsed = false;
      this._emitBroadcast(player.side, `🎲 ${player.side + 1} 號玩家觸發額外回合，可以再擲一次骰子！`, 'bull');
      return { ok: true, extraRoll: true };
    }

    this._advanceToNextTurn();
    return { ok: true };
  }

  resign(side) {
    if (this.winner !== null) return { ok: false, error: '對局已結束' };
    const idx = Number(side);
    if (!Number.isInteger(idx) || idx < 0 || idx >= this.playerCount) {
      return { ok: false, error: '無效座位' };
    }
    if (!this.resignedSides.includes(idx)) this.resignedSides.push(idx);
    this._bankruptPlayer(idx, '認輸退場');
    if (this.winner === null && idx === this.turn) {
      this._advanceToNextTurn();
    }
    return { ok: true };
  }

  getState() {
    const playersView = this.players.map((p) => {
      const stockValue = this._getStockValue(p);
      const propertyValue = this._getPropertyValue(p.side);
      const debt = this._getMortgageDebt(p.side);
      const propertyCount = this.tiles.filter((t) => t.owner === p.side).length;
      const netWorth = p.bankrupt ? 0 : (p.cash + propertyValue + stockValue - debt);

      const etfCostBasis = { ...createZeroEtfMap(), ...(p.etfCostBasis || {}) };
      const etfRealizedPnl = { ...createZeroEtfMap(), ...(p.etfRealizedPnl || {}) };
      const etfUnrealizedPnl = createZeroEtfMap();
      const etfAvgCost = createZeroEtfMap();
      let totalUnrealizedPnl = 0;
      let totalRealizedPnl = 0;

      for (const etf of this.etfs) {
        const shares = p.etfHoldings[etf.code] || 0;
        const cost = etfCostBasis[etf.code] || 0;
        const unrealized = shares > 0 ? Math.round(shares * etf.price - cost) : 0;
        etfUnrealizedPnl[etf.code] = unrealized;
        etfAvgCost[etf.code] = shares > 0 ? roundTo(cost / shares, 1) : 0;
        totalUnrealizedPnl += unrealized;
        totalRealizedPnl += etfRealizedPnl[etf.code] || 0;
      }

      return {
        ...p,
        etfHoldings: { ...p.etfHoldings },
        etfCostBasis,
        etfRealizedPnl,
        etfUnrealizedPnl,
        etfAvgCost,
        totalUnrealizedPnl,
        totalRealizedPnl,
        lastStockSale: p.lastStockSale ? { ...p.lastStockSale } : null,
        buffs: { ...p.buffs },
        debuffs: { ...p.debuffs },
        stockValue,
        propertyValue,
        debt,
        propertyCount,
        netWorth,
      };
    });

    return {
      gameId: this.gameId,
      playerCount: this.playerCount,
      maxRounds: this.maxRounds,
      initialCash: this.initialCash,
      startPassBonus: this.startPassBonus,
      roundIncome: this.roundIncome,
      allowMultiUpgrade: this.allowMultiUpgrade,
      round: this.round,
      turn: this.turn,
      phase: this.phase,
      winner: this.winner,
      winReason: this.winReason,
      resignedSides: [...this.resignedSides],
      taiex: this.taiex,
      taiexPct: this.taiexPct,
      taiexHistory: this.taiexHistory.map((c) => ({ ...c })),
      housingMult: this.housingMult,
      housingPct: this.housingPct,
      globalDoubleZone: this.globalDoubleZone,
      tiles: this.tiles.map((t) => ({
        ...t,
        xy: [...t.xy],
        risks: [...t.risks],
        livePrice: getLivePrice(t, this.housingMult),
      })),
      etfs: this.etfs.map((e) => ({
        ...e,
        history: Array.isArray(e.history) ? e.history.map((c) => ({ ...c })) : [],
      })),
      players: playersView,
      netWorths: playersView.map((p) => p.netWorth),
      lastDice: this.lastDice,
      lastDiceBonus: this.lastDiceBonus,
      moveSeq: this.moveSeq,
      lastMove: this.lastMove ? { ...this.lastMove } : null,
      pendingToll: this.pendingToll ? { ...this.pendingToll } : null,
      pendingTrade: this.pendingTrade ? { ...this.pendingTrade } : null,
      mustResolveDebt: this.mustResolveDebt,
      builtThisTurn: this.builtThisTurn,
      templeUsed: this.templeUsed,
      restLotteryUsed: this.restLotteryUsed,
      transitUsed: this.transitUsed,
      tradeUsedThisTurn: this.tradeUsedThisTurn,
      extraRollThisTurn: this.extraRollThisTurn,
      globalEvent: { ...this.globalEvent },
      lastLocalEvent: this.lastLocalEvent ? { ...this.lastLocalEvent } : null,
      lastTurnSummary: { ...this.lastTurnSummary },
      broadcastSeq: this.broadcastSeq,
      lastBroadcast: this.lastBroadcast ? { ...this.lastBroadcast } : null,
      cueSeq: this.cueSeq,
      eventCues: this.eventCues.map((c) => ({ ...c })),
      logs: [...this.logs],
      options: {
        playerCount: this.playerCount,
        maxRounds: this.maxRounds,
        initialCash: this.initialCash,
        startPassBonus: this.startPassBonus,
        roundIncome: this.roundIncome,
        allowMultiUpgrade: this.allowMultiUpgrade,
      },
    };
  }

  getPublicStateFor(viewerSide) {
    const state = this.getState();
    // In hotseat local mode (viewerSide === null) or after game over, expose full state
    if (viewerSide === null || viewerSide === undefined || state.winner !== null) {
      return state;
    }
    return {
      ...state,
      players: state.players.map((p) => (
        p.side === viewerSide
          ? p
          : {
            ...p,
            etfHoldings: null,
            etfCostBasis: null,
            etfRealizedPnl: null,
            etfUnrealizedPnl: null,
            etfAvgCost: null,
            totalUnrealizedPnl: null,
            totalRealizedPnl: null,
            lastStockSale: null,
            stockValue: null,
          }
      )),
    };
  }

  serialize() {
    return {
      seed: this.seed,
      rngStep: this.rngStep,
      playerCount: this.playerCount,
      maxRounds: this.maxRounds,
      initialCash: this.initialCash,
      startPassBonus: this.startPassBonus,
      roundIncome: this.roundIncome,
      allowMultiUpgrade: this.allowMultiUpgrade,
      round: this.round,
      turn: this.turn,
      phase: this.phase,
      winner: this.winner,
      winReason: this.winReason,
      resignedSides: [...this.resignedSides],
      taiex: this.taiex,
      taiexPct: this.taiexPct,
      taiexHistory: this.taiexHistory.map((c) => ({ ...c })),
      housingMult: this.housingMult,
      housingPct: this.housingPct,
      globalDoubleZone: this.globalDoubleZone,
      tiles: this.tiles.map((t) => ({
        ...t,
        xy: [...t.xy],
        risks: [...t.risks],
      })),
      etfs: this.etfs.map((e) => ({
        ...e,
        history: Array.isArray(e.history) ? e.history.map((c) => ({ ...c })) : [],
      })),
      players: this.players.map((p) => ({
        ...p,
        etfHoldings: { ...p.etfHoldings },
        etfCostBasis: { ...createZeroEtfMap(), ...(p.etfCostBasis || {}) },
        etfRealizedPnl: { ...createZeroEtfMap(), ...(p.etfRealizedPnl || {}) },
        lastStockSale: p.lastStockSale ? { ...p.lastStockSale } : null,
        buffs: { ...p.buffs },
        debuffs: { ...p.debuffs },
      })),
      lastDice: this.lastDice,
      lastDiceBonus: this.lastDiceBonus,
      moveSeq: this.moveSeq,
      lastMove: this.lastMove ? { ...this.lastMove } : null,
      stockSaleSeq: this.stockSaleSeq,
      pendingToll: this.pendingToll ? { ...this.pendingToll } : null,
      pendingTrade: this.pendingTrade ? { ...this.pendingTrade } : null,
      mustResolveDebt: this.mustResolveDebt,
      builtThisTurn: this.builtThisTurn,
      templeUsed: this.templeUsed,
      restLotteryUsed: this.restLotteryUsed,
      transitUsed: this.transitUsed,
      tradeUsedThisTurn: this.tradeUsedThisTurn,
      extraRollThisTurn: this.extraRollThisTurn,
      globalEvent: { ...this.globalEvent },
      lastLocalEvent: this.lastLocalEvent ? { ...this.lastLocalEvent } : null,
      lastTurnSummary: { ...this.lastTurnSummary },
      broadcastSeq: this.broadcastSeq,
      lastBroadcast: this.lastBroadcast ? { ...this.lastBroadcast } : null,
      cueSeq: this.cueSeq,
      eventCues: this.eventCues.map((c) => ({ ...c })),
      logs: [...this.logs],
    };
  }

  deserialize(data) {
    if (!data || typeof data !== 'object') return;
    this.playerCount = TM_VALID_PLAYER_COUNTS.includes(Number(data.playerCount)) ? Number(data.playerCount) : 2;
    const dRounds = Number(data.maxRounds);
    this.maxRounds = Number.isInteger(dRounds) && dRounds >= 0 && dRounds <= 50 ? dRounds : 25;
    const dInitialCash = Number(data.initialCash);
    this.initialCash = Number.isInteger(dInitialCash)
      && dInitialCash >= TM_INITIAL_CASH_MIN
      && dInitialCash <= TM_INITIAL_CASH_MAX
      ? dInitialCash
      : TM_INITIAL_CASH;
    const dRoundIncome = data.roundIncome !== undefined && data.roundIncome !== null ? Number(data.roundIncome) : NaN;
    this.roundIncome = Number.isInteger(dRoundIncome)
      && dRoundIncome >= TM_ROUND_INCOME_MIN
      && dRoundIncome <= TM_ROUND_INCOME_MAX
      ? dRoundIncome
      : TM_DEFAULT_ROUND_INCOME;
    const dStartPassBonus = data.startPassBonus !== undefined && data.startPassBonus !== null ? Number(data.startPassBonus) : NaN;
    this.startPassBonus = Number.isInteger(dStartPassBonus)
      && dStartPassBonus >= TM_START_PASS_BONUS_MIN
      && dStartPassBonus <= TM_START_PASS_BONUS_MAX
      ? dStartPassBonus
      : TM_START_PASS_BONUS;
    this.allowMultiUpgrade = Boolean(data.allowMultiUpgrade);
    this._initRng(data.seed ?? 1, Number(data.rngStep) || 0);

    this.round = Number(data.round) || 1;
    this.turn = Number(data.turn) || 0;
    this.phase = data.phase === 'post_roll' ? 'post_roll' : 'pre_roll';
    this.winner = data.winner ?? null;
    this.winReason = String(data.winReason || '');
    this.resignedSides = Array.isArray(data.resignedSides) ? [...data.resignedSides] : [];

    this.taiex = Number(data.taiex) || TM_INITIAL_TAIEX;
    this.taiexPct = Number(data.taiexPct) || 0;
    this.housingMult = Number(data.housingMult) || 1;
    this.housingPct = Number(data.housingPct) || 0;
    this.globalDoubleZone = data.globalDoubleZone || null;

    const fallbackHist = buildInitialMarketHistories(this.seed);
    this.taiexHistory = Array.isArray(data.taiexHistory) && data.taiexHistory.length > 0
      ? data.taiexHistory.map((c) => ({ ...c }))
      : fallbackHist.taiexHistory;

    this.tiles = Array.isArray(data.tiles) && data.tiles.length === 32
      ? data.tiles.map((t, i) => ({
        ...TM_TILES[i],
        ...t,
        xy: [...(t.xy || TM_TILES[i].xy)],
        risks: [...(t.risks || TM_TILES[i].risks)],
      }))
      : createInitialTiles();

    this.etfs = Array.isArray(data.etfs) && data.etfs.length === 4
      ? data.etfs.map((e) => ({
        ...e,
        history: Array.isArray(e.history) && e.history.length > 0
          ? e.history.map((c) => ({ ...c }))
          : (fallbackHist.etfHistories[e.code] || []),
      }))
      : createInitialEtfs(fallbackHist.etfHistories);

    this.players = Array.isArray(data.players)
      ? data.players.map((p, i) => {
        const holdings = { ...createZeroEtfMap(), ...(p.etfHoldings || {}) };
        const basis = { ...createZeroEtfMap() };
        if (p.etfCostBasis) {
          for (const code of Object.keys(basis)) {
            basis[code] = Number(p.etfCostBasis[code]) || 0;
          }
        } else {
          for (const etf of this.etfs) {
            basis[etf.code] = (holdings[etf.code] || 0) * etf.price;
          }
        }
        return {
          ...createInitialPlayer(i, this.initialCash),
          ...p,
          etfHoldings: holdings,
          etfCostBasis: basis,
          etfRealizedPnl: { ...createZeroEtfMap(), ...(p.etfRealizedPnl || {}) },
          lastStockSale: p.lastStockSale ? { ...p.lastStockSale } : null,
          buffs: { ...createInitialPlayer(i, this.initialCash).buffs, ...(p.buffs || {}) },
          debuffs: { ...createInitialPlayer(i, this.initialCash).debuffs, ...(p.debuffs || {}) },
        };
      })
      : Array.from({ length: this.playerCount }, (_, i) => createInitialPlayer(i, this.initialCash));

    this.lastDice = Number(data.lastDice) || 5;
    this.lastDiceBonus = Number(data.lastDiceBonus) || 0;
    this.moveSeq = Number(data.moveSeq) || 0;
    this.lastMove = data.lastMove ? { ...data.lastMove } : null;
    this.stockSaleSeq = Number(data.stockSaleSeq) || 0;
    this.pendingToll = data.pendingToll ? { ...data.pendingToll } : null;
    this.pendingTrade = data.pendingTrade ? { ...data.pendingTrade } : null;
    this.mustResolveDebt = Boolean(data.mustResolveDebt);
    this.builtThisTurn = Boolean(data.builtThisTurn);
    this.templeUsed = Boolean(data.templeUsed);
    this.restLotteryUsed = Boolean(data.restLotteryUsed);
    this.transitUsed = Boolean(data.transitUsed);
    this.tradeUsedThisTurn = Boolean(data.tradeUsedThisTurn);
    this.extraRollThisTurn = Boolean(data.extraRollThisTurn);

    this.globalEvent = data.globalEvent ? { ...data.globalEvent } : {
      triggered: false,
      id: null,
      title: '平盤開出',
      text: TM_CALM_GLOBAL_TEXT,
      tone: 'calm',
    };
    this.lastLocalEvent = data.lastLocalEvent ? { ...data.lastLocalEvent } : null;
    this.lastTurnSummary = data.lastTurnSummary ? { ...data.lastTurnSummary } : { actor: 0, dice: null, tileId: 0, passedStart: false };
    this.broadcastSeq = Number(data.broadcastSeq) || 0;
    this.lastBroadcast = data.lastBroadcast ? { ...data.lastBroadcast } : null;
    this.cueSeq = Number(data.cueSeq) || 0;
    this.eventCues = Array.isArray(data.eventCues) ? data.eventCues.map((c) => ({ ...c })) : [];
    this.logs = Array.isArray(data.logs) ? [...data.logs] : [];
  }
}
