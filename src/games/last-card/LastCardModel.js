import { BaseGameModel } from '../../core/BaseGameModel.js';
import { shuffleWithSeed } from '../../core/prng.js';

export const LC_COLORS = Object.freeze(['red', 'yellow', 'green', 'blue']);
export const LC_COLOR_LABELS = Object.freeze({
  red: '紅色',
  yellow: '黃色',
  green: '綠色',
  blue: '藍色',
});
export const LC_VALID_PLAYER_COUNTS = Object.freeze([2, 3, 4, 5, 6]);

export const LC_VALUE_LABELS = Object.freeze({
  skip: '⊘',
  reverse: '⇄',
  draw2: '+2',
  swap: '⇌',
  wild: '✦',
  wild4: '+4',
  wild_rotate: '↻',
});

function buildDeck({ enableSwapTarget = true, enableRotateAll = true } = {}) {
  const deck = [];
  let seq = 1;
  for (const color of LC_COLORS) {
    deck.push({ id: `c${seq++}`, color, value: '0' });
    for (let copy = 0; copy < 2; copy += 1) {
      for (let n = 1; n <= 9; n += 1) {
        deck.push({ id: `c${seq++}`, color, value: String(n) });
      }
      deck.push({ id: `c${seq++}`, color, value: 'skip' });
      deck.push({ id: `c${seq++}`, color, value: 'reverse' });
      deck.push({ id: `c${seq++}`, color, value: 'draw2' });
    }
    if (enableSwapTarget) {
      deck.push({ id: `c${seq++}`, color, value: 'swap' });
    }
  }
  for (let i = 0; i < 4; i += 1) {
    deck.push({ id: `c${seq++}`, color: 'wild', value: 'wild' });
    deck.push({ id: `c${seq++}`, color: 'wild', value: 'wild4' });
  }
  if (enableRotateAll) {
    for (let i = 0; i < 4; i += 1) {
      deck.push({ id: `c${seq++}`, color: 'wild', value: 'wild_rotate' });
    }
  }
  return deck;
}

function cloneCards(cards) {
  return cards.map((c) => ({ ...c }));
}

export function isCardPlayable(card, topCard, activeColor, pendingDrawCount = 0) {
  if (!card) return false;
  if (pendingDrawCount > 0) {
    return card.value === 'draw2' || card.value === 'wild4';
  }
  if (card.color === 'wild') return true;
  if (card.color === activeColor) return true;
  if (topCard && card.value === topCard.value) return true;
  return false;
}

export function canCardJumpIn(card, topCard) {
  if (!card || !topCard) return false;
  if (card.color === 'wild' || topCard.color === 'wild') return false;
  return card.color === topCard.color && card.value === topCard.value;
}

export function formatLastCard(card) {
  if (!card) return '';
  if (card.color === 'wild') {
    if (card.value === 'wild4') return '萬用 +4';
    if (card.value === 'wild_rotate') return '萬用旋轉換牌';
    return '萬用變色';
  }
  if (card.value === 'swap') return `${LC_COLOR_LABELS[card.color]} 換牌`;
  const v = LC_VALUE_LABELS[card.value] || card.value;
  return `${LC_COLOR_LABELS[card.color]} ${v}`;
}

export class LastCardModel extends BaseGameModel {
  constructor(options = {}) {
    super('last-card');
    this.playerCount = 2;
    this.options = {
      enableSwapTarget: true,
      enableRotateAll: true,
      allowDrawStacking: true,
      allowJumpIn: false,
      afterDrawRule: 'play_drawn', // 'play_drawn' (UNO official) | 'end_turn'
    };
    this.reset(options);
  }

  reset(options = {}) {
    this.seed = options.seed ?? Math.floor(Math.random() * 2147483647);
    const reqPlayers = Number(options.playerCount);
    this.playerCount = LC_VALID_PLAYER_COUNTS.includes(reqPlayers)
      ? reqPlayers
      : (this.playerCount || 2);
    const rawAfterDraw = options.afterDrawRule ?? this.options.afterDrawRule ?? 'play_drawn';
    this.options = {
      enableSwapTarget: options.enableSwapTarget ?? this.options.enableSwapTarget ?? true,
      enableRotateAll: options.enableRotateAll ?? this.options.enableRotateAll ?? true,
      allowDrawStacking: options.allowDrawStacking ?? this.options.allowDrawStacking ?? true,
      allowJumpIn: options.allowJumpIn ?? this.options.allowJumpIn ?? false,
      afterDrawRule: rawAfterDraw === 'end_turn' ? 'end_turn' : 'play_drawn',
    };

    this.reshuffleCount = 0;
    const deck = shuffleWithSeed(buildDeck(this.options), this.seed);
    this.hands = Array.from({ length: this.playerCount }, () => []);
    for (let r = 0; r < 7; r += 1) {
      for (let p = 0; p < this.playerCount; p += 1) {
        this.hands[p].push(deck.pop());
      }
    }

    let starterIdx = deck.findIndex((c) => c.color !== 'wild' && /^\d$/.test(c.value));
    if (starterIdx === -1) starterIdx = deck.length - 1;
    const [starter] = deck.splice(starterIdx, 1);

    this.drawPile = deck;
    this.discardPile = [starter];
    this.activeColor = starter.color === 'wild' ? 'red' : starter.color;
    this.direction = 1;
    this.turn = 0;
    this.phase = 'play'; // 'play' | 'choose_color' | 'choose_swap_target' | 'drawn_play'
    this.pendingWildCard = null;
    this.pendingDrawCount = 0;
    this.drawnCardId = null;
    this.lastVulnerable = Array(this.playerCount).fill(false);
    this.resignedSides = [];
    this.winner = null;
    this.actionSeq = 0;
    this.lastTransition = null;
    this.lastEvent = `開局發牌完成！起始牌為「${formatLastCard(starter)}」，先手出牌。`;
  }

  _recordTransition(kind, info = {}) {
    this.actionSeq += 1;
    this.lastTransition = {
      seq: this.actionSeq,
      kind,
      ...info,
      card: info.card ? { ...info.card } : null,
    };
  }

  _activeSides() {
    const list = [];
    for (let i = 0; i < this.playerCount; i += 1) {
      if (!this.resignedSides.includes(i)) list.push(i);
    }
    return list;
  }

  _nextActiveSide(fromSide, steps = 1) {
    let cur = fromSide;
    for (let s = 0; s < steps; s += 1) {
      for (let i = 1; i <= this.playerCount; i += 1) {
        const cand = (cur + this.direction * i + this.playerCount * 4) % this.playerCount;
        if (!this.resignedSides.includes(cand)) {
          cur = cand;
          break;
        }
      }
    }
    return cur;
  }

  _drawOne() {
    if (this.drawPile.length === 0) {
      if (this.discardPile.length <= 1) return null;
      const top = this.discardPile.pop();
      this.reshuffleCount += 1;
      this.drawPile = shuffleWithSeed(this.discardPile, this.seed + this.reshuffleCount * 997);
      this.discardPile = [top];
    }
    return this.drawPile.pop() || null;
  }

  _drawCards(side, count) {
    let drawn = 0;
    for (let i = 0; i < count; i += 1) {
      const card = this._drawOne();
      if (!card) break;
      this.hands[side].push(card);
      drawn += 1;
    }
    if (this.hands[side].length !== 1) {
      this.lastVulnerable[side] = false;
    }
    return drawn;
  }

  _rotateAllHands() {
    const active = this._activeSides();
    if (active.length <= 1) return;
    const snapshots = active.map((s) => this.hands[s]);
    const n = active.length;
    for (let i = 0; i < n; i += 1) {
      const targetIdx = this.direction === 1 ? (i + 1) % n : (i - 1 + n) % n;
      const targetSide = active[targetIdx];
      this.hands[targetSide] = snapshots[i];
      this.lastVulnerable[targetSide] = this.hands[targetSide].length === 1;
    }
  }

  canSideJumpIn(side, cardId) {
    if (!this.options.allowJumpIn || this.winner !== null) return false;
    if (this.phase !== 'play') return false;
    if (!Number.isInteger(side) || side < 0 || side >= this.playerCount) return false;
    if (side === this.turn || this.resignedSides.includes(side)) return false;
    const top = this.discardPile[this.discardPile.length - 1];
    const card = this.hands[side]?.find((c) => c.id === cardId);
    return canCardJumpIn(card, top);
  }

  canSideAct(side, action = null) {
    if (this.winner !== null) return false;
    if (side === null || side === undefined) return true;
    if (this.resignedSides.includes(side)) return false;
    if (action?.type === 'callLast' || action?.type === 'catchLast') {
      return true;
    }
    if (action?.type === 'jumpIn') {
      return this.canSideJumpIn(side, action.cardId);
    }
    return this.turn === side;
  }

  resign(side) {
    if (this.winner !== null) return { ok: false, error: '對局已結束' };
    if (this.resignedSides.includes(side)) return { ok: false, error: '該玩家已認輸' };
    this.resignedSides.push(side);
    this.lastVulnerable[side] = false;
    const active = this._activeSides();
    if (active.length <= 1) {
      this.winner = active.length === 1 ? active[0] : 'draw';
      this.lastEvent = `玩家 ${side + 1} 認輸，玩家 ${this.winner + 1} 獲勝！`;
    } else {
      if (this.turn === side) {
        this.phase = 'play';
        this.pendingWildCard = null;
        this.pendingDrawCount = 0;
        this.drawnCardId = null;
        this.turn = this._nextActiveSide(side, 1);
      }
      this.lastEvent = `玩家 ${side + 1} 已退出本局，輪到玩家 ${this.turn + 1}。`;
    }
    return { ok: true };
  }

  getState() {
    const topCard = this.discardPile[this.discardPile.length - 1] || null;
    const sideLabels = Array.from({ length: this.playerCount }, (_, i) => (i === 0 ? '先手' : `${i + 1} 號位`));
    let turnBannerText = null;
    let turnBannerSub = null;
    if (this.winner === null) {
      if (this.phase === 'choose_color') {
        turnBannerText = this.pendingWildCard?.value === 'wild_rotate'
          ? `玩家 ${this.turn + 1} 打出旋轉換牌！請選擇變色目標`
          : `玩家 ${this.turn + 1} 請選擇變色目標`;
      } else if (this.phase === 'choose_swap_target') {
        turnBannerText = `玩家 ${this.turn + 1} 打出換牌卡！請選擇要交換手牌的對手`;
      } else if (this.phase === 'drawn_play') {
        turnBannerText = `玩家 ${this.turn + 1} 抽到了可出的牌`;
        turnBannerSub = '可直接打出剛抽到的牌，或點「跳過」保留';
      } else if (this.pendingDrawCount > 0) {
        turnBannerText = `🔥 累計罰抽 +${this.pendingDrawCount} 張！輪到玩家 ${this.turn + 1}`;
        turnBannerSub = '可疊出 +2 或 +4 轉嫁下家，或點牌堆接受罰抽';
      }
    }

    return {
      playerCount: this.playerCount,
      sideLabels,
      hands: this.hands.map(cloneCards),
      handCounts: this.hands.map((h) => h.length),
      topCard: topCard ? { ...topCard } : null,
      discardCount: this.discardPile.length,
      drawPileCount: this.drawPile.length,
      activeColor: this.activeColor,
      direction: this.direction,
      turn: this.turn,
      phase: this.phase,
      pendingWildCard: this.pendingWildCard ? { ...this.pendingWildCard } : null,
      pendingDrawCount: this.pendingDrawCount,
      drawnCardId: this.drawnCardId,
      lastVulnerable: [...this.lastVulnerable],
      resignedSides: [...this.resignedSides],
      options: { ...this.options },
      winner: this.winner,
      lastEvent: this.lastEvent,
      actionSeq: this.actionSeq,
      lastTransition: this.lastTransition
        ? { ...this.lastTransition, card: this.lastTransition.card ? { ...this.lastTransition.card } : null }
        : null,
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
    return state;
  }

  serialize() {
    return {
      playerCount: this.playerCount,
      hands: this.hands.map(cloneCards),
      drawPile: cloneCards(this.drawPile),
      discardPile: cloneCards(this.discardPile),
      activeColor: this.activeColor,
      direction: this.direction,
      turn: this.turn,
      phase: this.phase,
      pendingWildCard: this.pendingWildCard ? { ...this.pendingWildCard } : null,
      pendingDrawCount: this.pendingDrawCount,
      drawnCardId: this.drawnCardId,
      lastVulnerable: [...this.lastVulnerable],
      resignedSides: [...this.resignedSides],
      options: { ...this.options },
      winner: this.winner,
      lastEvent: this.lastEvent,
      actionSeq: this.actionSeq,
      lastTransition: this.lastTransition
        ? { ...this.lastTransition, card: this.lastTransition.card ? { ...this.lastTransition.card } : null }
        : null,
      reshuffleCount: this.reshuffleCount,
      seed: this.seed,
    };
  }

  deserialize(data) {
    this.playerCount = data.playerCount ?? 2;
    this.hands = (data.hands || []).map(cloneCards);
    this.drawPile = cloneCards(data.drawPile || []);
    this.discardPile = cloneCards(data.discardPile || []);
    this.activeColor = data.activeColor || 'red';
    this.direction = data.direction === -1 ? -1 : 1;
    this.turn = data.turn ?? 0;
    this.phase = data.phase || 'play';
    this.pendingWildCard = data.pendingWildCard ? { ...data.pendingWildCard } : null;
    this.pendingDrawCount = data.pendingDrawCount ?? 0;
    this.drawnCardId = data.drawnCardId ?? null;
    this.lastVulnerable = [...(data.lastVulnerable || Array(this.playerCount).fill(false))];
    this.resignedSides = [...(data.resignedSides || [])];
    this.options = {
      enableSwapTarget: data.options?.enableSwapTarget ?? true,
      enableRotateAll: data.options?.enableRotateAll ?? true,
      allowDrawStacking: data.options?.allowDrawStacking ?? true,
      allowJumpIn: data.options?.allowJumpIn ?? false,
      afterDrawRule: data.options?.afterDrawRule === 'end_turn' ? 'end_turn' : 'play_drawn',
    };
    this.winner = data.winner ?? null;
    this.lastEvent = data.lastEvent || '';
    this.actionSeq = data.actionSeq ?? 0;
    this.lastTransition = data.lastTransition
      ? { ...data.lastTransition, card: data.lastTransition.card ? { ...data.lastTransition.card } : null }
      : null;
    this.reshuffleCount = data.reshuffleCount ?? 0;
    this.seed = data.seed ?? 1;
  }

  _finishCardEffect(playerSide, card, chosenColor = null, { isJumpIn = false } = {}) {
    const activeCount = this._activeSides().length;
    const jumpPrefix = isJumpIn ? '⚡ 搶出！' : '';

    if (this.hands[playerSide].length === 0) {
      if (chosenColor && LC_COLORS.includes(chosenColor)) {
        this.activeColor = chosenColor;
      }
      this.pendingDrawCount = 0;
      this.winner = playerSide;
      this.phase = 'play';
      this._recordTransition('win', { actor: playerSide, card, chosenColor: this.activeColor, isJumpIn });
      this.lastEvent = `🏆 ${jumpPrefix}玩家 ${playerSide + 1} 打出最後一張「${formatLastCard(card)}」獲勝！`;
      return;
    }

    if (this.hands[playerSide].length === 1) {
      this.lastVulnerable[playerSide] = true;
    } else {
      this.lastVulnerable[playerSide] = false;
    }

    if (card.color === 'wild') {
      this.activeColor = chosenColor;
      if (card.value === 'wild4') {
        const victim = this._nextActiveSide(playerSide, 1);
        if (this.options.allowDrawStacking) {
          this.pendingDrawCount += 4;
          this.turn = victim;
          this.phase = 'play';
          this._recordTransition('wild4_stack', {
            actor: playerSide,
            targetSide: victim,
            card,
            chosenColor,
            pendingDrawCount: this.pendingDrawCount,
            isJumpIn,
          });
          this.lastEvent = `玩家 ${playerSide + 1} 打出萬用 +4（變色為${LC_COLOR_LABELS[chosenColor]}），累計罰抽 +${this.pendingDrawCount} 張！輪到玩家 ${victim + 1} 疊牌或罰抽。`;
          return;
        }
        const drawn = this._drawCards(victim, 4);
        this.turn = this._nextActiveSide(victim, 1);
        this.phase = 'play';
        this._recordTransition('wild4', { actor: playerSide, targetSide: victim, card, chosenColor, drawnCount: drawn, isJumpIn });
        this.lastEvent = `玩家 ${playerSide + 1} 打出萬用 +4，變色為${LC_COLOR_LABELS[chosenColor]}！玩家 ${victim + 1} 抽 ${drawn} 張並被跳過。`;
        return;
      }
      if (card.value === 'wild_rotate' && activeCount >= 2) {
        this._rotateAllHands();
        this.turn = this._nextActiveSide(playerSide, 1);
        this.phase = 'play';
        this._recordTransition('wild_rotate', { actor: playerSide, card, chosenColor, direction: this.direction, isJumpIn });
        this.lastEvent = `玩家 ${playerSide + 1} 打出萬用旋轉換牌，變色為${LC_COLOR_LABELS[chosenColor]}，全體手牌依${this.direction === 1 ? '順時針' : '逆時針'}輪轉！`;
        return;
      }
      this.turn = this._nextActiveSide(playerSide, 1);
      this.phase = 'play';
      this._recordTransition('wild', { actor: playerSide, card, chosenColor, isJumpIn });
      this.lastEvent = `玩家 ${playerSide + 1} 打出萬用變色，指定為${LC_COLOR_LABELS[chosenColor]}。`;
      return;
    }

    this.activeColor = card.color;

    if (card.value === 'skip') {
      const skipped = this._nextActiveSide(playerSide, 1);
      this.turn = this._nextActiveSide(skipped, 1);
      this.phase = 'play';
      this._recordTransition('skip', { actor: playerSide, targetSide: skipped, card, isJumpIn });
      this.lastEvent = `${jumpPrefix}玩家 ${playerSide + 1} 打出「${formatLastCard(card)}」，跳過玩家 ${skipped + 1}！`;
      return;
    }

    if (card.value === 'reverse') {
      if (activeCount === 2) {
        this.turn = playerSide;
        this.phase = 'play';
        this._recordTransition('reverse', { actor: playerSide, card, direction: this.direction, twoPlayerSkip: true, isJumpIn });
        this.lastEvent = `${jumpPrefix}玩家 ${playerSide + 1} 打出反轉（雙人局等同跳過），繼續出牌！`;
        return;
      }
      this.direction *= -1;
      this.turn = this._nextActiveSide(playerSide, 1);
      this.phase = 'play';
      this._recordTransition('reverse', { actor: playerSide, card, direction: this.direction, twoPlayerSkip: false, isJumpIn });
      this.lastEvent = `${jumpPrefix}玩家 ${playerSide + 1} 打出反轉，改為${this.direction === 1 ? '順時針' : '逆時針'}！`;
      return;
    }

    if (card.value === 'draw2') {
      const victim = this._nextActiveSide(playerSide, 1);
      if (this.options.allowDrawStacking) {
        this.pendingDrawCount += 2;
        this.turn = victim;
        this.phase = 'play';
        this._recordTransition('draw2_stack', {
          actor: playerSide,
          targetSide: victim,
          card,
          pendingDrawCount: this.pendingDrawCount,
          isJumpIn,
        });
        this.lastEvent = `${jumpPrefix}玩家 ${playerSide + 1} 打出「${formatLastCard(card)}」，累計罰抽 +${this.pendingDrawCount} 張！輪到玩家 ${victim + 1} 疊牌或罰抽。`;
        return;
      }
      const drawn = this._drawCards(victim, 2);
      this.turn = this._nextActiveSide(victim, 1);
      this.phase = 'play';
      this._recordTransition('draw2', { actor: playerSide, targetSide: victim, card, drawnCount: drawn, isJumpIn });
      this.lastEvent = `${jumpPrefix}玩家 ${playerSide + 1} 打出「${formatLastCard(card)}」，玩家 ${victim + 1} 抽 ${drawn} 張並跳過！`;
      return;
    }

    if (card.value === 'swap' && activeCount >= 2) {
      this.turn = playerSide;
      this.phase = 'choose_swap_target';
      this._recordTransition('swap_prompt', { actor: playerSide, card, isJumpIn });
      this.lastEvent = `${jumpPrefix}玩家 ${playerSide + 1} 打出「${formatLastCard(card)}」！請指定一位對手交換整副手牌。`;
      return;
    }

    this.turn = this._nextActiveSide(playerSide, 1);
    this.phase = 'play';
    this._recordTransition('play', { actor: playerSide, card, isJumpIn });
    this.lastEvent = `${jumpPrefix}玩家 ${playerSide + 1} 打出「${formatLastCard(card)}」。`;
  }

  applyAction(action) {
    if (this.winner !== null) return { ok: false, error: '對局已結束' };

    if (action?.type === 'callLast') {
      const target = action.side ?? this.turn;
      if (!this.lastVulnerable[target]) {
        return { ok: false, error: '目前不需要喊 LAST' };
      }
      this.lastVulnerable[target] = false;
      this._recordTransition('last_call', { actor: target });
      this.lastEvent = `📢 玩家 ${target + 1} 大喊「LAST！」安全過關！`;
      return { ok: true };
    }

    if (action?.type === 'catchLast') {
      const target = Number(action.targetSide);
      if (!Number.isInteger(target) || !this.lastVulnerable[target]) {
        return { ok: false, error: '該玩家目前無法被抓包' };
      }
      this.lastVulnerable[target] = false;
      const drawn = this._drawCards(target, 2);
      this._recordTransition('catch', { targetSide: target, drawnCount: drawn });
      this.lastEvent = `🚨 玩家 ${target + 1} 忘記喊 LAST 被抓包，罰抽 ${drawn} 張牌！`;
      return { ok: true };
    }

    if (action?.type === 'jumpIn' && action.cardId) {
      const actor = action.side;
      if (!this.canSideJumpIn(actor, action.cardId)) {
        return { ok: false, error: '目前無法搶出此牌（需與牌面完全同色同值）' };
      }
      const idx = this.hands[actor].findIndex((c) => c.id === action.cardId);
      const card = this.hands[actor][idx];
      for (let i = 0; i < this.playerCount; i += 1) {
        if (i !== actor) this.lastVulnerable[i] = false;
      }
      this.hands[actor].splice(idx, 1);
      this.discardPile.push(card);
      this.drawnCardId = null;
      this.turn = actor;
      this._finishCardEffect(actor, card, null, { isJumpIn: true });
      return { ok: true };
    }

    if (action?.type === 'chooseColor') {
      if (this.phase !== 'choose_color' || !this.pendingWildCard) {
        return { ok: false, error: '目前不在選色階段' };
      }
      if (!LC_COLORS.includes(action.color)) {
        return { ok: false, error: '無效的顏色' };
      }
      const card = this.pendingWildCard;
      this.pendingWildCard = null;
      this._finishCardEffect(this.turn, card, action.color);
      return { ok: true };
    }

    if (action?.type === 'chooseSwapTarget') {
      if (this.phase !== 'choose_swap_target') {
        return { ok: false, error: '目前不在指定換牌階段' };
      }
      const target = Number(action.targetSide);
      if (!Number.isInteger(target) || target < 0 || target >= this.playerCount || target === this.turn || this.resignedSides.includes(target)) {
        return { ok: false, error: '請選擇有效的對手' };
      }
      const tmp = this.hands[this.turn];
      this.hands[this.turn] = this.hands[target];
      this.hands[target] = tmp;
      this.lastVulnerable[this.turn] = this.hands[this.turn].length === 1;
      this.lastVulnerable[target] = this.hands[target].length === 1;
      const actor = this.turn;
      this.phase = 'play';
      this.turn = this._nextActiveSide(actor, 1);
      this._recordTransition('swap', { actor, targetSide: target });
      this.lastEvent = `🔀 玩家 ${actor + 1} 與玩家 ${target + 1} 交換了整副手牌！`;
      return { ok: true };
    }

    if (action?.type === 'passAfterDraw') {
      if (this.phase !== 'drawn_play') {
        return { ok: false, error: '目前無法跳過' };
      }
      const actor = this.turn;
      this.drawnCardId = null;
      this.phase = 'play';
      this.turn = this._nextActiveSide(actor, 1);
      this._recordTransition('pass', { actor });
      this.lastEvent = `玩家 ${actor + 1} 保留剛抽的牌並結束回合。`;
      return { ok: true };
    }

    if (action?.type === 'draw') {
      if (this.phase !== 'play') {
        return { ok: false, error: '請先完成當前步驟' };
      }
      const actor = this.turn;
      if (this.pendingDrawCount > 0) {
        const penalty = this.pendingDrawCount;
        this.pendingDrawCount = 0;
        const drawn = this._drawCards(actor, penalty);
        this.turn = this._nextActiveSide(actor, 1);
        this._recordTransition('draw_penalty', { actor, drawnCount: drawn });
        this.lastEvent = `🔥 玩家 ${actor + 1} 承受累計罰抽 ${drawn} 張牌，換下一位出牌！`;
        return { ok: true };
      }
      const card = this._drawOne();
      if (!card) {
        this.turn = this._nextActiveSide(actor, 1);
        this._recordTransition('draw', { actor, drawnCount: 0 });
        this.lastEvent = `牌堆已空，玩家 ${actor + 1} 跳過回合。`;
        return { ok: true };
      }
      this.hands[actor].push(card);
      this.lastVulnerable[actor] = false;
      const top = this.discardPile[this.discardPile.length - 1];
      const canImmediatelyPlay = this.options.afterDrawRule !== 'end_turn'
        && isCardPlayable(card, top, this.activeColor, 0);
      if (canImmediatelyPlay) {
        this.phase = 'drawn_play';
        this.drawnCardId = card.id;
        this._recordTransition('draw_playable', { actor, drawnCount: 1 });
        this.lastEvent = `玩家 ${actor + 1} 抽了 1 張牌（可立即打出或跳過）。`;
      } else {
        this.turn = this._nextActiveSide(actor, 1);
        this._recordTransition('draw', { actor, drawnCount: 1 });
        this.lastEvent = this.options.afterDrawRule === 'end_turn'
          ? `玩家 ${actor + 1} 抽了 1 張牌，依規則回合結束換下一位。`
          : `玩家 ${actor + 1} 抽了 1 張牌，無牌可出換下一位。`;
      }
      return { ok: true };
    }

    if (action?.type === 'play' && action.cardId) {
      if (this.phase !== 'play' && this.phase !== 'drawn_play') {
        return { ok: false, error: '請先完成當前選擇' };
      }
      if (this.phase === 'drawn_play' && action.cardId !== this.drawnCardId) {
        return { ok: false, error: '抽牌後只能打出剛抽到的那張牌，或點跳過' };
      }
      const actor = this.turn;
      const idx = this.hands[actor].findIndex((c) => c.id === action.cardId);
      if (idx === -1) return { ok: false, error: '手牌中找不到這張牌' };
      const card = this.hands[actor][idx];
      const top = this.discardPile[this.discardPile.length - 1];
      if (!isCardPlayable(card, top, this.activeColor, this.pendingDrawCount)) {
        return {
          ok: false,
          error: this.pendingDrawCount > 0
            ? `目前累計罰抽 +${this.pendingDrawCount}，只能疊出 +2 / +4 或點擊牌堆抽牌`
            : '此牌顏色與數字/符號皆不符',
        };
      }

      for (let i = 0; i < this.playerCount; i += 1) {
        if (i !== actor) this.lastVulnerable[i] = false;
      }

      this.hands[actor].splice(idx, 1);
      this.discardPile.push(card);
      this.drawnCardId = null;

      if (card.color === 'wild') {
        if (this.hands[actor].length === 0) {
          this._finishCardEffect(actor, card, action.chosenColor || this.activeColor);
          return { ok: true };
        }
        if (action.chosenColor && LC_COLORS.includes(action.chosenColor)) {
          this._finishCardEffect(actor, card, action.chosenColor);
          return { ok: true };
        }
        this.phase = 'choose_color';
        this.pendingWildCard = card;
        this.lastEvent = `玩家 ${actor + 1} 打出「${formatLastCard(card)}」，請選擇目標顏色！`;
        return { ok: true };
      }

      this._finishCardEffect(actor, card);
      return { ok: true };
    }

    return { ok: false, error: '無效操作' };
  }
}
