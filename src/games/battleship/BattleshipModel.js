import { BaseGameModel } from '../../core/BaseGameModel.js';
import { createPRNG } from '../../core/prng.js';

export const BATTLESHIP_FLEET = Object.freeze([
  { id: 'carrier', name: '航空母艦', size: 5 },
  { id: 'battleship', name: '戰艦', size: 4 },
  { id: 'cruiser', name: '巡洋艦', size: 3 },
  { id: 'submarine', name: '潛水艇', size: 3 },
  { id: 'destroyer', name: '驅逐艦', size: 2 },
]);

export const GRID_SIZE = 10;

export function getShipCells(ship) {
  const cells = [];
  for (let i = 0; i < ship.size; i += 1) {
    cells.push({
      r: ship.horizontal ? ship.r : ship.r + i,
      c: ship.horizontal ? ship.c + i : ship.c,
    });
  }
  return cells;
}

function makeEmptyShotGrid() {
  return Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(null));
}

function generateRandomFleet(rng) {
  const occupied = new Set();
  const ships = [];

  for (const spec of BATTLESHIP_FLEET) {
    let placed = null;
    for (let attempt = 0; attempt < 400; attempt += 1) {
      const horizontal = rng() < 0.5;
      const maxR = horizontal ? GRID_SIZE - 1 : GRID_SIZE - spec.size;
      const maxC = horizontal ? GRID_SIZE - spec.size : GRID_SIZE - 1;
      const r = Math.floor(rng() * (maxR + 1));
      const c = Math.floor(rng() * (maxC + 1));
      const candidate = { ...spec, r, c, horizontal };
      const cells = getShipCells(candidate);
      if (cells.every((pt) => !occupied.has(`${pt.r},${pt.c}`))) {
        for (const pt of cells) occupied.add(`${pt.r},${pt.c}`);
        placed = candidate;
        break;
      }
    }
    if (!placed) {
      // Deterministic fallback row placement
      const fallbackRow = ships.length * 2;
      placed = { ...spec, r: fallbackRow, c: 0, horizontal: true };
      for (const pt of getShipCells(placed)) occupied.add(`${pt.r},${pt.c}`);
    }
    ships.push(placed);
  }
  return ships;
}

export class BattleshipModel extends BaseGameModel {
  constructor(options = {}) {
    super('battleship');
    this.size = GRID_SIZE;
    this.reset(options);
  }

  reset(options = {}) {
    const seed = options.seed ?? 20260417;
    const extraTurnOnHit = options.extraTurnOnHit !== undefined ? Boolean(options.extraTurnOnHit) : true;
    this.seed = seed;
    this.options = { extraTurnOnHit };

    const rng0 = createPRNG(seed);
    const rng1 = createPRNG((seed ^ 0x9e3779b9) >>> 0);
    this.ships = [generateRandomFleet(rng0), generateRandomFleet(rng1)];
    this.shots = [makeEmptyShotGrid(), makeEmptyShotGrid()]; // shots[attacker][r][c] = null | 'miss' | 'hit'
    this.phase = 'setup'; // 'setup' | 'playing'
    this.ready = [false, false];
    this.turn = 0;
    this.winner = null;
    this.lastShot = null;
    this.moveCount = 0;
  }

  canSideAct(side, action = null) {
    if (this.winner !== null) return false;
    if (side === null || side === undefined) return true;
    if (this.phase === 'setup') {
      if (action?.side !== undefined && action.side !== side) return false;
      return !this.ready[side];
    }
    return this.turn === side;
  }

  _isShipSunk(ownerSide, ship) {
    const attacker = 1 - ownerSide;
    return getShipCells(ship).every((pt) => this.shots[attacker][pt.r][pt.c] === 'hit');
  }

  _findShipAt(ownerSide, r, c) {
    for (const ship of this.ships[ownerSide]) {
      const cells = getShipCells(ship);
      if (cells.some((pt) => pt.r === r && pt.c === c)) return ship;
    }
    return null;
  }

  _validatePlacement(side, shipId, r, c, horizontal) {
    const target = this.ships[side].find((s) => s.id === shipId);
    if (!target) return { ok: false, error: '找不到指定的船艦' };
    if (!Number.isInteger(r) || !Number.isInteger(c)) {
      return { ok: false, error: '無效座標' };
    }
    const candidate = { ...target, r, c, horizontal: Boolean(horizontal) };
    const cells = getShipCells(candidate);
    for (const pt of cells) {
      if (pt.r < 0 || pt.r >= GRID_SIZE || pt.c < 0 || pt.c >= GRID_SIZE) {
        return { ok: false, error: '船艦超出海域邊界' };
      }
    }
    const others = new Set();
    for (const s of this.ships[side]) {
      if (s.id === shipId) continue;
      for (const pt of getShipCells(s)) others.add(`${pt.r},${pt.c}`);
    }
    for (const pt of cells) {
      if (others.has(`${pt.r},${pt.c}`)) {
        return { ok: false, error: '船艦位置與其他軍艦重疊' };
      }
    }
    return { ok: true, candidate };
  }

  applyAction(action) {
    if (this.winner !== null) return { ok: false, error: '對局已結束' };
    if (!action?.type) return { ok: false, error: '無效操作' };

    if (this.phase === 'setup') {
      const side = action.side;
      if (side !== 0 && side !== 1) return { ok: false, error: '無效陣營' };
      if (this.ready[side]) return { ok: false, error: '已完成佈艦鎖定' };

      if (action.type === 'randomize') {
        const nextSeed = action.seed ?? Math.floor(Math.random() * 1e8);
        this.ships[side] = generateRandomFleet(createPRNG(nextSeed));
        return { ok: true };
      }

      if (action.type === 'placeShip') {
        const check = this._validatePlacement(side, action.shipId, action.r, action.c, action.horizontal);
        if (!check.ok) return check;
        const idx = this.ships[side].findIndex((s) => s.id === action.shipId);
        this.ships[side][idx] = check.candidate;
        return { ok: true };
      }

      if (action.type === 'ready') {
        this.ready[side] = true;
        if (this.ready[0] && this.ready[1]) {
          this.phase = 'playing';
          this.turn = 0;
        }
        return { ok: true };
      }

      return { ok: false, error: '佈艦階段僅支援移動、隨機或準備操作' };
    }

    if (action.type !== 'fire') {
      return { ok: false, error: '戰鬥階段請點擊敵方海域開火' };
    }

    const attacker = action.side !== undefined ? action.side : this.turn;
    if (attacker !== this.turn) {
      return { ok: false, error: '尚未輪到你開火' };
    }

    const { r, c } = action;
    if (!Number.isInteger(r) || !Number.isInteger(c) || r < 0 || r >= GRID_SIZE || c < 0 || c >= GRID_SIZE) {
      return { ok: false, error: '砲擊座標超出海域' };
    }
    if (this.shots[attacker][r][c] !== null) {
      return { ok: false, error: '此座標已經砲擊過了' };
    }

    const defender = 1 - attacker;
    const hitShip = this._findShipAt(defender, r, c);
    this.shots[attacker][r][c] = hitShip ? 'hit' : 'miss';
    this.moveCount += 1;

    let result = hitShip ? 'hit' : 'miss';
    let sunkShip = null;
    if (hitShip && this._isShipSunk(defender, hitShip)) {
      result = 'sunk';
      sunkShip = hitShip;
    }

    this.lastShot = {
      attacker,
      r,
      c,
      result,
      shipId: sunkShip ? sunkShip.id : null,
      shipName: sunkShip ? sunkShip.name : null,
    };

    const allSunk = this.ships[defender].every((s) => this._isShipSunk(defender, s));
    if (allSunk) {
      this.winner = attacker;
      return { ok: true, result, winner: attacker };
    }

    if (!hitShip || !this.options.extraTurnOnHit) {
      this.turn = defender;
    }
    return { ok: true, result };
  }

  _computeMetrics() {
    const sunkCounts = [
      this.ships[1].filter((s) => this._isShipSunk(1, s)).length,
      this.ships[0].filter((s) => this._isShipSunk(0, s)).length,
    ];
    const shotStats = [0, 1].map((side) => {
      let total = 0;
      let hits = 0;
      for (let r = 0; r < GRID_SIZE; r += 1) {
        for (let c = 0; c < GRID_SIZE; c += 1) {
          const v = this.shots[side][r][c];
          if (v !== null) {
            total += 1;
            if (v === 'hit') hits += 1;
          }
        }
      }
      return { total, hits };
    });
    return { sunkCounts, shotStats };
  }

  _projectShipsFor(ownerSide, viewerSide) {
    const revealAll = this.winner !== null || viewerSide === ownerSide || viewerSide === null;
    return this.ships[ownerSide].map((ship) => {
      const sunk = this._isShipSunk(ownerSide, ship);
      if (revealAll || sunk) {
        return { ...ship, sunk, hidden: false };
      }
      return { id: ship.id, name: ship.name, size: ship.size, sunk: false, hidden: true };
    });
  }

  getState() {
    return this.getPublicStateFor(null);
  }

  getPublicStateFor(viewerSide) {
    const { sunkCounts, shotStats } = this._computeMetrics();
    return {
      size: GRID_SIZE,
      phase: this.phase,
      ready: [...this.ready],
      turn: this.turn,
      winner: this.winner,
      options: { ...this.options },
      totalShips: BATTLESHIP_FLEET.length,
      ships: [
        this._projectShipsFor(0, viewerSide),
        this._projectShipsFor(1, viewerSide),
      ],
      shots: [
        this.shots[0].map((row) => [...row]),
        this.shots[1].map((row) => [...row]),
      ],
      sunkCounts,
      shotStats,
      lastShot: this.lastShot ? { ...this.lastShot } : null,
      moveCount: this.moveCount,
    };
  }

  serialize() {
    return {
      seed: this.seed,
      options: { ...this.options },
      ships: [
        this.ships[0].map((s) => ({ ...s })),
        this.ships[1].map((s) => ({ ...s })),
      ],
      shots: [
        this.shots[0].map((row) => [...row]),
        this.shots[1].map((row) => [...row]),
      ],
      phase: this.phase,
      ready: [...this.ready],
      turn: this.turn,
      winner: this.winner,
      lastShot: this.lastShot ? { ...this.lastShot } : null,
      moveCount: this.moveCount,
    };
  }

  deserialize(data) {
    this.seed = data.seed ?? 20260417;
    this.options = {
      extraTurnOnHit: data.options?.extraTurnOnHit !== undefined ? Boolean(data.options.extraTurnOnHit) : true,
    };
    this.ships = [
      data.ships[0].map((s) => ({ ...s })),
      data.ships[1].map((s) => ({ ...s })),
    ];
    this.shots = [
      data.shots[0].map((row) => [...row]),
      data.shots[1].map((row) => [...row]),
    ];
    this.phase = data.phase || 'setup';
    this.ready = [...(data.ready || [false, false])];
    this.turn = data.turn ?? 0;
    this.winner = data.winner ?? null;
    this.lastShot = data.lastShot ? { ...data.lastShot } : null;
    this.moveCount = data.moveCount ?? 0;
  }
}
