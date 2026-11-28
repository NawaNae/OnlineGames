import { BaseGameModel } from '../../core/BaseGameModel.js';

const HEX_DIRS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, -1],
  [-1, 1],
];

export const VALID_PLAYER_COUNTS = Object.freeze([2, 3, 4, 6]);

export const PLAYER_STYLES = Object.freeze([
  { id: 'red', name: '紅方', short: '紅', emoji: '🔴', hex: '#dc2626' },
  { id: 'blue', name: '藍方', short: '藍', emoji: '🔵', hex: '#2563eb' },
  { id: 'green', name: '綠方', short: '綠', emoji: '🟢', hex: '#16a34a' },
  { id: 'orange', name: '橘方', short: '橘', emoji: '🟠', hex: '#ea580c' },
  { id: 'purple', name: '紫方', short: '紫', emoji: '🟣', hex: '#9333ea' },
  { id: 'yellow', name: '黃方', short: '黃', emoji: '🟡', hex: '#ca8a04' },
]);

// Opposite corner mapping on the 6-pointed star
export const OPPOSITE_ZONE = Object.freeze({
  south: 'north',
  north: 'south',
  sw: 'ne',
  ne: 'sw',
  nw: 'se',
  se: 'nw',
});

// Classic symmetric starting corners for every valid player count
const LAYOUTS = Object.freeze({
  2: ['south', 'north'],
  3: ['south', 'nw', 'ne'],                     // Staggered equilateral triangle (each jumps to opposite empty corner)
  4: ['sw', 'nw', 'ne', 'se'],                  // Two opposite pairs
  6: ['south', 'sw', 'nw', 'north', 'ne', 'se'], // All 6 corners clockwise
});

function buildStarHoles() {
  const holes = [];
  for (let r = -8; r <= 8; r += 1) {
    for (let q = -8; q <= 8; q += 1) {
      const s = -q - r;
      const inBoundsCount =
        (Math.abs(q) <= 4 ? 1 : 0) +
        (Math.abs(r) <= 4 ? 1 : 0) +
        (Math.abs(s) <= 4 ? 1 : 0);
      if (inBoundsCount >= 2) {
        let zone = 'center';
        if (r > 4) zone = 'south';
        else if (r < -4) zone = 'north';
        else if (q < -4) zone = 'sw';
        else if (q > 4) zone = 'ne';
        else if (s > 4) zone = 'nw';
        else if (s < -4) zone = 'se';
        holes.push({ key: `${q},${r}`, q, r, s, zone });
      }
    }
  }
  return holes;
}

export const STAR_HOLES = Object.freeze(buildStarHoles());
export const HOLE_MAP = new Map(STAR_HOLES.map((h) => [h.key, h]));

export const CORNER_ZONES = Object.freeze({
  south: STAR_HOLES.filter((h) => h.zone === 'south').map((h) => h.key),
  north: STAR_HOLES.filter((h) => h.zone === 'north').map((h) => h.key),
  sw: STAR_HOLES.filter((h) => h.zone === 'sw').map((h) => h.key),
  ne: STAR_HOLES.filter((h) => h.zone === 'ne').map((h) => h.key),
  nw: STAR_HOLES.filter((h) => h.zone === 'nw').map((h) => h.key),
  se: STAR_HOLES.filter((h) => h.zone === 'se').map((h) => h.key),
});

// Preserved for 2-player tests and backwards compatibility
export const HOME_ZONES = Object.freeze([
  CORNER_ZONES.south,
  CORNER_ZONES.north,
]);

export class ChineseCheckersModel extends BaseGameModel {
  constructor(options = {}) {
    super('chinese-checkers');
    this.reset(options);
  }

  reset(options = {}) {
    const requested = Number(options.playerCount);
    this.playerCount = VALID_PLAYER_COUNTS.includes(requested)
      ? requested
      : (this.playerCount || 2);

    this.startZones = [...LAYOUTS[this.playerCount]];
    this.goalZones = this.startZones.map((z) => OPPOSITE_ZONE[z]);

    this.board = {};
    for (const h of STAR_HOLES) {
      this.board[h.key] = null;
    }
    for (let side = 0; side < this.playerCount; side += 1) {
      const startKeys = CORNER_ZONES[this.startZones[side]];
      for (const key of startKeys) {
        this.board[key] = side;
      }
    }

    this.turn = 0;
    this.resignedSides = [];
    this.lastMove = null;
    this.winner = null;
    this.moveCount = 0;
  }

  _nextActiveTurn(fromSide) {
    for (let step = 1; step <= this.playerCount; step += 1) {
      const candidate = (fromSide + step) % this.playerCount;
      if (!this.resignedSides.includes(candidate)) return candidate;
    }
    return fromSide;
  }

  getState() {
    const goalZoneKeys = this.goalZones.map((z) => [...CORNER_ZONES[z]]);
    const progress = goalZoneKeys.map((keys, side) => keys.filter((k) => this.board[k] === side).length);
    const sideLabels = Array.from({ length: this.playerCount }, (_, side) => {
      const st = PLAYER_STYLES[side];
      return side === 0 ? `${st.name} (先手)` : st.name;
    });
    const playerColors = Array.from({ length: this.playerCount }, (_, side) => PLAYER_STYLES[side]);

    return {
      playerCount: this.playerCount,
      board: { ...this.board },
      turn: this.turn,
      resignedSides: [...this.resignedSides],
      lastMove: this.lastMove ? { ...this.lastMove, path: [...this.lastMove.path] } : null,
      winner: this.winner,
      moveCount: this.moveCount,
      progress,
      startZones: [...this.startZones],
      goalZones: [...this.goalZones],
      goalZoneKeys,
      sideLabels,
      playerColors,
    };
  }

  serialize() {
    return {
      playerCount: this.playerCount,
      board: { ...this.board },
      turn: this.turn,
      resignedSides: [...this.resignedSides],
      lastMove: this.lastMove ? { ...this.lastMove, path: [...this.lastMove.path] } : null,
      winner: this.winner,
      moveCount: this.moveCount,
    };
  }

  deserialize(data) {
    const count = Number(data.playerCount);
    this.playerCount = VALID_PLAYER_COUNTS.includes(count) ? count : 2;
    this.startZones = [...LAYOUTS[this.playerCount]];
    this.goalZones = this.startZones.map((z) => OPPOSITE_ZONE[z]);

    this.board = {};
    for (const h of STAR_HOLES) {
      const val = data.board?.[h.key];
      this.board[h.key] = Number.isInteger(val) && val >= 0 && val < this.playerCount ? val : null;
    }
    this.turn = data.turn ?? 0;
    this.resignedSides = [...(data.resignedSides || [])];
    this.lastMove = data.lastMove ? { ...data.lastMove, path: [...(data.lastMove.path || [])] } : null;
    this.winner = data.winner ?? null;
    this.moveCount = data.moveCount ?? 0;
  }

  resign(side) {
    if (this.winner !== null) return { ok: false, error: '對局已結束' };
    if (!Number.isInteger(side) || side < 0 || side >= this.playerCount) {
      return { ok: false, error: '無效玩家座位' };
    }
    if (this.playerCount === 2) {
      this.winner = 1 - side;
      return { ok: true };
    }
    if (!this.resignedSides.includes(side)) {
      this.resignedSides.push(side);
    }
    const active = [];
    for (let i = 0; i < this.playerCount; i += 1) {
      if (!this.resignedSides.includes(i)) active.push(i);
    }
    if (active.length <= 1) {
      this.winner = active[0] ?? 0;
    } else if (this.turn === side) {
      this.turn = this._nextActiveTurn(side);
    }
    return { ok: true };
  }

  getLegalMoves(fromKey) {
    if (this.winner !== null) return [];
    const hole = HOLE_MAP.get(fromKey);
    if (!hole) return [];
    const piece = this.board[fromKey];
    if (piece === null || piece !== this.turn) return [];

    const moves = [];
    const visited = new Set([fromKey]);

    // 1. Single step to adjacent empty holes
    for (const [dq, dr] of HEX_DIRS) {
      const nk = `${hole.q + dq},${hole.r + dr}`;
      if (HOLE_MAP.has(nk) && this.board[nk] === null) {
        visited.add(nk);
        moves.push({ to: nk, path: [fromKey, nk], isJump: false });
      }
    }

    // 2. Multi-hop chain jumps (BFS) over any occupied adjacent hole
    const jumpVisited = new Set([fromKey]);
    const queue = [{ key: fromKey, q: hole.q, r: hole.r, path: [fromKey] }];

    while (queue.length > 0) {
      const cur = queue.shift();
      for (const [dq, dr] of HEX_DIRS) {
        const midKey = `${cur.q + dq},${cur.r + dr}`;
        const landQ = cur.q + dq * 2;
        const landR = cur.r + dr * 2;
        const landKey = `${landQ},${landR}`;

        if (!HOLE_MAP.has(midKey) || !HOLE_MAP.has(landKey)) continue;
        if (this.board[midKey] !== null && this.board[landKey] === null && !jumpVisited.has(landKey)) {
          jumpVisited.add(landKey);
          const nextPath = [...cur.path, landKey];
          if (!visited.has(landKey)) {
            visited.add(landKey);
            moves.push({ to: landKey, path: nextPath, isJump: true });
          }
          queue.push({ key: landKey, q: landQ, r: landR, path: nextPath });
        }
      }
    }

    return moves;
  }

  applyAction(action) {
    if (this.winner !== null) return { ok: false, error: '對局已結束' };
    if (action?.type !== 'move') return { ok: false, error: '無效跳棋移動指令' };
    const { from, to } = action;
    if (!HOLE_MAP.has(from) || !HOLE_MAP.has(to)) return { ok: false, error: '目標格超出星盤範圍' };
    if (this.board[from] !== this.turn) return { ok: false, error: '只能移動目前回合己方跳棋' };

    const legal = this.getLegalMoves(from);
    const chosen = legal.find((m) => m.to === to);
    if (!chosen) return { ok: false, error: '不符合相鄰移動或連跳規則' };

    const side = this.turn;
    this.board[from] = null;
    this.board[to] = side;
    this.moveCount += 1;
    this.lastMove = { from, to, path: chosen.path, side };

    const goalKeys = CORNER_ZONES[this.goalZones[side]];
    if (goalKeys.every((k) => this.board[k] === side)) {
      this.winner = side;
    } else {
      this.turn = this._nextActiveTurn(side);
    }
    return { ok: true };
  }
}
