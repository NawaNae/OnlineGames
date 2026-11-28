import { BaseGameModel } from '../../core/BaseGameModel.js';

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

function cloneBoard(board) {
  return board.map((row) => [...row]);
}

function cloneScore(score) {
  if (!score) return null;
  return {
    ...score,
    territoryMap: score.territoryMap ? cloneBoard(score.territoryMap) : null,
  };
}

function hashBoard(board) {
  return board.map((row) => row.map((v) => (v === null ? '.' : v)).join('')).join('/');
}

export class GoModel extends BaseGameModel {
  constructor(options = {}) {
    super('go');
    this.reset(options);
  }

  reset(options = {}) {
    const validSizes = [9, 13, 19];
    this.size = validSizes.includes(options.size) ? options.size : (this.size || 19);
    this.komi = options.komi ?? 6.5;
    this.board = Array.from({ length: this.size }, () => Array(this.size).fill(null));
    this.turn = 0; // 0 = Black, 1 = White
    this.captures = [0, 0];
    this.consecutivePasses = 0;
    this.prevBoardHash = null;
    this.lastMove = null;
    this.winner = null;
    this.score = null;
  }

  getState() {
    return {
      size: this.size,
      komi: this.komi,
      board: cloneBoard(this.board),
      turn: this.turn,
      captures: [...this.captures],
      consecutivePasses: this.consecutivePasses,
      lastMove: this.lastMove ? { ...this.lastMove } : null,
      winner: this.winner,
      score: cloneScore(this.score),
      territoryPreview: this._computeAreaScore(),
    };
  }

  serialize() {
    const s = this.getState();
    delete s.territoryPreview;
    return { ...s, prevBoardHash: this.prevBoardHash };
  }

  deserialize(data) {
    this.size = data.size ?? 19;
    this.komi = data.komi ?? 6.5;
    this.board = cloneBoard(data.board);
    this.turn = data.turn ?? 0;
    this.captures = [...(data.captures || [0, 0])];
    this.consecutivePasses = data.consecutivePasses ?? 0;
    this.prevBoardHash = data.prevBoardHash ?? null;
    this.lastMove = data.lastMove ? { ...data.lastMove } : null;
    this.winner = data.winner ?? null;
    this.score = cloneScore(data.score);
  }

  _inBounds(r, c) {
    return r >= 0 && r < this.size && c >= 0 && c < this.size;
  }

  _getGroup(board, sr, sc) {
    const color = board[sr][sc];
    const stones = [];
    const liberties = new Set();
    const visited = new Set([`${sr},${sc}`]);
    const queue = [{ r: sr, c: sc }];

    while (queue.length > 0) {
      const { r, c } = queue.shift();
      stones.push({ r, c });
      for (const [dr, dc] of DIRS) {
        const nr = r + dr;
        const nc = c + dc;
        if (!this._inBounds(nr, nc)) continue;
        const v = board[nr][nc];
        if (v === null) {
          liberties.add(`${nr},${nc}`);
        } else if (v === color && !visited.has(`${nr},${nc}`)) {
          visited.add(`${nr},${nc}`);
          queue.push({ r: nr, c: nc });
        }
      }
    }
    return { stones, liberties: liberties.size };
  }

  _computeAreaScore() {
    let blackStones = 0;
    let whiteStones = 0;
    let blackTerritory = 0;
    let whiteTerritory = 0;
    let neutral = 0;
    const territoryMap = Array.from({ length: this.size }, () => Array(this.size).fill(null));
    const visited = new Set();

    for (let r = 0; r < this.size; r += 1) {
      for (let c = 0; c < this.size; c += 1) {
        const v = this.board[r][c];
        if (v === 0) {
          blackStones += 1;
        } else if (v === 1) {
          whiteStones += 1;
        } else if (!visited.has(`${r},${c}`)) {
          const region = [];
          const borders = new Set();
          const q = [{ r, c }];
          visited.add(`${r},${c}`);
          while (q.length > 0) {
            const cur = q.shift();
            region.push(cur);
            for (const [dr, dc] of DIRS) {
              const nr = cur.r + dr;
              const nc = cur.c + dc;
              if (!this._inBounds(nr, nc)) continue;
              const nv = this.board[nr][nc];
              if (nv === null) {
                const k = `${nr},${nc}`;
                if (!visited.has(k)) {
                  visited.add(k);
                  q.push({ r: nr, c: nc });
                }
              } else {
                borders.add(nv);
              }
            }
          }
          if (borders.size === 1) {
            const owner = borders.has(0) ? 0 : 1;
            if (owner === 0) blackTerritory += region.length;
            else whiteTerritory += region.length;
            for (const pt of region) {
              territoryMap[pt.r][pt.c] = owner;
            }
          } else {
            neutral += region.length;
          }
        }
      }
    }

    const black = blackStones + blackTerritory;
    const white = whiteStones + whiteTerritory + this.komi;
    return {
      method: 'chinese-area',
      black,
      white,
      blackStones,
      blackTerritory,
      whiteStones,
      whiteTerritory,
      neutral,
      komi: this.komi,
      diff: Math.abs(black - white),
      winner: black > white ? 0 : 1,
      territoryMap,
    };
  }

  getTerritoryAnalysis() {
    return this._computeAreaScore();
  }

  applyAction(action) {
    if (this.winner !== null) return { ok: false, error: '對局已結束' };

    if (action?.type === 'finish') {
      this.score = this._computeAreaScore();
      this.winner = this.score.black > this.score.white ? 0 : 1;
      return { ok: true };
    }

    if (action?.type === 'pass') {
      this.consecutivePasses += 1;
      this.lastMove = { type: 'pass', side: this.turn };
      this.turn = 1 - this.turn;
      if (this.consecutivePasses >= 2) {
        this.score = this._computeAreaScore();
        this.winner = this.score.black > this.score.white ? 0 : 1;
      }
      return { ok: true };
    }

    if (action?.type !== 'place') return { ok: false, error: '無效落子指令' };
    const { r, c } = action;
    if (!this._inBounds(r, c) || this.board[r][c] !== null) {
      return { ok: false, error: '此交點已有棋子或超出範圍' };
    }

    const currentHash = hashBoard(this.board);
    const next = cloneBoard(this.board);
    const side = this.turn;
    const enemy = 1 - side;
    next[r][c] = side;

    let capturedCount = 0;
    for (const [dr, dc] of DIRS) {
      const nr = r + dr;
      const nc = c + dc;
      if (this._inBounds(nr, nc) && next[nr][nc] === enemy) {
        const group = this._getGroup(next, nr, nc);
        if (group.liberties === 0) {
          for (const s of group.stones) {
            next[s.r][s.c] = null;
            capturedCount += 1;
          }
        }
      }
    }

    // Suicide check
    const ownGroup = this._getGroup(next, r, c);
    if (ownGroup.liberties === 0) {
      return { ok: false, error: '禁著點：不可自殺落子' };
    }

    // Simple Ko check
    const nextHash = hashBoard(next);
    if (this.prevBoardHash && nextHash === this.prevBoardHash) {
      return { ok: false, error: '禁著點：打劫不可立即回提' };
    }

    this.prevBoardHash = currentHash;
    this.board = next;
    this.captures[side] += capturedCount;
    this.consecutivePasses = 0;
    this.lastMove = { type: 'place', r, c, side };
    this.turn = enemy;
    return { ok: true };
  }
}
