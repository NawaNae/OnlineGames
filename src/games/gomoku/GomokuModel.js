import { BaseGameModel } from '../../core/BaseGameModel.js';

const AXES = [
  [0, 1],
  [1, 0],
  [1, 1],
  [1, -1],
];

function cloneBoard(board) {
  return board.map((row) => [...row]);
}

export class GomokuModel extends BaseGameModel {
  constructor(options = {}) {
    super('gomoku');
    this.reset(options);
  }

  reset(options = {}) {
    this.size = options.size === 19 ? 19 : 15;
    this.board = Array.from({ length: this.size }, () => Array(this.size).fill(null));
    this.turn = 0; // 0 = Black, 1 = White
    this.lastMove = null;
    this.winningLine = null;
    this.winner = null;
    this.moveCount = 0;
  }

  getState() {
    return {
      size: this.size,
      board: cloneBoard(this.board),
      turn: this.turn,
      lastMove: this.lastMove ? { ...this.lastMove } : null,
      winningLine: this.winningLine ? this.winningLine.map((p) => ({ ...p })) : null,
      winner: this.winner,
      moveCount: this.moveCount,
    };
  }

  serialize() {
    return this.getState();
  }

  deserialize(data) {
    this.size = data.size ?? 15;
    this.board = cloneBoard(data.board);
    this.turn = data.turn ?? 0;
    this.lastMove = data.lastMove ? { ...data.lastMove } : null;
    this.winningLine = data.winningLine ? data.winningLine.map((p) => ({ ...p })) : null;
    this.winner = data.winner ?? null;
    this.moveCount = data.moveCount ?? 0;
  }

  _inBounds(r, c) {
    return r >= 0 && r < this.size && c >= 0 && c < this.size;
  }

  _findWinningLine(r, c, side) {
    for (const [dr, dc] of AXES) {
      const line = [{ r, c }];
      for (const sign of [-1, 1]) {
        let nr = r + dr * sign;
        let nc = c + dc * sign;
        while (this._inBounds(nr, nc) && this.board[nr][nc] === side) {
          if (sign === -1) line.unshift({ r: nr, c: nc });
          else line.push({ r: nr, c: nc });
          nr += dr * sign;
          nc += dc * sign;
        }
      }
      if (line.length >= 5) return line;
    }
    return null;
  }

  applyAction(action) {
    if (this.winner !== null) return { ok: false, error: '對局已結束' };
    if (action?.type !== 'place') return { ok: false, error: '無效落子指令' };
    const { r, c } = action;
    if (!this._inBounds(r, c)) return { ok: false, error: '座標超出棋盤範圍' };
    if (this.board[r][c] !== null) return { ok: false, error: '此交點已有棋子' };

    const side = this.turn;
    this.board[r][c] = side;
    this.moveCount += 1;
    this.lastMove = { r, c, side };

    const winLine = this._findWinningLine(r, c, side);
    if (winLine) {
      this.winningLine = winLine;
      this.winner = side;
    } else if (this.moveCount >= this.size * this.size) {
      this.winner = 'draw';
    } else {
      this.turn = 1 - side;
    }
    return { ok: true };
  }
}
