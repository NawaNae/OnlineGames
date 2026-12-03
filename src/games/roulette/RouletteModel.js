import { BaseGameModel } from '../../core/BaseGameModel.js';
import { createPRNG } from '../../core/prng.js';

export const RL_VALID_PLAYER_COUNTS = Object.freeze([1, 2, 3, 4]);
export const RL_INITIAL_CHIPS = 1000;
export const RL_TRACK_RADIUS = 152;
export const RL_POCKET_RADIUS = 104;

// Authentic single-zero European Roulette wheel sequence (clockwise from 0)
// 37 pockets total: ONE green (0), 18 red, 18 black
export const RL_WHEEL_ORDER = Object.freeze([
  0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10,
  5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26,
]);

export const RL_RED_NUMBERS = Object.freeze([
  1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36,
]);

const RED_SET = new Set(RL_RED_NUMBERS);

export const RL_BET_CATALOG = Object.freeze({
  red: { label: '紅色 Red', short: '🔴 紅', odds: 1, desc: '18 格紅號（不含 0）' },
  black: { label: '黑色 Black', short: '⚫ 黑', odds: 1, desc: '18 格黑號（不含 0）' },
  green: { label: '綠色 0（唯一綠格）', short: '🟢 綠 0', odds: 35, desc: '全盤僅此 1 格 0 號！' },
  odd: { label: '單數 Odd', short: '單數', odds: 1, desc: '1,3,5…35（不含 0）' },
  even: { label: '雙數 Even', short: '雙數', odds: 1, desc: '2,4,6…36（不含 0）' },
  low: { label: '小數 1–18', short: '小 1–18', odds: 1, desc: '1 至 18 號' },
  high: { label: '大數 19–36', short: '大 19–36', odds: 1, desc: '19 至 36 號' },
  dozen1: { label: '第 1 打 (1–12)', short: '1–12', odds: 2, desc: '1 至 12 號' },
  dozen2: { label: '第 2 打 (13–24)', short: '13–24', odds: 2, desc: '13 至 24 號' },
  dozen3: { label: '第 3 打 (25–36)', short: '25–36', odds: 2, desc: '25 至 36 號' },
  straight: { label: '單號直押', short: '單號', odds: 35, desc: '精準押中單一號碼' },
});

export function getPocketColor(num) {
  if (num === 0) return 'green';
  return RED_SET.has(num) ? 'red' : 'black';
}

export function describePocket(num) {
  const n = Number(num);
  const color = getPocketColor(n);
  const colorEmoji = color === 'green' ? '🟢' : (color === 'red' ? '🔴' : '⚫');
  const colorLabel = color === 'green' ? '綠色（唯一 0 號）' : (color === 'red' ? '紅色' : '黑色');
  const parity = n === 0 ? null : (n % 2 === 1 ? 'odd' : 'even');
  const parityLabel = n === 0 ? '0 不計單雙' : (parity === 'odd' ? '單數' : '雙數');
  const half = n === 0 ? null : (n <= 18 ? 'low' : 'high');
  const halfLabel = n === 0 ? '0 不計大小' : (half === 'low' ? '小 (1–18)' : '大 (19–36)');
  const dozen = n === 0 ? null : (n <= 12 ? 1 : (n <= 24 ? 2 : 3));
  const dozenLabel = n === 0
    ? '0 不計打數'
    : (dozen === 1 ? '第 1 打 (1–12)' : (dozen === 2 ? '第 2 打 (13–24)' : '第 3 打 (25–36)'));
  const wheelIndex = RL_WHEEL_ORDER.indexOf(n);

  return {
    number: n,
    color,
    colorEmoji,
    colorLabel,
    parity,
    parityLabel,
    half,
    halfLabel,
    dozen,
    dozenLabel,
    wheelIndex,
  };
}

export function formatBetLabel(bet) {
  if (!bet) return '';
  if (bet.type === 'straight') {
    const col = getPocketColor(bet.number);
    const emo = col === 'green' ? '🟢' : (col === 'red' ? '🔴' : '⚫');
    return `單號 ${emo} ${bet.number} 號`;
  }
  return RL_BET_CATALOG[bet.type]?.label || bet.type;
}

export function evaluateRouletteBet(bet, landedNumber) {
  const p = describePocket(landedNumber);
  const amount = Number(bet.amount) || 0;
  const meta = RL_BET_CATALOG[bet.type];
  const odds = meta ? meta.odds : 1;
  const label = formatBetLabel(bet);
  let won = false;
  let reason = '';

  switch (bet.type) {
    case 'red':
      won = p.color === 'red';
      reason = won
        ? `開出 ${p.colorEmoji} ${p.number} 號屬於紅色！賠率 1:1`
        : (p.number === 0
          ? '開出 🟢 0 號（唯一綠格），0 不屬紅黑，外圍注通殺'
          : `開出 ${p.colorEmoji} ${p.number} 號為黑色，非紅色`);
      break;
    case 'black':
      won = p.color === 'black';
      reason = won
        ? `開出 ${p.colorEmoji} ${p.number} 號屬於黑色！賠率 1:1`
        : (p.number === 0
          ? '開出 🟢 0 號（唯一綠格），0 不屬紅黑，外圍注通殺'
          : `開出 ${p.colorEmoji} ${p.number} 號為紅色，非黑色`);
      break;
    case 'green':
      won = p.number === 0;
      reason = won
        ? '命中唯一綠格 🟢 0 號！頭獎賠率 35:1'
        : `開出 ${p.colorEmoji} ${p.number} 號，未落入唯一的綠格 0 號`;
      break;
    case 'odd':
      won = p.parity === 'odd';
      reason = won
        ? `${p.number} 號為單數！賠率 1:1`
        : (p.number === 0 ? '開出 🟢 0 號（0 不算單數也不算雙數）' : `${p.number} 號為雙數，非單數`);
      break;
    case 'even':
      won = p.parity === 'even';
      reason = won
        ? `${p.number} 號為雙數！賠率 1:1`
        : (p.number === 0 ? '開出 🟢 0 號（0 不算單數也不算雙數）' : `${p.number} 號為單數，非雙數`);
      break;
    case 'low':
      won = p.half === 'low';
      reason = won
        ? `${p.number} 號落在 1–18 小數區！賠率 1:1`
        : (p.number === 0 ? '開出 🟢 0 號（0 不在 1–18 區間）' : `${p.number} 號屬於 19–36 大數區，非小數`);
      break;
    case 'high':
      won = p.half === 'high';
      reason = won
        ? `${p.number} 號落在 19–36 大數區！賠率 1:1`
        : (p.number === 0 ? '開出 🟢 0 號（0 不在 19–36 區間）' : `${p.number} 號屬於 1–18 小數區，非大數`);
      break;
    case 'dozen1':
      won = p.dozen === 1;
      reason = won
        ? `${p.number} 號落在第 1 打 (1–12) 區間！賠率 2:1`
        : (p.number === 0 ? '開出 🟢 0 號（0 不屬於任何打數區間）' : `${p.number} 號不在 1–12 區間（屬 ${p.dozenLabel}）`);
      break;
    case 'dozen2':
      won = p.dozen === 2;
      reason = won
        ? `${p.number} 號落在第 2 打 (13–24) 區間！賠率 2:1`
        : (p.number === 0 ? '開出 🟢 0 號（0 不屬於任何打數區間）' : `${p.number} 號不在 13–24 區間（屬 ${p.dozenLabel}）`);
      break;
    case 'dozen3':
      won = p.dozen === 3;
      reason = won
        ? `${p.number} 號落在第 3 打 (25–36) 區間！賠率 2:1`
        : (p.number === 0 ? '開出 🟢 0 號（0 不屬於任何打數區間）' : `${p.number} 號不在 25–36 區間（屬 ${p.dozenLabel}）`);
      break;
    case 'straight':
      won = p.number === Number(bet.number);
      reason = won
        ? `精準命中單號 ${p.colorEmoji} ${p.number} 號！頭獎賠率 35:1`
        : `開出 ${p.colorEmoji} ${p.number} 號，與押注的 ${bet.number} 號不同`;
      break;
    default:
      won = false;
      reason = '無效注單';
  }

  const payout = won ? amount * (odds + 1) : 0;
  const netProfit = won ? amount * odds : -amount;

  return {
    type: bet.type,
    number: bet.number ?? null,
    amount,
    label,
    won,
    odds,
    payout,
    netProfit,
    reason,
  };
}

function normalizeDeg(deg) {
  return ((deg % 360) + 360) % 360;
}

/**
 * Build a deterministic yet organically varied roulette wheel & ball motion plan.
 * Phases:
 *  1) [0, uDrop): Ball cruises briskly on outer track opposite to rotor with realistic friction.
 *  2) [uDrop, uCapture): Ball spirals inward, optionally clips a diamond deflector, and hops/bounces across frets.
 *  3) [uCapture, 1]: Ball settles into the exact winning pocket and co-rotates as the rotor coasts to rest.
 */
export function createRouletteSpinPlan({
  wheelIndex = 0,
  seed = 1,
  spinSeq = 1,
  startWheelDeg = 0,
  startBallDeg = 0,
  reduced = false,
} = {}) {
  const sliceDeg = 360 / RL_WHEEL_ORDER.length;
  const mix = (
    (Number(seed) || 1)
    ^ Math.imul((Number(spinSeq) || 1) + 17, 2654435761)
    ^ Math.imul((Number(wheelIndex) || 0) + 31, 2246822519)
  ) >>> 0;
  const rand = createPRNG(mix || 1);
  const range = (min, max) => min + rand() * (max - min);

  const durationMs = reduced
    ? Math.round(range(900, 1300))
    : Math.round(range(4800, 8200));

  const wheelDir = rand() < 0.5 ? 1 : -1;
  const ballDir = -wheelDir;
  const finalRestAngle = range(0, 360);

  const wheelTurns = reduced ? Math.floor(range(1, 3)) : Math.floor(range(3, 6));
  const wheelDecelExp = range(1.55, 1.85);

  const uDrop = reduced ? range(0.44, 0.56) : range(0.46, 0.58);
  const uCapture = Math.min(0.86, Math.max(uDrop + 0.22, range(0.76, 0.86)));

  const pocketOffsetDeg = wheelIndex * sliceDeg;
  const targetWheelMod = normalizeDeg(finalRestAngle - pocketOffsetDeg);
  const startWheel = Number(startWheelDeg) || 0;
  const startWheelMod = normalizeDeg(startWheel);
  const wheelExtra = wheelDir === 1
    ? normalizeDeg(targetWheelMod - startWheelMod)
    : normalizeDeg(startWheelMod - targetWheelMod);
  const endWheel = startWheel + wheelDir * (wheelTurns * 360 + wheelExtra);

  // Rotor angle at capture instant -> exact winning pocket world angle at uCapture
  const easeWheelAtCapture = 1 - Math.pow(1 - uCapture, wheelDecelExp);
  const captureWheelDeg = startWheel + (endWheel - startWheel) * easeWheelAtCapture;
  const capturePocketMod = normalizeDeg(captureWheelDeg + pocketOffsetDeg);

  // Scale ball laps with free-orbit time so briskness stays authentic across short & long spins
  const freeOrbitSec = (durationMs * uCapture) / 1000;
  const ballLaps = reduced
    ? Math.round(range(2, 3))
    : Math.max(6, Math.round(freeOrbitSec * range(1.4, 1.85)));
  const ballDecelExp = range(1.8, 2.25);
  const ballResidual = range(0.08, 0.18);

  const startBall = Number(startBallDeg) || 0;
  const startBallMod = normalizeDeg(startBall);
  const ballExtra = ballDir === 1
    ? normalizeDeg(capturePocketMod - startBallMod)
    : normalizeDeg(startBallMod - capturePocketMod);
  const captureBallAngle = startBall + ballDir * (ballLaps * 360 + ballExtra);

  // Drop spiral, deflector scatter, and fret bounce parameters
  const dImpact = range(0.38, 0.54);
  const dropExp = range(1.5, 2.2);
  const deflectorAt = range(0.12, Math.min(0.28, dImpact - 0.11));
  const hasDeflectorHit = rand() < 0.78;
  const deflectorRadKick = hasDeflectorHit ? range(3.5, 9.0) : 0;
  const deflectorAngKick = hasDeflectorHit ? (rand() < 0.5 ? 1 : -1) * range(3.0, 8.5) : 0;

  const bounceCount = reduced ? 2 : Math.floor(range(2, 6));
  const bounceAmp = reduced ? range(5, 9) : range(11, 20);
  const bounceDecay = range(0.48, 0.64);
  const fretJitterAmp = reduced ? 1.4 : range(2.5, 5.8);

  // Post-capture rattle inside the winning pocket (strictly within half pocket width)
  const settleAngAmp = ballDir * range(1.6, 3.0);
  const settleRadAmp = range(2.0, 4.6);
  const settleCycles = Math.floor(range(2, 4));

  return {
    wheelIndex,
    durationMs,
    wheelDir,
    ballDir,
    finalRestAngle,
    startWheel,
    endWheel,
    wheelTurns,
    wheelDecelExp,
    uDrop,
    uCapture,
    captureWheelDeg,
    startBall,
    captureBallAngle,
    ballLaps,
    ballDecelExp,
    ballResidual,
    dImpact,
    dropExp,
    deflectorAt,
    deflectorRadKick,
    deflectorAngKick,
    bounceCount,
    bounceAmp,
    bounceDecay,
    fretJitterAmp,
    settleAngAmp,
    settleRadAmp,
    settleCycles,
  };
}

export function sampleRouletteSpinPlan(plan, rawU) {
  const u = Math.max(0, Math.min(1, Number(rawU) || 0));
  const easeWheel = 1 - Math.pow(1 - u, plan.wheelDecelExp);
  const wheelDeg = plan.startWheel + (plan.endWheel - plan.startWheel) * easeWheel;

  if (u < plan.uCapture) {
    const s = u / plan.uCapture;
    const c = plan.ballResidual;
    const p = (1 - Math.pow(1 - s, plan.ballDecelExp) + c * s) / (1 + c);
    let ballDeg = plan.startBall + (plan.captureBallAngle - plan.startBall) * p;
    let ballRadius = RL_TRACK_RADIUS;

    if (u >= plan.uDrop) {
      const d = (u - plan.uDrop) / (plan.uCapture - plan.uDrop);

      let deflectorPulse = 0;
      if (plan.deflectorRadKick > 0) {
        const dist = Math.abs(d - plan.deflectorAt) / 0.08;
        if (dist < 1) {
          deflectorPulse = 0.5 * (1 + Math.cos(Math.PI * dist));
        }
      }

      if (d < plan.dImpact) {
        const q = d / plan.dImpact;
        const spiral = Math.pow(q, plan.dropExp);
        ballRadius = Math.min(
          160,
          RL_TRACK_RADIUS - (RL_TRACK_RADIUS - RL_POCKET_RADIUS) * spiral + deflectorPulse * plan.deflectorRadKick,
        );
        ballDeg += deflectorPulse * plan.deflectorAngKick;
      } else {
        const bNorm = (d - plan.dImpact) / (1 - plan.dImpact);
        const seg = bNorm * plan.bounceCount;
        const idx = Math.min(plan.bounceCount - 1, Math.floor(seg));
        const local = Math.max(0, Math.min(1, seg - idx));
        const decay = Math.pow(plan.bounceDecay, idx);
        ballRadius = RL_POCKET_RADIUS + plan.bounceAmp * decay * 4 * local * (1 - local);
        const sign = idx % 2 === 0 ? 1 : -0.7;
        ballDeg += plan.fretJitterAmp * decay * Math.sin(local * Math.PI) * sign;
      }
    }

    return { wheelDeg, ballDeg, ballRadius };
  }

  // Captured in winning pocket: co-rotate with wheel + damped settle rattle
  const s = (u - plan.uCapture) / (1 - plan.uCapture);
  const envelope = (1 - s) * Math.exp(-4.5 * s);
  const osc = Math.sin(s * Math.PI * plan.settleCycles);
  const rattleAng = plan.settleAngAmp * envelope * osc;
  const rattleRad = plan.settleRadAmp * envelope * Math.abs(osc);

  return {
    wheelDeg,
    ballDeg: plan.captureBallAngle + (wheelDeg - plan.captureWheelDeg) + rattleAng,
    ballRadius: RL_POCKET_RADIUS + rattleRad,
  };
}

function cloneBets(list) {
  return (list || []).map((b) => ({ ...b }));
}

export class RouletteModel extends BaseGameModel {
  constructor(options = {}) {
    super('roulette');
    this.playerCount = 2;
    this.options = {
      totalRounds: 5,
    };
    this.reset(options);
  }

  reset(options = {}) {
    this.seed = options.seed ?? Math.floor(Math.random() * 2147483647);
    const reqPlayers = Number(options.playerCount);
    this.playerCount = RL_VALID_PLAYER_COUNTS.includes(reqPlayers)
      ? reqPlayers
      : (this.playerCount || 2);

    const hasReqRounds = options.totalRounds !== undefined && options.totalRounds !== null;
    const reqRounds = hasReqRounds ? Number(options.totalRounds) : NaN;
    const totalRounds = (reqRounds === 0 || reqRounds === 2 || reqRounds === 5 || reqRounds === 10)
      ? reqRounds
      : (this.options.totalRounds ?? 5);

    this.options = { totalRounds };
    this.chips = Array(this.playerCount).fill(RL_INITIAL_CHIPS);
    this.peakChips = Array(this.playerCount).fill(RL_INITIAL_CHIPS);
    this.resignedSides = [];
    this.winner = null;
    this.round = 1;
    this.rngCounter = 0;
    this.spinSeq = 0;
    this.history = [];
    this.lastSpin = null;
    this.lastRoundBets = Array.from({ length: this.playerCount }, () => []);

    this._prepareBettingRound();
    this.lastEvent = `${this._formatRoundLabel()}開始！單零輪盤共 37 格（18 紅、18 黑、僅 1 格綠 0），請下注後啟動轉盤！`;
  }

  _isEndless() {
    return this.options.totalRounds === 0;
  }

  _formatRoundLabel(roundNum = this.round) {
    return this._isEndless()
      ? `第 ${roundNum} 局（無限破產戰）`
      : `第 ${roundNum}/${this.options.totalRounds} 局`;
  }

  _activeSides() {
    const list = [];
    for (let s = 0; s < this.playerCount; s += 1) {
      if (!this.resignedSides.includes(s)) list.push(s);
    }
    return list;
  }

  _solventActiveSides() {
    return this._activeSides().filter((s) => this.statuses[s] !== 'broke');
  }

  _firstUnlockedSide() {
    for (const s of this._solventActiveSides()) {
      if (!this.betLocked[s]) return s;
    }
    return this._activeSides()[0] ?? 0;
  }

  _allSolventLocked() {
    const solvent = this._solventActiveSides();
    return solvent.length > 0 && solvent.every((s) => this.betLocked[s]);
  }

  _prepareBettingRound() {
    this.bets = Array.from({ length: this.playerCount }, () => []);
    this.betLocked = Array(this.playerCount).fill(false);
    this.statuses = Array.from({ length: this.playerCount }, (_, s) => {
      if (this.resignedSides.includes(s)) return 'resigned';
      if (this.chips[s] <= 0) return 'broke';
      return 'betting';
    });
    this.phase = 'bet';
    this.turn = this._firstUnlockedSide();
  }

  _nextWheelIndex() {
    this.rngCounter += 1;
    const rand = createPRNG((this.seed ^ (this.rngCounter * 2654435761)) >>> 0);
    return Math.floor(rand() * RL_WHEEL_ORDER.length);
  }

  _spinAndSettle() {
    const wheelIndex = this._nextWheelIndex();
    const landedNumber = RL_WHEEL_ORDER[wheelIndex];
    const pocket = describePocket(landedNumber);

    const results = [];
    for (let s = 0; s < this.playerCount; s += 1) {
      if (this.resignedSides.includes(s)) {
        results.push({ side: s, status: 'resigned', totalStake: 0, totalPayout: 0, netDelta: 0, items: [] });
        continue;
      }
      if (this.statuses[s] === 'broke' || this.bets[s].length === 0) {
        results.push({ side: s, status: 'broke', totalStake: 0, totalPayout: 0, netDelta: 0, items: [] });
        continue;
      }

      const items = this.bets[s].map((bet) => evaluateRouletteBet(bet, landedNumber));
      const totalStake = items.reduce((acc, it) => acc + it.amount, 0);
      const totalPayout = items.reduce((acc, it) => acc + it.payout, 0);
      const netDelta = totalPayout - totalStake;
      this.chips[s] += totalPayout;
      this.peakChips[s] = Math.max(this.peakChips[s] ?? RL_INITIAL_CHIPS, this.chips[s]);
      results.push({
        side: s,
        status: netDelta > 0 ? 'win' : (netDelta === 0 ? 'push' : 'lose'),
        totalStake,
        totalPayout,
        netDelta,
        items,
      });
    }

    this.spinSeq += 1;
    this.lastSpin = {
      seq: this.spinSeq,
      round: this.round,
      number: landedNumber,
      wheelIndex,
      pocket,
      results,
    };
    this.history.push({ round: this.round, number: landedNumber, color: pocket.color });

    const active = this._activeSides();
    const solventActive = active.filter((s) => this.chips[s] > 0);
    const allBroke = solventActive.length === 0;
    const lastSurvivor = this._isEndless() && this.playerCount > 1 && solventActive.length === 1;
    const reachedRoundLimit = !this._isEndless() && this.round >= this.options.totalRounds;

    if (reachedRoundLimit || allBroke || lastSurvivor) {
      this._finalizeMatch(pocket, allBroke, lastSurvivor);
      return;
    }

    this.phase = 'round_end';
    this.turn = active[0] ?? 0;
    const attrSummary = pocket.number === 0
      ? '唯一綠格 0 號（通殺紅黑與外圍注，押綠/押 0 享 35:1！）'
      : `${pocket.colorLabel} · ${pocket.parityLabel} · ${pocket.halfLabel} · ${pocket.dozenLabel}`;
    this.lastEvent = `🎡 ${this._formatRoundLabel()}開出 ${pocket.colorEmoji} ${pocket.number} 號（${attrSummary}）！`;
  }

  _finalizeMatch(pocket = null, allBroke = false, lastSurvivor = false) {
    this.phase = 'round_end';
    const active = this._activeSides();

    if (this.playerCount === 1) {
      const finalChips = this.chips[0];
      const peak = Math.max(this.peakChips[0] ?? RL_INITIAL_CHIPS, finalChips);
      const diff = finalChips - RL_INITIAL_CHIPS;
      this.winner = finalChips >= RL_INITIAL_CHIPS ? 0 : 'draw';
      const diffText = diff > 0 ? `獲利 +$${diff}` : (diff === 0 ? '打平 ±$0' : `虧損 -$${Math.abs(diff)}`);
      const endNote = allBroke
        ? `第 ${this.round} 局籌碼歸零破產！`
        : `完成 ${this.round} 局輪盤挑戰！`;
      const peakNote = this._isEndless() ? `（歷史最高 💰 $${peak}）` : `（${diffText}）`;
      this.lastEvent = `${allBroke ? '💀' : '🏆'} ${endNote}最終籌碼 💰 $${finalChips}${peakNote}。`;
      return;
    }

    let maxChips = -Infinity;
    for (const s of active) {
      if (this.chips[s] > maxChips) maxChips = this.chips[s];
    }
    const topSides = active.filter((s) => this.chips[s] === maxChips);
    this.winner = topSides.length === 1 ? topSides[0] : 'draw';

    const pocketPrefix = pocket ? `最終開出 ${pocket.colorEmoji} ${pocket.number} 號 · ` : '';
    if (this.winner === 'draw') {
      this.lastEvent = allBroke
        ? `${pocketPrefix}全員同局破產歸零，平手結束！`
        : `${pocketPrefix}比賽結束！多位玩家並列最高籌碼 💰 $${maxChips}，平手！`;
    } else if (lastSurvivor) {
      this.lastEvent = `🏆 ${pocketPrefix}血戰 ${this.round} 局！${this.winner + 1} 號位成為最後存活者（💰 $${maxChips}）稱霸輪盤！`;
    } else {
      this.lastEvent = `🏆 ${pocketPrefix}比賽結束！${this.winner + 1} 號位以 💰 $${maxChips} 籌碼稱霸輪盤！`;
    }
  }

  canSideAct(side, action = null) {
    if (this.winner !== null) return false;
    if (side === null || side === undefined) return true;
    if (!Number.isInteger(side) || side < 0 || side >= this.playerCount) return false;
    if (this.resignedSides.includes(side)) return false;

    if (this.phase === 'bet') {
      return !this.betLocked[side] && this.statuses[side] !== 'broke';
    }
    if (this.phase === 'round_end') {
      return !action || action.type === 'nextRound';
    }
    return false;
  }

  applyAction(action) {
    if (this.winner !== null) return { ok: false, error: '對局已結束' };
    if (!action || typeof action !== 'object') return { ok: false, error: '無效操作' };

    if (action.type === 'placeBet') {
      if (this.phase !== 'bet') return { ok: false, error: '目前不在下注階段' };
      const side = action.side ?? this.turn;
      if (!Number.isInteger(side) || side < 0 || side >= this.playerCount || this.resignedSides.includes(side)) {
        return { ok: false, error: '無效玩家' };
      }
      if (this.statuses[side] === 'broke') return { ok: false, error: '籌碼已歸零，本局自動觀戰' };
      if (this.betLocked[side]) return { ok: false, error: '你已鎖定本局下注' };

      const betType = action.betType;
      if (!RL_BET_CATALOG[betType]) return { ok: false, error: '無效的押注類型' };
      let number = null;
      if (betType === 'straight') {
        number = Number(action.number);
        if (!Number.isInteger(number) || number < 0 || number > 36) {
          return { ok: false, error: '直押號碼需介於 0 至 36 之間' };
        }
        // Straight 0 is equivalent to green 0; keep type='straight' with number=0 for clean UI highlight
      }

      const amount = Number(action.amount);
      if (!Number.isInteger(amount) || amount <= 0) {
        return { ok: false, error: '下注金額必須為正整數' };
      }
      if (amount > this.chips[side]) {
        return { ok: false, error: `剩餘籌碼不足（目前剩 $${this.chips[side]}）` };
      }

      this.chips[side] -= amount;
      const existing = this.bets[side].find(
        (b) => b.type === betType && (b.number ?? null) === number,
      );
      if (existing) {
        existing.amount += amount;
      } else {
        this.bets[side].push(number === null ? { type: betType, amount } : { type: betType, number, amount });
      }
      const label = formatBetLabel({ type: betType, number });
      this.lastEvent = `${side + 1} 號位加注 ${label} $${amount}（可繼續加注，或點擊鎖定開始轉盤）。`;
      return { ok: true };
    }

    if (action.type === 'clearBets') {
      if (this.phase !== 'bet') return { ok: false, error: '目前不在下注階段' };
      const side = action.side ?? this.turn;
      if (!Number.isInteger(side) || side < 0 || side >= this.playerCount || this.resignedSides.includes(side)) {
        return { ok: false, error: '無效玩家' };
      }
      if (this.betLocked[side]) return { ok: false, error: '下注已鎖定，無法清除' };
      const refund = this.bets[side].reduce((acc, b) => acc + b.amount, 0);
      this.chips[side] += refund;
      this.bets[side] = [];
      this.lastEvent = `${side + 1} 號位已清空本局下注（退回 $${refund}）。`;
      return { ok: true };
    }

    if (action.type === 'rebet') {
      if (this.phase !== 'bet') return { ok: false, error: '目前不在下注階段' };
      const side = action.side ?? this.turn;
      if (!Number.isInteger(side) || side < 0 || side >= this.playerCount || this.resignedSides.includes(side)) {
        return { ok: false, error: '無效玩家' };
      }
      if (this.betLocked[side]) return { ok: false, error: '下注已鎖定' };
      const prev = this.lastRoundBets[side] || [];
      if (prev.length === 0) return { ok: false, error: '上一局沒有可重複的下注紀錄' };

      const currentRefund = this.bets[side].reduce((acc, b) => acc + b.amount, 0);
      const available = this.chips[side] + currentRefund;
      const needed = prev.reduce((acc, b) => acc + b.amount, 0);
      if (needed > available) {
        return { ok: false, error: `籌碼不足重複上局下注（需要 $${needed}，目前可用 $${available}）` };
      }
      this.chips[side] = available - needed;
      this.bets[side] = cloneBets(prev);
      this.lastEvent = `${side + 1} 號位已重複上局下注（共 $${needed}）。`;
      return { ok: true };
    }

    if (action.type === 'lockBet') {
      if (this.phase !== 'bet') return { ok: false, error: '目前不在下注階段' };
      const side = action.side ?? this.turn;
      if (!Number.isInteger(side) || side < 0 || side >= this.playerCount || this.resignedSides.includes(side)) {
        return { ok: false, error: '無效玩家' };
      }
      if (this.betLocked[side]) return { ok: false, error: '已完成下注鎖定' };
      if (this.bets[side].length === 0) {
        return { ok: false, error: '請至少押注一個項目再啟動輪盤！' };
      }

      this.betLocked[side] = true;
      this.statuses[side] = 'locked';
      this.lastRoundBets[side] = cloneBets(this.bets[side]);

      if (this._allSolventLocked()) {
        this._spinAndSettle();
      } else {
        this.turn = this._firstUnlockedSide();
        const totalBet = this.bets[side].reduce((acc, b) => acc + b.amount, 0);
        this.lastEvent = `${side + 1} 號位已鎖定下注 $${totalBet}，等待其餘玩家下注…`;
      }
      return { ok: true };
    }

    if (action.type === 'nextRound') {
      if (this.phase !== 'round_end') return { ok: false, error: '目前不在回合結算階段' };
      this.round += 1;
      this._prepareBettingRound();
      this.lastEvent = `${this._formatRoundLabel()}開始！請選擇籌碼下注。`;
      return { ok: true };
    }

    return { ok: false, error: '未知操作' };
  }

  resign(side) {
    if (this.winner !== null) return { ok: false, error: '對局已結束' };
    if (!Number.isInteger(side) || side < 0 || side >= this.playerCount) {
      return { ok: false, error: '無效玩家' };
    }
    if (this.resignedSides.includes(side)) return { ok: false, error: '該玩家已退出' };

    this.resignedSides.push(side);
    this.statuses[side] = 'resigned';

    if (this.playerCount === 1) {
      this._finalizeMatch(null, false);
      return { ok: true };
    }

    const active = this._activeSides();
    if (active.length <= 1) {
      this.winner = active.length === 1 ? active[0] : 'draw';
      this.phase = 'round_end';
      this.lastEvent = `${side + 1} 號位退出，${this.winner + 1} 號位獲勝！`;
      return { ok: true };
    }

    if (this.phase === 'bet') {
      const solventCount = this._solventActiveSides().length;
      if (solventCount === 0) {
        this._finalizeMatch(null, true);
      } else if (this._isEndless() && this.playerCount > 1 && solventCount === 1) {
        this._finalizeMatch(null, false, true);
      } else if (this._allSolventLocked()) {
        this._spinAndSettle();
      } else {
        this.turn = this._firstUnlockedSide();
      }
    }
    return { ok: true };
  }

  getState() {
    const sideLabels = this.playerCount === 1
      ? ['單人挑戰']
      : Array.from({ length: this.playerCount }, (_, i) => `${i + 1}號位`);
    return {
      playerCount: this.playerCount,
      sideLabels,
      options: { ...this.options },
      phase: this.phase,
      round: this.round,
      turn: this.turn,
      chips: [...this.chips],
      peakChips: [...this.peakChips],
      bets: this.bets.map(cloneBets),
      lastRoundBets: this.lastRoundBets.map(cloneBets),
      betLocked: [...this.betLocked],
      statuses: [...this.statuses],
      lastSpin: this.lastSpin
        ? {
          ...this.lastSpin,
          pocket: { ...this.lastSpin.pocket },
          results: this.lastSpin.results.map((r) => ({
            ...r,
            items: r.items.map((it) => ({ ...it })),
          })),
        }
        : null,
      history: this.history.map((h) => ({ ...h })),
      spinSeq: this.spinSeq,
      resignedSides: [...this.resignedSides],
      winner: this.winner,
      lastEvent: this.lastEvent,
      seed: this.seed,
    };
  }

  serialize() {
    return {
      playerCount: this.playerCount,
      options: { ...this.options },
      phase: this.phase,
      round: this.round,
      turn: this.turn,
      chips: [...this.chips],
      peakChips: [...this.peakChips],
      bets: this.bets.map(cloneBets),
      lastRoundBets: this.lastRoundBets.map(cloneBets),
      betLocked: [...this.betLocked],
      statuses: [...this.statuses],
      lastSpin: this.lastSpin,
      history: this.history.map((h) => ({ ...h })),
      spinSeq: this.spinSeq,
      rngCounter: this.rngCounter,
      resignedSides: [...this.resignedSides],
      winner: this.winner,
      lastEvent: this.lastEvent,
      seed: this.seed,
    };
  }

  deserialize(data) {
    this.playerCount = data.playerCount ?? 2;
    const dRounds = data.options?.totalRounds !== undefined ? Number(data.options.totalRounds) : NaN;
    this.options = {
      totalRounds: (dRounds === 0 || dRounds === 2 || dRounds === 5 || dRounds === 10) ? dRounds : 5,
    };
    this.phase = data.phase || 'bet';
    this.round = data.round ?? 1;
    this.turn = data.turn ?? 0;
    this.chips = [...(data.chips || Array(this.playerCount).fill(RL_INITIAL_CHIPS))];
    this.peakChips = Array.isArray(data.peakChips) && data.peakChips.length === this.playerCount
      ? [...data.peakChips]
      : this.chips.map((c) => Math.max(RL_INITIAL_CHIPS, c));
    this.bets = (data.bets || Array.from({ length: this.playerCount }, () => [])).map(cloneBets);
    this.lastRoundBets = (data.lastRoundBets || Array.from({ length: this.playerCount }, () => [])).map(cloneBets);
    this.betLocked = [...(data.betLocked || Array(this.playerCount).fill(false))];
    this.statuses = [...(data.statuses || Array(this.playerCount).fill('betting'))];
    this.lastSpin = data.lastSpin || null;
    this.history = (data.history || []).map((h) => ({ ...h }));
    this.spinSeq = data.spinSeq ?? 0;
    this.rngCounter = data.rngCounter ?? 0;
    this.resignedSides = [...(data.resignedSides || [])];
    this.winner = data.winner ?? null;
    this.lastEvent = data.lastEvent || '';
    this.seed = data.seed ?? 1;
  }
}
