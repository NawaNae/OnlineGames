import { BaseGameModel } from '../../core/BaseGameModel.js';
import { shuffleWithSeed } from '../../core/prng.js';
import { createStandardDeck } from '../shared/playingCards.js';

export const BJ_VALID_PLAYER_COUNTS = Object.freeze([1, 2, 3, 4]);
export const INITIAL_CHIPS = 1000;
const SHOE_DECK_COUNT = 4;
const SHOE_RESHUFFLE_THRESHOLD = 32;
const MIN_BET = 10;

function buildFourDeckShoe() {
  const shoe = [];
  for (let d = 0; d < SHOE_DECK_COUNT; d += 1) {
    for (const c of createStandardDeck()) {
      shoe.push({ id: `d${d}-${c.id}`, suit: c.suit, rank: c.rank });
    }
  }
  return shoe;
}

function cloneCards(cards) {
  return (cards || []).map((c) => ({ ...c }));
}

export function evaluateBlackjackHand(cards = []) {
  const visible = (cards || []).filter((c) => c && !c.hidden);
  let total = 0;
  let acesAsEleven = 0;

  for (const c of visible) {
    const r = Number(c.rank) || 0;
    if (r === 1) {
      total += 11;
      acesAsEleven += 1;
    } else if (r >= 10) {
      total += 10;
    } else if (r >= 2) {
      total += r;
    }
  }

  while (total > 21 && acesAsEleven > 0) {
    total -= 10;
    acesAsEleven -= 1;
  }

  return {
    total,
    isSoft: acesAsEleven > 0,
    isBust: total > 21,
    isBlackjack: visible.length === 2 && total === 21,
    isFiveCard: visible.length >= 5 && total <= 21,
  };
}

export class BlackjackModel extends BaseGameModel {
  constructor(options = {}) {
    super('blackjack');
    this.playerCount = 2;
    this.options = {
      totalRounds: 5,
      enableFiveCardCharlie: true,
    };
    this.reset(options);
  }

  reset(options = {}) {
    this.seed = options.seed ?? Math.floor(Math.random() * 2147483647);
    const reqPlayers = Number(options.playerCount);
    this.playerCount = BJ_VALID_PLAYER_COUNTS.includes(reqPlayers)
      ? reqPlayers
      : (this.playerCount || 2);

    const hasReqRounds = options.totalRounds !== undefined && options.totalRounds !== null;
    const reqRounds = hasReqRounds ? Number(options.totalRounds) : NaN;
    const totalRounds = (reqRounds === 0 || reqRounds === 5 || reqRounds === 10)
      ? reqRounds
      : (this.options.totalRounds ?? 5);
    const enableFiveCardCharlie = options.enableFiveCardCharlie !== undefined
      ? Boolean(options.enableFiveCardCharlie)
      : (this.options.enableFiveCardCharlie ?? true);

    this.options = { totalRounds, enableFiveCardCharlie };
    this.chips = Array(this.playerCount).fill(INITIAL_CHIPS);
    this.peakChips = Array(this.playerCount).fill(INITIAL_CHIPS);
    this.resignedSides = [];
    this.winner = null;
    this.round = 1;
    this.shoeSeq = -1;
    this.shoe = [];
    this.actionSeq = 0;
    this.lastMoves = [];
    this._reshuffleShoe();
    this._prepareBettingRound();
    this.lastEvent = `${this._formatRoundLabel()}開始！請各玩家選擇本局下注籌碼（起始 💰 ${INITIAL_CHIPS}）。`;
  }

  _isEndless() {
    return this.options.totalRounds === 0;
  }

  _formatRoundLabel(roundNum = this.round) {
    return this._isEndless()
      ? `第 ${roundNum} 局（無限破產戰）`
      : `第 ${roundNum}/${this.options.totalRounds} 局`;
  }

  _reshuffleShoe() {
    this.shoeSeq += 1;
    this.shoe = shuffleWithSeed(buildFourDeckShoe(), this.seed + this.shoeSeq * 7919);
  }

  _ensureShoe() {
    if (this.shoe.length < SHOE_RESHUFFLE_THRESHOLD) {
      this._reshuffleShoe();
    }
  }

  _drawCard() {
    if (this.shoe.length === 0) {
      this._reshuffleShoe();
    }
    return this.shoe.shift();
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

  _firstUnbetSide() {
    for (const s of this._solventActiveSides()) {
      if (!this.betLocked[s]) return s;
    }
    return this._activeSides()[0] ?? 0;
  }

  _prepareBettingRound() {
    this.bets = Array(this.playerCount).fill(0);
    this.betLocked = Array(this.playerCount).fill(false);
    this.hands = Array.from({ length: this.playerCount }, () => []);
    this.dealerHand = [];
    this.outcomes = Array(this.playerCount).fill(null);
    this.deltas = Array(this.playerCount).fill(0);
    this.statuses = Array.from({ length: this.playerCount }, (_, s) => {
      if (this.resignedSides.includes(s)) return 'resigned';
      if (this.chips[s] <= 0) return 'broke';
      return 'betting';
    });
    this.phase = 'bet';
    this.turn = this._firstUnbetSide();
  }

  _allSolventLocked() {
    const solvent = this._solventActiveSides();
    return solvent.length > 0 && solvent.every((s) => this.betLocked[s]);
  }

  _dealRound() {
    this._ensureShoe();
    const bettedSides = this._activeSides().filter((s) => this.bets[s] > 0);
    if (bettedSides.length === 0) {
      this._finalizeMatch();
      return;
    }

    // Standard round-robin deal: 2 cards to each betted player + 2 cards to dealer
    this.actionSeq += 1;
    this.lastMoves = [];
    for (let pass = 0; pass < 2; pass += 1) {
      for (const s of bettedSides) {
        const card = this._drawCard();
        this.hands[s].push(card);
        this.lastMoves.push({ kind: 'deal', to: 'player', side: s, card: { ...card } });
      }
      const dCard = this._drawCard();
      this.dealerHand.push(dCard);
      this.lastMoves.push({
        kind: 'deal',
        to: 'dealer',
        card: { ...dCard },
        hiddenForHole: pass === 1,
      });
    }

    const bjSides = [];
    for (const s of bettedSides) {
      const ev = evaluateBlackjackHand(this.hands[s]);
      if (ev.isBlackjack) {
        this.statuses[s] = 'blackjack';
        bjSides.push(s);
      } else {
        this.statuses[s] = 'playing';
      }
    }

    const firstPlaying = bettedSides.find((s) => this.statuses[s] === 'playing');
    if (firstPlaying === undefined) {
      this._resolveDealerAndSettle();
      return;
    }

    this.phase = 'play';
    this.turn = firstPlaying;
    const bjNote = bjSides.length > 0
      ? `（${bjSides.map((s) => `${s + 1} 號位`).join('、')} 天生 Blackjack！）`
      : '';
    this.lastEvent = `發牌完成${bjNote}！輪到 ${this.turn + 1} 號位決定要牌、停牌或加倍。`;
  }

  _advancePlayTurn() {
    const nextSide = this._activeSides().find((s) => this.statuses[s] === 'playing');
    if (nextSide !== undefined) {
      this.turn = nextSide;
      return;
    }
    this._resolveDealerAndSettle();
  }

  _resolveDealerAndSettle() {
    const active = this._activeSides();
    const hasAlivePlayer = active.some(
      (s) => this.statuses[s] === 'stood'
        || this.statuses[s] === 'blackjack'
        || this.statuses[s] === 'five_card',
    );

    if (this.dealerHand.length >= 2) {
      this.lastMoves.push({
        kind: 'dealer_reveal',
        to: 'dealer',
        card: { ...this.dealerHand[1] },
      });
    }
    if (hasAlivePlayer) {
      while (evaluateBlackjackHand(this.dealerHand).total < 17) {
        const dCard = this._drawCard();
        this.dealerHand.push(dCard);
        this.lastMoves.push({
          kind: 'dealer_draw',
          to: 'dealer',
          card: { ...dCard },
        });
      }
    }

    const dEval = evaluateBlackjackHand(this.dealerHand);
    for (let s = 0; s < this.playerCount; s += 1) {
      if (this.resignedSides.includes(s)) {
        this.outcomes[s] = 'resigned';
        this.deltas[s] = 0;
        continue;
      }
      const bet = this.bets[s];
      if (bet <= 0 || this.statuses[s] === 'broke') {
        this.outcomes[s] = 'broke';
        this.deltas[s] = 0;
        continue;
      }

      const st = this.statuses[s];
      const pEval = evaluateBlackjackHand(this.hands[s]);
      let payout = 0;

      if (st === 'bust') {
        this.outcomes[s] = 'bust';
        payout = 0;
        this.deltas[s] = -bet;
      } else if (st === 'five_card' && this.options.enableFiveCardCharlie) {
        this.outcomes[s] = 'five_card';
        payout = bet * 2;
        this.deltas[s] = bet;
      } else if (st === 'blackjack') {
        if (dEval.isBlackjack) {
          this.outcomes[s] = 'push';
          payout = bet;
          this.deltas[s] = 0;
        } else {
          this.outcomes[s] = 'blackjack';
          payout = Math.floor(bet * 2.5);
          this.deltas[s] = Math.floor(bet * 1.5);
        }
      } else {
        // 'stood'
        if (dEval.isBlackjack) {
          this.outcomes[s] = 'lose';
          payout = 0;
          this.deltas[s] = -bet;
        } else if (dEval.isBust || pEval.total > dEval.total) {
          this.outcomes[s] = 'win';
          payout = bet * 2;
          this.deltas[s] = bet;
        } else if (pEval.total === dEval.total) {
          this.outcomes[s] = 'push';
          payout = bet;
          this.deltas[s] = 0;
        } else {
          this.outcomes[s] = 'lose';
          payout = 0;
          this.deltas[s] = -bet;
        }
      }

      this.chips[s] += payout;
      this.peakChips[s] = Math.max(this.peakChips[s] ?? INITIAL_CHIPS, this.chips[s]);
    }

    const solventActive = active.filter((s) => this.chips[s] > 0);
    const allBroke = solventActive.length === 0;
    const lastSurvivor = this._isEndless() && this.playerCount > 1 && solventActive.length === 1;
    const reachedRoundLimit = !this._isEndless() && this.round >= this.options.totalRounds;
    if (reachedRoundLimit || allBroke || lastSurvivor) {
      this._finalizeMatch(dEval, allBroke, lastSurvivor);
      return;
    }

    this.phase = 'round_end';
    this.turn = active[0] ?? 0;
    const dealerSummary = dEval.isBlackjack
      ? '莊家天生 Blackjack (21 點)'
      : (dEval.isBust ? `莊家爆牌 (${dEval.total} 點)` : `莊家最終 ${dEval.total} 點`);
    this.lastEvent = `${this._formatRoundLabel()}結算：${dealerSummary}。點擊下方進入下一局！`;
  }

  _finalizeMatch(dEval = null, allBroke = false, lastSurvivor = false) {
    this.phase = 'round_end';
    const active = this._activeSides();

    if (this.playerCount === 1) {
      const finalChips = this.chips[0];
      const peak = Math.max(this.peakChips[0] ?? INITIAL_CHIPS, finalChips);
      const diff = finalChips - INITIAL_CHIPS;
      this.winner = finalChips >= INITIAL_CHIPS ? 0 : 'draw';
      const diffText = diff > 0 ? `獲利 +${diff}` : (diff === 0 ? '打平 ±0' : `虧損 ${diff}`);
      const endReason = allBroke
        ? `第 ${this.round} 局籌碼歸零破產！`
        : `完成 ${this.round} 局挑戰！`;
      const peakNote = this._isEndless() ? `（歷史最高 💰 ${peak}）` : `（${diffText}）`;
      this.lastEvent = `${allBroke ? '💀' : '🏆'} ${endReason}最終籌碼 💰 ${finalChips}${peakNote}。`;
      return;
    }

    let maxChips = -Infinity;
    for (const s of active) {
      if (this.chips[s] > maxChips) maxChips = this.chips[s];
    }
    const topSides = active.filter((s) => this.chips[s] === maxChips);
    this.winner = topSides.length === 1 ? topSides[0] : 'draw';

    const dealerPrefix = dEval
      ? (dEval.isBust ? `莊家爆牌 (${dEval.total} 點) · ` : `莊家 ${dEval.total} 點 · `)
      : '';
    if (this.winner === 'draw') {
      this.lastEvent = allBroke
        ? `${dealerPrefix}全員同局破產歸零，平手結束！`
        : `${dealerPrefix}對局結束！多位玩家並列最高籌碼 💰 ${maxChips}，平手！`;
    } else if (lastSurvivor) {
      this.lastEvent = `🏆 ${dealerPrefix}血戰 ${this.round} 局！${this.winner + 1} 號位成為最後存活者（💰 ${maxChips}）奪冠！`;
    } else {
      this.lastEvent = `🏆 ${dealerPrefix}對局結束！${this.winner + 1} 號位以最高籌碼 💰 ${maxChips} 獲勝！`;
    }
  }

  canSideAct(side, _action = null) {
    if (this.winner !== null) return false;
    if (side === null || side === undefined) return true;
    if (!Number.isInteger(side) || side < 0 || side >= this.playerCount) return false;
    if (this.resignedSides.includes(side)) return false;

    if (this.phase === 'bet') {
      return !this.betLocked[side] && this.chips[side] > 0 && this.statuses[side] !== 'broke';
    }
    if (this.phase === 'play') {
      return this.turn === side && this.statuses[side] === 'playing';
    }
    if (this.phase === 'round_end') {
      return true;
    }
    return false;
  }

  applyAction(action) {
    if (this.winner !== null) return { ok: false, error: '對局已結束' };
    if (!action || typeof action !== 'object') return { ok: false, error: '無效操作' };

    if (action.type === 'bet') {
      if (this.phase !== 'bet') return { ok: false, error: '目前不在下注階段' };
      const side = action.side ?? this.turn;
      if (!Number.isInteger(side) || side < 0 || side >= this.playerCount || this.resignedSides.includes(side)) {
        return { ok: false, error: '無效玩家' };
      }
      if (this.statuses[side] === 'broke' || this.chips[side] <= 0) {
        return { ok: false, error: '籌碼已歸零，本局自動跳過' };
      }
      if (this.betLocked[side]) {
        return { ok: false, error: '本局已完成下注' };
      }

      const amount = Number(action.amount);
      if (!Number.isInteger(amount) || amount <= 0) {
        return { ok: false, error: '下注金額必須為正整數' };
      }
      if (this.chips[side] < MIN_BET) {
        if (amount !== this.chips[side]) {
          return { ok: false, error: `剩餘籌碼不足 ${MIN_BET}，僅能全下 ${this.chips[side]}` };
        }
      } else if (amount < MIN_BET || amount > this.chips[side]) {
        return { ok: false, error: `下注金額需介於 ${MIN_BET} 至 ${this.chips[side]} 之間` };
      }

      this.chips[side] -= amount;
      this.bets[side] = amount;
      this.betLocked[side] = true;
      this.statuses[side] = 'waiting';

      if (this._allSolventLocked()) {
        this._dealRound();
      } else {
        this.turn = this._firstUnbetSide();
        this.lastEvent = `${side + 1} 號位已下注 $${amount}，等待其餘玩家下注…`;
      }
      return { ok: true };
    }

    if (action.type === 'hit' || action.type === 'stand' || action.type === 'double') {
      if (this.phase !== 'play') return { ok: false, error: '目前不在要牌階段' };
      const side = action.side ?? this.turn;
      if (side !== this.turn || this.resignedSides.includes(side) || this.statuses[side] !== 'playing') {
        return { ok: false, error: '目前不是該玩家的行動回合' };
      }

      if (action.type === 'hit') {
        const drawn = this._drawCard();
        this.hands[side].push(drawn);
        this.actionSeq += 1;
        this.lastMoves = [{ kind: 'hit', to: 'player', side, card: { ...drawn } }];
        const ev = evaluateBlackjackHand(this.hands[side]);
        if (ev.isBust) {
          this.statuses[side] = 'bust';
          this.lastEvent = `💥 ${side + 1} 號位要牌後達 ${ev.total} 點爆牌！`;
          this._advancePlayTurn();
        } else if (this.options.enableFiveCardCharlie && ev.isFiveCard) {
          this.statuses[side] = 'five_card';
          this.lastEvent = `🎉 ${side + 1} 號位達成過五關（5 張 ${ev.total} 點）自動獲勝！`;
          this._advancePlayTurn();
        } else if (ev.total === 21) {
          this.statuses[side] = 'stood';
          this.lastEvent = `✨ ${side + 1} 號位湊滿 21 點自動停牌！`;
          this._advancePlayTurn();
        } else {
          this.lastEvent = `${side + 1} 號位要牌成功，目前 ${ev.total}${ev.isSoft ? ' (軟)' : ''} 點。`;
        }
        return { ok: true };
      }

      if (action.type === 'stand') {
        this.statuses[side] = 'stood';
        this.actionSeq += 1;
        this.lastMoves = [];
        const ev = evaluateBlackjackHand(this.hands[side]);
        this.lastEvent = `${side + 1} 號位選擇停牌（${ev.total} 點）。`;
        this._advancePlayTurn();
        return { ok: true };
      }

      if (action.type === 'double') {
        if (this.hands[side].length !== 2) {
          return { ok: false, error: '僅限首兩張牌時可以加倍' };
        }
        const extra = this.bets[side];
        if (this.chips[side] < extra) {
          return { ok: false, error: '籌碼不足，無法加倍下注' };
        }
        this.chips[side] -= extra;
        this.bets[side] += extra;
        const drawn = this._drawCard();
        this.hands[side].push(drawn);
        this.actionSeq += 1;
        this.lastMoves = [{ kind: 'double', to: 'player', side, card: { ...drawn } }];
        const ev = evaluateBlackjackHand(this.hands[side]);
        if (ev.isBust) {
          this.statuses[side] = 'bust';
          this.lastEvent = `⚡💥 ${side + 1} 號位加倍至 $${this.bets[side]} 後達 ${ev.total} 點爆牌！`;
        } else {
          this.statuses[side] = 'stood';
          this.lastEvent = `⚡ ${side + 1} 號位加倍至 $${this.bets[side]}，補牌後停牌於 ${ev.total} 點。`;
        }
        this._advancePlayTurn();
        return { ok: true };
      }
    }

    if (action.type === 'nextRound') {
      if (this.phase !== 'round_end') return { ok: false, error: '目前不在局間結算階段' };
      this.round += 1;
      this._prepareBettingRound();
      this.lastEvent = `${this._formatRoundLabel()}開始！請各玩家選擇本局下注籌碼。`;
      return { ok: true };
    }

    return { ok: false, error: '無效操作' };
  }

  resign(side) {
    if (this.winner !== null) return { ok: false, error: '對局已結束' };
    if (!Number.isInteger(side) || side < 0 || side >= this.playerCount) {
      return { ok: false, error: '無效玩家' };
    }
    if (this.resignedSides.includes(side)) {
      return { ok: false, error: '該玩家已退出' };
    }

    this.resignedSides.push(side);
    this.statuses[side] = 'resigned';
    this.outcomes[side] = 'resigned';

    if (this.playerCount === 1) {
      this.winner = 'draw';
      this.phase = 'round_end';
      this.lastEvent = `已結束本場 21 點對局（最終籌碼 💰 ${this.chips[0]}）。`;
      return { ok: true };
    }

    const active = this._activeSides();
    if (active.length <= 1) {
      this.winner = active.length === 1 ? active[0] : 'draw';
      this.phase = 'round_end';
      this.lastEvent = this.winner === 'draw'
        ? '所有玩家已退出，平手結束。'
        : `${side + 1} 號位認輸，${this.winner + 1} 號位獲勝！`;
      return { ok: true };
    }

    if (this.phase === 'bet') {
      const solventCount = this._solventActiveSides().length;
      if (solventCount === 0) {
        this._finalizeMatch(null, true);
      } else if (this._isEndless() && this.playerCount > 1 && solventCount === 1) {
        this._finalizeMatch(null, false, true);
      } else if (this._allSolventLocked()) {
        this._dealRound();
      } else {
        this.turn = this._firstUnbetSide();
      }
    } else if (this.phase === 'play' && this.turn === side) {
      this._advancePlayTurn();
    } else if (this.phase === 'round_end' && this.turn === side) {
      this.turn = active[0];
    }

    return { ok: true };
  }

  getState() {
    const sideLabels = this.playerCount === 1
      ? ['單人挑戰']
      : Array.from({ length: this.playerCount }, (_, i) => `${i + 1} 號位`);
    const handEvals = this.hands.map((h) => evaluateBlackjackHand(h));
    const dealerEval = evaluateBlackjackHand(this.dealerHand);

    let turnBannerText = null;
    let turnBannerSub = null;
    const roundLabel = this._formatRoundLabel();
    if (this.winner === null) {
      if (this.phase === 'bet') {
        const solvent = this._solventActiveSides();
        const lockedCount = solvent.filter((s) => this.betLocked[s]).length;
        turnBannerText = `${roundLabel} · 下注階段`;
        turnBannerSub = `已完成下注：${lockedCount} / ${solvent.length} 人`;
      } else if (this.phase === 'play') {
        turnBannerText = `${roundLabel} · 輪到 ${this.turn + 1} 號位行動`;
        turnBannerSub = '可選擇要牌 (Hit)、停牌 (Stand) 或首兩張加倍 (Double)';
      } else if (this.phase === 'round_end') {
        turnBannerText = `${roundLabel}結算完成`;
        turnBannerSub = this._isEndless()
          ? `點擊下方按鈕進入第 ${this.round + 1} 局`
          : `點擊下方按鈕進入第 ${this.round + 1}/${this.options.totalRounds} 局`;
      }
    }

    return {
      playerCount: this.playerCount,
      sideLabels,
      options: { ...this.options },
      round: this.round,
      totalRounds: this.options.totalRounds,
      phase: this.phase,
      turn: this.turn,
      chips: [...this.chips],
      peakChips: [...this.peakChips],
      bets: [...this.bets],
      betLocked: [...this.betLocked],
      hands: this.hands.map((h) => cloneCards(h)),
      handEvals,
      dealerHand: cloneCards(this.dealerHand),
      dealerEval,
      dealerHoleHidden: false,
      statuses: [...this.statuses],
      outcomes: [...this.outcomes],
      deltas: [...this.deltas],
      shoeRemaining: this.shoe.length,
      shoeSeq: this.shoeSeq,
      resignedSides: [...this.resignedSides],
      winner: this.winner,
      actionSeq: this.actionSeq,
      lastMoves: this.lastMoves.map((m) => ({ ...m, card: m.card ? { ...m.card } : null })),
      lastEvent: this.lastEvent,
      turnBannerText,
      turnBannerSub,
      seed: this.seed,
    };
  }

  getPublicStateFor(_viewerSide) {
    const state = this.getState();
    if (state.phase === 'play' && state.winner === null && state.dealerHand.length >= 2) {
      state.dealerHand = [state.dealerHand[0], { hidden: true }];
      state.dealerEval = evaluateBlackjackHand([state.dealerHand[0]]);
      state.dealerHoleHidden = true;
      state.lastMoves = (state.lastMoves || []).map((m) => (
        m.hiddenForHole ? { ...m, card: { hidden: true } } : m
      ));
    }
    return state;
  }

  serialize() {
    return {
      playerCount: this.playerCount,
      options: { ...this.options },
      round: this.round,
      phase: this.phase,
      turn: this.turn,
      chips: [...this.chips],
      peakChips: [...this.peakChips],
      bets: [...this.bets],
      betLocked: [...this.betLocked],
      hands: this.hands.map((h) => cloneCards(h)),
      dealerHand: cloneCards(this.dealerHand),
      statuses: [...this.statuses],
      outcomes: [...this.outcomes],
      deltas: [...this.deltas],
      shoe: cloneCards(this.shoe),
      shoeSeq: this.shoeSeq,
      resignedSides: [...this.resignedSides],
      winner: this.winner,
      actionSeq: this.actionSeq,
      lastMoves: this.lastMoves.map((m) => ({ ...m, card: m.card ? { ...m.card } : null })),
      lastEvent: this.lastEvent,
      seed: this.seed,
    };
  }

  deserialize(data) {
    this.playerCount = BJ_VALID_PLAYER_COUNTS.includes(Number(data.playerCount))
      ? Number(data.playerCount)
      : 2;
    const dRounds = data.options?.totalRounds !== undefined ? Number(data.options.totalRounds) : NaN;
    this.options = {
      totalRounds: (dRounds === 0 || dRounds === 5 || dRounds === 10) ? dRounds : 5,
      enableFiveCardCharlie: data.options?.enableFiveCardCharlie ?? true,
    };
    this.round = data.round ?? 1;
    this.phase = data.phase || 'bet';
    this.turn = data.turn ?? 0;
    this.chips = [...(data.chips || Array(this.playerCount).fill(INITIAL_CHIPS))];
    this.peakChips = Array.isArray(data.peakChips) && data.peakChips.length === this.playerCount
      ? [...data.peakChips]
      : this.chips.map((c) => Math.max(INITIAL_CHIPS, c));
    this.bets = [...(data.bets || Array(this.playerCount).fill(0))];
    this.betLocked = [...(data.betLocked || Array(this.playerCount).fill(false))];
    this.hands = (data.hands || Array.from({ length: this.playerCount }, () => [])).map((h) => cloneCards(h));
    this.dealerHand = cloneCards(data.dealerHand || []);
    this.statuses = [...(data.statuses || Array(this.playerCount).fill('betting'))];
    this.outcomes = [...(data.outcomes || Array(this.playerCount).fill(null))];
    this.deltas = [...(data.deltas || Array(this.playerCount).fill(0))];
    this.shoe = cloneCards(data.shoe || []);
    this.shoeSeq = data.shoeSeq ?? 0;
    this.resignedSides = [...(data.resignedSides || [])];
    this.winner = data.winner ?? null;
    this.actionSeq = data.actionSeq ?? 0;
    this.lastMoves = Array.isArray(data.lastMoves)
      ? data.lastMoves.map((m) => ({ ...m, card: m.card ? { ...m.card } : null }))
      : [];
    this.lastEvent = data.lastEvent || '';
    this.seed = data.seed ?? 1;
  }
}
