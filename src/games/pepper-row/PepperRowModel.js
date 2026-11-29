import { BaseGameModel } from '../../core/BaseGameModel.js';
import { shuffleWithSeed } from '../../core/prng.js';

export const PEPPER_VALID_PLAYER_COUNTS = Object.freeze([2, 3, 4, 5, 6]);
export const MAX_HP = 100;
export const INITIAL_PEPPERS = MAX_HP;

export function getCardSpice(num) {
  if (num === 55) return 7;
  if (num % 11 === 0) return 5;
  if (num % 10 === 0) return 3;
  if (num % 5 === 0) return 2;
  return 1;
}

export function getRowSpice(row) {
  return row.reduce((sum, n) => sum + getCardSpice(n), 0);
}

export class PepperRowModel extends BaseGameModel {
  constructor(options = {}) {
    super('pepper-row');
    this.playerCount = 2;
    this.mode = 'classic100'; // 'classic100' | 'single'
    this.reset(options);
  }

  reset(options = {}) {
    this.seed = options.seed ?? Math.floor(Math.random() * 2147483647);
    const reqPlayers = Number(options.playerCount);
    this.playerCount = PEPPER_VALID_PLAYER_COUNTS.includes(reqPlayers)
      ? reqPlayers
      : (this.playerCount || 2);
    const reqMode = options.mode;
    this.mode = reqMode === 'single' || reqMode === 'classic100'
      ? reqMode
      : (this.mode || 'classic100');

    this.scores = Array(this.playerCount).fill(INITIAL_PEPPERS);
    this.resignedSides = [];
    this.handNumber = 1;
    this.winner = null;
    this.lastRevealed = [];
    this.resolveSeq = 0;
    this.resolutionSteps = [];
    this._dealHand();
  }

  _activeSides() {
    const res = [];
    for (let i = 0; i < this.playerCount; i += 1) {
      if (!this.resignedSides.includes(i)) res.push(i);
    }
    return res;
  }

  _firstUnpickedActiveSide() {
    for (const s of this._activeSides()) {
      if (this.pendingPicks[s] === null) return s;
    }
    return this._activeSides()[0] ?? 0;
  }

  _dealHand() {
    const deck = Array.from({ length: 104 }, (_, i) => i + 1);
    const shuffled = shuffleWithSeed(deck, this.seed + this.handNumber * 1009);
    let idx = 0;
    this.hands = Array.from({ length: this.playerCount }, () => {
      const h = shuffled.slice(idx, idx + 10).sort((a, b) => a - b);
      idx += 10;
      return h;
    });
    const starters = shuffled.slice(idx, idx + 4).sort((a, b) => a - b);
    this.rows = starters.map((c) => [c]);
    this.pendingPicks = Array(this.playerCount).fill(null);
    this.resolveQueue = [];
    this.activeResolve = null;
    this.round = 1;
    this.phase = 'pick'; // 'pick' | 'choose_row'
    this.turn = this._firstUnpickedActiveSide();
    this.lastEvent = `第 ${this.handNumber} 輪發牌完成！所有玩家同時暗選 1 張牌，避開第 6 張爆辣警戒！`;
  }

  canSideAct(side, action = null) {
    if (this.winner !== null) return false;
    if (side === null || side === undefined) return true;
    if (this.resignedSides.includes(side)) return false;
    if (this.phase === 'pick') {
      return this.pendingPicks[side] === null;
    }
    if (this.phase === 'choose_row') {
      return this.turn === side;
    }
    return false;
  }

  resign(side) {
    if (this.winner !== null) return { ok: false, error: '對局已結束' };
    if (this.resignedSides.includes(side)) return { ok: false, error: '該玩家已認輸' };
    this.resignedSides.push(side);
    this.pendingPicks[side] = null;
    const active = this._activeSides();
    if (active.length <= 1) {
      this.winner = active.length === 1 ? active[0] : 'draw';
      this.lastEvent = `玩家 ${side + 1} 認輸，玩家 ${this.winner + 1} 獲勝！`;
      return { ok: true };
    }
    if (this.phase === 'choose_row' && this.turn === side) {
      // Auto-resolve with lowest spice row if resigning player was choosing
      let minIdx = 0;
      let minVal = Infinity;
      for (let i = 0; i < 4; i += 1) {
        const sp = getRowSpice(this.rows[i]);
        if (sp < minVal) { minVal = sp; minIdx = i; }
      }
      this.rows[minIdx] = [this.activeResolve.card];
      this.activeResolve = null;
      this._continueResolve();
    } else if (this.phase === 'pick') {
      if (this._allActivePicked()) {
        this._beginResolve();
      } else {
        this.turn = this._firstUnpickedActiveSide();
      }
    }
    return { ok: true };
  }

  getState() {
    const sideLabels = Array.from({ length: this.playerCount }, (_, i) => `${i + 1} 號位`);
    const pickedReady = this.pendingPicks.map((p) => p !== null);
    const activeCount = this._activeSides().length;
    const readyCount = this._activeSides().filter((s) => this.pendingPicks[s] !== null).length;

    let turnBannerText = null;
    let turnBannerSub = null;
    if (this.winner === null) {
      if (this.phase === 'pick') {
        turnBannerText = `第 ${this.handNumber} 輪 · 第 ${this.round}/10 回合：請暗選一張手牌`;
        turnBannerSub = `已選牌進度：${readyCount} / ${activeCount} 人`;
      } else if (this.phase === 'choose_row') {
        turnBannerText = `🌶️ 玩家 ${this.turn + 1} 打出 ${this.activeResolve?.card}（小於所有列尾），請選擇收下一列！`;
        turnBannerSub = '點擊上方任一列吃下該列辣椒扣血，並以自己的牌重開此列';
      }
    }

    return {
      playerCount: this.playerCount,
      sideLabels,
      mode: this.mode,
      hands: this.hands.map((h) => [...h]),
      rows: this.rows.map((r) => [...r]),
      scores: [...this.scores],
      pendingPicks: [...this.pendingPicks],
      pickedReady,
      lastRevealed: this.lastRevealed.map((x) => ({ ...x })),
      resolveSeq: this.resolveSeq,
      resolutionSteps: this.resolutionSteps.map((st) => ({
        ...st,
        takenCards: [...(st.takenCards || [])],
        rowsBefore: (st.rowsBefore || []).map((r) => [...r]),
        rowsAfter: (st.rowsAfter || []).map((r) => [...r]),
        scoresBefore: [...(st.scoresBefore || [])],
        scoresAfter: [...(st.scoresAfter || [])],
        queueAfter: (st.queueAfter || []).map((x) => ({ ...x })),
      })),
      activeResolve: this.activeResolve ? { ...this.activeResolve } : null,
      round: this.round,
      handNumber: this.handNumber,
      phase: this.phase,
      turn: this.turn,
      resignedSides: [...this.resignedSides],
      winner: this.winner,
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
    state.hands = state.hands.map((h, idx) =>
      idx === viewerSide ? h : h.map(() => ({ hidden: true })),
    );
    if (state.phase === 'pick') {
      state.pendingPicks = state.pendingPicks.map((p, idx) => {
        if (p === null) return null;
        return idx === viewerSide ? p : { hidden: true };
      });
    }
    return state;
  }

  serialize() {
    return {
      playerCount: this.playerCount,
      mode: this.mode,
      hands: this.hands.map((h) => [...h]),
      rows: this.rows.map((r) => [...r]),
      scores: [...this.scores],
      pendingPicks: [...this.pendingPicks],
      resolveQueue: this.resolveQueue.map((x) => ({ ...x })),
      activeResolve: this.activeResolve ? { ...this.activeResolve } : null,
      lastRevealed: this.lastRevealed.map((x) => ({ ...x })),
      resolveSeq: this.resolveSeq,
      resolutionSteps: this.resolutionSteps.map((st) => ({
        ...st,
        takenCards: [...(st.takenCards || [])],
        rowsBefore: (st.rowsBefore || []).map((r) => [...r]),
        rowsAfter: (st.rowsAfter || []).map((r) => [...r]),
        scoresBefore: [...(st.scoresBefore || [])],
        scoresAfter: [...(st.scoresAfter || [])],
        queueAfter: (st.queueAfter || []).map((x) => ({ ...x })),
      })),
      round: this.round,
      handNumber: this.handNumber,
      phase: this.phase,
      turn: this.turn,
      resignedSides: [...this.resignedSides],
      winner: this.winner,
      lastEvent: this.lastEvent,
      seed: this.seed,
    };
  }

  deserialize(data) {
    this.playerCount = data.playerCount ?? 2;
    this.mode = data.mode === 'single' ? 'single' : 'classic100';
    this.hands = (data.hands || []).map((h) => [...h]);
    this.rows = (data.rows || []).map((r) => [...r]);
    this.scores = [...(data.scores || Array(this.playerCount).fill(INITIAL_PEPPERS))];
    this.pendingPicks = [...(data.pendingPicks || Array(this.playerCount).fill(null))];
    this.resolveQueue = (data.resolveQueue || []).map((x) => ({ ...x }));
    this.activeResolve = data.activeResolve ? { ...data.activeResolve } : null;
    this.lastRevealed = (data.lastRevealed || []).map((x) => ({ ...x }));
    this.resolveSeq = data.resolveSeq ?? 0;
    this.resolutionSteps = (data.resolutionSteps || []).map((st) => ({
      ...st,
      takenCards: [...(st.takenCards || [])],
      rowsBefore: (st.rowsBefore || []).map((r) => [...r]),
      rowsAfter: (st.rowsAfter || []).map((r) => [...r]),
      scoresBefore: [...(st.scoresBefore || [])],
      scoresAfter: [...(st.scoresAfter || [])],
      queueAfter: (st.queueAfter || []).map((x) => ({ ...x })),
    }));
    this.round = data.round ?? 1;
    this.handNumber = data.handNumber ?? 1;
    this.phase = data.phase || 'pick';
    this.turn = data.turn ?? 0;
    this.resignedSides = [...(data.resignedSides || [])];
    this.winner = data.winner ?? null;
    this.lastEvent = data.lastEvent || '';
    this.seed = data.seed ?? 1;
  }

  _allActivePicked() {
    return this._activeSides().every((s) => this.pendingPicks[s] !== null);
  }

  _beginResolve() {
    const plays = [];
    for (const s of this._activeSides()) {
      const card = this.pendingPicks[s];
      if (card !== null) {
        plays.push({ side: s, card });
        const idx = this.hands[s].indexOf(card);
        if (idx !== -1) this.hands[s].splice(idx, 1);
      }
    }
    plays.sort((a, b) => a.card - b.card);
    this.lastRevealed = plays.map((x) => ({ ...x }));
    this.pendingPicks = Array(this.playerCount).fill(null);
    this.resolveQueue = plays;
    this.activeResolve = null;
    this.resolveSeq += 1;
    this.resolutionSteps = [];
    this._continueResolve();
  }

  _continueResolve() {
    const logs = [];
    const cloneRows = (rows) => rows.map((r) => [...r]);
    while (this.resolveQueue.length > 0) {
      const item = this.resolveQueue.shift();
      const { side, card } = item;
      const rowsBefore = cloneRows(this.rows);
      const scoresBefore = [...this.scores];

      let bestRow = -1;
      let bestTail = -1;
      for (let i = 0; i < 4; i += 1) {
        const tail = this.rows[i][this.rows[i].length - 1];
        if (tail < card && tail > bestTail) {
          bestTail = tail;
          bestRow = i;
        }
      }

      if (bestRow === -1) {
        this.phase = 'choose_row';
        this.turn = side;
        this.activeResolve = item;
        this.resolutionSteps.push({
          stepType: 'choose_row',
          side,
          card,
          rowIndex: -1,
          penalty: 0,
          takenCards: [],
          rowsBefore,
          rowsAfter: cloneRows(this.rows),
          scoresBefore,
          scoresAfter: [...this.scores],
          queueAfter: this.resolveQueue.map((x) => ({ ...x })),
        });
        this.lastEvent = `玩家 ${side + 1} 打出 ${card}，比四列尾牌都小，請選擇收下其中一列！`;
        return;
      }

      if (this.rows[bestRow].length >= 5) {
        const takenCards = [...this.rows[bestRow]];
        const penalty = getRowSpice(takenCards);
        this.scores[side] -= penalty;
        this.rows[bestRow] = [card];
        this.resolutionSteps.push({
          stepType: 'bust',
          side,
          card,
          rowIndex: bestRow,
          penalty,
          takenCards,
          rowsBefore,
          rowsAfter: cloneRows(this.rows),
          scoresBefore,
          scoresAfter: [...this.scores],
          queueAfter: this.resolveQueue.map((x) => ({ ...x })),
        });
        logs.push(`🔥 玩家 ${side + 1} (${card}) 踩中第 ${bestRow + 1} 列第 6 張，吃下 ${penalty}🌶 扣 ${penalty} HP！`);
      } else {
        this.rows[bestRow].push(card);
        this.resolutionSteps.push({
          stepType: 'place',
          side,
          card,
          rowIndex: bestRow,
          penalty: 0,
          takenCards: [],
          rowsBefore,
          rowsAfter: cloneRows(this.rows),
          scoresBefore,
          scoresAfter: [...this.scores],
          queueAfter: this.resolveQueue.map((x) => ({ ...x })),
        });
        logs.push(`玩家 ${side + 1} (${card}) 排入第 ${bestRow + 1} 列`);
      }
    }

    this.activeResolve = null;
    const active = this._activeSides();
    const hasCardsLeft = active.some((s) => this.hands[s].length > 0);
    if (hasCardsLeft) {
      this.round += 1;
      this.phase = 'pick';
      this.turn = this._firstUnpickedActiveSide();
      this.lastEvent = logs.join(' ｜ ') || '本回合結算完成，進入下一回合。';
      return;
    }

    // End of 10-round hand
    const reachedLimit = this.mode === 'single' || active.some((s) => this.scores[s] <= 0);
    if (reachedLimit) {
      let maxScore = -Infinity;
      for (const s of active) {
        if (this.scores[s] > maxScore) maxScore = this.scores[s];
      }
      const winners = active.filter((s) => this.scores[s] === maxScore);
      this.winner = winners.length === 1 ? winners[0] : 'draw';
      this.phase = 'pick';
      this.lastEvent = this.winner === 'draw'
        ? `比賽結束！多位玩家並列最高剩餘 ${maxScore} HP，平手！`
        : `🏆 比賽結束！玩家 ${this.winner + 1} 以最高剩餘 ${maxScore} HP 獲勝！`;
      return;
    }

    this.handNumber += 1;
    this._dealHand();
    this.lastEvent = `${logs.join(' ｜ ')} — 全員血量尚存，開始第 ${this.handNumber} 輪！`;
  }

  applyAction(action) {
    if (this.winner !== null) return { ok: false, error: '對局已結束' };

    if (action?.type === 'pickCard') {
      if (this.phase !== 'pick') return { ok: false, error: '目前不在選牌階段' };
      const side = action.side ?? this.turn;
      if (!Number.isInteger(side) || side < 0 || side >= this.playerCount || this.resignedSides.includes(side)) {
        return { ok: false, error: '無效玩家' };
      }
      if (this.pendingPicks[side] !== null) return { ok: false, error: '你本回合已經選過牌了' };
      const card = Number(action.card);
      if (!this.hands[side].includes(card)) return { ok: false, error: '手牌中沒有這張數字牌' };

      this.pendingPicks[side] = card;
      if (this._allActivePicked()) {
        this._beginResolve();
      } else {
        this.turn = this._firstUnpickedActiveSide();
        this.lastEvent = `玩家 ${side + 1} 已完成暗選，等待其餘玩家選牌…`;
      }
      return { ok: true };
    }

    if (action?.type === 'chooseRow') {
      if (this.phase !== 'choose_row' || !this.activeResolve) {
        return { ok: false, error: '目前不需要選擇列' };
      }
      const rowIndex = Number(action.rowIndex);
      if (!Number.isInteger(rowIndex) || rowIndex < 0 || rowIndex >= 4) {
        return { ok: false, error: '請選擇 1～4 列' };
      }
      const { side, card } = this.activeResolve;
      const rowsBefore = this.rows.map((r) => [...r]);
      const scoresBefore = [...this.scores];
      const takenCards = [...this.rows[rowIndex]];
      const penalty = getRowSpice(takenCards);
      this.scores[side] -= penalty;
      this.rows[rowIndex] = [card];
      this.activeResolve = null;
      this.resolveSeq += 1;
      this.resolutionSteps = [{
        stepType: 'take_row',
        side,
        card,
        rowIndex,
        penalty,
        takenCards,
        rowsBefore,
        rowsAfter: this.rows.map((r) => [...r]),
        scoresBefore,
        scoresAfter: [...this.scores],
        queueAfter: this.resolveQueue.map((x) => ({ ...x })),
      }];
      this._continueResolve();
      if (this.winner === null && this.phase === 'pick') {
        this.lastEvent = `🌶️ 玩家 ${side + 1} 吃下第 ${rowIndex + 1} 列 ${penalty}🌶 (-${penalty} HP) 並以 ${card} 重開該列。${this.lastEvent ? ' ' + this.lastEvent : ''}`;
      }
      return { ok: true };
    }

    return { ok: false, error: '無效操作' };
  }
}
