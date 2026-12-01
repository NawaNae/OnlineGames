import { BaseGameModel } from '../../core/BaseGameModel.js';
import { createPRNG } from '../../core/prng.js';

export const LD_VALID_PLAYER_COUNTS = Object.freeze([2, 3, 4, 5, 6]);
export const LD_STARTING_DICE_OPTIONS = Object.freeze([3, 5]);

const FACE_EMOJI = ['', '⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];

export function isValidHigherBid(prevBid, nextBid, totalDice) {
  if (!nextBid || typeof nextBid !== 'object') {
    return { ok: false, error: '請輸入有效的叫骰數量與點數' };
  }
  const quantity = Number(nextBid.quantity);
  const face = Number(nextBid.face);
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > totalDice) {
    return { ok: false, error: `數量需介於 1 至場上總骰數 ${totalDice} 顆之間` };
  }
  if (!Number.isInteger(face) || face < 1 || face > 6) {
    return { ok: false, error: '骰子點數需介於 1 至 6 之間' };
  }
  if (!prevBid) return { ok: true };

  if (quantity > prevBid.quantity) return { ok: true };
  if (quantity === prevBid.quantity && face > prevBid.face) return { ok: true };
  return {
    ok: false,
    error: `叫價必須嚴格大於上家（${prevBid.quantity} 個 ${prevBid.face} 點）：需增加數量，或同數量提高點數`,
  };
}

export function countMatchingDice(hands, face, { wildOnes = true, onesBroken = false } = {}) {
  const wildActive = Boolean(wildOnes && !onesBroken && face !== 1);
  let directCount = 0;
  let wildCount = 0;
  const perSide = (hands || []).map((dice, side) => {
    const directIndices = [];
    const wildIndices = [];
    (dice || []).forEach((val, idx) => {
      if (val === face) {
        directIndices.push(idx);
        directCount += 1;
      } else if (wildActive && val === 1) {
        wildIndices.push(idx);
        wildCount += 1;
      }
    });
    return {
      side,
      dice: [...(dice || [])],
      directIndices,
      wildIndices,
      matchCount: directIndices.length + wildIndices.length,
    };
  });

  return {
    total: directCount + wildCount,
    directCount,
    wildCount,
    wildActive,
    perSide,
  };
}

export class LiarsDiceModel extends BaseGameModel {
  constructor(options = {}) {
    super('liars-dice');
    this.playerCount = 2;
    this.options = {
      startingDice: 5,
      wildOnes: true,
      allowSpotOn: true,
    };
    this.reset(options);
  }

  reset(options = {}) {
    this.seed = options.seed ?? Math.floor(Math.random() * 2147483647);
    const reqPlayers = Number(options.playerCount);
    this.playerCount = LD_VALID_PLAYER_COUNTS.includes(reqPlayers)
      ? reqPlayers
      : (this.playerCount || 2);

    const reqDice = Number(options.startingDice);
    const startingDice = LD_STARTING_DICE_OPTIONS.includes(reqDice)
      ? reqDice
      : (this.options.startingDice || 5);
    const wildOnes = options.wildOnes !== undefined
      ? Boolean(options.wildOnes)
      : (this.options.wildOnes ?? true);
    const allowSpotOn = options.allowSpotOn !== undefined
      ? Boolean(options.allowSpotOn)
      : (this.options.allowSpotOn ?? true);

    this.options = { startingDice, wildOnes, allowSpotOn };
    this.rngCounter = 0;
    this.diceCounts = Array(this.playerCount).fill(startingDice);
    this.resignedSides = [];
    this.winner = null;
    this.round = 1;
    this.rollSeq = 0;
    this.bidSeq = 0;
    this.revealSeq = 0;
    this.nextStarter = 0;

    this._startRound(0);
    const wildText = this.options.wildOnes ? '（1 點百搭，喊 1 則破齋）' : '（純齋局：1 點不百搭）';
    this.lastEvent = `第 1 回合開局！全員搖骰完畢${wildText}，輪到 1 號位先叫骰！`;
  }

  _nextDie() {
    this.rngCounter += 1;
    const rand = createPRNG((this.seed ^ (this.rngCounter * 2654435761)) >>> 0);
    return Math.floor(rand() * 6) + 1;
  }

  _survivingSides() {
    const list = [];
    for (let s = 0; s < this.playerCount; s += 1) {
      if (!this.resignedSides.includes(s) && this.diceCounts[s] > 0) {
        list.push(s);
      }
    }
    return list;
  }

  _nextSurvivingSide(fromSide) {
    for (let step = 1; step <= this.playerCount; step += 1) {
      const cand = (fromSide + step) % this.playerCount;
      if (!this.resignedSides.includes(cand) && this.diceCounts[cand] > 0) {
        return cand;
      }
    }
    return fromSide;
  }

  _totalActiveDice() {
    let total = 0;
    for (let s = 0; s < this.playerCount; s += 1) {
      if (!this.resignedSides.includes(s)) total += this.diceCounts[s];
    }
    return total;
  }

  _startRound(starterSide) {
    this.hands = Array.from({ length: this.playerCount }, (_, s) => {
      if (this.resignedSides.includes(s) || this.diceCounts[s] <= 0) return [];
      const arr = [];
      for (let i = 0; i < this.diceCounts[s]; i += 1) {
        arr.push(this._nextDie());
      }
      arr.sort((a, b) => a - b);
      return arr;
    });
    this.phase = 'bidding';
    this.currentBid = null;
    this.bidHistory = [];
    this.onesBroken = false;
    this.lastReveal = null;
    this.rollSeq += 1;
    const survivors = this._survivingSides();
    this.turn = survivors.includes(starterSide) ? starterSide : (survivors[0] ?? 0);
  }

  _checkVictoryAfterLoss(loserSide) {
    const survivors = this._survivingSides();
    if (survivors.length <= 1) {
      this.winner = survivors.length === 1 ? survivors[0] : 'draw';
      return true;
    }
    this.nextStarter = this.diceCounts[loserSide] > 0 && !this.resignedSides.includes(loserSide)
      ? loserSide
      : this._nextSurvivingSide(loserSide);
    return false;
  }

  canSideAct(side, action = null) {
    if (this.winner !== null) return false;
    if (side === null || side === undefined) return true;
    if (!Number.isInteger(side) || side < 0 || side >= this.playerCount) return false;
    if (this.resignedSides.includes(side)) return false;

    if (this.phase === 'reveal') {
      return !action || action.type === 'nextRound';
    }
    if (this.phase === 'bidding') {
      return this.turn === side && this.diceCounts[side] > 0;
    }
    return false;
  }

  applyAction(action) {
    if (this.winner !== null) return { ok: false, error: '對局已結束' };
    if (!action || typeof action !== 'object') return { ok: false, error: '無效操作' };

    if (action.type === 'bid') {
      if (this.phase !== 'bidding') return { ok: false, error: '目前不在叫骰階段' };
      const side = action.side ?? this.turn;
      if (side !== this.turn || this.resignedSides.includes(side) || this.diceCounts[side] <= 0) {
        return { ok: false, error: '目前尚未輪到該玩家叫骰' };
      }

      const quantity = Number(action.quantity);
      const face = Number(action.face);
      const check = isValidHigherBid(this.currentBid, { quantity, face }, this._totalActiveDice());
      if (!check.ok) return check;

      let brokeWild = false;
      if (face === 1 && this.options.wildOnes && !this.onesBroken) {
        this.onesBroken = true;
        brokeWild = true;
      }

      const bidEntry = { side, quantity, face, brokeWild };
      this.currentBid = { side, quantity, face };
      this.bidHistory.push(bidEntry);
      this.bidSeq += 1;
      this.turn = this._nextSurvivingSide(side);

      const breakNote = brokeWild ? '（⚡ 破齋！本回合 1 點不再百搭）' : '';
      this.lastEvent = `${side + 1} 號位叫了「${quantity} 個 ${face} 點 ${FACE_EMOJI[face]}」${breakNote}，輪到 ${this.turn + 1} 號位！`;
      return { ok: true };
    }

    if (action.type === 'challenge' || action.type === 'spotOn') {
      if (this.phase !== 'bidding') return { ok: false, error: '目前不在叫骰階段' };
      if (action.type === 'spotOn' && !this.options.allowSpotOn) {
        return { ok: false, error: '本局未開啟「剛好！」規則' };
      }
      if (!this.currentBid) {
        return { ok: false, error: '尚無上家叫價，無法開骰' };
      }
      const side = action.side ?? this.turn;
      if (side !== this.turn || this.resignedSides.includes(side) || this.diceCounts[side] <= 0) {
        return { ok: false, error: '目前尚未輪到該玩家行動' };
      }

      const bid = { ...this.currentBid };
      const bidderSide = bid.side;
      const tally = countMatchingDice(this.hands, bid.face, {
        wildOnes: this.options.wildOnes,
        onesBroken: this.onesBroken,
      });

      const countFormula = tally.wildActive
        ? `直接 ${bid.face} 點（${tally.directCount} 顆）＋ 百搭 1 點（${tally.wildCount} 顆）＝ 共 ${tally.total} 顆`
        : (this.options.wildOnes && this.onesBroken && bid.face !== 1
          ? `本回合已破齋（1 不百搭），僅計 ${bid.face} 點 ＝ 共 ${tally.total} 顆`
          : `場上共 ${tally.total} 顆 ${bid.face} 點`);

      let outcome;
      let loserSide;
      let gainedSide = null;
      let reasonTitle;
      let reasonMath;
      let reasonDetail;

      if (action.type === 'challenge') {
        if (tally.total >= bid.quantity) {
          outcome = 'caller_loses';
          loserSide = side;
          reasonTitle = '沒有吹牛！叫價成立！';
          reasonMath = `實際 ${tally.total} 顆 ≥ 叫價 ${bid.quantity} 顆`;
          reasonDetail = `${countFormula}。達標成立，抓人失敗的 ${side + 1} 號位失去 1 顆骰子！`;
        } else {
          outcome = 'bidder_loses';
          loserSide = bidderSide;
          reasonTitle = '抓到吹牛！叫價不成立！';
          reasonMath = `實際 ${tally.total} 顆 < 叫價 ${bid.quantity} 顆`;
          reasonDetail = `${countFormula}。數量不足，吹牛的 ${bidderSide + 1} 號位失去 1 顆骰子！`;
        }
        this.diceCounts[loserSide] = Math.max(0, this.diceCounts[loserSide] - 1);
      } else {
        // spotOn (剛好！)
        if (tally.total === bid.quantity) {
          outcome = 'spot_on_hit';
          loserSide = bidderSide;
          this.diceCounts[loserSide] = Math.max(0, this.diceCounts[loserSide] - 1);
          if (this.diceCounts[side] < this.options.startingDice) {
            this.diceCounts[side] += 1;
            gainedSide = side;
          }
          reasonTitle = '神準命中「剛好」！';
          reasonMath = `實際 ${tally.total} 顆 ＝ 叫價 ${bid.quantity} 顆`;
          const healNote = gainedSide !== null ? `，且 ${side + 1} 號位回復 1 顆骰子` : '';
          reasonDetail = `${countFormula}。分毫不差！原叫價者 ${bidderSide + 1} 號位失去 1 顆骰子${healNote}！`;
        } else {
          outcome = 'caller_loses';
          loserSide = side;
          this.diceCounts[loserSide] = Math.max(0, this.diceCounts[loserSide] - 1);
          reasonTitle = '「剛好」猜錯了！';
          reasonMath = `實際 ${tally.total} 顆 ≠ 叫價 ${bid.quantity} 顆`;
          reasonDetail = `${countFormula}。並非剛好 ${bid.quantity} 顆，喊剛好的 ${side + 1} 號位失去 1 顆骰子！`;
        }
      }

      const eliminatedSide = this.diceCounts[loserSide] === 0 ? loserSide : null;
      this.phase = 'reveal';
      this.revealSeq += 1;
      this.lastReveal = {
        seq: this.revealSeq,
        type: action.type,
        callerSide: side,
        bidderSide,
        bid,
        wildActive: tally.wildActive,
        onesBroken: this.onesBroken,
        directCount: tally.directCount,
        wildCount: tally.wildCount,
        actualCount: tally.total,
        perSide: tally.perSide,
        outcome,
        loserSide,
        gainedSide,
        eliminatedSide,
        reasonTitle,
        reasonMath,
        reasonDetail,
        countFormula,
      };

      const ended = this._checkVictoryAfterLoss(loserSide);
      if (ended && this.winner !== null && this.winner !== 'draw') {
        this.lastEvent = `🏆 ${reasonTitle}（${reasonMath}）${this.winner + 1} 號位成為最後贏家！`;
      } else {
        const elimNote = eliminatedSide !== null ? ` 💀 ${eliminatedSide + 1} 號位骰子歸零淘汰！` : '';
        this.lastEvent = `🎲 開骰結果：${reasonTitle}（${reasonMath}）。${elimNote}確認明細後點擊進入下一回合！`;
      }
      return { ok: true };
    }

    if (action.type === 'nextRound') {
      if (this.phase !== 'reveal') return { ok: false, error: '目前不在開骰結算階段' };
      this.round += 1;
      this._startRound(this.nextStarter);
      this.lastEvent = `第 ${this.round} 回合開始！全場共剩 ${this._totalActiveDice()} 顆骰子，輪到 ${this.turn + 1} 號位先叫骰！`;
      return { ok: true };
    }

    return { ok: false, error: '未知操作' };
  }

  resign(side) {
    if (this.winner !== null) return { ok: false, error: '對局已結束' };
    if (!Number.isInteger(side) || side < 0 || side >= this.playerCount) {
      return { ok: false, error: '無效玩家' };
    }
    if (this.resignedSides.includes(side)) return { ok: false, error: '該玩家已認輸' };

    this.resignedSides.push(side);
    this.diceCounts[side] = 0;
    this.hands[side] = [];

    const survivors = this._survivingSides();
    if (survivors.length <= 1) {
      this.winner = survivors.length === 1 ? survivors[0] : 'draw';
      this.lastEvent = this.winner === 'draw'
        ? '對局結束，平手。'
        : `${side + 1} 號位認輸，${this.winner + 1} 號位獲勝！`;
      return { ok: true };
    }

    if (this.phase === 'bidding') {
      if (this.currentBid && this.currentBid.side === side) {
        // Resigned player held the current bid; reset bidding cleanly for remaining players
        this.currentBid = null;
        this.bidHistory = [];
        this.onesBroken = false;
      }
      if (this.turn === side) {
        this.turn = this._nextSurvivingSide(side);
      }
    }
    this.lastEvent = `${side + 1} 號位已退出，對局繼續！`;
    return { ok: true };
  }

  getState() {
    const sideLabels = Array.from({ length: this.playerCount }, (_, i) => `${i + 1}號位`);
    return {
      playerCount: this.playerCount,
      sideLabels,
      options: { ...this.options },
      phase: this.phase,
      round: this.round,
      turn: this.turn,
      diceCounts: [...this.diceCounts],
      totalActiveDice: this._totalActiveDice(),
      hands: this.hands.map((h) => [...h]),
      currentBid: this.currentBid ? { ...this.currentBid } : null,
      bidHistory: this.bidHistory.map((b) => ({ ...b })),
      onesBroken: this.onesBroken,
      wildCurrentlyActive: Boolean(this.options.wildOnes && !this.onesBroken),
      lastReveal: this.lastReveal
        ? {
          ...this.lastReveal,
          bid: { ...this.lastReveal.bid },
          perSide: this.lastReveal.perSide.map((p) => ({
            ...p,
            dice: [...p.dice],
            directIndices: [...p.directIndices],
            wildIndices: [...p.wildIndices],
          })),
        }
        : null,
      rollSeq: this.rollSeq,
      bidSeq: this.bidSeq,
      revealSeq: this.revealSeq,
      resignedSides: [...this.resignedSides],
      winner: this.winner,
      lastEvent: this.lastEvent,
      seed: this.seed,
    };
  }

  getPublicStateFor(viewerSide) {
    const st = this.getState();
    if (st.phase === 'reveal' || st.winner !== null || viewerSide === null || viewerSide === undefined) {
      return st;
    }
    st.hands = st.hands.map((hand, s) => (
      s === viewerSide ? hand : Array(hand.length).fill(null)
    ));
    return st;
  }

  serialize() {
    return {
      playerCount: this.playerCount,
      options: { ...this.options },
      phase: this.phase,
      round: this.round,
      turn: this.turn,
      nextStarter: this.nextStarter,
      diceCounts: [...this.diceCounts],
      hands: this.hands.map((h) => [...h]),
      currentBid: this.currentBid ? { ...this.currentBid } : null,
      bidHistory: this.bidHistory.map((b) => ({ ...b })),
      onesBroken: this.onesBroken,
      lastReveal: this.lastReveal,
      rollSeq: this.rollSeq,
      bidSeq: this.bidSeq,
      revealSeq: this.revealSeq,
      rngCounter: this.rngCounter,
      resignedSides: [...this.resignedSides],
      winner: this.winner,
      lastEvent: this.lastEvent,
      seed: this.seed,
    };
  }

  deserialize(data) {
    this.playerCount = data.playerCount ?? 2;
    this.options = {
      startingDice: data.options?.startingDice ?? 5,
      wildOnes: data.options?.wildOnes ?? true,
      allowSpotOn: data.options?.allowSpotOn ?? true,
    };
    this.phase = data.phase || 'bidding';
    this.round = data.round ?? 1;
    this.turn = data.turn ?? 0;
    this.nextStarter = data.nextStarter ?? 0;
    this.diceCounts = [...(data.diceCounts || Array(this.playerCount).fill(this.options.startingDice))];
    this.hands = (data.hands || []).map((h) => [...h]);
    this.currentBid = data.currentBid ? { ...data.currentBid } : null;
    this.bidHistory = (data.bidHistory || []).map((b) => ({ ...b }));
    this.onesBroken = Boolean(data.onesBroken);
    this.lastReveal = data.lastReveal || null;
    this.rollSeq = data.rollSeq ?? 0;
    this.bidSeq = data.bidSeq ?? 0;
    this.revealSeq = data.revealSeq ?? 0;
    this.rngCounter = data.rngCounter ?? 0;
    this.resignedSides = [...(data.resignedSides || [])];
    this.winner = data.winner ?? null;
    this.lastEvent = data.lastEvent || '';
    this.seed = data.seed ?? 1;
  }
}
