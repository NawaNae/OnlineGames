import { BaseGameModel } from '../../core/BaseGameModel.js';

const SIZE = 8;

export const CHESS_SYMBOLS = {
  0: { K: '♔', Q: '♕', R: '♖', B: '♗', N: '♘', P: '♙' },
  1: { K: '♚', Q: '♛', R: '♜', B: '♝', N: '♞', P: '♟' },
};

function inBounds(r, c) {
  return r >= 0 && r < SIZE && c >= 0 && c < SIZE;
}

function cloneBoard(board) {
  return board.map((row) => row.map((cell) => (cell ? { ...cell } : null)));
}

function createInitialBoard() {
  const b = Array.from({ length: SIZE }, () => Array(SIZE).fill(null));
  const back = ['R', 'N', 'B', 'Q', 'K', 'B', 'N', 'R'];
  for (let c = 0; c < SIZE; c += 1) {
    b[0][c] = { side: 1, type: back[c] };
    b[1][c] = { side: 1, type: 'P' };
    b[6][c] = { side: 0, type: 'P' };
    b[7][c] = { side: 0, type: back[c] };
  }
  return b;
}

export class ChessModel extends BaseGameModel {
  constructor() {
    super('chess');
    this.reset();
  }

  reset() {
    this.board = createInitialBoard();
    this.turn = 0; // 0 = White, 1 = Black
    this.castling = { wK: true, wQ: true, bK: true, bQ: true };
    this.enPassant = null; // { r, c } target square
    this.winner = null; // 0 | 1 | 'draw' | null
    this.status = 'playing'; // 'playing' | 'check' | 'checkmate' | 'stalemate'
    this.lastMove = null;
  }

  getState() {
    return {
      board: cloneBoard(this.board),
      turn: this.turn,
      castling: { ...this.castling },
      enPassant: this.enPassant ? { ...this.enPassant } : null,
      winner: this.winner,
      status: this.status,
      lastMove: this.lastMove ? { ...this.lastMove } : null,
    };
  }

  serialize() {
    return this.getState();
  }

  deserialize(data) {
    this.board = cloneBoard(data.board);
    this.turn = data.turn ?? 0;
    this.castling = { ...(data.castling || { wK: false, wQ: false, bK: false, bQ: false }) };
    this.enPassant = data.enPassant ? { ...data.enPassant } : null;
    this.winner = data.winner ?? null;
    this.status = data.status ?? 'playing';
    this.lastMove = data.lastMove ? { ...data.lastMove } : null;
  }

  _isSquareAttacked(board, tr, tc, bySide) {
    // Pawn attacks
    const pawnFromRow = bySide === 0 ? tr + 1 : tr - 1;
    for (const dc of [-1, 1]) {
      const nc = tc + dc;
      if (inBounds(pawnFromRow, nc)) {
        const p = board[pawnFromRow][nc];
        if (p && p.side === bySide && p.type === 'P') return true;
      }
    }
    // Knight attacks
    for (const [dr, dc] of [[-2, -1], [-2, 1], [2, -1], [2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2]]) {
      const nr = tr + dr;
      const nc = tc + dc;
      if (inBounds(nr, nc)) {
        const p = board[nr][nc];
        if (p && p.side === bySide && p.type === 'N') return true;
      }
    }
    // King attacks
    for (let dr = -1; dr <= 1; dr += 1) {
      for (let dc = -1; dc <= 1; dc += 1) {
        if (dr === 0 && dc === 0) continue;
        const nr = tr + dr;
        const nc = tc + dc;
        if (inBounds(nr, nc)) {
          const p = board[nr][nc];
          if (p && p.side === bySide && p.type === 'K') return true;
        }
      }
    }
    // Sliding Rook / Queen
    for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      let nr = tr + dr;
      let nc = tc + dc;
      while (inBounds(nr, nc)) {
        const p = board[nr][nc];
        if (p) {
          if (p.side === bySide && (p.type === 'R' || p.type === 'Q')) return true;
          break;
        }
        nr += dr;
        nc += dc;
      }
    }
    // Sliding Bishop / Queen
    for (const [dr, dc] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      let nr = tr + dr;
      let nc = tc + dc;
      while (inBounds(nr, nc)) {
        const p = board[nr][nc];
        if (p) {
          if (p.side === bySide && (p.type === 'B' || p.type === 'Q')) return true;
          break;
        }
        nr += dr;
        nc += dc;
      }
    }
    return false;
  }

  _findKing(board, side) {
    for (let r = 0; r < SIZE; r += 1) {
      for (let c = 0; c < SIZE; c += 1) {
        const p = board[r][c];
        if (p && p.side === side && p.type === 'K') return { r, c };
      }
    }
    return null;
  }

  _isInCheck(board, side) {
    const k = this._findKing(board, side);
    if (!k) return true;
    return this._isSquareAttacked(board, k.r, k.c, 1 - side);
  }

  _pseudoMoves(r, c) {
    const p = this.board[r][c];
    if (!p) return [];
    const { side, type } = p;
    const moves = [];

    if (type === 'P') {
      const dir = side === 0 ? -1 : 1;
      const startRow = side === 0 ? 6 : 1;
      if (inBounds(r + dir, c) && !this.board[r + dir][c]) {
        moves.push({ r: r + dir, c });
        if (r === startRow && !this.board[r + dir * 2][c]) {
          moves.push({ r: r + dir * 2, c, doublePush: true });
        }
      }
      for (const dc of [-1, 1]) {
        const nr = r + dir;
        const nc = c + dc;
        if (!inBounds(nr, nc)) continue;
        const target = this.board[nr][nc];
        if (target && target.side !== side) {
          moves.push({ r: nr, c: nc });
        } else if (this.enPassant && this.enPassant.r === nr && this.enPassant.c === nc) {
          moves.push({ r: nr, c: nc, enPassant: true });
        }
      }
    } else if (type === 'N') {
      for (const [dr, dc] of [[-2, -1], [-2, 1], [2, -1], [2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2]]) {
        const nr = r + dr;
        const nc = c + dc;
        if (inBounds(nr, nc) && this.board[nr][nc]?.side !== side) moves.push({ r: nr, c: nc });
      }
    } else if (type === 'K') {
      for (let dr = -1; dr <= 1; dr += 1) {
        for (let dc = -1; dc <= 1; dc += 1) {
          if (dr === 0 && dc === 0) continue;
          const nr = r + dr;
          const nc = c + dc;
          if (inBounds(nr, nc) && this.board[nr][nc]?.side !== side) moves.push({ r: nr, c: nc });
        }
      }
      // Castling
      const homeRow = side === 0 ? 7 : 0;
      const canK = side === 0 ? this.castling.wK : this.castling.bK;
      const canQ = side === 0 ? this.castling.wQ : this.castling.bQ;
      if (r === homeRow && c === 4 && !this._isInCheck(this.board, side)) {
        if (
          canK &&
          !this.board[homeRow][5] &&
          !this.board[homeRow][6] &&
          this.board[homeRow][7]?.type === 'R' &&
          this.board[homeRow][7]?.side === side &&
          !this._isSquareAttacked(this.board, homeRow, 5, 1 - side) &&
          !this._isSquareAttacked(this.board, homeRow, 6, 1 - side)
        ) {
          moves.push({ r: homeRow, c: 6, castle: 'K' });
        }
        if (
          canQ &&
          !this.board[homeRow][3] &&
          !this.board[homeRow][2] &&
          !this.board[homeRow][1] &&
          this.board[homeRow][0]?.type === 'R' &&
          this.board[homeRow][0]?.side === side &&
          !this._isSquareAttacked(this.board, homeRow, 3, 1 - side) &&
          !this._isSquareAttacked(this.board, homeRow, 2, 1 - side)
        ) {
          moves.push({ r: homeRow, c: 2, castle: 'Q' });
        }
      }
    } else {
      const dirs = [];
      if (type === 'R' || type === 'Q') dirs.push([1, 0], [-1, 0], [0, 1], [0, -1]);
      if (type === 'B' || type === 'Q') dirs.push([1, 1], [1, -1], [-1, 1], [-1, -1]);
      for (const [dr, dc] of dirs) {
        let nr = r + dr;
        let nc = c + dc;
        while (inBounds(nr, nc)) {
          const target = this.board[nr][nc];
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
    }
    return moves;
  }

  _simulateMove(from, move) {
    const next = cloneBoard(this.board);
    const piece = next[from.r][from.c];
    next[move.r][move.c] = piece;
    next[from.r][from.c] = null;
    if (move.enPassant) {
      next[from.r][move.c] = null;
    }
    if (move.castle === 'K') {
      next[from.r][5] = next[from.r][7];
      next[from.r][7] = null;
    } else if (move.castle === 'Q') {
      next[from.r][3] = next[from.r][0];
      next[from.r][0] = null;
    }
    return next;
  }

  getLegalMoves(from) {
    if (this.winner !== null || !from) return [];
    const { r, c } = from;
    if (!inBounds(r, c)) return [];
    const p = this.board[r][c];
    if (!p || p.side !== this.turn) return [];
    return this._pseudoMoves(r, c).filter((m) => !this._isInCheck(this._simulateMove(from, m), p.side));
  }

  _hasAnyLegalMove(side) {
    const prev = this.turn;
    this.turn = side;
    let found = false;
    for (let r = 0; r < SIZE && !found; r += 1) {
      for (let c = 0; c < SIZE && !found; c += 1) {
        if (this.board[r][c]?.side === side && this.getLegalMoves({ r, c }).length > 0) {
          found = true;
        }
      }
    }
    this.turn = prev;
    return found;
  }

  applyAction(action) {
    if (this.winner !== null) return { ok: false, error: '對局已結束' };
    if (action?.type !== 'move' || !action.from || !action.to) {
      return { ok: false, error: '無效的移動指令' };
    }
    const { from, to } = action;
    const match = this.getLegalMoves(from).find((m) => m.r === to.r && m.c === to.c);
    if (!match) return { ok: false, error: '不符合西洋棋規則' };

    const piece = this.board[from.r][from.c];
    const movingSide = this.turn;
    this.board = this._simulateMove(from, match);

    // Pawn promotion
    const promoRow = movingSide === 0 ? 0 : 7;
    if (piece.type === 'P' && to.r === promoRow) {
      const promoType = ['Q', 'R', 'B', 'N'].includes(action.promotion) ? action.promotion : 'Q';
      this.board[to.r][to.c] = { side: movingSide, type: promoType };
    }

    // Update castling rights
    if (piece.type === 'K') {
      if (movingSide === 0) { this.castling.wK = false; this.castling.wQ = false; }
      else { this.castling.bK = false; this.castling.bQ = false; }
    }
    const checkCorner = (r, c) => {
      if (r === 7 && c === 7) this.castling.wK = false;
      if (r === 7 && c === 0) this.castling.wQ = false;
      if (r === 0 && c === 7) this.castling.bK = false;
      if (r === 0 && c === 0) this.castling.bQ = false;
    };
    checkCorner(from.r, from.c);
    checkCorner(to.r, to.c);

    // Update En Passant square
    this.enPassant = match.doublePush
      ? { r: (from.r + to.r) / 2, c: from.c }
      : null;

    this.lastMove = { from: { ...from }, to: { ...to } };
    this.turn = 1 - movingSide;

    const enemyInCheck = this._isInCheck(this.board, this.turn);
    const enemyCanMove = this._hasAnyLegalMove(this.turn);
    if (!enemyCanMove) {
      if (enemyInCheck) {
        this.status = 'checkmate';
        this.winner = movingSide;
      } else {
        this.status = 'stalemate';
        this.winner = 'draw';
      }
    } else {
      this.status = enemyInCheck ? 'check' : 'playing';
    }
    return { ok: true };
  }
}
