import { BaseGameModel } from '../../core/BaseGameModel.js';
import { createPRNG } from '../../core/prng.js';

export const YACHT_VALID_PLAYER_COUNTS = Object.freeze([1, 2, 3, 4]);

export const YACHT_CATEGORIES = Object.freeze([
  { id: 'ones', label: '一點', desc: '所有 1 點總和', section: 'upper' },
  { id: 'twos', label: '二點', desc: '所有 2 點總和', section: 'upper' },
  { id: 'threes', label: '三點', desc: '所有 3 點總和', section: 'upper' },
  { id: 'fours', label: '四點', desc: '所有 4 點總和', section: 'upper' },
  { id: 'fives', label: '五點', desc: '所有 5 點總和', section: 'upper' },
  { id: 'sixes', label: '六點', desc: '所有 6 點總和', section: 'upper' },
  { id: 'choice', label: '全選', desc: '五顆骰子點數總和', section: 'lower' },
  { id: 'fourKind', label: '四骰同花', desc: '四顆以上相同 → 五顆總和', section: 'lower' },
  { id: 'fullHouse', label: '葫蘆', desc: '三同+二同（或五同）→ 總和', section: 'lower' },
  { id: 'smallStraight', label: '小順', desc: '四數連續 → 15 分', section: 'lower' },
  { id: 'largeStraight', label: '大順', desc: '五數連續 → 30 分', section: 'lower' },
  { id: 'yacht', label: '快艇', desc: '五顆全部相同 → 50 分', section: 'lower' },
]);

const UPPER_IDS = ['ones', 'twos', 'threes', 'fours', 'fives', 'sixes'];
const ALL_IDS = YACHT_CATEGORIES.map((c) => c.id);

export function evaluateCategory(dice, category) {
  if (!Array.isArray(dice) || dice.length !== 5) return 0;
  const sum = dice.reduce((a, b) => a + b, 0);
  const counts = [0, 0, 0, 0, 0, 0, 0];
  for (const d of dice) {
    if (d >= 1 && d <= 6) counts[d] += 1;
  }
  const freq = counts.slice(1).filter((n) => n > 0).sort((a, b) => b - a);
  const uniq = new Set(dice);

  switch (category) {
    case 'ones': return counts[1] * 1;
    case 'twos': return counts[2] * 2;
    case 'threes': return counts[3] * 3;
    case 'fours': return counts[4] * 4;
    case 'fives': return counts[5] * 5;
    case 'sixes': return counts[6] * 6;
    case 'choice': return sum;
    case 'fourKind': return freq[0] >= 4 ? sum : 0;
    case 'fullHouse': return (freq[0] === 3 && freq[1] === 2) || freq[0] === 5 ? sum : 0;
    case 'smallStraight': {
      const has = (arr) => arr.every((v) => uniq.has(v));
      return has([1, 2, 3, 4]) || has([2, 3, 4, 5]) || has([3, 4, 5, 6]) ? 15 : 0;
    }
    case 'largeStraight': {
      const has = (arr) => arr.every((v) => uniq.has(v));
      return has([1, 2, 3, 4, 5]) || has([2, 3, 4, 5, 6]) ? 30 : 0;
    }
    case 'yacht': return freq[0] === 5 ? 50 : 0;
    default: return 0;
  }
}

export function computePlayerTotals(sheet) {
  let upperSum = 0;
  let lowerSum = 0;
  let filled = 0;
  for (const cat of YACHT_CATEGORIES) {
    const val = sheet[cat.id];
    if (val !== null && val !== undefined) {
      filled += 1;
      if (cat.section === 'upper') upperSum += val;
      else lowerSum += val;
    }
  }
  const upperBonus = upperSum >= 63 ? 35 : 0;
  return {
    upperSum,
    upperBonus,
    lowerSum,
    total: upperSum + upperBonus + lowerSum,
    filled,
  };
}

function emptySheet() {
  const s = {};
  for (const id of ALL_IDS) s[id] = null;
  return s;
}

export class YachtDiceModel extends BaseGameModel {
  constructor(options = {}) {
    super('yacht-dice');
    this.playerCount = 2;
    this.reset(options);
  }

  reset(options = {}) {
    this.seed = options.seed ?? Math.floor(Math.random() * 2147483647);
    const reqPlayers = Number(options.playerCount);
    this.playerCount = YACHT_VALID_PLAYER_COUNTS.includes(reqPlayers)
      ? reqPlayers
      : (this.playerCount || 2);

    this.sheets = Array.from({ length: this.playerCount }, () => emptySheet());
    this.dice = [1, 2, 3, 4, 5];
    this.held = [false, false, false, false, false];
    this.rollsLeft = 3;
    this.turn = 0;
    this.round = 1;
    this.rngCounter = 0;
    this.rollSeq = 0;
    this.lastRolledMask = [false, false, false, false, false];
    this.scoreSeq = 0;
    this.lastScored = null;
    this.resignedSides = [];
    this.winner = null;
    this.lastEvent = '按下「擲骰子」開始本回合（每回合最多擲 3 次，可點擊骰子鎖定）。';
  }

  _nextDie() {
    this.rngCounter += 1;
    const rand = createPRNG((this.seed ^ (this.rngCounter * 2654435761)) >>> 0);
    return Math.floor(rand() * 6) + 1;
  }

  _activeSides() {
    const list = [];
    for (let i = 0; i < this.playerCount; i += 1) {
      if (!this.resignedSides.includes(i)) list.push(i);
    }
    return list;
  }

  _nextActiveSide(fromSide) {
    for (let step = 1; step <= this.playerCount; step += 1) {
      const cand = (fromSide + step) % this.playerCount;
      if (!this.resignedSides.includes(cand)) return cand;
    }
    return fromSide;
  }

  _isFinished() {
    return this._activeSides().every((s) =>
      ALL_IDS.every((id) => this.sheets[s][id] !== null),
    );
  }

  _finalizeWinner() {
    const active = this._activeSides();
    const totals = active.map((s) => ({ side: s, total: computePlayerTotals(this.sheets[s]).total }));
    const maxScore = Math.max(...totals.map((t) => t.total));
    const winners = totals.filter((t) => t.total === maxScore);
    if (this.playerCount === 1) {
      this.winner = 0;
      this.lastEvent = `🎉 單人挑戰完成！最終總分 ${maxScore} 分！`;
    } else if (winners.length === 1) {
      this.winner = winners[0].side;
      this.lastEvent = `🏆 比賽結束！玩家 ${this.winner + 1} 以 ${maxScore} 分奪冠！`;
    } else {
      this.winner = 'draw';
      this.lastEvent = `🤝 比賽結束！最高分 ${maxScore} 分平手！`;
    }
  }

  resign(side) {
    if (this.winner !== null) return { ok: false, error: '對局已結束' };
    if (this.playerCount === 1) {
      this._finalizeWinner();
      return { ok: true };
    }
    if (this.resignedSides.includes(side)) return { ok: false, error: '該玩家已認輸' };
    this.resignedSides.push(side);
    const active = this._activeSides();
    if (active.length <= 1) {
      this.winner = active.length === 1 ? active[0] : 'draw';
      this.lastEvent = `玩家 ${side + 1} 認輸，玩家 ${this.winner + 1} 獲勝！`;
    } else if (this.turn === side) {
      this.rollsLeft = 3;
      this.held = [false, false, false, false, false];
      this.turn = this._nextActiveSide(side);
    }
    return { ok: true };
  }

  getState() {
    const sideLabels = this.playerCount === 1
      ? ['單人挑戰']
      : Array.from({ length: this.playerCount }, (_, i) => (i === 0 ? '先手' : `${i + 1} 號位`));
    const totals = this.sheets.map((s) => computePlayerTotals(s));
    const previews = {};
    if (this.rollsLeft < 3 && this.winner === null) {
      for (const id of ALL_IDS) {
        if (this.sheets[this.turn][id] === null) {
          previews[id] = evaluateCategory(this.dice, id);
        }
      }
    }
    return {
      playerCount: this.playerCount,
      sideLabels,
      sheets: this.sheets.map((s) => ({ ...s })),
      totals,
      previews,
      dice: [...this.dice],
      held: [...this.held],
      rollsLeft: this.rollsLeft,
      rollSeq: this.rollSeq,
      lastRolledMask: [...this.lastRolledMask],
      lastScored: this.lastScored ? { ...this.lastScored } : null,
      turn: this.turn,
      round: this.round,
      resignedSides: [...this.resignedSides],
      winner: this.winner,
      lastEvent: this.lastEvent,
      seed: this.seed,
    };
  }

  serialize() {
    return {
      playerCount: this.playerCount,
      sheets: this.sheets.map((s) => ({ ...s })),
      dice: [...this.dice],
      held: [...this.held],
      rollsLeft: this.rollsLeft,
      rollSeq: this.rollSeq,
      lastRolledMask: [...this.lastRolledMask],
      scoreSeq: this.scoreSeq,
      lastScored: this.lastScored ? { ...this.lastScored } : null,
      turn: this.turn,
      round: this.round,
      rngCounter: this.rngCounter,
      resignedSides: [...this.resignedSides],
      winner: this.winner,
      lastEvent: this.lastEvent,
      seed: this.seed,
    };
  }

  deserialize(data) {
    this.playerCount = data.playerCount ?? 2;
    this.sheets = (data.sheets || []).map((s) => ({ ...emptySheet(), ...s }));
    this.dice = [...(data.dice || [1, 2, 3, 4, 5])];
    this.held = [...(data.held || [false, false, false, false, false])];
    this.rollsLeft = data.rollsLeft ?? 3;
    this.rollSeq = data.rollSeq ?? 0;
    this.lastRolledMask = [...(data.lastRolledMask || [false, false, false, false, false])];
    this.scoreSeq = data.scoreSeq ?? 0;
    this.lastScored = data.lastScored ? { ...data.lastScored } : null;
    this.turn = data.turn ?? 0;
    this.round = data.round ?? 1;
    this.rngCounter = data.rngCounter ?? 0;
    this.resignedSides = [...(data.resignedSides || [])];
    this.winner = data.winner ?? null;
    this.lastEvent = data.lastEvent || '';
    this.seed = data.seed ?? 1;
  }

  applyAction(action) {
    if (this.winner !== null) return { ok: false, error: '對局已結束' };

    if (action?.type === 'roll') {
      if (this.rollsLeft <= 0) return { ok: false, error: '本回合擲骰次數已用完，請選擇計分項目' };
      const isFirst = this.rollsLeft === 3;
      if (isFirst) {
        this.held = [false, false, false, false, false];
      }
      const mask = [false, false, false, false, false];
      for (let i = 0; i < 5; i += 1) {
        if (isFirst || !this.held[i]) {
          this.dice[i] = this._nextDie();
          mask[i] = true;
        }
      }
      this.rollsLeft -= 1;
      this.rollSeq += 1;
      this.lastRolledMask = mask;
      const pName = this.playerCount === 1 ? '你' : `玩家 ${this.turn + 1}`;
      this.lastEvent = `${pName}擲出了 [${this.dice.join(', ')}]（剩餘 ${this.rollsLeft} 次重擲）。`;
      return { ok: true };
    }

    if (action?.type === 'toggleHold') {
      if (this.rollsLeft === 3 || this.rollsLeft === 0) {
        return { ok: false, error: '請先擲骰後再選擇鎖定骰子' };
      }
      const idx = Number(action.index);
      if (!Number.isInteger(idx) || idx < 0 || idx >= 5) {
        return { ok: false, error: '無效的骰子編號' };
      }
      this.held[idx] = !this.held[idx];
      return { ok: true };
    }

    if (action?.type === 'score') {
      if (this.rollsLeft === 3) {
        return { ok: false, error: '每回合需先擲骰至少一次才能計分' };
      }
      const cat = action.category;
      if (!ALL_IDS.includes(cat)) return { ok: false, error: '無效的計分項目' };
      if (this.sheets[this.turn][cat] !== null) return { ok: false, error: '此計分項目已經填寫過了' };

      const pts = evaluateCategory(this.dice, cat);
      const actor = this.turn;
      this.sheets[actor][cat] = pts;
      const catLabel = YACHT_CATEGORIES.find((c) => c.id === cat)?.label || cat;
      this.scoreSeq += 1;
      this.lastScored = { seq: this.scoreSeq, side: actor, category: cat, label: catLabel, pts };
      this.rollsLeft = 3;
      this.held = [false, false, false, false, false];
      this.lastRolledMask = [false, false, false, false, false];

      if (this._isFinished()) {
        this._finalizeWinner();
        return { ok: true };
      }

      const next = this._nextActiveSide(actor);
      if (next <= actor) this.round += 1;
      this.turn = next;
      const pName = this.playerCount === 1 ? '你' : `玩家 ${actor + 1}`;
      this.lastEvent = `${pName}將「${catLabel}」登記為 ${pts} 分${pts === 50 && cat === 'yacht' ? ' 🛥️ YACHT!!' : ''}！`;
      return { ok: true };
    }

    return { ok: false, error: '無效操作' };
  }
}
