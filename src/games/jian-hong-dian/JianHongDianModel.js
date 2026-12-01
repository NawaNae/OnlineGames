import { BaseGameModel } from '../../core/BaseGameModel.js';
import { shuffleWithSeed } from '../../core/prng.js';
import {
  createStandardDeck,
  isRedCard,
  formatCardShort,
} from '../shared/playingCards.js';

export const JHD_VALID_PLAYER_COUNTS = Object.freeze([2, 3, 4]);

export function canCardsMatch(a, b) {
  if (!a || !b) return false;
  if (a.rank >= 10 || b.rank >= 10) {
    return a.rank === b.rank;
  }
  return a.rank + b.rank === 10;
}

export function getCardRedPoints(card) {
  if (!card || !isRedCard(card)) return 0;
  if (card.rank === 1) return 20;
  if (card.rank >= 2 && card.rank <= 8) return card.rank;
  if (card.rank >= 9 && card.rank <= 13) return 10;
  return 0;
}

export function calculateRedScore(cards) {
  if (!Array.isArray(cards)) return 0;
  return cards.reduce((sum, c) => sum + getCardRedPoints(c), 0);
}

function cloneCards(cards) {
  return (cards || []).map((c) => ({ ...c }));
}

function formatGain(cards) {
  const pts = calculateRedScore(cards);
  return pts > 0 ? `（+${pts} 分！）` : '';
}

export class JianHongDianModel extends BaseGameModel {
  constructor(options = {}) {
    super('jian-hong-dian');
    this.playerCount = 2;
    this.reset(options);
  }

  reset(options = {}) {
    this.seed = options.seed ?? Math.floor(Math.random() * 2147483647);
    const reqPlayers = Number(options.playerCount);
    this.playerCount = JHD_VALID_PLAYER_COUNTS.includes(reqPlayers)
      ? reqPlayers
      : (this.playerCount || 2);

    const deck = shuffleWithSeed(createStandardDeck(), this.seed);
    const handSize = 24 / this.playerCount; // 2P->12, 3P->8, 4P->6

    this.hands = Array.from({ length: this.playerCount }, () => []);
    for (let r = 0; r < handSize; r += 1) {
      for (let p = 0; p < this.playerCount; p += 1) {
        this.hands[p].push(deck.shift());
      }
    }

    this.field = deck.splice(0, 4);
    this.deck = deck; // Remaining 24 cards
    this.captured = Array.from({ length: this.playerCount }, () => []);
    this.scores = Array(this.playerCount).fill(0);
    this.turn = 0;
    this.phase = 'play_hand';
    this.pendingCard = null;
    this.matchCandidates = [];
    this.lastFlipped = null;
    this.winner = null;
    this.resignedSides = [];
    this.actionSeq = 0;
    this.lastMoves = [];
    this.lastEvent = '新局開始！由玩家 1 先出牌配對撿紅點（A+9、2+8、3+7、4+6、5+5、10/J/Q/K 同點配對）。';
  }

  _activeSides() {
    const active = [];
    for (let s = 0; s < this.playerCount; s += 1) {
      if (!this.resignedSides.includes(s)) active.push(s);
    }
    return active;
  }

  canSideAct(side, _action = null) {
    if (this.winner !== null) return false;
    if (side === null || side === undefined) return true;
    if (this.resignedSides.includes(side)) return false;
    return this.turn === side;
  }

  _capturePair(side, playedCard, fieldCard) {
    const idx = this.field.findIndex((c) => c.id === fieldCard.id);
    if (idx !== -1) this.field.splice(idx, 1);
    this.captured[side].push(playedCard, fieldCard);
    this.scores[side] = calculateRedScore(this.captured[side]);
  }

  _flipFromDeck(side, handNote = '') {
    if (this.deck.length === 0) {
      if (handNote) this.lastEvent = handNote;
      this._advanceTurn();
      return;
    }

    const flipped = this.deck.shift();
    this.lastFlipped = flipped;
    const matches = this.field.filter((c) => canCardsMatch(flipped, c));
    const prefix = handNote ? `${handNote}｜` : '';

    if (matches.length === 0) {
      this.field.push(flipped);
      this.lastMoves.push({ kind: 'deck_to_field', side, card: { ...flipped } });
      this.lastEvent = `${prefix}翻牌 ${formatCardShort(flipped)} 無配對，放置桌面。`;
      this._advanceTurn();
      return;
    }

    if (matches.length === 1) {
      const target = matches[0];
      this._capturePair(side, flipped, target);
      this.lastMoves.push({
        kind: 'deck_capture',
        side,
        card: { ...flipped },
        targetCard: { ...target },
      });
      this.lastEvent = `${prefix}翻牌 ${formatCardShort(flipped)} 配對吃進 ${formatCardShort(target)}${formatGain([flipped, target])}`;
      this._advanceTurn();
      return;
    }

    // 2+ matches: let player pick
    this.phase = 'choose_deck_match';
    this.pendingCard = flipped;
    this.matchCandidates = matches.map((c) => c.id);
    this.lastMoves.push({ kind: 'deck_pending', side, card: { ...flipped } });
    this.lastEvent = `${prefix}翻牌 ${formatCardShort(flipped)} 可配對桌面 ${matches.length} 張牌，請選擇吃進哪一張！`;
  }

  _advanceTurn() {
    const active = this._activeSides();
    if (active.length <= 1) {
      this.winner = active.length === 1 ? active[0] : 'draw';
      this.phase = 'game_over';
      return;
    }

    const allEmpty = active.every((s) => this.hands[s].length === 0);
    if (allEmpty) {
      this.scores = this.captured.map((cards) => calculateRedScore(cards));
      let bestScore = -1;
      let leaders = [];
      for (const s of active) {
        if (this.scores[s] > bestScore) {
          bestScore = this.scores[s];
          leaders = [s];
        } else if (this.scores[s] === bestScore) {
          leaders.push(s);
        }
      }
      this.winner = leaders.length === 1 ? leaders[0] : 'draw';
      this.phase = 'game_over';
      const summary = active.map((s) => `玩家 ${s + 1}：${this.scores[s]} 分`).join('、');
      this.lastEvent = this.winner === 'draw'
        ? `全員出牌完畢，紅點平手（${summary}）！`
        : `全員出牌完畢！玩家 ${this.winner + 1} 以 ${bestScore} 分獲勝（${summary}）！`;
      return;
    }

    for (let step = 1; step <= this.playerCount; step += 1) {
      const next = (this.turn + step) % this.playerCount;
      if (!this.resignedSides.includes(next) && this.hands[next].length > 0) {
        this.turn = next;
        this.phase = 'play_hand';
        return;
      }
    }
  }

  applyAction(action) {
    if (this.winner !== null) return { ok: false, error: '對局已結束' };
    const side = action?.side ?? this.turn;
    if (side !== this.turn) return { ok: false, error: '尚未輪到你行動' };
    if (this.resignedSides.includes(side)) return { ok: false, error: '該玩家已認輸' };

    if (action?.type === 'playCard') {
      if (this.phase !== 'play_hand') {
        return { ok: false, error: '請先完成桌面配對選擇' };
      }
      const handIdx = this.hands[side].findIndex((c) => c.id === action.cardId);
      if (handIdx === -1) return { ok: false, error: '手牌中找不到這張牌' };

      const [played] = this.hands[side].splice(handIdx, 1);
      this.lastFlipped = null;
      this.actionSeq += 1;
      this.lastMoves = [];
      const matches = this.field.filter((c) => canCardsMatch(played, c));

      if (matches.length === 0) {
        this.field.push(played);
        this.lastMoves.push({ kind: 'hand_to_field', side, card: { ...played } });
        this._flipFromDeck(side, `玩家 ${side + 1} 打出 ${formatCardShort(played)} 置於桌面`);
        return { ok: true };
      }

      if (matches.length === 1) {
        const target = matches[0];
        this._capturePair(side, played, target);
        this.lastMoves.push({
          kind: 'hand_capture',
          side,
          card: { ...played },
          targetCard: { ...target },
        });
        this._flipFromDeck(
          side,
          `玩家 ${side + 1} 打出 ${formatCardShort(played)} 吃進 ${formatCardShort(target)}${formatGain([played, target])}`,
        );
        return { ok: true };
      }

      this.phase = 'choose_hand_match';
      this.pendingCard = played;
      this.matchCandidates = matches.map((c) => c.id);
      this.lastMoves.push({ kind: 'hand_pending', side, card: { ...played } });
      this.lastEvent = `玩家 ${side + 1} 打出 ${formatCardShort(played)}，桌面有 ${matches.length} 張可配對，請選擇要吃進的牌！`;
      return { ok: true };
    }

    if (action?.type === 'chooseMatch') {
      if (this.phase !== 'choose_hand_match' && this.phase !== 'choose_deck_match') {
        return { ok: false, error: '目前不在選擇配對階段' };
      }
      if (!this.matchCandidates.includes(action.fieldCardId)) {
        return { ok: false, error: '所選桌面牌無法與當前牌配對' };
      }
      const target = this.field.find((c) => c.id === action.fieldCardId);
      if (!target) return { ok: false, error: '桌面找不到指定的牌' };

      const wasHandPhase = this.phase === 'choose_hand_match';
      const pending = this.pendingCard;
      this.actionSeq += 1;
      this.lastMoves = [{
        kind: wasHandPhase ? 'hand_capture' : 'deck_capture',
        side,
        card: { ...pending },
        targetCard: { ...target },
      }];
      this._capturePair(side, pending, target);
      this.pendingCard = null;
      this.matchCandidates = [];

      const gainNote = `玩家 ${side + 1} 以 ${formatCardShort(pending)} 吃進 ${formatCardShort(target)}${formatGain([pending, target])}`;
      if (wasHandPhase) {
        this._flipFromDeck(side, gainNote);
      } else {
        this.lastEvent = gainNote;
        this._advanceTurn();
      }
      return { ok: true };
    }

    return { ok: false, error: '無效操作' };
  }

  resign(side) {
    if (this.winner !== null) return { ok: false, error: '對局已結束' };
    if (!Number.isInteger(side) || side < 0 || side >= this.playerCount) {
      return { ok: false, error: '無效的玩家座位' };
    }
    if (this.resignedSides.includes(side)) return { ok: false, error: '該玩家已認輸' };

    this.resignedSides.push(side);
    const active = this._activeSides();

    if (active.length <= 1) {
      this.winner = active.length === 1 ? active[0] : 'draw';
      this.phase = 'game_over';
      this.pendingCard = null;
      this.matchCandidates = [];
      this.lastEvent = this.winner === 'draw'
        ? `玩家 ${side + 1} 認輸，對局結束。`
        : `玩家 ${side + 1} 認輸，玩家 ${this.winner + 1} 獲勝！`;
      return { ok: true };
    }

    if (this.turn === side) {
      if (this.pendingCard) {
        this.field.push(this.pendingCard);
        this.pendingCard = null;
        this.matchCandidates = [];
      }
      this._advanceTurn();
      if (this.winner === null) {
        this.lastEvent = `玩家 ${side + 1} 已認輸退出，輪到玩家 ${this.turn + 1}。`;
      }
    } else {
      const allEmpty = active.every((s) => this.hands[s].length === 0);
      if (allEmpty) {
        this._advanceTurn();
      } else {
        this.lastEvent = `玩家 ${side + 1} 已認輸退出，對局繼續。`;
      }
    }
    return { ok: true };
  }

  getState() {
    const sideLabels = Array.from({ length: this.playerCount }, (_, i) => (i === 0 ? '先手' : `${i + 1} 號位`));
    let turnBannerText = null;
    let turnBannerSub = null;
    if (this.winner === null) {
      if (this.phase === 'choose_hand_match') {
        turnBannerText = `玩家 ${this.turn + 1} 請選擇要配對吃進的桌面牌`;
        turnBannerSub = `打出 ${formatCardShort(this.pendingCard)}，桌面有多張牌可配對（優先吃紅牌得分！）`;
      } else if (this.phase === 'choose_deck_match') {
        turnBannerText = `玩家 ${this.turn + 1} 翻出配對牌！請選擇桌面牌`;
        turnBannerSub = `翻牌 ${formatCardShort(this.pendingCard)} 可配對多張桌面牌`;
      } else {
        turnBannerText = `輪到玩家 ${this.turn + 1} 出牌撿紅點`;
        turnBannerSub = '1–9 相加湊 10 配對｜10/J/Q/K 同點配對｜吃進紅牌計分';
      }
    }

    return {
      playerCount: this.playerCount,
      sideLabels,
      hands: this.hands.map(cloneCards),
      handCounts: this.hands.map((h) => h.length),
      field: cloneCards(this.field),
      deckCount: this.deck.length,
      captured: this.captured.map(cloneCards),
      scores: [...this.scores],
      phase: this.phase,
      pendingCard: this.pendingCard ? { ...this.pendingCard } : null,
      matchCandidates: [...this.matchCandidates],
      lastFlipped: this.lastFlipped ? { ...this.lastFlipped } : null,
      turn: this.turn,
      winner: this.winner,
      resignedSides: [...this.resignedSides],
      actionSeq: this.actionSeq,
      lastMoves: this.lastMoves.map((m) => ({
        ...m,
        card: m.card ? { ...m.card } : null,
        targetCard: m.targetCard ? { ...m.targetCard } : null,
      })),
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
    state.hands = state.hands.map((hand, idx) => (
      idx === viewerSide ? hand : hand.map(() => ({ hidden: true }))
    ));
    return state;
  }

  serialize() {
    return {
      playerCount: this.playerCount,
      hands: this.hands.map(cloneCards),
      field: cloneCards(this.field),
      deck: cloneCards(this.deck),
      captured: this.captured.map(cloneCards),
      scores: [...this.scores],
      turn: this.turn,
      phase: this.phase,
      pendingCard: this.pendingCard ? { ...this.pendingCard } : null,
      matchCandidates: [...this.matchCandidates],
      lastFlipped: this.lastFlipped ? { ...this.lastFlipped } : null,
      winner: this.winner,
      resignedSides: [...this.resignedSides],
      actionSeq: this.actionSeq,
      lastMoves: this.lastMoves.map((m) => ({
        ...m,
        card: m.card ? { ...m.card } : null,
        targetCard: m.targetCard ? { ...m.targetCard } : null,
      })),
      lastEvent: this.lastEvent,
      seed: this.seed,
    };
  }

  deserialize(data) {
    this.playerCount = data.playerCount ?? 2;
    this.hands = (data.hands || []).map(cloneCards);
    this.field = cloneCards(data.field || []);
    this.deck = cloneCards(data.deck || []);
    this.captured = (data.captured || Array.from({ length: this.playerCount }, () => [])).map(cloneCards);
    this.scores = Array.isArray(data.scores)
      ? [...data.scores]
      : this.captured.map((cards) => calculateRedScore(cards));
    this.turn = data.turn ?? 0;
    this.phase = data.phase || 'play_hand';
    this.pendingCard = data.pendingCard ? { ...data.pendingCard } : null;
    this.matchCandidates = [...(data.matchCandidates || [])];
    this.lastFlipped = data.lastFlipped ? { ...data.lastFlipped } : null;
    this.winner = data.winner ?? null;
    this.resignedSides = [...(data.resignedSides || [])];
    this.actionSeq = data.actionSeq ?? 0;
    this.lastMoves = Array.isArray(data.lastMoves)
      ? data.lastMoves.map((m) => ({
          ...m,
          card: m.card ? { ...m.card } : null,
          targetCard: m.targetCard ? { ...m.targetCard } : null,
        }))
      : [];
    this.lastEvent = data.lastEvent || '';
    this.seed = data.seed ?? 1;
  }
}
