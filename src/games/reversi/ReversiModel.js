import { BaseGameModel } from '../../core/BaseGameModel.js';

const DIRS = [
  [-1, -1], [-1, 0], [-1, 1],
  [0, -1],           [0, 1],
  [1, -1],  [1, 0],  [1, 1],
];

export class ReversiModel extends BaseGameModel {
  constructor() {
    super('reversi');
    this.size = 8;
    this.reset();
  }

  reset() {
    this.board = Array.from({ length: 8 }, () => Array(8).fill(null));
    // Standard Reversi opening position
    this.board[3][3] = 1; // White
    this.board[3][4] = 0; // Black
    this.board[4][3] = 0; // Black
    this.board[4][4] = 1; // White
    this.turn = 0; // Black moves first
    this.winner = null;
    this.lastMove = null;
    this.lastFlipped = [];
    this.passedSide = null;
    this.moveCount = 0;
  }

  _inBounds(r, c) {
    return r >= 0 && r < 8 && c >= 0 && c < 8;
  }

  getFlips(r, c, side = this.turn) {
    if (!this._inBounds(r, c) || this.board[r][c] !== null) return [];
    const opp = 1 - side;
    const total = [];

    for (const [dr, dc] of DIRS) {
      const line = [];
      let nr = r + dr;
      let nc = c + dc;
      while (this._inBounds(nr, nc) && this.board[nr][nc] === opp) {
        line.push({ r: nr, c: nc });
        nr += dr;
        nc += dc;
      }
      if (line.length > 0 && this._inBounds(nr, nc) && this.board[nr][nc] === side) {
        total.push(...line);
      }
    }
    return total;
  }

  getLegalMoves(_from = null, side = this.turn) {
    if (this.winner !== null) return [];
    const targetSide = side === null || side === undefined ? this.turn : side;
    const moves = [];
    for (let r = 0; r < 8; r += 1) {
      for (let c = 0; c < 8; c += 1) {
        if (this.board[r][c] !== null) continue;
        const flips = this.getFlips(r, c, targetSide);
        if (flips.length > 0) {
          moves.push({ r, c, flips: flips.length });
        }
      }
    }
    return moves;
  }

  getCounts() {
    let black = 0;
    let white = 0;
    for (let r = 0; r < 8; r += 1) {
      for (let c = 0; c < 8; c += 1) {
        if (this.board[r][c] === 0) black += 1;
        else if (this.board[r][c] === 1) white += 1;
      }
    }
    return [black, white];
  }

  applyAction(action) {
    if (this.winner !== null) return { ok: false, error: '對局已結束' };
    if (action?.type !== 'place') return { ok: false, error: '無效操作' };

    const { r, c } = action;
    if (!Number.isInteger(r) || !Number.isInteger(c) || !this._inBounds(r, c)) {
      return { ok: false, error: '落子位置超出棋盤' };
    }
    if (this.board[r][c] !== null) {
      return { ok: false, error: '該格已有棋子' };
    }

    const flips = this.getFlips(r, c, this.turn);
    if (flips.length === 0) {
      return { ok: false, error: '必須夾住對手至少一顆棋子才能落子' };
    }

    const mover = this.turn;
    this.board[r][c] = mover;
    for (const f of flips) {
      this.board[f.r][f.c] = mover;
    }

    this.lastMove = { r, c };
    this.lastFlipped = flips.map((f) => ({ r: f.r, c: f.c }));
    this.moveCount += 1;
    this.passedSide = null;

    const opp = 1 - mover;
    const oppMoves = this.getLegalMoves(null, opp);
    if (oppMoves.length > 0) {
      this.turn = opp;
    } else {
      const ownMoves = this.getLegalMoves(null, mover);
      if (ownMoves.length > 0) {
        this.passedSide = opp;
        this.turn = mover;
      } else {
        const [black, white] = this.getCounts();
        if (black > white) this.winner = 0;
        else if (white > black) this.winner = 1;
        else this.winner = 'draw';
      }
    }

    return { ok: true, flipped: flips.length };
  }

  getState() {
    const counts = this.getCounts();
    const legalMoves = this.winner === null ? this.getLegalMoves(null, this.turn) : [];
    return {
      size: 8,
      board: this.board.map((row) => [...row]),
      turn: this.turn,
      counts,
      legalMoves,
      lastMove: this.lastMove ? { ...this.lastMove } : null,
      lastFlipped: this.lastFlipped.map((f) => ({ ...f })),
      passedSide: this.passedSide,
      winner: this.winner,
      moveCount: this.moveCount,
    };
  }

  serialize() {
    return {
      board: this.board.map((row) => [...row]),
      turn: this.turn,
      winner: this.winner,
      lastMove: this.lastMove,
      lastFlipped: this.lastFlipped,
      passedSide: this.passedSide,
      moveCount: this.moveCount,
    };
  }

  deserialize(data) {
    this.board = data.board.map((row) => [...row]);
    this.turn = data.turn;
    this.winner = data.winner ?? null;
    this.lastMove = data.lastMove ? { ...data.lastMove } : null;
    this.lastFlipped = (data.lastFlipped || []).map((f) => ({ ...f }));
    this.passedSide = data.passedSide ?? null;
    this.moveCount = data.moveCount ?? 0;
  }
}
