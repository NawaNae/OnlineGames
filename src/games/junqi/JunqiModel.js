import { BaseGameModel } from '../../core/BaseGameModel.js';
import { shuffleWithSeed } from '../../core/prng.js';

const ROWS = 12;
const COLS = 5;

export const JUNQI_PIECES = {
  COMMANDER: { label: '司令', rank: 40, count: 1 },
  ARMY: { label: '軍長', rank: 39, count: 1 },
  DIVISION: { label: '師長', rank: 38, count: 2 },
  BRIGADE: { label: '旅長', rank: 37, count: 2 },
  REGIMENT: { label: '團長', rank: 36, count: 2 },
  BATTALION: { label: '營長', rank: 35, count: 2 },
  COMPANY: { label: '連長', rank: 34, count: 3 },
  PLATOON: { label: '排長', rank: 33, count: 3 },
  ENGINEER: { label: '工兵', rank: 32, count: 3 },
  BOMB: { label: '炸彈', rank: 98, count: 2 },
  MINE: { label: '地雷', rank: 99, count: 3 },
  FLAG: { label: '軍旗', rank: 0, count: 1 },
};

const CAMPS = new Set([
  '2,1', '2,3', '3,2', '4,1', '4,3',
  '7,1', '7,3', '8,2', '9,1', '9,3',
]);

const HQS = new Set(['0,1', '0,3', '11,1', '11,3']);

export function isCamp(r, c) {
  return CAMPS.has(`${r},${c}`);
}

export function isHQ(r, c) {
  return HQS.has(`${r},${c}`);
}

export function isRail(r, c) {
  if (r === 1 || r === 5 || r === 6 || r === 10) return true;
  if ((c === 0 || c === 4) && r >= 1 && r <= 10) return true;
  return false;
}

function inBounds(r, c) {
  return r >= 0 && r < ROWS && c >= 0 && c < COLS;
}

function isMountainBlocked(r1, c1, r2, c2) {
  const crossing = (r1 === 5 && r2 === 6) || (r1 === 6 && r2 === 5);
  return crossing && (c1 === 1 || c1 === 3);
}

function areRailNeighbors(r1, c1, r2, c2) {
  if (!isRail(r1, c1) || !isRail(r2, c2)) return false;
  if (Math.abs(r1 - r2) + Math.abs(c1 - c2) !== 1) return false;
  if (isMountainBlocked(r1, c1, r2, c2)) return false;
  if (r1 === r2 && (r1 === 1 || r1 === 5 || r1 === 6 || r1 === 10)) return true;
  if (c1 === c2) {
    if ((c1 === 0 || c1 === 4) && Math.min(r1, r2) >= 1 && Math.max(r1, r2) <= 10) return true;
    if (c1 === 2 && ((r1 === 5 && r2 === 6) || (r1 === 6 && r2 === 5))) return true;
  }
  return false;
}

function cloneBoard(board) {
  return board.map((row) => row.map((cell) => (cell ? { ...cell } : null)));
}

function buildFormation(side, seed) {
  const rows = side === 0 ? [6, 7, 8, 9, 10, 11] : [5, 4, 3, 2, 1, 0];
  // row index relative to side: 0=frontline (6 or 5), 5=backline (11 or 0)
  const hqRow = rows[5];
  const mineRows = [rows[4], rows[5]];
  const frontRow = rows[0];

  const allSlots = [];
  for (const r of rows) {
    for (let c = 0; c < COLS; c += 1) {
      if (!isCamp(r, c)) allSlots.push({ r, c });
    }
  }
  const placed = new Map();
  const key = (r, c) => `${r},${c}`;

  // 1. Place Flag in one of the 2 HQ slots
  const hqSlots = shuffleWithSeed([{ r: hqRow, c: 1 }, { r: hqRow, c: 3 }], seed + side * 17);
  placed.set(key(hqSlots[0].r, hqSlots[0].c), { side, type: 'FLAG', rank: 0 });

  // 2. Place 3 Mines in last two rows
  const mineCandidates = shuffleWithSeed(
    allSlots.filter((s) => mineRows.includes(s.r) && !placed.has(key(s.r, s.c))),
    seed + side * 31 + 3,
  );
  for (let i = 0; i < 3; i += 1) {
    const slot = mineCandidates[i];
    placed.set(key(slot.r, slot.c), { side, type: 'MINE', rank: 99 });
  }

  // 3. Place 2 Bombs not on frontline
  const bombCandidates = shuffleWithSeed(
    allSlots.filter((s) => s.r !== frontRow && !placed.has(key(s.r, s.c))),
    seed + side * 47 + 9,
  );
  for (let i = 0; i < 2; i += 1) {
    const slot = bombCandidates[i];
    placed.set(key(slot.r, slot.c), { side, type: 'BOMB', rank: 98 });
  }

  // 4. Fill remaining 19 pieces
  const restPieces = [];
  for (const [type, info] of Object.entries(JUNQI_PIECES)) {
    if (type === 'FLAG' || type === 'MINE' || type === 'BOMB') continue;
    for (let i = 0; i < info.count; i += 1) {
      restPieces.push({ side, type, rank: info.rank });
    }
  }
  const restSlots = shuffleWithSeed(
    allSlots.filter((s) => !placed.has(key(s.r, s.c))),
    seed + side * 67 + 13,
  );
  for (let i = 0; i < restPieces.length; i += 1) {
    const slot = restSlots[i];
    placed.set(key(slot.r, slot.c), restPieces[i]);
  }
  return placed;
}

function isValidSetupPlacement(side, type, r, c) {
  const ownRow = side === 0 ? r >= 6 && r <= 11 : r >= 0 && r <= 5;
  if (!ownRow || isCamp(r, c)) return false;
  const backRow = side === 0 ? 11 : 0;
  const secondBack = side === 0 ? 10 : 1;
  const frontRow = side === 0 ? 6 : 5;
  if (type === 'FLAG') return r === backRow && (c === 1 || c === 3);
  if (type === 'MINE') return r === backRow || r === secondBack;
  if (type === 'BOMB') return r !== frontRow;
  return true;
}

export class JunqiModel extends BaseGameModel {
  constructor(options = {}) {
    super('junqi');
    this.reset(options);
  }

  reset(options = {}) {
    this.seed = options.seed ?? Math.floor(Math.random() * 2147483647);
    this.board = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
    for (const side of [0, 1]) {
      const placed = buildFormation(side, this.seed);
      for (const [k, piece] of placed.entries()) {
        const [r, c] = k.split(',').map(Number);
        this.board[r][c] = piece;
      }
    }
    this.phase = options.autoStart ? 'playing' : 'setup';
    this.ready = options.autoStart ? [true, true] : [false, false];
    this.turn = 0;
    this.winner = null;
    this.lastMove = null;
    this.lastBattle = null;
    this.flagRevealed = [false, false];
  }

  canSideAct(side, action = null) {
    if (this.winner !== null) return false;
    if (side === null || side === undefined) return true;
    if (this.phase === 'setup') {
      return !this.ready[side] && ['swap', 'randomize', 'ready'].includes(action?.type);
    }
    return this.turn === side;
  }

  getState() {
    return {
      board: cloneBoard(this.board),
      phase: this.phase,
      ready: [...this.ready],
      turn: this.turn,
      winner: this.winner,
      lastMove: this.lastMove ? { ...this.lastMove } : null,
      lastBattle: this.lastBattle ? { ...this.lastBattle } : null,
      flagRevealed: [...this.flagRevealed],
      seed: this.seed,
    };
  }

  getPublicStateFor(viewerSide) {
    const full = this.getState();
    if (viewerSide === null || viewerSide === undefined || this.winner !== null) {
      return full;
    }
    full.board = full.board.map((row) =>
      row.map((p) => {
        if (!p || p.side === viewerSide) return p;
        if (p.type === 'FLAG' && this.flagRevealed[p.side]) {
          return { ...p, revealed: true };
        }
        return { side: p.side, type: 'HIDDEN', rank: null, hidden: true };
      }),
    );
    return full;
  }

  serialize() {
    return this.getState();
  }

  deserialize(data) {
    this.board = cloneBoard(data.board);
    this.phase = data.phase ?? 'playing';
    this.ready = [...(data.ready || [true, true])];
    this.turn = data.turn ?? 0;
    this.winner = data.winner ?? null;
    this.lastMove = data.lastMove ? { ...data.lastMove } : null;
    this.lastBattle = data.lastBattle ? { ...data.lastBattle } : null;
    this.flagRevealed = [...(data.flagRevealed || [false, false])];
    this.seed = data.seed ?? 1;
  }

  getLegalMoves(from, viewerSide = null) {
    if (this.winner !== null || !from) return [];
    const { r, c } = from;
    if (!inBounds(r, c)) return [];
    const piece = this.board[r][c];
    if (!piece) return [];

    if (this.phase === 'setup') {
      const side = viewerSide ?? piece.side;
      if (piece.side !== side || this.ready[side]) return [];
      const swaps = [];
      const rowStart = side === 0 ? 6 : 0;
      const rowEnd = side === 0 ? 11 : 5;
      for (let nr = rowStart; nr <= rowEnd; nr += 1) {
        for (let nc = 0; nc < COLS; nc += 1) {
          if (nr === r && nc === c) continue;
          const target = this.board[nr][nc];
          if (!target || target.side !== side) continue;
          if (
            isValidSetupPlacement(side, piece.type, nr, nc) &&
            isValidSetupPlacement(side, target.type, r, c)
          ) {
            swaps.push({ r: nr, c: nc });
          }
        }
      }
      return swaps;
    }

    if (piece.side !== this.turn) return [];
    if (piece.type === 'FLAG' || piece.type === 'MINE' || isHQ(r, c)) return [];

    const targets = new Map();
    const tryAdd = (nr, nc) => {
      const t = this.board[nr][nc];
      if (!t) {
        targets.set(`${nr},${nc}`, { r: nr, c: nc });
        return 'empty';
      }
      if (t.side !== piece.side && !isCamp(nr, nc)) {
        targets.set(`${nr},${nc}`, { r: nr, c: nc });
      }
      return 'blocked';
    };

    // 1. Road steps (orthogonal + diagonal when entering/leaving camp)
    const orth = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (const [dr, dc] of orth) {
      const nr = r + dr;
      const nc = c + dc;
      if (!inBounds(nr, nc) || isMountainBlocked(r, c, nr, nc)) continue;
      tryAdd(nr, nc);
    }
    const diag = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
    for (const [dr, dc] of diag) {
      const nr = r + dr;
      const nc = c + dc;
      if (!inBounds(nr, nc)) continue;
      if (isCamp(r, c) || isCamp(nr, nc)) tryAdd(nr, nc);
    }

    // 2. Railway movement
    if (isRail(r, c)) {
      if (piece.type === 'ENGINEER') {
        const visited = new Set([`${r},${c}`]);
        const queue = [{ r, c }];
        while (queue.length > 0) {
          const cur = queue.shift();
          for (const [dr, dc] of orth) {
            const nr = cur.r + dr;
            const nc = cur.c + dc;
            const k = `${nr},${nc}`;
            if (!inBounds(nr, nc) || visited.has(k)) continue;
            if (!areRailNeighbors(cur.r, cur.c, nr, nc)) continue;
            visited.add(k);
            const status = tryAdd(nr, nc);
            if (status === 'empty') queue.push({ r: nr, c: nc });
          }
        }
      } else {
        for (const [dr, dc] of orth) {
          let cr = r;
          let cc = c;
          while (true) {
            const nr = cr + dr;
            const nc = cc + dc;
            if (!inBounds(nr, nc) || !areRailNeighbors(cr, cc, nr, nc)) break;
            const status = tryAdd(nr, nc);
            if (status !== 'empty') break;
            cr = nr;
            cc = nc;
          }
        }
      }
    }

    return [...targets.values()];
  }

  _hasAnyMove(side) {
    const prev = this.turn;
    this.turn = side;
    let ok = false;
    for (let r = 0; r < ROWS && !ok; r += 1) {
      for (let c = 0; c < COLS && !ok; c += 1) {
        const p = this.board[r][c];
        if (p && p.side === side && this.getLegalMoves({ r, c }).length > 0) ok = true;
      }
    }
    this.turn = prev;
    return ok;
  }

  applyAction(action) {
    if (this.winner !== null) return { ok: false, error: '對局已結束' };

    if (this.phase === 'setup') {
      if (action?.type === 'swap' && action.from && action.to) {
        const { from, to } = action;
        const p1 = this.board[from.r]?.[from.c];
        const p2 = this.board[to.r]?.[to.c];
        if (!p1 || !p2 || p1.side !== p2.side) return { ok: false, error: '只能交換己方棋子' };
        if (this.ready[p1.side]) return { ok: false, error: '已準備就緒，無法更動佈陣' };
        if (
          !isValidSetupPlacement(p1.side, p1.type, to.r, to.c) ||
          !isValidSetupPlacement(p2.side, p2.type, from.r, from.c)
        ) {
          return { ok: false, error: '不符軍旗/地雷/炸彈佈陣規定' };
        }
        this.board[from.r][from.c] = p2;
        this.board[to.r][to.c] = p1;
        return { ok: true };
      }

      if (action?.type === 'randomize') {
        const side = action.side ?? 0;
        if (this.ready[side]) return { ok: false, error: '已準備就緒' };
        const nextSeed = action.seed ?? ((this.seed + 97) % 2147483647);
        const rows = side === 0 ? [6, 7, 8, 9, 10, 11] : [0, 1, 2, 3, 4, 5];
        for (const r of rows) {
          for (let c = 0; c < COLS; c += 1) this.board[r][c] = null;
        }
        const placed = buildFormation(side, nextSeed);
        for (const [k, piece] of placed.entries()) {
          const [r, c] = k.split(',').map(Number);
          this.board[r][c] = piece;
        }
        return { ok: true };
      }

      if (action?.type === 'ready') {
        const side = action.side ?? 0;
        this.ready[side] = true;
        if (this.ready[0] && this.ready[1]) this.phase = 'playing';
        return { ok: true };
      }
      return { ok: false, error: '請先完成佈陣並點擊準備' };
    }

    if (action?.type !== 'move' || !action.from || !action.to) {
      return { ok: false, error: '無效的移動指令' };
    }
    const { from, to } = action;
    const legal = this.getLegalMoves(from);
    if (!legal.some((m) => m.r === to.r && m.c === to.c)) {
      return { ok: false, error: '此步不符合陸軍棋移動規則' };
    }

    const attacker = this.board[from.r][from.c];
    const defender = this.board[to.r][to.c];
    this.board[from.r][from.c] = null;
    let outcome = 'move';

    if (!defender) {
      this.board[to.r][to.c] = attacker;
    } else if (defender.type === 'FLAG') {
      this.board[to.r][to.c] = attacker;
      this.winner = attacker.side;
      outcome = 'flag';
    } else if (attacker.type === 'BOMB' || defender.type === 'BOMB') {
      this.board[to.r][to.c] = null;
      if (attacker.type === 'COMMANDER') this.flagRevealed[attacker.side] = true;
      if (defender.type === 'COMMANDER') this.flagRevealed[defender.side] = true;
      outcome = 'draw';
    } else if (defender.type === 'MINE') {
      if (attacker.type === 'ENGINEER') {
        this.board[to.r][to.c] = attacker;
        outcome = 'win';
      } else {
        if (attacker.type === 'COMMANDER') this.flagRevealed[attacker.side] = true;
        outcome = 'lose';
      }
    } else if (attacker.rank > defender.rank) {
      this.board[to.r][to.c] = attacker;
      if (defender.type === 'COMMANDER') this.flagRevealed[defender.side] = true;
      outcome = 'win';
    } else if (attacker.rank < defender.rank) {
      if (attacker.type === 'COMMANDER') this.flagRevealed[attacker.side] = true;
      outcome = 'lose';
    } else {
      this.board[to.r][to.c] = null;
      if (attacker.type === 'COMMANDER') this.flagRevealed[attacker.side] = true;
      if (defender.type === 'COMMANDER') this.flagRevealed[defender.side] = true;
      outcome = 'draw';
    }

    this.lastMove = { from: { ...from }, to: { ...to } };
    this.lastBattle = defender ? { outcome, attackerSide: attacker.side } : null;

    if (this.winner === null) {
      const prev = this.turn;
      this.turn = 1 - prev;
      if (!this._hasAnyMove(this.turn)) {
        this.winner = prev;
      }
    }
    return { ok: true };
  }
}
