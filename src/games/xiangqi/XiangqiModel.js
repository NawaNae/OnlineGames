import { BaseGameModel } from '../../core/BaseGameModel.js';

const ROWS = 10;
const COLS = 9;

export const XIANGQI_LABELS = {
  0: { K: '帥', A: '仕', E: '相', N: '傌', R: '俥', C: '炮', P: '兵' },
  1: { K: '將', A: '士', E: '象', N: '馬', R: '車', C: '砲', P: '卒' },
};

function inBounds(r, c) {
  return r >= 0 && r < ROWS && c >= 0 && c < COLS;
}

function inPalace(r, c, side) {
  if (c < 3 || c > 5) return false;
  return side === 0 ? r >= 7 && r <= 9 : r >= 0 && r <= 2;
}

function cloneBoard(board) {
  return board.map((row) => row.map((cell) => (cell ? { ...cell } : null)));
}

function createInitialBoard() {
  const b = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
  const back = ['R', 'N', 'E', 'A', 'K', 'A', 'E', 'N', 'R'];
  for (let c = 0; c < COLS; c += 1) {
    b[0][c] = { side: 1, type: back[c] };
    b[9][c] = { side: 0, type: back[c] };
  }
  b[2][1] = { side: 1, type: 'C' };
  b[2][7] = { side: 1, type: 'C' };
  b[7][1] = { side: 0, type: 'C' };
  b[7][7] = { side: 0, type: 'C' };
  for (const c of [0, 2, 4, 6, 8]) {
    b[3][c] = { side: 1, type: 'P' };
    b[6][c] = { side: 0, type: 'P' };
  }
  return b;
}

export class XiangqiModel extends BaseGameModel {
  constructor() {
    super('xiangqi');
    this.reset();
  }

  reset() {
    this.board = createInitialBoard();
    this.turn = 0; // 0 = Red, 1 = Black
    this.winner = null;
    this.lastMove = null;
    this.moveCount = 0;
    this.inCheck = false;
  }

  getState() {
    return {
      board: cloneBoard(this.board),
      turn: this.turn,
      winner: this.winner,
      lastMove: this.lastMove ? { ...this.lastMove } : null,
      moveCount: this.moveCount,
      inCheck: this.inCheck,
    };
  }

  serialize() {
    return this.getState();
  }

  deserialize(data) {
    this.board = cloneBoard(data.board);
    this.turn = data.turn ?? 0;
    this.winner = data.winner ?? null;
    this.lastMove = data.lastMove ? { ...data.lastMove } : null;
    this.moveCount = data.moveCount ?? 0;
    this.inCheck = this._isInCheck(this.board, this.turn);
  }

  _pseudoMoves(board, r, c) {
    const p = board[r][c];
    if (!p) return [];
    const { side, type } = p;
    const moves = [];
    const pushIfValid = (nr, nc) => {
      if (!inBounds(nr, nc)) return;
      const target = board[nr][nc];
      if (!target || target.side !== side) moves.push({ r: nr, c: nc });
    };

    if (type === 'K') {
      for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nr = r + dr;
        const nc = c + dc;
        if (inPalace(nr, nc, side)) pushIfValid(nr, nc);
      }
    } else if (type === 'A') {
      for (const [dr, dc] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const nr = r + dr;
        const nc = c + dc;
        if (inPalace(nr, nc, side)) pushIfValid(nr, nc);
      }
    } else if (type === 'E') {
      for (const [dr, dc] of [[2, 2], [2, -2], [-2, 2], [-2, -2]]) {
        const nr = r + dr;
        const nc = c + dc;
        const eyeR = r + dr / 2;
        const eyeC = c + dc / 2;
        if (!inBounds(nr, nc)) continue;
        if (side === 0 && nr < 5) continue;
        if (side === 1 && nr > 4) continue;
        if (board[eyeR][eyeC]) continue;
        pushIfValid(nr, nc);
      }
    } else if (type === 'N') {
      const steps = [
        [-2, -1, -1, 0], [-2, 1, -1, 0],
        [2, -1, 1, 0], [2, 1, 1, 0],
        [-1, -2, 0, -1], [1, -2, 0, -1],
        [-1, 2, 0, 1], [1, 2, 0, 1],
      ];
      for (const [dr, dc, lr, lc] of steps) {
        const nr = r + dr;
        const nc = c + dc;
        if (!inBounds(nr, nc) || board[r + lr][c + lc]) continue;
        pushIfValid(nr, nc);
      }
    } else if (type === 'R') {
      for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        let nr = r + dr;
        let nc = c + dc;
        while (inBounds(nr, nc)) {
          const target = board[nr][nc];
          if (!target) {
            moves.push({ r: nr, c: nc });
          } else {
            if (target.side !== side) moves.push({ r: nr, c: nc });
            break;
          }
          nr += dr;
          nc += dc;
        }
      }
    } else if (type === 'C') {
      for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        let nr = r + dr;
        let nc = c + dc;
        let jumped = false;
        while (inBounds(nr, nc)) {
          const target = board[nr][nc];
          if (!jumped) {
            if (!target) moves.push({ r: nr, c: nc });
            else jumped = true;
          } else if (target) {
            if (target.side !== side) moves.push({ r: nr, c: nc });
            break;
          }
          nr += dr;
          nc += dc;
        }
      }
    } else if (type === 'P') {
      const forward = side === 0 ? -1 : 1;
      pushIfValid(r + forward, c);
      const crossedRiver = side === 0 ? r <= 4 : r >= 5;
      if (crossedRiver) {
        pushIfValid(r, c - 1);
        pushIfValid(r, c + 1);
      }
    }
    return moves;
  }

  _findKing(board, side) {
    for (let r = 0; r < ROWS; r += 1) {
      for (let c = 0; c < COLS; c += 1) {
        const p = board[r][c];
        if (p && p.side === side && p.type === 'K') return { r, c };
      }
    }
    return null;
  }

  _kingsFacing(board) {
    const k0 = this._findKing(board, 0);
    const k1 = this._findKing(board, 1);
    if (!k0 || !k1 || k0.c !== k1.c) return false;
    const minR = Math.min(k0.r, k1.r);
    const maxR = Math.max(k0.r, k1.r);
    for (let r = minR + 1; r < maxR; r += 1) {
      if (board[r][k0.c]) return false;
    }
    return true;
  }

  _isInCheck(board, side) {
    const king = this._findKing(board, side);
    if (!king) return true;
    if (this._kingsFacing(board)) return true;
    const enemy = 1 - side;
    for (let r = 0; r < ROWS; r += 1) {
      for (let c = 0; c < COLS; c += 1) {
        const p = board[r][c];
        if (!p || p.side !== enemy) continue;
        const targets = this._pseudoMoves(board, r, c);
        if (targets.some((t) => t.r === king.r && t.c === king.c)) return true;
      }
    }
    return false;
  }

  getLegalMoves(from) {
    if (this.winner !== null || !from) return [];
    const { r, c } = from;
    if (!inBounds(r, c)) return [];
    const piece = this.board[r][c];
    if (!piece || piece.side !== this.turn) return [];

    return this._pseudoMoves(this.board, r, c).filter((to) => {
      const next = cloneBoard(this.board);
      next[to.r][to.c] = next[r][c];
      next[r][c] = null;
      return !this._isInCheck(next, piece.side);
    });
  }

  _hasAnyLegalMove(side) {
    const prevTurn = this.turn;
    this.turn = side;
    let found = false;
    for (let r = 0; r < ROWS && !found; r += 1) {
      for (let c = 0; c < COLS && !found; c += 1) {
        const p = this.board[r][c];
        if (p && p.side === side && this.getLegalMoves({ r, c }).length > 0) {
          found = true;
        }
      }
    }
    this.turn = prevTurn;
    return found;
  }

  applyAction(action) {
    if (this.winner !== null) return { ok: false, error: '對局已結束' };
    if (action?.type !== 'move' || !action.from || !action.to) {
      return { ok: false, error: '無效的移動指令' };
    }
    const { from, to } = action;
    const legal = this.getLegalMoves(from);
    if (!legal.some((m) => m.r === to.r && m.c === to.c)) {
      return { ok: false, error: '此步不符合象棋規則' };
    }

    const movingSide = this.turn;
    this.board[to.r][to.c] = this.board[from.r][from.c];
    this.board[from.r][from.c] = null;
    this.lastMove = { from: { ...from }, to: { ...to } };
    this.moveCount += 1;
    this.turn = 1 - movingSide;
    this.inCheck = this._isInCheck(this.board, this.turn);

    if (!this._hasAnyLegalMove(this.turn)) {
      this.winner = movingSide;
    }
    return { ok: true };
  }
}
