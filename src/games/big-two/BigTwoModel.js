import { BaseGameModel } from '../../core/BaseGameModel.js';
import { shuffleWithSeed } from '../../core/prng.js';
import { SUIT_META, createStandardDeck, formatCardShort } from '../shared/playingCards.js';

export const BIG_TWO_VALID_PLAYER_COUNTS = Object.freeze([2, 3, 4]);

export function getBigTwoRankStrength(rank) {
  const r = Number(rank);
  if (r === 2) return 12;
  if (r === 1) return 11;
  if (r >= 3 && r <= 13) return r - 3;
  return -1;
}

export function getBigTwoCardStrength(card) {
  if (!card || card.hidden) return -1;
  const r = getBigTwoRankStrength(card.rank);
  const s = SUIT_META[card.suit]?.order;
  if (r < 0 || s === undefined || s > 3) return -1;
  return r * 4 + s;
}

function getStraightInfo(sortedRanks) {
  const key = sortedRanks.join(',');
  if (key === '1,2,3,4,5') return { rankOrder: 5, keyRank: 5, sequence: [1, 2, 3, 4, 5] };
  if (key === '2,3,4,5,6') return { rankOrder: 15, keyRank: 2, sequence: [2, 3, 4, 5, 6] };
  if (key === '1,10,11,12,13') return { rankOrder: 14, keyRank: 1, sequence: [10, 11, 12, 13, 1] };
  if (sortedRanks[0] >= 3 && sortedRanks[4] === sortedRanks[0] + 4) {
    const high = sortedRanks[4];
    return { rankOrder: high, keyRank: high, sequence: sortedRanks };
  }
  return null;
}

export function evaluateBigTwoHand(cards) {
  if (!Array.isArray(cards) || cards.length === 0) return null;
  for (const card of cards) {
    if (getBigTwoCardStrength(card) < 0) return null;
  }

  if (cards.length === 1) {
    return {
      type: 'single',
      label: '單張',
      key: getBigTwoCardStrength(cards[0]),
      monsterTier: 0,
    };
  }

  if (cards.length === 2) {
    if (cards[0].rank !== cards[1].rank) return null;
    return {
      type: 'pair',
      label: '對子',
      key: Math.max(getBigTwoCardStrength(cards[0]), getBigTwoCardStrength(cards[1])),
      monsterTier: 0,
    };
  }

  if (cards.length === 5) {
    const byRank = new Map();
    for (const card of cards) {
      if (!byRank.has(card.rank)) byRank.set(card.rank, []);
      byRank.get(card.rank).push(card);
    }

    const groups = [...byRank.entries()].sort((a, b) => b[1].length - a[1].length);

    if (groups[0][1].length === 4) {
      return {
        type: 'four_of_a_kind',
        label: '鐵支',
        key: getBigTwoRankStrength(groups[0][0]),
        monsterTier: 1,
      };
    }

    if (groups[0][1].length === 3 && groups[1]?.[1].length === 2) {
      return {
        type: 'full_house',
        label: '葫蘆',
        key: getBigTwoRankStrength(groups[0][0]),
        monsterTier: 0,
      };
    }

    if (groups.length === 5) {
      const sortedRanks = [...byRank.keys()].sort((a, b) => a - b);
      const straight = getStraightInfo(sortedRanks);
      if (!straight) return null;

      const keyCard = byRank.get(straight.keyRank)[0];
      const suitOrder = SUIT_META[keyCard.suit].order;
      const key = straight.rankOrder * 4 + suitOrder;
      const isFlush = cards.every((card) => card.suit === cards[0].suit);

      if (isFlush) {
        return {
          type: 'straight_flush',
          label: '同花順',
          key,
          monsterTier: 2,
        };
      }
      return {
        type: 'straight',
        label: '順子',
        key,
        monsterTier: 0,
      };
    }
  }

  return null;
}

function getMonsterTier(combo) {
  if (!combo) return 0;
  if (typeof combo.monsterTier === 'number') return combo.monsterTier;
  if (combo.type === 'straight_flush') return 2;
  if (combo.type === 'four_of_a_kind') return 1;
  return 0;
}

export function canBeatBigTwo(candidate, current) {
  if (!candidate) return false;
  if (!current) return true;
  const candTier = getMonsterTier(candidate);
  const currTier = getMonsterTier(current);
  if (candTier !== currTier) return candTier > currTier;
  return candidate.type === current.type && candidate.key > current.key;
}

function sortComboCardsForDisplay(cards, combo) {
  const cloned = cards.map((c) => ({ ...c }));
  if (!combo) return cloned.sort((a, b) => getBigTwoCardStrength(a) - getBigTwoCardStrength(b));

  if (combo.type === 'straight' || combo.type === 'straight_flush') {
    const sortedRanks = cloned.map((c) => c.rank).sort((a, b) => a - b);
    const info = getStraightInfo(sortedRanks);
    if (info) {
      const orderMap = new Map(info.sequence.map((r, idx) => [r, idx]));
      return cloned.sort((a, b) => (orderMap.get(a.rank) ?? 0) - (orderMap.get(b.rank) ?? 0));
    }
  }

  if (combo.type === 'full_house' || combo.type === 'four_of_a_kind') {
    const counts = new Map();
    for (const card of cloned) counts.set(card.rank, (counts.get(card.rank) || 0) + 1);
    return cloned.sort((a, b) => {
      const diff = (counts.get(b.rank) || 0) - (counts.get(a.rank) || 0);
      return diff !== 0 ? diff : getBigTwoCardStrength(a) - getBigTwoCardStrength(b);
    });
  }

  return cloned.sort((a, b) => getBigTwoCardStrength(a) - getBigTwoCardStrength(b));
}

function cloneCards(cards) {
  return cards.map((c) => ({ ...c }));
}

export class BigTwoModel extends BaseGameModel {
  constructor(options = {}) {
    super('big-two');
    this.playerCount = 2;
    this.reset(options);
  }

  reset(options = {}) {
    this.seed = options.seed ?? Math.floor(Math.random() * 2147483647);
    const reqPlayers = Number(options.playerCount);
    this.playerCount = BIG_TWO_VALID_PLAYER_COUNTS.includes(reqPlayers)
      ? reqPlayers
      : (this.playerCount || 2);

    const deck = shuffleWithSeed(createStandardDeck(), this.seed);
    this.hands = Array.from({ length: this.playerCount }, () => []);
    for (let i = 0; i < 13; i += 1) {
      for (let p = 0; p < this.playerCount; p += 1) {
        this.hands[p].push(deck.pop());
      }
    }

    for (let p = 0; p < this.playerCount; p += 1) {
      this.hands[p].sort((a, b) => getBigTwoCardStrength(a) - getBigTwoCardStrength(b));
    }

    let starterSide = 0;
    let starterCard = this.hands[0][0];
    let minStrength = getBigTwoCardStrength(starterCard);
    for (let p = 0; p < this.playerCount; p += 1) {
      const smallest = this.hands[p][0];
      const str = getBigTwoCardStrength(smallest);
      if (str < minStrength) {
        minStrength = str;
        starterSide = p;
        starterCard = smallest;
      }
    }

    this.starterCardId = starterCard.id;
    this.mustIncludeStarter = true;
    this.turn = starterSide;
    this.tablePlay = null;
    this.passedSides = [];
    this.winner = null;
    this.resignedSides = [];
    this.actionSeq = 0;
    this.lastMove = null;
    this.lastEvent = `發牌完成！持有 ${formatCardShort(starterCard)} 的玩家 ${starterSide + 1} 先出（首手必須包含 ${formatCardShort(starterCard)}）`;
  }

  _getActiveSides() {
    const active = [];
    for (let s = 0; s < this.playerCount; s += 1) {
      if (!this.resignedSides.includes(s)) active.push(s);
    }
    return active;
  }

  _nextActiveSide(fromSide, excludeSides = []) {
    for (let i = 1; i <= this.playerCount; i += 1) {
      const cand = (fromSide + i) % this.playerCount;
      if (!this.resignedSides.includes(cand) && !excludeSides.includes(cand)) {
        return cand;
      }
    }
    return null;
  }

  _findCardById(cardId) {
    for (const hand of this.hands) {
      const found = hand.find((c) => c.id === cardId);
      if (found) return found;
    }
    return null;
  }

  canSideAct(side, _action = null) {
    if (this.winner !== null) return false;
    if (side === null || side === undefined) return true;
    if (side < 0 || side >= this.playerCount) return false;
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

    const side = action.side !== undefined && action.side !== null ? Number(action.side) : this.turn;
    if (!Number.isInteger(side) || side < 0 || side >= this.playerCount) {
      return { ok: false, error: '無效的玩家座位' };
    }
    if (this.resignedSides.includes(side)) {
      return { ok: false, error: '此玩家已認輸' };
    }
    if (side !== this.turn) {
      return { ok: false, error: '還沒輪到你行動' };
    }

    if (action.type === 'play') {
      return this._handlePlay(side, action.cardIds);
    }
    if (action.type === 'pass') {
      return this._handlePass(side);
    }
    return { ok: false, error: '未知的操作類型' };
  }

  _handlePlay(side, cardIds) {
    if (!Array.isArray(cardIds) || cardIds.length === 0) {
      return { ok: false, error: '請選擇至少一張牌' };
    }
    const uniqueIds = new Set(cardIds);
    if (uniqueIds.size !== cardIds.length) {
      return { ok: false, error: '選牌包含重複牌張' };
    }

    const hand = this.hands[side];
    const handMap = new Map(hand.map((c) => [c.id, c]));
    const cards = [];
    for (const id of cardIds) {
      const found = handMap.get(id);
      if (!found) return { ok: false, error: '手中沒有所選的牌張' };
      cards.push(found);
    }

    const combo = evaluateBigTwoHand(cards);
    if (!combo) {
      return { ok: false, error: '所選牌張無法組成合法牌型' };
    }

    if (this.mustIncludeStarter && !uniqueIds.has(this.starterCardId)) {
      const starterCard = this._findCardById(this.starterCardId);
      const starterText = starterCard ? formatCardShort(starterCard) : this.starterCardId;
      return { ok: false, error: `首手出牌必須包含 ${starterText}` };
    }

    const mustBeat = this.tablePlay !== null && this.tablePlay.side !== side;
    if (mustBeat && !canBeatBigTwo(combo, this.tablePlay.combo)) {
      return { ok: false, error: `所選 ${combo.label} 無法壓過桌面上的 ${this.tablePlay.combo.label}` };
    }

    this.hands[side] = hand.filter((c) => !uniqueIds.has(c.id));
    const displayCards = sortComboCardsForDisplay(cards, combo);
    this.tablePlay = { side, cards: displayCards, combo };
    this.passedSides = [];
    this.mustIncludeStarter = false;
    this.actionSeq += 1;
    this.lastMove = {
      seq: this.actionSeq,
      type: 'play',
      side,
      cards: cloneCards(displayCards),
    };

    const cardsText = displayCards.map((c) => formatCardShort(c)).join(' ');
    if (this.hands[side].length === 0) {
      this.winner = side;
      this.lastEvent = `玩家 ${side + 1} 打出最後一手 ${combo.label}（${cardsText}），清空手牌獲勝！`;
      return { ok: true };
    }

    const next = this._nextActiveSide(side);
    if (next === null || next === side) {
      this.winner = side;
      this.lastEvent = `玩家 ${side + 1} 獲勝！`;
      return { ok: true };
    }

    this.turn = next;
    this.lastEvent = `玩家 ${side + 1} 打出 ${combo.label}（${cardsText}）`;
    return { ok: true };
  }

  _handlePass(side) {
    if (this.tablePlay === null || this.mustIncludeStarter || this.tablePlay.side === side) {
      return { ok: false, error: '自由出牌回合不可 Pass，請出牌' };
    }

    if (!this.passedSides.includes(side)) {
      this.passedSides.push(side);
    }
    this.actionSeq += 1;
    this.lastMove = { seq: this.actionSeq, type: 'pass', side, cards: [] };

    const active = this._getActiveSides();
    const unpassed = active.filter((s) => !this.passedSides.includes(s));
    const leadSide = this.tablePlay.side;
    const leadResigned = this.resignedSides.includes(leadSide);

    if (!leadResigned && unpassed.length === 1 && unpassed[0] === leadSide) {
      this.tablePlay = null;
      this.passedSides = [];
      this.turn = leadSide;
      this.lastEvent = `玩家 ${side + 1} 選擇 Pass，無人壓牌，由玩家 ${leadSide + 1} 自由出牌`;
      return { ok: true };
    }

    if (unpassed.length === 0) {
      const nextLead = this._nextActiveSide(side);
      this.tablePlay = null;
      this.passedSides = [];
      this.turn = nextLead ?? active[0];
      this.lastEvent = `玩家 ${side + 1} 選擇 Pass，回合重置，由玩家 ${this.turn + 1} 自由出牌`;
      return { ok: true };
    }

    const next = this._nextActiveSide(side, this.passedSides);
    if (next === null || next === leadSide) {
      const freshLead = leadResigned ? (this._nextActiveSide(side) ?? active[0]) : leadSide;
      this.tablePlay = null;
      this.passedSides = [];
      this.turn = freshLead;
      this.lastEvent = `玩家 ${side + 1} 選擇 Pass，由玩家 ${freshLead + 1} 自由出牌`;
      return { ok: true };
    }

    this.turn = next;
    this.lastEvent = `玩家 ${side + 1} 選擇 Pass`;
    return { ok: true };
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
      return { ok: false, error: '該玩家已認輸' };
    }

    this.resignedSides.push(target);
    this.passedSides = this.passedSides.filter((s) => s !== target);

    const active = this._getActiveSides();
    if (active.length <= 1) {
      this.winner = active.length === 1 ? active[0] : null;
      this.lastEvent = this.winner !== null
        ? `玩家 ${target + 1} 認輸，玩家 ${this.winner + 1} 獲勝！`
        : `玩家 ${target + 1} 認輸，對局結束`;
      return { ok: true };
    }

    if (this.mustIncludeStarter && this.turn === target) {
      this.mustIncludeStarter = false;
    }

    if (this.tablePlay && this.tablePlay.side === target) {
      this.tablePlay = null;
      this.passedSides = [];
      if (this.turn === target) {
        this.turn = this._nextActiveSide(target) ?? active[0];
      }
      this.lastEvent = `玩家 ${target + 1} 認輸退出，牌桌清空，由玩家 ${this.turn + 1} 自由出牌`;
      return { ok: true };
    }

    if (this.turn === target) {
      if (this.tablePlay) {
        const unpassed = active.filter((s) => !this.passedSides.includes(s));
        if (unpassed.length === 1 && unpassed[0] === this.tablePlay.side) {
          const leadSide = this.tablePlay.side;
          this.tablePlay = null;
          this.passedSides = [];
          this.turn = leadSide;
        } else {
          const next = this._nextActiveSide(target, this.passedSides);
          if (next === null || next === this.tablePlay.side) {
            const leadSide = this.tablePlay.side;
            this.tablePlay = null;
            this.passedSides = [];
            this.turn = leadSide;
          } else {
            this.turn = next;
          }
        }
      } else {
        this.turn = this._nextActiveSide(target) ?? active[0];
      }
    }

    this.lastEvent = `玩家 ${target + 1} 認輸退出`;
    return { ok: true };
  }

  getState() {
    const sideLabels = Array.from({ length: this.playerCount }, (_, i) => `玩家 ${i + 1}`);
    const starterCard = this._findCardById(this.starterCardId);
    const starterLabel = starterCard ? formatCardShort(starterCard) : this.starterCardId;

    let turnBannerText = `輪到 ${sideLabels[this.turn]}`;
    let turnBannerSub = '自由出牌回合：可出單張、對子或五張牌型';

    if (this.winner !== null) {
      turnBannerText = `對局結束！${sideLabels[this.winner]} 獲勝`;
      turnBannerSub = this.hands[this.winner]?.length === 0
        ? '已清空所有手牌奪冠！'
        : '其餘玩家已認輸';
    } else if (this.mustIncludeStarter) {
      turnBannerSub = `首手出牌：必須包含起始牌 ${starterLabel}`;
    } else if (this.tablePlay) {
      turnBannerSub = `目前桌面：${this.tablePlay.combo.label}（${sideLabels[this.tablePlay.side]}），請出更強牌型或 Pass`;
    }

    return {
      handCounts: this.hands.map((h) => h.length),
      hands: this.hands.map((h) => cloneCards(h)),
      tablePlay: this.tablePlay
        ? {
            side: this.tablePlay.side,
            cards: cloneCards(this.tablePlay.cards),
            combo: { ...this.tablePlay.combo },
          }
        : null,
      passedSides: [...this.passedSides],
      mustIncludeStarter: this.mustIncludeStarter,
      starterCardId: this.starterCardId,
      turn: this.turn,
      winner: this.winner,
      playerCount: this.playerCount,
      sideLabels,
      resignedSides: [...this.resignedSides],
      actionSeq: this.actionSeq,
      lastMove: this.lastMove
        ? { ...this.lastMove, cards: cloneCards(this.lastMove.cards || []) }
        : null,
      lastEvent: this.lastEvent,
      turnBannerText,
      turnBannerSub,
      seed: this.seed,
    };
  }

  getPublicStateFor(viewerSide) {
    const state = this.getState();
    if (viewerSide !== null && viewerSide !== undefined && this.winner === null) {
      state.hands = state.hands.map((hand, s) => (
        s === viewerSide ? hand : hand.map(() => ({ hidden: true }))
      ));
    }
    return state;
  }

  serialize() {
    return {
      gameId: this.gameId,
      seed: this.seed,
      playerCount: this.playerCount,
      hands: this.hands.map((h) => cloneCards(h)),
      tablePlay: this.tablePlay
        ? {
            side: this.tablePlay.side,
            cards: cloneCards(this.tablePlay.cards),
            combo: { ...this.tablePlay.combo },
          }
        : null,
      passedSides: [...this.passedSides],
      mustIncludeStarter: this.mustIncludeStarter,
      starterCardId: this.starterCardId,
      turn: this.turn,
      winner: this.winner,
      resignedSides: [...this.resignedSides],
      actionSeq: this.actionSeq,
      lastMove: this.lastMove
        ? { ...this.lastMove, cards: cloneCards(this.lastMove.cards || []) }
        : null,
      lastEvent: this.lastEvent,
    };
  }

  deserialize(data) {
    if (!data || typeof data !== 'object') return;
    this.seed = data.seed ?? this.seed;
    this.playerCount = BIG_TWO_VALID_PLAYER_COUNTS.includes(Number(data.playerCount))
      ? Number(data.playerCount)
      : 2;
    this.hands = Array.isArray(data.hands)
      ? data.hands.map((h) => cloneCards(h))
      : Array.from({ length: this.playerCount }, () => []);
    this.tablePlay = data.tablePlay
      ? {
          side: data.tablePlay.side,
          cards: cloneCards(data.tablePlay.cards || []),
          combo: { ...data.tablePlay.combo },
        }
      : null;
    this.passedSides = Array.isArray(data.passedSides) ? [...data.passedSides] : [];
    this.mustIncludeStarter = Boolean(data.mustIncludeStarter);
    this.starterCardId = data.starterCardId ?? null;
    this.turn = Number.isInteger(data.turn) ? data.turn : 0;
    this.winner = data.winner ?? null;
    this.resignedSides = Array.isArray(data.resignedSides) ? [...data.resignedSides] : [];
    this.actionSeq = data.actionSeq ?? 0;
    this.lastMove = data.lastMove
      ? { ...data.lastMove, cards: cloneCards(data.lastMove.cards || []) }
      : null;
    this.lastEvent = String(data.lastEvent ?? '');
  }
}
