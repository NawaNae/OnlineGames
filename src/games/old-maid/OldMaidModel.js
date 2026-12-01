import { BaseGameModel } from '../../core/BaseGameModel.js';
import { shuffleWithSeed } from '../../core/prng.js';
import { createStandardDeck, formatCardShort } from '../shared/playingCards.js';

export const OM_VALID_PLAYER_COUNTS = Object.freeze([2, 3, 4]);

function cloneCard(card) {
  return card ? { ...card } : null;
}

function cloneCards(cards) {
  return (cards || []).map((c) => ({ ...c }));
}

export function discardPairsFromHand(hand) {
  const pendingIdxByRank = new Map();
  const matchedIndices = new Set();
  const discardedPairs = [];

  for (let i = 0; i < hand.length; i += 1) {
    const card = hand[i];
    if (!card || card.suit === 'joker' || !(card.rank >= 1)) continue;
    if (pendingIdxByRank.has(card.rank)) {
      const firstIdx = pendingIdxByRank.get(card.rank);
      pendingIdxByRank.delete(card.rank);
      matchedIndices.add(firstIdx);
      matchedIndices.add(i);
      discardedPairs.push([{ ...hand[firstIdx] }, { ...card }]);
    } else {
      pendingIdxByRank.set(card.rank, i);
    }
  }

  const remaining = [];
  for (let i = 0; i < hand.length; i += 1) {
    if (!matchedIndices.has(i)) {
      remaining.push({ ...hand[i] });
    }
  }

  return { remaining, discardedPairs };
}

export class OldMaidModel extends BaseGameModel {
  constructor(options = {}) {
    super('old-maid');
    this.playerCount = 2;
    this.reset(options);
  }

  reset(options = {}) {
    this.seed = options.seed ?? Math.floor(Math.random() * 2147483647);
    const reqPlayers = Number(options.playerCount);
    this.playerCount = OM_VALID_PLAYER_COUNTS.includes(reqPlayers)
      ? reqPlayers
      : (this.playerCount || 2);
    this.sideLabels = Array.from({ length: this.playerCount }, (_, i) => `玩家 ${i + 1}`);

    const deck = shuffleWithSeed(createStandardDeck({ includeJokers: 1 }), this.seed);
    const rawHands = Array.from({ length: this.playerCount }, () => []);
    for (let i = 0; i < deck.length; i += 1) {
      rawHands[i % this.playerCount].push(deck[i]);
    }

    this.hands = [];
    this.initialDiscards = [];
    this.discardedPairCount = 0;
    this.escapedOrder = [];
    for (let s = 0; s < this.playerCount; s += 1) {
      const { remaining, discardedPairs } = discardPairsFromHand(rawHands[s]);
      this.hands.push(remaining);
      this.initialDiscards.push(discardedPairs.length);
      this.discardedPairCount += discardedPairs.length;
      if (remaining.length === 0) {
        this.escapedOrder.push(s);
      }
    }

    this.resignedSides = [];
    this.shuffleSeq = 0;
    this.actionSeq = 0;
    this.lastDraw = null;
    this.loser = null;
    this.winner = null;

    const active = this._activeWithCards();
    if (active.length <= 1) {
      this.loser = active[0] ?? null;
      this.winner = this.escapedOrder[0] ?? (active.length === 0 ? 'draw' : 0);
      this.turn = active[0] ?? 0;
      this.lastEvent = this.loser !== null
        ? `🃏 開局配對後僅剩玩家 ${this.loser + 1} 留著鬼牌！`
        : '🤝 開局自動配對結束！';
    } else {
      this.turn = active[0];
      const escapedMsg = this.escapedOrder.length > 0
        ? `（${this.escapedOrder.map((s) => `玩家 ${s + 1}`).join('、')} 開局即全數配對脫身！）`
        : '';
      this.lastEvent = `發牌完成，已自動丟棄 ${this.discardedPairCount} 對相同數字！${escapedMsg}輪到玩家 ${this.turn + 1} 抽牌。`;
    }
  }

  _activeWithCards() {
    const active = [];
    for (let s = 0; s < this.playerCount; s += 1) {
      if (!this.resignedSides.includes(s) && this.hands[s].length > 0) {
        active.push(s);
      }
    }
    return active;
  }

  _getDrawTarget(side) {
    if (!Number.isInteger(side) || side < 0 || side >= this.playerCount) return null;
    for (let offset = 1; offset < this.playerCount; offset += 1) {
      const cand = (side + offset) % this.playerCount;
      if (
        cand !== side
        && !this.resignedSides.includes(cand)
        && !this.escapedOrder.includes(cand)
        && this.hands[cand].length > 0
      ) {
        return cand;
      }
    }
    return null;
  }

  _nextTurnAfter(side) {
    for (let offset = 1; offset <= this.playerCount; offset += 1) {
      const cand = (side + offset) % this.playerCount;
      if (
        !this.resignedSides.includes(cand)
        && !this.escapedOrder.includes(cand)
        && this.hands[cand].length > 0
      ) {
        return cand;
      }
    }
    return null;
  }

  canSideAct(side, action = null) {
    if (this.winner !== null) return false;
    if (side === null || side === undefined) return true;
    if (!Number.isInteger(side) || side < 0 || side >= this.playerCount) return false;
    if (this.resignedSides.includes(side)) return false;

    if (action?.type === 'shuffleHand') {
      return !this.escapedOrder.includes(side) && (this.hands[side]?.length ?? 0) >= 2;
    }
    return this.turn === side;
  }

  applyAction(action) {
    if (!action || typeof action !== 'object') {
      return { ok: false, error: '無效的操作' };
    }
    if (this.winner !== null) {
      return { ok: false, error: '對局已結束' };
    }

    if (action.type === 'shuffleHand') {
      const side = action.side ?? this.turn;
      if (!Number.isInteger(side) || side < 0 || side >= this.playerCount) {
        return { ok: false, error: '無效的玩家座位' };
      }
      if (this.resignedSides.includes(side) || this.escapedOrder.includes(side)) {
        return { ok: false, error: '目前無法洗亂手牌' };
      }
      if (this.hands[side].length < 2) {
        return { ok: false, error: '手牌需至少 2 張才能洗亂' };
      }
      this.shuffleSeq += 1;
      this.hands[side] = shuffleWithSeed(this.hands[side], this.seed + this.shuffleSeq * 997);
      this.lastEvent = `🔀 玩家 ${side + 1} 洗亂了自己的手牌順序。`;
      return { ok: true, shuffleSeq: this.shuffleSeq };
    }

    if (action.type === 'draw') {
      const side = action.side ?? this.turn;
      if (side !== this.turn) {
        return { ok: false, error: '目前尚未輪到該玩家抽牌' };
      }
      const target = this._getDrawTarget(side);
      if (target === null) {
        return { ok: false, error: '目前沒有可抽牌的對手' };
      }
      const { cardIndex } = action;
      if (!Number.isInteger(cardIndex) || cardIndex < 0 || cardIndex >= this.hands[target].length) {
        return { ok: false, error: '無效的抽牌位置' };
      }

      const [drawnCard] = this.hands[target].splice(cardIndex, 1);
      const newlyEscaped = [];
      if (this.hands[target].length === 0 && !this.escapedOrder.includes(target)) {
        this.escapedOrder.push(target);
        newlyEscaped.push(target);
      }

      const matchIdx = drawnCard.suit !== 'joker' && drawnCard.rank >= 1
        ? this.hands[side].findIndex((c) => c.suit !== 'joker' && c.rank === drawnCard.rank)
        : -1;

      let paired = false;
      this.actionSeq += 1;
      if (matchIdx !== -1) {
        const [matchCard] = this.hands[side].splice(matchIdx, 1);
        paired = true;
        this.discardedPairCount += 1;
        this.lastDraw = {
          drawer: side,
          target,
          cardIndex,
          paired: true,
          pairCards: [cloneCard(drawnCard), cloneCard(matchCard)],
          drawnCard: null,
        };
      } else {
        this.hands[side].push(drawnCard);
        this.lastDraw = {
          drawer: side,
          target,
          cardIndex,
          paired: false,
          pairCards: [],
          drawnCard: cloneCard(drawnCard),
        };
      }

      if (this.hands[side].length === 0 && !this.escapedOrder.includes(side)) {
        this.escapedOrder.push(side);
        newlyEscaped.push(side);
      }

      const remaining = this._activeWithCards();
      if (remaining.length <= 1) {
        this.loser = remaining[0] ?? null;
        this.winner = this.escapedOrder[0] ?? (remaining.length === 0 ? 'draw' : 0);
        if (this.loser !== null && typeof this.winner === 'number') {
          this.lastEvent = `🃏 對局結束！玩家 ${this.loser + 1} 留下最後的鬼牌，玩家 ${this.winner + 1} 率先脫身獲勝！`;
        } else {
          this.lastEvent = '🤝 所有牌皆已配對完畢，對局平手！';
        }
        return { ok: true, paired };
      }

      this.turn = this._nextTurnAfter(side);
      const escNote = newlyEscaped.length > 0
        ? ` 🎉 ${newlyEscaped.map((s) => `玩家 ${s + 1}`).join('、')} 成功脫身！`
        : '';
      if (paired) {
        const [c1, c2] = this.lastDraw.pairCards;
        this.lastEvent = `✨ 玩家 ${side + 1} 從玩家 ${target + 1} 抽到並配對丟棄「${formatCardShort(c1)} + ${formatCardShort(c2)}」！${escNote}`;
      } else {
        this.lastEvent = `🃏 玩家 ${side + 1} 從玩家 ${target + 1} 抽了 1 張牌（未配對）。${escNote}`;
      }
      return { ok: true, paired };
    }

    return { ok: false, error: '不支援的操作類型' };
  }

  resign(side) {
    if (this.winner !== null) return { ok: false, error: '對局已結束' };
    if (!Number.isInteger(side) || side < 0 || side >= this.playerCount) {
      return { ok: false, error: '無效的玩家座位' };
    }
    if (this.resignedSides.includes(side)) {
      return { ok: false, error: '該玩家已認輸' };
    }

    this.resignedSides.push(side);
    const resignedCards = this.hands[side].splice(0);
    let remaining = this._activeWithCards();

    if (remaining.length <= 1) {
      this.loser = side;
      this.winner = this.escapedOrder[0] ?? remaining[0] ?? 'draw';
      this.lastEvent = typeof this.winner === 'number'
        ? `🏳️ 玩家 ${side + 1} 認輸，玩家 ${this.winner + 1} 獲勝！`
        : `🏳️ 玩家 ${side + 1} 認輸，對局結束。`;
      return { ok: true };
    }

    // 2+ active players remain: redistribute resigned player's cards round-robin & auto-discard pairs
    if (resignedCards.length > 0) {
      for (let i = 0; i < resignedCards.length; i += 1) {
        const recipient = remaining[i % remaining.length];
        this.hands[recipient].push(resignedCards[i]);
      }
      for (const r of remaining) {
        const { remaining: left, discardedPairs } = discardPairsFromHand(this.hands[r]);
        this.hands[r] = left;
        this.discardedPairCount += discardedPairs.length;
        if (left.length === 0 && !this.escapedOrder.includes(r)) {
          this.escapedOrder.push(r);
        }
      }
    }

    remaining = this._activeWithCards();
    if (remaining.length <= 1) {
      this.loser = remaining[0] ?? side;
      this.winner = this.escapedOrder[0] ?? remaining[0] ?? 'draw';
      this.lastEvent = typeof this.winner === 'number'
        ? `🏳️ 玩家 ${side + 1} 認輸，對局結算由玩家 ${this.winner + 1} 獲勝！`
        : `🏳️ 玩家 ${side + 1} 認輸，對局結束。`;
      return { ok: true };
    }

    if (this.turn === side || this.hands[this.turn].length === 0) {
      this.turn = this._nextTurnAfter(side);
    }
    this.lastEvent = `🏳️ 玩家 ${side + 1} 認輸退場，其手牌已重新分配並自動配對，輪到玩家 ${this.turn + 1} 抽牌。`;
    return { ok: true };
  }

  getState() {
    const drawTarget = this.winner === null ? this._getDrawTarget(this.turn) : null;
    let turnBannerText;
    let turnBannerSub;

    if (this.winner !== null) {
      if (this.winner === 'draw') {
        turnBannerText = '🤝 對局平手';
        turnBannerSub = this.lastEvent;
      } else {
        turnBannerText = `🎉 玩家 ${this.winner + 1} 獲勝！`;
        turnBannerSub = this.loser !== null
          ? `🃏 玩家 ${this.loser + 1} 留著鬼牌成為輸家`
          : this.lastEvent;
      }
    } else {
      turnBannerText = `輪到 玩家 ${this.turn + 1} 抽牌`;
      turnBannerSub = drawTarget !== null
        ? `請從 玩家 ${drawTarget + 1}（${this.hands[drawTarget].length} 張）抽取 1 張牌`
        : this.lastEvent;
    }

    return {
      playerCount: this.playerCount,
      sideLabels: [...this.sideLabels],
      hands: this.hands.map((h) => cloneCards(h)),
      handCounts: this.hands.map((h) => h.length),
      initialDiscards: [...this.initialDiscards],
      escapedOrder: [...this.escapedOrder],
      loser: this.loser,
      drawTarget,
      lastDraw: this.lastDraw
        ? {
          drawer: this.lastDraw.drawer,
          target: this.lastDraw.target,
          cardIndex: this.lastDraw.cardIndex ?? 0,
          paired: this.lastDraw.paired,
          pairCards: cloneCards(this.lastDraw.pairCards),
          drawnCard: cloneCard(this.lastDraw.drawnCard),
        }
        : null,
      discardedPairCount: this.discardedPairCount,
      shuffleSeq: this.shuffleSeq,
      actionSeq: this.actionSeq,
      turn: this.turn,
      winner: this.winner,
      resignedSides: [...this.resignedSides],
      lastEvent: this.lastEvent,
      turnBannerText,
      turnBannerSub,
      seed: this.seed,
    };
  }

  getPublicStateFor(viewerSide) {
    const state = this.getState();
    if (viewerSide !== null && viewerSide !== undefined && this.winner === null) {
      state.hands = state.hands.map((h, idx) => (
        idx === viewerSide ? h : h.map(() => ({ hidden: true }))
      ));
      if (
        state.lastDraw
        && !state.lastDraw.paired
        && state.lastDraw.drawer !== viewerSide
        && state.lastDraw.target !== viewerSide
      ) {
        state.lastDraw = {
          ...state.lastDraw,
          drawnCard: { hidden: true },
        };
      }
    }
    return state;
  }

  serialize() {
    return {
      playerCount: this.playerCount,
      seed: this.seed,
      hands: this.hands.map((h) => cloneCards(h)),
      initialDiscards: [...this.initialDiscards],
      escapedOrder: [...this.escapedOrder],
      loser: this.loser,
      lastDraw: this.lastDraw
        ? {
          drawer: this.lastDraw.drawer,
          target: this.lastDraw.target,
          cardIndex: this.lastDraw.cardIndex ?? 0,
          paired: this.lastDraw.paired,
          pairCards: cloneCards(this.lastDraw.pairCards),
          drawnCard: cloneCard(this.lastDraw.drawnCard),
        }
        : null,
      discardedPairCount: this.discardedPairCount,
      shuffleSeq: this.shuffleSeq,
      actionSeq: this.actionSeq,
      turn: this.turn,
      winner: this.winner,
      resignedSides: [...this.resignedSides],
      lastEvent: this.lastEvent,
    };
  }

  deserialize(data) {
    const reqPlayers = Number(data.playerCount);
    this.playerCount = OM_VALID_PLAYER_COUNTS.includes(reqPlayers) ? reqPlayers : 2;
    this.sideLabels = Array.from({ length: this.playerCount }, (_, i) => `玩家 ${i + 1}`);
    this.seed = data.seed ?? 1;
    this.hands = Array.from({ length: this.playerCount }, (_, i) => cloneCards(data.hands?.[i] || []));
    this.initialDiscards = Array.isArray(data.initialDiscards)
      ? [...data.initialDiscards]
      : Array(this.playerCount).fill(0);
    this.escapedOrder = Array.isArray(data.escapedOrder) ? [...data.escapedOrder] : [];
    this.loser = data.loser ?? null;
    this.lastDraw = data.lastDraw
      ? {
        drawer: data.lastDraw.drawer,
        target: data.lastDraw.target,
        cardIndex: data.lastDraw.cardIndex ?? 0,
        paired: Boolean(data.lastDraw.paired),
        pairCards: cloneCards(data.lastDraw.pairCards),
        drawnCard: cloneCard(data.lastDraw.drawnCard),
      }
      : null;
    this.discardedPairCount = data.discardedPairCount ?? 0;
    this.shuffleSeq = data.shuffleSeq ?? 0;
    this.actionSeq = data.actionSeq ?? 0;
    this.turn = data.turn ?? 0;
    this.winner = data.winner ?? null;
    this.resignedSides = Array.isArray(data.resignedSides) ? [...data.resignedSides] : [];
    this.lastEvent = data.lastEvent ?? '';
  }
}
