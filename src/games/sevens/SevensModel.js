import { BaseGameModel } from '../../core/BaseGameModel.js';
import { shuffleWithSeed } from '../../core/prng.js';
import { createStandardDeck, formatCardLabel } from '../shared/playingCards.js';

export const SEVENS_VALID_PLAYER_COUNTS = Object.freeze([2, 3, 4]);
export const SEVENS_SUITS = Object.freeze(['spades', 'hearts', 'diamonds', 'clubs']);

const SUIT_SORT_ORDER = Object.freeze({
  spades: 0,
  hearts: 1,
  diamonds: 2,
  clubs: 3,
});

function sortSevensHand(hand) {
  return [...hand].sort((a, b) => {
    const suitDiff = (SUIT_SORT_ORDER[a.suit] ?? 9) - (SUIT_SORT_ORDER[b.suit] ?? 9);
    if (suitDiff !== 0) return suitDiff;
    return a.rank - b.rank;
  });
}

function cloneCards(cards) {
  return (cards || []).map((c) => ({ ...c }));
}

function cloneLanes(lanes) {
  const out = {};
  for (const suit of SEVENS_SUITS) {
    const lane = lanes?.[suit];
    out[suit] = lane ? { low: lane.low, high: lane.high } : null;
  }
  return out;
}

export function isCardPlayableOnLanes(card, lanes, isFirstMove = false) {
  if (!card || card.hidden) return false;
  if (isFirstMove) {
    return card.id === 'spades-7';
  }
  const lane = lanes?.[card.suit];
  if (!lane) {
    return card.rank === 7;
  }
  return card.rank === lane.low - 1 || card.rank === lane.high + 1;
}

export function getPlayableCards(hand, lanes, isFirstMove = false) {
  return (hand || []).filter((card) => isCardPlayableOnLanes(card, lanes, isFirstMove));
}

export class SevensModel extends BaseGameModel {
  constructor(options = {}) {
    super('sevens');
    this.playerCount = 2;
    this.reset(options);
  }

  reset(options = {}) {
    this.seed = options.seed ?? Math.floor(Math.random() * 2147483647);
    const reqPlayers = Number(options.playerCount);
    this.playerCount = SEVENS_VALID_PLAYER_COUNTS.includes(reqPlayers)
      ? reqPlayers
      : (this.playerCount || 2);

    const deck = shuffleWithSeed(createStandardDeck(), this.seed);
    const hands = Array.from({ length: this.playerCount }, () => []);
    for (let i = 0; i < deck.length; i += 1) {
      hands[i % this.playerCount].push(deck[i]);
    }
    this.hands = hands.map(sortSevensHand);

    let starter = 0;
    for (let s = 0; s < this.playerCount; s += 1) {
      if (this.hands[s].some((c) => c.id === 'spades-7')) {
        starter = s;
        break;
      }
    }

    this.lanes = { spades: null, hearts: null, diamonds: null, clubs: null };
    this.covered = Array.from({ length: this.playerCount }, () => []);
    this.penalties = Array(this.playerCount).fill(0);
    this.isFirstMove = true;
    this.lastPlayed = null;
    this.actionSeq = 0;
    this.turn = starter;
    this.winner = null;
    this.resignedSides = [];
    this.lastEvent = `發牌完成！由持有黑桃 7 的玩家 ${starter + 1} 先手開局。`;
  }

  _activeSides() {
    const active = [];
    for (let s = 0; s < this.playerCount; s += 1) {
      if (!this.resignedSides.includes(s)) active.push(s);
    }
    return active;
  }

  _resolveWinnerByPenalties() {
    const active = this._activeSides();
    if (active.length === 0) {
      this.winner = 'draw';
      return;
    }
    if (active.length === 1) {
      this.winner = active[0];
      return;
    }

    const ranked = [...active].sort((a, b) => {
      if (this.penalties[a] !== this.penalties[b]) {
        return this.penalties[a] - this.penalties[b];
      }
      return this.covered[a].length - this.covered[b].length;
    });

    const best = ranked[0];
    const second = ranked[1];
    const isTie = this.penalties[best] === this.penalties[second]
      && this.covered[best].length === this.covered[second].length;

    const summary = active
      .map((s) => `玩家 ${s + 1} 扣 ${this.penalties[s]} 點（蓋 ${this.covered[s].length} 張）`)
      .join('、');

    if (isTie) {
      this.winner = 'draw';
      this.lastEvent = `牌局結束，平手！${summary}。`;
    } else {
      this.winner = best;
      this.lastEvent = `🏆 牌局結束！玩家 ${best + 1} 以最低扣分 ${this.penalties[best]} 點獲勝！（${summary}）`;
    }
  }

  _checkEndOrAdvanceTurn(fromSide) {
    const active = this._activeSides();
    const allEmpty = active.every((s) => this.hands[s].length === 0);
    if (allEmpty) {
      this._resolveWinnerByPenalties();
      return;
    }

    for (let i = 1; i <= this.playerCount; i += 1) {
      const cand = (fromSide + i) % this.playerCount;
      if (!this.resignedSides.includes(cand) && this.hands[cand].length > 0) {
        this.turn = cand;
        return;
      }
    }
  }

  canSideAct(side, _action = null) {
    if (this.winner !== null) return false;
    if (side === null || side === undefined) return true;
    if (this.resignedSides.includes(side)) return false;
    return this.turn === side;
  }

  applyAction(action) {
    if (this.winner !== null) {
      return { ok: false, error: '對局已結束' };
    }
    if (!action || typeof action !== 'object') {
      return { ok: false, error: '無效操作' };
    }

    const actor = action.side !== undefined && action.side !== null ? Number(action.side) : this.turn;
    if (!Number.isInteger(actor) || actor < 0 || actor >= this.playerCount) {
      return { ok: false, error: '無效的玩家座位' };
    }
    if (this.resignedSides.includes(actor) || actor !== this.turn) {
      return { ok: false, error: '還沒輪到你出牌' };
    }

    const hand = this.hands[actor];
    const cardIdx = hand.findIndex((c) => c.id === action.cardId);
    if (cardIdx === -1) {
      return { ok: false, error: '手牌中找不到這張牌' };
    }
    const card = hand[cardIdx];

    if (action.type === 'play') {
      if (!isCardPlayableOnLanes(card, this.lanes, this.isFirstMove)) {
        return {
          ok: false,
          error: this.isFirstMove ? '首手必須打出黑桃 7' : '此牌目前無法接龍打出',
        };
      }

      hand.splice(cardIdx, 1);
      if (!this.lanes[card.suit]) {
        this.lanes[card.suit] = { low: 7, high: 7 };
      } else if (card.rank === this.lanes[card.suit].low - 1) {
        this.lanes[card.suit].low = card.rank;
      } else {
        this.lanes[card.suit].high = card.rank;
      }

      this.isFirstMove = false;
      this.actionSeq += 1;
      this.lastPlayed = { side: actor, card: { ...card }, action: 'play' };
      this.lastEvent = `玩家 ${actor + 1} 打出「${formatCardLabel(card)}」。`;
      this._checkEndOrAdvanceTurn(actor);
      return { ok: true };
    }

    if (action.type === 'cover') {
      const playable = getPlayableCards(hand, this.lanes, this.isFirstMove);
      if (playable.length > 0) {
        return { ok: false, error: '目前有牌可出，不可蓋牌' };
      }

      hand.splice(cardIdx, 1);
      this.covered[actor].push({ ...card });
      this.penalties[actor] += card.rank;
      this.actionSeq += 1;
      this.lastPlayed = { side: actor, card: null, action: 'cover' };
      this.lastEvent = `玩家 ${actor + 1} 無牌可出，蓋了一張牌。`;
      this._checkEndOrAdvanceTurn(actor);
      return { ok: true };
    }

    return { ok: false, error: '無效操作' };
  }

  resign(side) {
    if (this.winner !== null) {
      return { ok: false, error: '對局已結束' };
    }
    const target = Number(side);
    if (!Number.isInteger(target) || target < 0 || target >= this.playerCount) {
      return { ok: false, error: '無效的玩家座位' };
    }
    if (this.resignedSides.includes(target)) {
      return { ok: false, error: '該玩家已退出本局' };
    }

    this.resignedSides.push(target);

    if (this.isFirstMove && this.hands[target].some((c) => c.id === 'spades-7')) {
      this.isFirstMove = false;
    }

    const active = this._activeSides();
    if (active.length === 1) {
      this.winner = active[0];
      this.lastEvent = `玩家 ${target + 1} 認輸退出，玩家 ${this.winner + 1} 獲勝！`;
      return { ok: true };
    }

    if (active.every((s) => this.hands[s].length === 0)) {
      this._resolveWinnerByPenalties();
      return { ok: true };
    }

    if (this.turn === target) {
      this._checkEndOrAdvanceTurn(target);
    }
    this.lastEvent = `玩家 ${target + 1} 已退出本局，輪到玩家 ${this.turn + 1}。`;
    return { ok: true };
  }

  getState() {
    const sideLabels = Array.from({ length: this.playerCount }, (_, i) => `${i + 1} 號位`);
    let turnBannerText = null;
    let turnBannerSub = null;
    if (this.winner === null) {
      if (this.isFirstMove) {
        turnBannerText = `玩家 ${this.turn + 1} 請打出黑桃 7 開局`;
        turnBannerSub = '首手必須打出黑桃 7，之後四花色由 7 向兩端接龍';
      } else {
        turnBannerText = `輪到玩家 ${this.turn + 1} 出牌`;
        turnBannerSub = '可接龍開 7 或延展兩端；無牌可出時須蓋牌計扣分';
      }
    }

    return {
      playerCount: this.playerCount,
      sideLabels,
      hands: this.hands.map(cloneCards),
      handCounts: this.hands.map((h) => h.length),
      lanes: cloneLanes(this.lanes),
      covered: this.covered.map(cloneCards),
      coveredCounts: this.covered.map((c) => c.length),
      penalties: [...this.penalties],
      isFirstMove: this.isFirstMove,
      lastPlayed: this.lastPlayed
        ? {
          side: this.lastPlayed.side,
          card: this.lastPlayed.card ? { ...this.lastPlayed.card } : null,
          action: this.lastPlayed.action,
        }
        : null,
      turn: this.turn,
      winner: this.winner,
      resignedSides: [...this.resignedSides],
      actionSeq: this.actionSeq,
      lastEvent: this.lastEvent,
      turnBannerText,
      turnBannerSub,
      seed: this.seed,
    };
  }

  getPublicStateFor(viewerSide) {
    const state = this.getState();
    if (viewerSide === null || viewerSide === undefined || this.winner !== null) {
      return state;
    }
    state.hands = state.hands.map((hand, idx) =>
      idx === viewerSide ? hand : hand.map(() => ({ hidden: true })),
    );
    state.covered = state.covered.map((cov, idx) =>
      idx === viewerSide ? cov : cov.map(() => ({ hidden: true })),
    );
    state.penalties = state.penalties.map((pen, idx) => (idx === viewerSide ? pen : null));
    return state;
  }

  serialize() {
    return {
      playerCount: this.playerCount,
      hands: this.hands.map(cloneCards),
      lanes: cloneLanes(this.lanes),
      covered: this.covered.map(cloneCards),
      penalties: [...this.penalties],
      isFirstMove: this.isFirstMove,
      lastPlayed: this.lastPlayed
        ? {
          side: this.lastPlayed.side,
          card: this.lastPlayed.card ? { ...this.lastPlayed.card } : null,
          action: this.lastPlayed.action,
        }
        : null,
      turn: this.turn,
      winner: this.winner,
      resignedSides: [...this.resignedSides],
      actionSeq: this.actionSeq,
      lastEvent: this.lastEvent,
      seed: this.seed,
    };
  }

  deserialize(data) {
    this.playerCount = data.playerCount ?? 2;
    this.hands = (data.hands || Array.from({ length: this.playerCount }, () => [])).map(cloneCards);
    this.lanes = cloneLanes(data.lanes);
    this.covered = (data.covered || Array.from({ length: this.playerCount }, () => [])).map(cloneCards);
    this.penalties = [...(data.penalties || Array(this.playerCount).fill(0))];
    this.isFirstMove = Boolean(data.isFirstMove);
    this.lastPlayed = data.lastPlayed
      ? {
        side: data.lastPlayed.side,
        card: data.lastPlayed.card ? { ...data.lastPlayed.card } : null,
        action: data.lastPlayed.action,
      }
      : null;
    this.turn = data.turn ?? 0;
    this.winner = data.winner ?? null;
    this.resignedSides = [...(data.resignedSides || [])];
    this.actionSeq = data.actionSeq ?? 0;
    this.lastEvent = data.lastEvent || '';
    this.seed = data.seed ?? 1;
  }
}
