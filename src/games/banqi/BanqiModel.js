import { BaseGameModel } from '../../core/BaseGameModel.js';
import { shuffleWithSeed } from '../../core/prng.js';

const ROWS = 4;
const COLS = 8;

export const BANQI_LABELS = {
  red: { V: '騎', K: '帥', A: '仕', E: '相', R: '俥', N: '傌', C: '炮', P: '兵' },
  black: { V: '騎', K: '將', A: '士', E: '象', R: '車', N: '馬', C: '砲', P: '卒' },
};

export const DEFAULT_BANQI_OPTIONS = Object.freeze({
  enableRookCharge: false,
  rookChargeIgnoreRank: true,
  enableHorseDiag: false,
  horseDiagIgnoreRank: false,
  enableCavalry: false,
  enableChainCapture: false,
});

export const BANQI_RULE_DESCRIPTIONS = Object.freeze({
  classic: '標準 4×8 台灣暗棋：首翻定紅黑，走空限上下左右 1 格；階級 將 > 士 > 象 > 車 > 馬 > 炮 > 兵，兵克將帥、炮須隔 1 子翻山通吃。',
  enableRookCharge: '車直衝：平時走空仍限 1 格；吃子時可沿直線無阻擋直衝遠方敵方明棋。',
  rookChargeIgnoreRank: '車衝破階：車直衝距離 ≥ 2 格時無視階級（可衝撞將／士／象／騎）；關閉則仍須依階級吃子。',
  enableHorseDiag: '馬斜吃：馬走空仍限十字 1 格；吃子時可斜角 1 格吃掉敵方明棋（預設限同階或以下）。',
  horseDiagIgnoreRank: '馬斜跨階級：開啟後，馬斜角吃子可無視階級限制，直接斜吃比馬大的敵棋（車／象／士／將／騎）。',
  enableCavalry: '騎兵合體：相鄰己方明棋「兵/卒」與「馬/傌」互點即可合體成最強「騎」（階級 騎 > 將 > 士 > 象 > 車 > 馬 > 炮 > 兵）；但「車克騎兵」，車可吃騎且騎不可吃車。',
  enableChainCapture: '連吃規則：己方棋子吃掉敵方明棋後，若落點處仍能繼續吃子，可選擇連續吃子（不可走空或翻棋），或點擊「結束連吃」換對手行動。',
});

const DECK_SPEC = [
  { type: 'K', rank: 7, count: 1 },
  { type: 'A', rank: 6, count: 2 },
  { type: 'E', rank: 5, count: 2 },
  { type: 'R', rank: 4, count: 2 },
  { type: 'N', rank: 3, count: 2 },
  { type: 'C', rank: 2, count: 2 },
  { type: 'P', rank: 1, count: 5 },
];

const ORTHO_DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const DIAG_DIRS = [[-1, -1], [-1, 1], [1, -1], [1, 1]];

function inBounds(r, c) {
  return r >= 0 && r < ROWS && c >= 0 && c < COLS;
}

function cloneBoard(board) {
  return board.map((row) => row.map((cell) => (cell ? { ...cell } : null)));
}

function normalizeOptions(raw = {}, fallback = DEFAULT_BANQI_OPTIONS) {
  return {
    enableRookCharge: raw.enableRookCharge ?? fallback.enableRookCharge ?? false,
    rookChargeIgnoreRank: raw.rookChargeIgnoreRank ?? fallback.rookChargeIgnoreRank ?? true,
    enableHorseDiag: raw.enableHorseDiag ?? fallback.enableHorseDiag ?? false,
    horseDiagIgnoreRank: raw.horseDiagIgnoreRank ?? fallback.horseDiagIgnoreRank ?? false,
    enableCavalry: raw.enableCavalry ?? fallback.enableCavalry ?? false,
    enableChainCapture: raw.enableChainCapture ?? fallback.enableChainCapture ?? false,
  };
}

function canCombine(a, b, enableCavalry) {
  if (!enableCavalry) return false;
  if (!a || !b || !a.revealed || !b.revealed) return false;
  if (a.color !== b.color) return false;
  return (a.type === 'P' && b.type === 'N') || (a.type === 'N' && b.type === 'P');
}

function canCapture(attacker, defender, enableCavalry) {
  if (!attacker || !defender || !defender.revealed) return false;
  if (attacker.color === defender.color) return false;
  if (attacker.type === 'C') return true;
  if (enableCavalry) {
    if (attacker.type === 'R' && defender.type === 'V') return true;
    if (attacker.type === 'V' && defender.type === 'R') return false;
  }
  if (attacker.type === 'P' && defender.type === 'K') return true;
  if (attacker.type === 'K' && defender.type === 'P') return false;
  return attacker.rank >= defender.rank;
}

export class BanqiModel extends BaseGameModel {
  constructor(options = {}) {
    super('banqi');
    this.options = { ...DEFAULT_BANQI_OPTIONS };
    this.reset(options);
  }

  reset(options = {}) {
    this.seed = options.seed ?? Math.floor(Math.random() * 2147483647);
    this.options = normalizeOptions(options, this.options);

    const deck = [];
    for (const color of ['red', 'black']) {
      for (const spec of DECK_SPEC) {
        for (let i = 0; i < spec.count; i += 1) {
          deck.push({ color, type: spec.type, rank: spec.rank, revealed: false });
        }
      }
    }
    const shuffled = shuffleWithSeed(deck, this.seed);
    this.board = Array.from({ length: ROWS }, (_, r) =>
      Array.from({ length: COLS }, (_, c) => shuffled[r * COLS + c]),
    );
    this.sideColors = [null, null];
    this.turn = 0;
    this.winner = null;
    this.lastMove = null;
    this.chainPos = null;
    this.chainCount = 0;
    this.captured = { red: [], black: [] };
  }

  getState() {
    let turnBannerText = null;
    let turnBannerSub = null;
    if (this.winner === null && this.chainPos) {
      turnBannerText = `🔥 連吃機會（已連吃 ${this.chainCount} 子）！`;
      turnBannerSub = '點選發亮敵棋繼續連吃，或點「結束連吃」換對手';
    }
    return {
      board: cloneBoard(this.board),
      sideColors: [...this.sideColors],
      turn: this.turn,
      winner: this.winner,
      lastMove: this.lastMove ? { ...this.lastMove } : null,
      chainPos: this.chainPos ? { ...this.chainPos } : null,
      chainCount: this.chainCount,
      captured: { red: [...this.captured.red], black: [...this.captured.black] },
      options: { ...this.options },
      turnBannerText,
      turnBannerSub,
      seed: this.seed,
    };
  }

  serialize() {
    return this.getState();
  }

  deserialize(data) {
    this.board = cloneBoard(data.board);
    this.sideColors = [...(data.sideColors || [null, null])];
    this.turn = data.turn ?? 0;
    this.winner = data.winner ?? null;
    this.lastMove = data.lastMove ? { ...data.lastMove } : null;
    this.chainPos = data.chainPos ? { ...data.chainPos } : null;
    this.chainCount = data.chainCount ?? 0;
    this.captured = data.captured
      ? { red: [...data.captured.red], black: [...data.captured.black] }
      : { red: [], black: [] };
    this.options = normalizeOptions(data.options || {}, DEFAULT_BANQI_OPTIONS);
    this.seed = data.seed ?? 1;
  }

  _computePieceMoves(from, { capturesOnly = false } = {}) {
    const { r, c } = from;
    if (!inBounds(r, c)) return [];
    const piece = this.board[r][c];
    const myColor = this.sideColors[this.turn];
    if (!piece || !piece.revealed || !myColor || piece.color !== myColor) return [];

    const moves = [];
    const { enableRookCharge, rookChargeIgnoreRank, enableHorseDiag, horseDiagIgnoreRank, enableCavalry } = this.options;

    if (piece.type === 'C') {
      if (!capturesOnly) {
        for (const [dr, dc] of ORTHO_DIRS) {
          const nr = r + dr;
          const nc = c + dc;
          if (inBounds(nr, nc) && !this.board[nr][nc]) {
            moves.push({ r: nr, c: nc });
          }
        }
      }
      for (const [dr, dc] of ORTHO_DIRS) {
        let nr = r + dr;
        let nc = c + dc;
        let jumped = false;
        while (inBounds(nr, nc)) {
          const cell = this.board[nr][nc];
          if (!jumped) {
            if (cell) jumped = true;
          } else if (cell) {
            if (cell.revealed && cell.color !== myColor) {
              moves.push({ r: nr, c: nc, capture: true });
            }
            break;
          }
          nr += dr;
          nc += dc;
        }
      }
      return moves;
    }

    for (const [dr, dc] of ORTHO_DIRS) {
      const nr = r + dr;
      const nc = c + dc;
      if (!inBounds(nr, nc)) continue;
      const target = this.board[nr][nc];
      if (!target) {
        if (!capturesOnly) moves.push({ r: nr, c: nc });
      } else if (!capturesOnly && canCombine(piece, target, enableCavalry)) {
        moves.push({ r: nr, c: nc, combine: true });
      } else if (canCapture(piece, target, enableCavalry)) {
        moves.push({ r: nr, c: nc, capture: true });
      }
    }

    if (piece.type === 'R' && enableRookCharge) {
      for (const [dr, dc] of ORTHO_DIRS) {
        let nr = r + dr;
        let nc = c + dc;
        let dist = 1;
        while (inBounds(nr, nc)) {
          const cell = this.board[nr][nc];
          if (cell) {
            if (dist >= 2 && cell.revealed && cell.color !== myColor) {
              if (rookChargeIgnoreRank || canCapture(piece, cell, enableCavalry)) {
                moves.push({ r: nr, c: nc, special: 'charge', capture: true });
              }
            }
            break;
          }
          nr += dr;
          nc += dc;
          dist += 1;
        }
      }
    }

    if (piece.type === 'N' && enableHorseDiag) {
      for (const [dr, dc] of DIAG_DIRS) {
        const nr = r + dr;
        const nc = c + dc;
        if (!inBounds(nr, nc)) continue;
        const target = this.board[nr][nc];
        if (target && target.revealed && target.color !== myColor) {
          if (horseDiagIgnoreRank || canCapture(piece, target, enableCavalry)) {
            moves.push({ r: nr, c: nc, special: 'diagonal', capture: true });
          }
        }
      }
    }

    return moves;
  }

  getLegalMoves(from) {
    if (this.winner !== null || !from) return [];
    if (this.chainPos) {
      if (from.r !== this.chainPos.r || from.c !== this.chainPos.c) return [];
      return this._computePieceMoves(from, { capturesOnly: true });
    }
    return this._computePieceMoves(from, { capturesOnly: false });
  }

  _hasAnyAction(side) {
    const color = this.sideColors[side];
    const prevTurn = this.turn;
    const prevChain = this.chainPos;
    this.turn = side;
    this.chainPos = null;
    let found = false;
    for (let r = 0; r < ROWS && !found; r += 1) {
      for (let c = 0; c < COLS && !found; c += 1) {
        const p = this.board[r][c];
        if (!p) continue;
        if (!p.revealed) {
          found = true;
        } else if (p.color === color && this._computePieceMoves({ r, c }, { capturesOnly: false }).length > 0) {
          found = true;
        }
      }
    }
    this.turn = prevTurn;
    this.chainPos = prevChain;
    return found;
  }

  _checkWin(justMovedSide) {
    if (!this.sideColors[0]) return;
    const nextSide = 1 - justMovedSide;
    const nextColor = this.sideColors[nextSide];
    const nextRemaining = this.board.flat().filter((p) => p && p.color === nextColor).length;
    if (nextRemaining === 0 || !this._hasAnyAction(nextSide)) {
      this.winner = justMovedSide;
    }
  }

  applyAction(action) {
    if (this.winner !== null) return { ok: false, error: '對局已結束' };

    if (action?.type === 'endChain') {
      if (!this.chainPos) return { ok: false, error: '目前不在連吃狀態' };
      const prevSide = this.turn;
      this.chainPos = null;
      this.chainCount = 0;
      this.turn = 1 - prevSide;
      this._checkWin(prevSide);
      return { ok: true };
    }

    if (action?.type === 'flip' && action.at) {
      if (this.chainPos) {
        return { ok: false, error: '連吃進行中，請選擇繼續吃子或點擊「結束連吃」' };
      }
      const { r, c } = action.at;
      if (!inBounds(r, c)) return { ok: false, error: '超出棋盤範圍' };
      const piece = this.board[r][c];
      if (!piece || piece.revealed) return { ok: false, error: '無法翻開此位置' };
      piece.revealed = true;
      if (!this.sideColors[0]) {
        this.sideColors[this.turn] = piece.color;
        this.sideColors[1 - this.turn] = piece.color === 'red' ? 'black' : 'red';
      }
      this.lastMove = { type: 'flip', to: { r, c } };
      const prevSide = this.turn;
      this.turn = 1 - prevSide;
      this._checkWin(prevSide);
      return { ok: true };
    }

    if (action?.type === 'move' && action.from && action.to) {
      const { from, to } = action;
      const legal = this.getLegalMoves(from);
      const match = legal.find((m) => m.r === to.r && m.c === to.c);
      if (!match) {
        return { ok: false, error: '不符合暗棋移動規則' };
      }
      const moving = this.board[from.r][from.c];
      const prevSide = this.turn;

      if (match.combine) {
        this.board[to.r][to.c] = { color: moving.color, type: 'V', rank: 8, revealed: true };
        this.board[from.r][from.c] = null;
        this.lastMove = { type: 'combine', from: { ...from }, to: { ...to } };
        this.chainPos = null;
        this.chainCount = 0;
        this.turn = 1 - prevSide;
        this._checkWin(prevSide);
        return { ok: true };
      }

      const captured = this.board[to.r][to.c];
      if (captured) this.captured[captured.color].push(captured.type);
      this.board[to.r][to.c] = moving;
      this.board[from.r][from.c] = null;
      this.lastMove = { type: match.special || 'move', from: { ...from }, to: { ...to } };

      if (captured && this.options.enableChainCapture) {
        const oppColor = this.sideColors[1 - prevSide];
        const oppRemaining = this.board.flat().filter((p) => p && p.color === oppColor).length;
        if (oppRemaining === 0) {
          this.chainPos = null;
          this.chainCount = 0;
          this.winner = prevSide;
          return { ok: true };
        }
        const nextCaptures = this._computePieceMoves(to, { capturesOnly: true });
        if (nextCaptures.length > 0) {
          this.chainPos = { r: to.r, c: to.c };
          this.chainCount += 1;
          return { ok: true };
        }
      }

      this.chainPos = null;
      this.chainCount = 0;
      this.turn = 1 - prevSide;
      this._checkWin(prevSide);
      return { ok: true };
    }

    return { ok: false, error: '無效操作' };
  }
}
