import { BaseGameModel } from '../../core/BaseGameModel.js';
import { shuffleWithSeed } from '../../core/prng.js';
import {
  createStandardDeck,
  formatCardShort,
  formatRank,
} from '../shared/playingCards.js';

export const HA_VALID_PLAYER_COUNTS = Object.freeze([2, 3, 4, 5, 6]);

export const HA_DEFAULT_OPTIONS = Object.freeze({
  enableDoubleMatch: false,
  enableSandwich: false,
  showMatchHint: false,
});

function cloneCard(card) {
  return card ? { ...card } : null;
}

function cloneCards(cards) {
  return (cards || []).map((c) => ({ ...c }));
}

function normalizeOptions(raw = {}, prev = HA_DEFAULT_OPTIONS) {
  return {
    enableDoubleMatch: raw.enableDoubleMatch !== undefined
      ? Boolean(raw.enableDoubleMatch)
      : Boolean(prev.enableDoubleMatch),
    enableSandwich: raw.enableSandwich !== undefined
      ? Boolean(raw.enableSandwich)
      : Boolean(prev.enableSandwich),
    showMatchHint: raw.showMatchHint !== undefined
      ? Boolean(raw.showMatchHint)
      : Boolean(prev.showMatchHint),
  };
}

export function formatCallLabel(rank) {
  if (!Number.isInteger(rank) || rank < 1 || rank > 13) return '—';
  const lbl = formatRank(rank);
  return rank === 1 ? 'A (1)' : (rank >= 11 ? `${lbl} (${rank})` : lbl);
}

export function evaluateSlapCondition(centerPile, calledRank, options = HA_DEFAULT_OPTIONS) {
  if (!Array.isArray(centerPile) || centerPile.length === 0) {
    return { matched: false, reason: null };
  }
  const top = centerPile[centerPile.length - 1];
  if (!top) return { matched: false, reason: null };

  if (Number.isInteger(calledRank) && calledRank >= 1 && calledRank <= 13 && top.rank === calledRank) {
    return { matched: true, reason: 'rank' };
  }
  if (options.enableDoubleMatch && centerPile.length >= 2) {
    const prev = centerPile[centerPile.length - 2];
    if (prev && prev.rank === top.rank) {
      return { matched: true, reason: 'double' };
    }
  }
  if (options.enableSandwich && centerPile.length >= 3) {
    const twoAgo = centerPile[centerPile.length - 3];
    if (twoAgo && twoAgo.rank === top.rank) {
      return { matched: true, reason: 'sandwich' };
    }
  }
  return { matched: false, reason: null };
}

function reasonText(reason) {
  if (reason === 'rank') return '喊牌數字命中';
  if (reason === 'double') return '連張同點';
  if (reason === 'sandwich') return '夾心三明治';
  return '心臟病命中';
}

export class HeartAttackModel extends BaseGameModel {
  constructor(options = {}) {
    super('heart-attack');
    this.playerCount = 2;
    this.options = { ...HA_DEFAULT_OPTIONS };
    this.reset(options);
  }

  reset(options = {}) {
    this.seed = options.seed ?? Math.floor(Math.random() * 2147483647);
    const reqPlayers = Number(options.playerCount);
    this.playerCount = HA_VALID_PLAYER_COUNTS.includes(reqPlayers)
      ? reqPlayers
      : (this.playerCount || 2);
    this.options = normalizeOptions(options, this.options);
    this.sideLabels = Array.from({ length: this.playerCount }, (_, i) => `玩家 ${i + 1}`);

    const deck = shuffleWithSeed(createStandardDeck(), this.seed);
    this.hands = Array.from({ length: this.playerCount }, () => []);
    for (let i = 0; i < deck.length; i += 1) {
      this.hands[i % this.playerCount].push(deck[i]);
    }

    this.centerPile = [];
    this.calledRank = 0;
    this.slapActive = false;
    this.slapReason = null;
    this.slapOrder = [];
    this.turn = 0;
    this.pileSeq = 0;
    this.actionSeq = 0;
    this.lastAction = null;
    this.resignedSides = [];
    this.slapStats = Array(this.playerCount).fill(0);
    this.falseSlaps = Array(this.playerCount).fill(0);
    this.winner = null;
    this.lastEvent = '發牌完成！由玩家 1 喊「A (1)」並翻出第一張牌。';
  }

  _activeSides() {
    const active = [];
    for (let s = 0; s < this.playerCount; s += 1) {
      if (!this.resignedSides.includes(s)) active.push(s);
    }
    return active;
  }

  _hasEmptyActivePlayer() {
    return this._activeSides().some((s) => this.hands[s].length === 0);
  }

  _nextActiveSide(fromSide) {
    for (let offset = 1; offset <= this.playerCount; offset += 1) {
      const cand = (fromSide + offset) % this.playerCount;
      if (!this.resignedSides.includes(cand)) {
        return cand;
      }
    }
    return fromSide;
  }

  _nextCallRank() {
    return (this.calledRank % 13) + 1;
  }

  _resolvePileToLoser(loser, { falseSlap = false, reason = null, winnersOrder = [] } = {}) {
    const takenCards = cloneCards(this.centerPile);
    const takenCount = takenCards.length;
    this.hands[loser].push(...this.centerPile);
    this.centerPile = [];
    this.calledRank = 0;
    this.slapActive = false;
    this.slapReason = null;
    this.slapOrder = [];
    this.pileSeq += 1;
    this.actionSeq += 1;

    this.lastAction = {
      type: falseSlap ? 'false_slap' : 'slap_resolve',
      loser,
      slapper: falseSlap ? loser : (winnersOrder[winnersOrder.length - 1] ?? null),
      winnersOrder: [...winnersOrder],
      takenCount,
      takenCards: takenCards.slice(-4),
      reason,
    };

    const escapedSide = this._activeSides().find((s) => this.hands[s].length === 0);
    if (escapedSide !== undefined) {
      this.winner = escapedSide;
      this.turn = loser;
      if (falseSlap) {
        this.lastEvent = `💥 玩家 ${loser + 1} 誤拍罰收 ${takenCount} 張牌！玩家 ${escapedSide + 1} 趁機清空手牌獲勝！`;
      } else {
        this.lastEvent = `⚡ 關鍵拍牌結算！玩家 ${loser + 1} 最慢收走 ${takenCount} 張牌，玩家 ${escapedSide + 1} 驚險清空手牌奪冠！`;
      }
      return { ok: true, resolved: true, falseSlap, loser, takenCount };
    }

    this.turn = loser;
    if (falseSlap) {
      this.lastEvent = `💥 誤拍罰收！目前未命中，玩家 ${loser + 1} 罰收中央 ${takenCount} 張牌，重頭喊「A (1)」翻牌！`;
    } else {
      const fastLabel = winnersOrder.length > 0
        ? `（${winnersOrder.map((s) => `玩家 ${s + 1}`).join(' → ')} 搶拍成功）`
        : '';
      this.lastEvent = `⚡ ${reasonText(reason)}！玩家 ${loser + 1} 最慢拍牌，收走中央 ${takenCount} 張牌${fastLabel}，重頭喊「A (1)」！`;
    }
    return { ok: true, resolved: true, falseSlap, loser, takenCount };
  }

  canSideAct(side, action = null) {
    if (this.winner !== null) return false;
    if (side === null || side === undefined) return true;
    if (!Number.isInteger(side) || side < 0 || side >= this.playerCount) return false;
    if (this.resignedSides.includes(side)) return false;

    if (action?.type === 'slap') {
      return this.centerPile.length > 0 && !this.slapOrder.includes(side);
    }
    if (action?.type === 'flip') {
      return (
        this.turn === side
        && this.slapOrder.length === 0
        && !this._hasEmptyActivePlayer()
        && this.hands[side].length > 0
      );
    }
    return this.turn === side || (this.centerPile.length > 0 && !this.slapOrder.includes(side));
  }

  applyAction(action) {
    if (!action || typeof action !== 'object') {
      return { ok: false, error: '無效的操作' };
    }
    if (this.winner !== null) {
      return { ok: false, error: '對局已結束' };
    }

    if (action.type === 'flip') {
      const side = action.side ?? this.turn;
      if (!Number.isInteger(side) || side < 0 || side >= this.playerCount || this.resignedSides.includes(side)) {
        return { ok: false, error: '無效的玩家座位' };
      }
      if (side !== this.turn) {
        return { ok: false, error: '目前尚未輪到該玩家翻牌' };
      }
      if (this.slapOrder.length > 0) {
        return { ok: false, error: '拍牌競速進行中，請先完成拍牌！' };
      }
      if (this._hasEmptyActivePlayer()) {
        return { ok: false, error: '賽末關鍵拍牌！請先拍牌決勝負！' };
      }
      if (this.hands[side].length === 0) {
        return { ok: false, error: '已無可翻的手牌' };
      }

      const missedPrevMatch = this.slapActive;
      const missedRankLabel = missedPrevMatch ? formatCallLabel(this.calledRank) : '';
      const card = this.hands[side].shift();
      this.centerPile.push(card);
      this.calledRank = this._nextCallRank();
      this.pileSeq += 1;
      this.actionSeq += 1;

      const evalRes = evaluateSlapCondition(this.centerPile, this.calledRank, this.options);
      this.slapActive = evalRes.matched;
      this.slapReason = evalRes.reason;
      this.slapOrder = [];

      this.lastAction = {
        type: 'flip',
        flipper: side,
        card: cloneCard(card),
        calledRank: this.calledRank,
        matched: evalRes.matched,
        reason: evalRes.reason,
        missedPrevMatch,
      };

      const callText = formatCallLabel(this.calledRank);
      const cardText = formatCardShort(card);

      // Immediate win if flipper emptied their hand without triggering a slap
      if (this.hands[side].length === 0 && !this.slapActive) {
        this.winner = side;
        this.lastEvent = `🎉 玩家 ${side + 1} 喊「${callText}」翻出 ${cardText}，未觸發心臟病並清空手牌獲勝！`;
        return { ok: true, card: cloneCard(card), calledRank: this.calledRank, matched: false };
      }

      this.turn = this._nextActiveSide(side);
      const missedPrefix = missedPrevMatch ? `😅 剛剛「${missedRankLabel}」沒人拍到！` : '';

      if (this.hands[side].length === 0 && this.slapActive) {
        this.lastEvent = `${missedPrefix}🔥 賽末點！玩家 ${side + 1} 喊「${callText}」翻出最後一張 ${cardText}，全員快拍決定勝負！`;
      } else {
        this.lastEvent = `${missedPrefix}🃏 玩家 ${side + 1} 喊「${callText}」翻出 ${cardText}。`;
      }
      return {
        ok: true,
        card: cloneCard(card),
        calledRank: this.calledRank,
        matched: this.slapActive,
        reason: this.slapReason,
      };
    }

    if (action.type === 'slap') {
      const side = action.side;
      if (!Number.isInteger(side) || side < 0 || side >= this.playerCount || this.resignedSides.includes(side)) {
        return { ok: false, error: '無效的玩家座位' };
      }
      if (action.pileSeq !== undefined && action.pileSeq !== this.pileSeq) {
        return { ok: false, error: '牌面已更新' };
      }
      if (this.centerPile.length === 0) {
        return { ok: false, error: '中央牌堆目前沒有牌' };
      }
      if (this.slapOrder.includes(side)) {
        return { ok: false, error: '你已經拍過牌了' };
      }

      // False slap penalty
      if (!this.slapActive) {
        this.falseSlaps[side] += 1;
        return this._resolvePileToLoser(side, { falseSlap: true });
      }

      // Valid slap
      const active = this._activeSides();
      const activeReason = this.slapReason;
      this.slapOrder.push(side);
      this.slapStats[side] += 1;

      if (this.slapOrder.length >= active.length - 1) {
        const loser = active.find((s) => !this.slapOrder.includes(s));
        const winnersOrder = [...this.slapOrder];
        if (loser !== undefined) {
          return this._resolvePileToLoser(loser, {
            falseSlap: false,
            reason: activeReason,
            winnersOrder,
          });
        }
      }

      // 3+ player race still waiting for remaining players
      this.actionSeq += 1;
      const remainingCount = active.length - this.slapOrder.length;
      this.lastAction = {
        type: 'slap_progress',
        slapper: side,
        rankInRace: this.slapOrder.length,
        reason: activeReason,
      };
      this.lastEvent = `✋ 玩家 ${side + 1} 第 #${this.slapOrder.length} 位搶拍成功（${reasonText(activeReason)}）！還差 ${remainingCount - 1} 人，別當最後一名！`;
      return { ok: true, resolved: false, slapOrder: [...this.slapOrder] };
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
    this.hands[side] = [];
    this.slapOrder = this.slapOrder.filter((s) => s !== side);

    const active = this._activeSides();
    if (active.length <= 1) {
      this.winner = active.length === 1 ? active[0] : 'draw';
      this.lastEvent = typeof this.winner === 'number'
        ? `🏳️ 玩家 ${side + 1} 認輸，玩家 ${this.winner + 1} 獲勝！`
        : `🏳️ 玩家 ${side + 1} 認輸，對局結束。`;
      return { ok: true };
    }

    // If a slap race was in progress and resign leaves only 1 unslapped active player, resolve immediately
    if (this.slapActive && this.slapOrder.length >= active.length - 1) {
      const loser = active.find((s) => !this.slapOrder.includes(s));
      if (loser !== undefined) {
        const reason = this.slapReason;
        const winnersOrder = [...this.slapOrder];
        this._resolvePileToLoser(loser, { falseSlap: false, reason, winnersOrder });
        this.lastEvent = `🏳️ 玩家 ${side + 1} 認輸退場！${this.lastEvent}`;
        return { ok: true };
      }
    }

    if (this.turn === side) {
      this.turn = this._nextActiveSide(side);
    }
    this.lastEvent = `🏳️ 玩家 ${side + 1} 認輸退場，輪到玩家 ${this.turn + 1} 翻牌。`;
    return { ok: true };
  }

  getState() {
    const nextCallRank = this._nextCallRank();
    const flipLocked = this.winner !== null || this.slapOrder.length > 0 || this._hasEmptyActivePlayer();
    let turnBannerText;
    let turnBannerSub;

    if (this.winner !== null) {
      if (this.winner === 'draw') {
        turnBannerText = '🤝 對局平手';
        turnBannerSub = this.lastEvent;
      } else {
        turnBannerText = `🏆 玩家 ${this.winner + 1} 獲勝！`;
        turnBannerSub = this.lastEvent;
      }
    } else if (this.slapOrder.length > 0) {
      turnBannerText = '⚡ 拍牌競速中！快拍中央牌堆！';
      turnBannerSub = `已有 ${this.slapOrder.length} 人搶拍，最慢者將收走 ${this.centerPile.length} 張牌`;
    } else if (this._hasEmptyActivePlayer() && this.slapActive) {
      turnBannerText = '🔥 賽末點拍牌！快拍！';
      turnBannerSub = `中央牌堆 ${this.centerPile.length} 張 · 拍牌決定是否翻盤！`;
    } else {
      turnBannerText = `輪到 玩家 ${this.turn + 1} 翻牌（喊 ${formatCallLabel(nextCallRank)}）`;
      turnBannerSub = this.centerPile.length > 0
        ? `目前喊牌：${formatCallLabel(this.calledRank)} · 牌堆 ${this.centerPile.length} 張`
        : '中央牌堆清空，從 A (1) 重新開喊！';
    }

    return {
      playerCount: this.playerCount,
      sideLabels: [...this.sideLabels],
      options: { ...this.options },
      hands: this.hands.map((h) => cloneCards(h)),
      handCounts: this.hands.map((h) => h.length),
      centerPile: cloneCards(this.centerPile),
      calledRank: this.calledRank,
      nextCallRank,
      slapActive: this.slapActive,
      slapReason: this.slapReason,
      slapOrder: [...this.slapOrder],
      flipLocked,
      turn: this.turn,
      pileSeq: this.pileSeq,
      actionSeq: this.actionSeq,
      lastAction: this.lastAction
        ? {
          ...this.lastAction,
          card: cloneCard(this.lastAction.card),
          takenCards: cloneCards(this.lastAction.takenCards),
          winnersOrder: this.lastAction.winnersOrder ? [...this.lastAction.winnersOrder] : undefined,
        }
        : null,
      slapStats: [...this.slapStats],
      falseSlaps: [...this.falseSlaps],
      resignedSides: [...this.resignedSides],
      winner: this.winner,
      lastEvent: this.lastEvent,
      turnBannerText,
      turnBannerSub,
      seed: this.seed,
    };
  }

  getPublicStateFor(_viewerSide) {
    const state = this.getState();
    // In Heart Attack, all players' draw stacks stay face-down until flipped (revealed only after game over)
    if (this.winner === null) {
      state.hands = state.hands.map((h) => h.map(() => ({ hidden: true })));
    }
    return state;
  }

  serialize() {
    return {
      playerCount: this.playerCount,
      seed: this.seed,
      options: { ...this.options },
      hands: this.hands.map((h) => cloneCards(h)),
      centerPile: cloneCards(this.centerPile),
      calledRank: this.calledRank,
      slapActive: this.slapActive,
      slapReason: this.slapReason,
      slapOrder: [...this.slapOrder],
      turn: this.turn,
      pileSeq: this.pileSeq,
      actionSeq: this.actionSeq,
      lastAction: this.lastAction
        ? {
          ...this.lastAction,
          card: cloneCard(this.lastAction.card),
          takenCards: cloneCards(this.lastAction.takenCards),
          winnersOrder: this.lastAction.winnersOrder ? [...this.lastAction.winnersOrder] : undefined,
        }
        : null,
      slapStats: [...this.slapStats],
      falseSlaps: [...this.falseSlaps],
      resignedSides: [...this.resignedSides],
      winner: this.winner,
      lastEvent: this.lastEvent,
    };
  }

  deserialize(data) {
    const reqPlayers = Number(data.playerCount);
    this.playerCount = HA_VALID_PLAYER_COUNTS.includes(reqPlayers) ? reqPlayers : 2;
    this.options = normalizeOptions(data.options || {}, HA_DEFAULT_OPTIONS);
    this.sideLabels = Array.from({ length: this.playerCount }, (_, i) => `玩家 ${i + 1}`);
    this.seed = data.seed ?? 1;
    this.hands = Array.from({ length: this.playerCount }, (_, i) => cloneCards(data.hands?.[i] || []));
    this.centerPile = cloneCards(data.centerPile || []);
    this.calledRank = data.calledRank ?? 0;
    this.slapActive = Boolean(data.slapActive);
    this.slapReason = data.slapReason ?? null;
    this.slapOrder = Array.isArray(data.slapOrder) ? [...data.slapOrder] : [];
    this.turn = data.turn ?? 0;
    this.pileSeq = data.pileSeq ?? 0;
    this.actionSeq = data.actionSeq ?? 0;
    this.lastAction = data.lastAction
      ? {
        ...data.lastAction,
        card: cloneCard(data.lastAction.card),
        takenCards: cloneCards(data.lastAction.takenCards),
        winnersOrder: data.lastAction.winnersOrder ? [...data.lastAction.winnersOrder] : undefined,
      }
      : null;
    this.slapStats = Array.isArray(data.slapStats) && data.slapStats.length === this.playerCount
      ? [...data.slapStats]
      : Array(this.playerCount).fill(0);
    this.falseSlaps = Array.isArray(data.falseSlaps) && data.falseSlaps.length === this.playerCount
      ? [...data.falseSlaps]
      : Array(this.playerCount).fill(0);
    this.resignedSides = Array.isArray(data.resignedSides) ? [...data.resignedSides] : [];
    this.winner = data.winner ?? null;
    this.lastEvent = data.lastEvent ?? '';
  }
}
