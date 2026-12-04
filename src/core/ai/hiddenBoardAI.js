import {
  normalizeDifficulty,
  nowMs,
  pickRandom,
  pickWeightedByDifficulty,
} from './aiCore.js';
import { isCamp, isHQ } from '../../games/junqi/JunqiModel.js';
import { GRID_SIZE as BS_GRID_SIZE, getShipCells } from '../../games/battleship/BattleshipModel.js';
import {
  TM_HOSPITAL_DISCHARGE_FEE,
  TM_TEMPLE_FEE,
  TM_TRANSIT_FEE,
  getBaseToll,
  getLivePrice,
  getUpgradeCost,
} from '../../games/taiwan-monopoly/TaiwanMonopolyData.js';

const ORTHO_DIRS = Object.freeze([[1, 0], [-1, 0], [0, 1], [0, -1]]);
const DIAG_DIRS = Object.freeze([[-1, -1], [-1, 1], [1, -1], [1, 1]]);

// ============================================================================
// 1. BANQI (Dark Chess / 台灣暗棋) — Strict Fog-of-War + All Custom Rules
// ============================================================================

const BANQI_ROWS = 4;
const BANQI_COLS = 8;

const BANQI_BASE_VALUES = Object.freeze({
  V: 940, // Cavalry (騎)
  K: 760, // General (帥/將)
  A: 520, // Advisor (仕/士)
  E: 360, // Elephant (相/象)
  C: 340, // Cannon (炮/砲)
  R: 280, // Rook (俥/車)
  N: 170, // Horse (傌/馬)
  P: 95,  // Soldier (兵/卒)
});

function banqiInBounds(r, c) {
  return r >= 0 && r < BANQI_ROWS && c >= 0 && c < BANQI_COLS;
}

/**
 * Strips ALL hidden metadata from unrevealed cells to guarantee Fog-of-War.
 */
function sanitizeBanqiBoard(rawBoard) {
  return rawBoard.map((row) =>
    row.map((cell) => {
      if (!cell) return null;
      if (!cell.revealed) return { revealed: false };
      return {
        color: cell.color,
        type: cell.type,
        rank: cell.rank,
        revealed: true,
      };
    }),
  );
}

function cloneSanitizedBanqi(board) {
  return board.map((row) => row.map((c) => (c ? { ...c } : null)));
}

function banqiCanCombine(a, b, enableCavalry) {
  if (!enableCavalry || !a || !b || !a.revealed || !b.revealed) return false;
  if (a.color !== b.color) return false;
  return (a.type === 'P' && b.type === 'N') || (a.type === 'N' && b.type === 'P');
}

function banqiCanCapture(attacker, defender, enableCavalry) {
  if (!attacker || !defender || !attacker.revealed || !defender.revealed) return false;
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

function computeBanqiMovesOnBoard(board, from, color, options, capturesOnly = false) {
  const { r, c } = from;
  if (!banqiInBounds(r, c)) return [];
  const piece = board[r][c];
  if (!piece || !piece.revealed || !color || piece.color !== color) return [];

  const moves = [];
  const {
    enableRookCharge,
    rookChargeIgnoreRank,
    enableHorseDiag,
    horseDiagIgnoreRank,
    enableCavalry,
  } = options;

  if (piece.type === 'C') {
    if (!capturesOnly) {
      for (const [dr, dc] of ORTHO_DIRS) {
        const nr = r + dr;
        const nc = c + dc;
        if (banqiInBounds(nr, nc) && !board[nr][nc]) {
          moves.push({ r: nr, c: nc });
        }
      }
    }
    for (const [dr, dc] of ORTHO_DIRS) {
      let nr = r + dr;
      let nc = c + dc;
      let jumped = false;
      while (banqiInBounds(nr, nc)) {
        const cell = board[nr][nc];
        if (!jumped) {
          if (cell) jumped = true;
        } else if (cell) {
          if (cell.revealed && cell.color !== color) {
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
    if (!banqiInBounds(nr, nc)) continue;
    const target = board[nr][nc];
    if (!target) {
      if (!capturesOnly) moves.push({ r: nr, c: nc });
    } else if (!capturesOnly && banqiCanCombine(piece, target, enableCavalry)) {
      moves.push({ r: nr, c: nc, combine: true });
    } else if (banqiCanCapture(piece, target, enableCavalry)) {
      moves.push({ r: nr, c: nc, capture: true });
    }
  }

  if (piece.type === 'R' && enableRookCharge) {
    for (const [dr, dc] of ORTHO_DIRS) {
      let nr = r + dr;
      let nc = c + dc;
      let dist = 1;
      while (banqiInBounds(nr, nc)) {
        const cell = board[nr][nc];
        if (cell) {
          if (dist >= 2 && cell.revealed && cell.color !== color) {
            if (rookChargeIgnoreRank || banqiCanCapture(piece, cell, enableCavalry)) {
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
      if (!banqiInBounds(nr, nc)) continue;
      const target = board[nr][nc];
      if (target && target.revealed && target.color !== color) {
        if (horseDiagIgnoreRank || banqiCanCapture(piece, target, enableCavalry)) {
          moves.push({ r: nr, c: nc, special: 'diagonal', capture: true });
        }
      }
    }
  }

  return moves;
}

function getBanqiContext(state, myColor) {
  const oppColor = myColor === 'red' ? 'black' : 'red';
  const captured = state.captured || { red: [], black: [] };
  const oppCap = captured[oppColor] || [];
  const myCap = captured[myColor] || [];
  const countIn = (arr, t) => arr.reduce((acc, x) => acc + (x === t ? 1 : 0), 0);

  return {
    myColor,
    oppColor,
    oppKingAlive: countIn(oppCap, 'K') < 1,
    myKingAlive: countIn(myCap, 'K') < 1,
    oppPawnsAlive: Math.max(0, 5 - countIn(oppCap, 'P')),
    myPawnsAlive: Math.max(0, 5 - countIn(myCap, 'P')),
    oppHasCavalryThreat: Boolean(state.options?.enableCavalry) && (
      countIn(oppCap, 'N') < 2 && countIn(oppCap, 'P') < 5
    ),
    myHasCavalryThreat: Boolean(state.options?.enableCavalry) && (
      countIn(myCap, 'N') < 2 && countIn(myCap, 'P') < 5
    ),
  };
}

function getBanqiPieceValue(piece, ctx, board) {
  if (!piece || !piece.revealed) return 0;
  let val = BANQI_BASE_VALUES[piece.type] ?? 100;
  const isMine = piece.color === ctx.myColor;
  const enemyKingAlive = isMine ? ctx.oppKingAlive : ctx.myKingAlive;
  const enemyPawnsAlive = isMine ? ctx.oppPawnsAlive : ctx.myPawnsAlive;
  const enemyCavalryPotential = isMine ? ctx.oppHasCavalryThreat : ctx.myHasCavalryThreat;

  if (piece.type === 'P' && enemyKingAlive) val += 85;
  if (piece.type === 'K' && enemyPawnsAlive === 0) val += 140;
  if (piece.type === 'R' && enemyCavalryPotential) {
    // Extra value when enemy has a revealed Cavalry on board
    let enemyHasRevealedV = false;
    if (board) {
      for (let r = 0; r < BANQI_ROWS; r += 1) {
        for (let c = 0; c < BANQI_COLS; c += 1) {
          const cell = board[r][c];
          if (cell && cell.revealed && cell.color !== piece.color && cell.type === 'V') {
            enemyHasRevealedV = true;
          }
        }
      }
    }
    val += enemyHasRevealedV ? 210 : 75;
  }
  return val;
}

function getAttackersOnSquare(board, tr, tc, defender, options) {
  const attackers = [];
  const enemyColor = defender.color === 'red' ? 'black' : 'red';
  const { enableRookCharge, rookChargeIgnoreRank, enableHorseDiag, horseDiagIgnoreRank, enableCavalry } = options;

  // 1. Adjacent orthogonal attackers (excluding Cannon)
  for (const [dr, dc] of ORTHO_DIRS) {
    const nr = tr + dr;
    const nc = tc + dc;
    if (!banqiInBounds(nr, nc)) continue;
    const cell = board[nr][nc];
    if (cell && cell.revealed && cell.color === enemyColor && cell.type !== 'C') {
      if (banqiCanCapture(cell, defender, enableCavalry)) {
        attackers.push({ r: nr, c: nc, piece: cell });
      }
    }
  }

  // 2. Cannon screen attacks & Rook charge attacks along rays
  for (const [dr, dc] of ORTHO_DIRS) {
    let nr = tr + dr;
    let nc = tc + dc;
    let dist = 1;
    let blockers = 0;
    while (banqiInBounds(nr, nc)) {
      const cell = board[nr][nc];
      if (cell) {
        if (blockers === 0) {
          if (enableRookCharge && dist >= 2 && cell.revealed && cell.color === enemyColor && cell.type === 'R') {
            if (rookChargeIgnoreRank || banqiCanCapture(cell, defender, enableCavalry)) {
              attackers.push({ r: nr, c: nc, piece: cell });
            }
          }
          blockers = 1;
        } else {
          if (cell.revealed && cell.color === enemyColor && cell.type === 'C') {
            attackers.push({ r: nr, c: nc, piece: cell });
          }
          break;
        }
      }
      nr += dr;
      nc += dc;
      dist += 1;
    }
  }

  // 3. Horse diagonal attacks
  if (enableHorseDiag) {
    for (const [dr, dc] of DIAG_DIRS) {
      const nr = tr + dr;
      const nc = tc + dc;
      if (!banqiInBounds(nr, nc)) continue;
      const cell = board[nr][nc];
      if (cell && cell.revealed && cell.color === enemyColor && cell.type === 'N') {
        if (horseDiagIgnoreRank || banqiCanCapture(cell, defender, enableCavalry)) {
          attackers.push({ r: nr, c: nc, piece: cell });
        }
      }
    }
  }

  return attackers;
}

function applyBanqiMoveSim(board, from, move) {
  const next = cloneSanitizedBanqi(board);
  const moving = next[from.r][from.c];
  if (!moving) return next;
  if (move.combine) {
    next[move.r][move.c] = { color: moving.color, type: 'V', rank: 8, revealed: true };
    next[from.r][from.c] = null;
  } else {
    next[move.r][move.c] = moving;
    next[from.r][from.c] = null;
  }
  return next;
}

function evaluateBanqiBoard(board, ctx, options) {
  let score = 0;
  const myPieces = [];
  const oppPieces = [];

  for (let r = 0; r < BANQI_ROWS; r += 1) {
    for (let c = 0; c < BANQI_COLS; c += 1) {
      const p = board[r][c];
      if (!p || !p.revealed) continue;
      const val = getBanqiPieceValue(p, ctx, board);
      if (p.color === ctx.myColor) {
        score += val;
        myPieces.push({ r, c, piece: p, val });
      } else {
        score -= val;
        oppPieces.push({ r, c, piece: p, val });
      }
    }
  }

  // Threat evaluation: hanging pieces & active attacks
  let maxMyHanging = 0;
  let totalMyHanging = 0;
  for (const mp of myPieces) {
    const attackers = getAttackersOnSquare(board, mp.r, mp.c, mp.piece, options);
    if (attackers.length > 0) {
      totalMyHanging += mp.val;
      if (mp.val > maxMyHanging) maxMyHanging = mp.val;
    }
  }

  let maxOppThreatened = 0;
  for (const op of oppPieces) {
    const attackers = getAttackersOnSquare(board, op.r, op.c, op.piece, options);
    if (attackers.length > 0 && op.val > maxOppThreatened) {
      maxOppThreatened = op.val;
    }
  }

  // Opponent moves next, so our hanging pieces are heavily discounted
  score -= maxMyHanging * 0.72 + (totalMyHanging - maxMyHanging) * 0.22;
  score += maxOppThreatened * 0.25;

  // Positional bonuses: chase weaker prey, align Cannons, pair P+N when enableCavalry
  for (const mp of myPieces) {
    // Slight center preference
    const centerBonus = (1.5 - Math.abs(mp.r - 1.5)) * 2 + (3.5 - Math.abs(mp.c - 3.5)) * 1.2;
    score += centerBonus;

    if (mp.piece.type === 'C') {
      // Bonus for Cannon aligned on same row/col with an enemy piece
      for (const op of oppPieces) {
        if (op.r === mp.r || op.c === mp.c) {
          score += Math.min(26, op.val * 0.04);
        }
      }
    } else {
      let bestPreyScore = 0;
      for (const op of oppPieces) {
        if (banqiCanCapture(mp.piece, op.piece, options.enableCavalry)) {
          const dist = Math.abs(mp.r - op.r) + Math.abs(mp.c - op.c);
          const chase = (11 - dist) * (op.val / 160);
          if (chase > bestPreyScore) bestPreyScore = chase;
        }
      }
      score += bestPreyScore;
    }

    if (options.enableCavalry && mp.piece.type === 'N') {
      for (const ally of myPieces) {
        if (ally.piece.type === 'P') {
          const dist = Math.abs(mp.r - ally.r) + Math.abs(mp.c - ally.c);
          score += Math.max(0, (8 - dist) * 6);
        }
      }
    }
  }

  return score;
}

function evaluateBanqiOpponentReply(board, ctx, options, deadline) {
  let worstScore = evaluateBanqiBoard(board, ctx, options);
  let foundReply = false;

  for (let r = 0; r < BANQI_ROWS; r += 1) {
    for (let c = 0; c < BANQI_COLS; c += 1) {
      if (nowMs() >= deadline) return worstScore;
      const p = board[r][c];
      if (!p || !p.revealed || p.color !== ctx.oppColor) continue;
      const moves = computeBanqiMovesOnBoard(board, { r, c }, ctx.oppColor, options, false);
      for (const mv of moves) {
        // Focus lookahead on captures, combines, and threatened-piece escapes
        if (!mv.capture && !mv.combine) continue;
        foundReply = true;
        const after = applyBanqiMoveSim(board, { r, c }, mv);
        // After opponent moves, it's our turn so evaluate from our perspective
        const s = evaluateBanqiBoardAfterOpp(after, ctx, options);
        if (s < worstScore) worstScore = s;
      }
    }
  }

  return foundReply ? worstScore : evaluateBanqiBoard(board, ctx, options);
}

function evaluateBanqiBoardAfterOpp(board, ctx, options) {
  let score = 0;
  let maxOppHanging = 0;
  let maxMyHanging = 0;

  for (let r = 0; r < BANQI_ROWS; r += 1) {
    for (let c = 0; c < BANQI_COLS; c += 1) {
      const p = board[r][c];
      if (!p || !p.revealed) continue;
      const val = getBanqiPieceValue(p, ctx, board);
      if (p.color === ctx.myColor) {
        score += val;
        if (getAttackersOnSquare(board, r, c, p, options).length > 0 && val > maxMyHanging) {
          maxMyHanging = val;
        }
      } else {
        score -= val;
        if (getAttackersOnSquare(board, r, c, p, options).length > 0 && val > maxOppHanging) {
          maxOppHanging = val;
        }
      }
    }
  }

  // Our turn next: we can recapture an enemy hanging piece!
  score += maxOppHanging * 0.62 - maxMyHanging * 0.25;
  return score;
}

function scoreBanqiFlip(board, r, c, ctx, options, difficulty, unrevealedCount) {
  let score = 35;
  if (unrevealedCount <= 6) score += 15;
  if (difficulty === 'easy') return score;

  const { myColor, oppColor } = ctx;
  const { enableRookCharge, enableHorseDiag } = options;

  // Avoid flipping right next to high-rank revealed enemy pieces (they eat our flipped piece immediately!)
  for (const [dr, dc] of ORTHO_DIRS) {
    const nr = r + dr;
    const nc = c + dc;
    if (!banqiInBounds(nr, nc)) continue;
    const nb = board[nr][nc];
    if (!nb || !nb.revealed) continue;
    if (nb.color === oppColor) {
      if (nb.type === 'V' || nb.type === 'K' || nb.type === 'A') score -= 115;
      else if (nb.type === 'E' || nb.type === 'R') score -= 75;
      else if (nb.type === 'N') score -= 40;
      else if (nb.type === 'P') score -= 15;
    } else if (nb.color === myColor) {
      // Risk of flipping an enemy piece that immediately eats our exposed high-value ally
      if (nb.type === 'K' && ctx.oppPawnsAlive > 0) score -= 45;
      else if (nb.type === 'C') score -= 60;
      else if (nb.type === 'V') score -= 25;
      else if (nb.type === 'A' || nb.type === 'E') score += 8;
    }
  }

  // Avoid flipping in enemy Cannon or charging Rook line of fire
  for (const [dr, dc] of ORTHO_DIRS) {
    let nr = r + dr;
    let nc = c + dc;
    let dist = 1;
    let blockers = 0;
    while (banqiInBounds(nr, nc)) {
      const cell = board[nr][nc];
      if (cell) {
        if (blockers === 0) {
          if (enableRookCharge && dist >= 2 && cell.revealed && cell.color === oppColor && cell.type === 'R') {
            score -= 65;
          }
          blockers = 1;
        } else {
          if (cell.revealed && cell.color === oppColor && cell.type === 'C') {
            score -= 75;
          }
          break;
        }
      }
      nr += dr;
      nc += dc;
      dist += 1;
    }
  }

  if (enableHorseDiag) {
    for (const [dr, dc] of DIAG_DIRS) {
      const nr = r + dr;
      const nc = c + dc;
      if (!banqiInBounds(nr, nc)) continue;
      const cell = board[nr][nc];
      if (cell && cell.revealed && cell.color === oppColor && cell.type === 'N') {
        score -= options.horseDiagIgnoreRank ? 70 : 35;
      }
    }
  }

  // Slight preference for corners/edges which have fewer exposed neighbors
  let neighborCount = 0;
  for (const [dr, dc] of ORTHO_DIRS) {
    if (banqiInBounds(r + dr, c + dc)) neighborCount += 1;
  }
  score += (4 - neighborCount) * 8;
  return score;
}

function chooseBanqiAction({ model, state, side, difficulty, rng }) {
  if (!state || state.winner !== null || state.turn !== side) return null;
  const level = normalizeDifficulty(difficulty);
  const options = state.options || {};
  const board = sanitizeBanqiBoard(state.board);
  const myColor = state.sideColors?.[side] || null;
  const deadline = nowMs() + 115;

  // 1. Chain capture state: MUST either continue capture from chainPos or endChain
  if (state.chainPos) {
    const from = { r: state.chainPos.r, c: state.chainPos.c };
    const legal = model?.getLegalMoves
      ? model.getLegalMoves(from)
      : computeBanqiMovesOnBoard(board, from, myColor, options, true);
    const ctx = getBanqiContext(state, myColor);
    const baseEval = level === 'hard'
      ? evaluateBanqiOpponentReply(board, ctx, options, deadline)
      : evaluateBanqiBoard(board, ctx, options);

    const scored = [{ action: { type: 'endChain' }, score: baseEval }];
    for (const mv of legal) {
      const after = applyBanqiMoveSim(board, from, mv);
      let s = level === 'hard'
        ? evaluateBanqiOpponentReply(after, ctx, options, deadline)
        : evaluateBanqiBoard(after, ctx, options);
      // Small bonus if we can chain even further safely
      const nextChains = computeBanqiMovesOnBoard(after, { r: mv.r, c: mv.c }, myColor, options, true);
      if (nextChains.length > 0) s += 45;
      scored.push({
        action: { type: 'move', from, to: { r: mv.r, c: mv.c } },
        score: s,
      });
    }
    return pickWeightedByDifficulty(scored, level, rng);
  }

  // 2. First move of game (colors not yet assigned): only flips are legal
  const unrevealed = [];
  for (let r = 0; r < BANQI_ROWS; r += 1) {
    for (let c = 0; c < BANQI_COLS; c += 1) {
      if (board[r][c] && !board[r][c].revealed) {
        unrevealed.push({ r, c });
      }
    }
  }

  if (!myColor) {
    if (unrevealed.length === 0) return null;
    const pick = pickRandom(unrevealed, rng);
    return { type: 'flip', at: pick };
  }

  const ctx = getBanqiContext(state, myColor);
  const baseEval = level === 'hard' && nowMs() < deadline
    ? evaluateBanqiOpponentReply(board, ctx, options, deadline)
    : evaluateBanqiBoard(board, ctx, options);
  const scored = [];

  // 3. Score all legal revealed piece moves (using model.getLegalMoves for 100% custom rule compliance)
  for (let r = 0; r < BANQI_ROWS; r += 1) {
    for (let c = 0; c < BANQI_COLS; c += 1) {
      const cell = board[r][c];
      if (!cell || !cell.revealed || cell.color !== myColor) continue;
      const from = { r, c };
      const legal = model?.getLegalMoves
        ? model.getLegalMoves(from)
        : computeBanqiMovesOnBoard(board, from, myColor, options, false);

      for (const mv of legal) {
        const after = applyBanqiMoveSim(board, from, mv);
        let score;
        if (level === 'hard' && nowMs() < deadline) {
          score = evaluateBanqiOpponentReply(after, ctx, options, deadline);
        } else {
          score = evaluateBanqiBoard(after, ctx, options);
        }

        // Bonus for chain-capture potential when capturing
        if (mv.capture && options.enableChainCapture) {
          const followUps = computeBanqiMovesOnBoard(after, { r: mv.r, c: mv.c }, myColor, options, true);
          if (followUps.length > 0) score += 55;
        }
        // Slight penalty for reversing our own last move when quiet
        if (!mv.capture && !mv.combine && state.lastMove?.from && state.lastMove?.to) {
          if (state.lastMove.to.r === from.r && state.lastMove.to.c === from.c
            && state.lastMove.from.r === mv.r && state.lastMove.from.c === mv.c) {
            score -= 18;
          }
        }

        scored.push({
          action: { type: 'move', from, to: { r: mv.r, c: mv.c } },
          score,
        });
      }
    }
  }

  // 4. Score all legal flips relative to current board evaluation
  for (const pos of unrevealed) {
    const flipDelta = scoreBanqiFlip(board, pos.r, pos.c, ctx, options, level, unrevealed.length);
    scored.push({
      action: { type: 'flip', at: pos },
      score: baseEval + flipDelta,
    });
  }

  return pickWeightedByDifficulty(scored, level, rng);
}

// ============================================================================
// 2. JUNQI (Land Battle Chess / 陸軍棋暗棋)
// ============================================================================

const JUNQI_ROWS = 12;
const JUNQI_COLS = 5;

const JUNQI_PIECE_VALUES = Object.freeze({
  COMMANDER: 100,
  ARMY: 86,
  DIVISION: 70,
  BRIGADE: 58,
  REGIMENT: 48,
  BATTALION: 40,
  COMPANY: 32,
  PLATOON: 24,
  ENGINEER: 55,
  BOMB: 68,
  MINE: 30,
  FLAG: 1000,
});

function chooseJunqiSetupAction({ model, state, side, difficulty }) {
  if (state.ready?.[side]) return null;
  const level = normalizeDifficulty(difficulty);
  if (level === 'easy') {
    return { type: 'ready', side };
  }

  const board = state.board;
  const backRow = side === 0 ? 11 : 0;
  const secondBack = side === 0 ? 10 : 1;
  const midRow1 = side === 0 ? 7 : 4;
  const midRow2 = side === 0 ? 8 : 3;
  const ownRowMin = side === 0 ? 6 : 0;
  const ownRowMax = side === 0 ? 11 : 5;

  const trySwap = (from, to) => {
    if (!model?.getLegalMoves) return { type: 'swap', from, to };
    const legal = model.getLegalMoves(from, side);
    if (legal.some((m) => m.r === to.r && m.c === to.c)) {
      return { type: 'swap', from, to };
    }
    return null;
  };

  // Locate own Flag
  let flagPos = null;
  for (const c of [1, 3]) {
    const p = board[backRow]?.[c];
    if (p && p.side === side && p.type === 'FLAG') {
      flagPos = { r: backRow, c };
      break;
    }
  }

  if (flagPos) {
    // 1. Strictly monotonic: surround Flag with all 3 Mines
    const guardSlots = [
      { r: backRow, c: flagPos.c - 1 },
      { r: backRow, c: flagPos.c + 1 },
      { r: secondBack, c: flagPos.c },
    ];
    const guardKeys = new Set(guardSlots.map((s) => `${s.r},${s.c}`));
    const unguardedSlot = guardSlots.find((s) => {
      const p = board[s.r]?.[s.c];
      return p && p.side === side && p.type !== 'MINE' && p.type !== 'FLAG';
    });
    if (unguardedSlot) {
      // Find a Mine on backRow/secondBack outside guardSlots
      for (const r of [backRow, secondBack]) {
        for (let c = 0; c < JUNQI_COLS; c += 1) {
          if (guardKeys.has(`${r},${c}`)) continue;
          const p = board[r]?.[c];
          if (p && p.side === side && p.type === 'MINE') {
            const act = trySwap({ r, c }, unguardedSlot);
            if (act) return act;
          }
        }
      }
    }

    // 2. Strictly monotonic: keep high-value mobile pieces out of the immobilized non-Flag HQ
    const otherHqC = flagPos.c === 1 ? 3 : 1;
    const hqPiece = board[backRow]?.[otherHqC];
    const vitalMobile = new Set(['COMMANDER', 'ARMY', 'DIVISION', 'ENGINEER']);
    const lowSacrifice = ['PLATOON', 'COMPANY', 'BATTALION'];
    if (hqPiece && hqPiece.side === side && vitalMobile.has(hqPiece.type)) {
      for (const wantType of lowSacrifice) {
        for (let r = ownRowMin; r <= ownRowMax; r += 1) {
          for (let c = 0; c < JUNQI_COLS; c += 1) {
            if (r === backRow && (c === 1 || c === 3)) continue;
            if (guardKeys.has(`${r},${c}`)) continue;
            const cand = board[r]?.[c];
            if (cand && cand.side === side && cand.type === wantType) {
              const act = trySwap({ r: backRow, c: otherHqC }, { r, c });
              if (act) return act;
            }
          }
        }
      }
    }

    // 3. Hard only: pull Bombs off backRow into active middle rows (strictly monotonic: backRow -> midRow1/2)
    if (level === 'hard') {
      for (let c = 0; c < JUNQI_COLS; c += 1) {
        const p = board[backRow]?.[c];
        if (p && p.side === side && p.type === 'BOMB') {
          for (const mr of [midRow1, midRow2]) {
            for (let mc = 0; mc < JUNQI_COLS; mc += 1) {
              const cand = board[mr]?.[mc];
              if (cand && cand.side === side && lowSacrifice.includes(cand.type)) {
                const act = trySwap({ r: backRow, c }, { r: mr, c: mc });
                if (act) return act;
              }
            }
          }
        }
      }
    }
  }

  return { type: 'ready', side };
}

function chooseJunqiAction({ model, state, side, difficulty, rng }) {
  if (!state || state.winner !== null) return null;
  if (state.phase === 'setup') {
    return chooseJunqiSetupAction({ model, state, side, difficulty });
  }
  if (state.turn !== side) return null;

  const level = normalizeDifficulty(difficulty);
  const board = state.board;
  const opp = 1 - side;
  const oppBack = opp === 0 ? 11 : 0;
  const oppSecondBack = opp === 0 ? 10 : 1;
  const myBack = side === 0 ? 11 : 0;
  const myHalfCheck = (r) => (side === 0 ? r >= 6 : r <= 5);
  const oppBackTwoCheck = (r) => (r === oppBack || r === oppSecondBack);

  // Locate public landmarks
  let myFlag = null;
  let revealedOppFlag = null;
  const oppHQs = [
    { r: oppBack, c: 1 },
    { r: oppBack, c: 3 },
  ];
  const occupiedOppHQs = [];
  const intruders = [];
  let myMobileCount = 0;

  for (let r = 0; r < JUNQI_ROWS; r += 1) {
    for (let c = 0; c < JUNQI_COLS; c += 1) {
      const p = board[r][c];
      if (!p) continue;
      if (p.side === side) {
        if (p.type === 'FLAG') myFlag = { r, c };
        else if (p.type !== 'MINE' && !isHQ(r, c)) myMobileCount += 1;
      } else {
        if (p.type === 'FLAG' && !p.hidden) revealedOppFlag = { r, c };
        if (myHalfCheck(r)) intruders.push({ r, c });
      }
    }
  }

  for (const hq of oppHQs) {
    const p = board[hq.r]?.[hq.c];
    if (p && p.side === opp) occupiedOppHQs.push(hq);
  }

  // Primary objective coordinates
  const primaryTargets = revealedOppFlag
    ? [revealedOppFlag]
    : (occupiedOppHQs.length > 0 ? occupiedOppHQs : oppHQs);

  const distToGoal = (r, c) => {
    let best = Infinity;
    for (const g of primaryTargets) {
      const d = Math.abs(r - g.r) + Math.abs(c - g.c);
      if (d < best) best = d;
    }
    return best;
  };

  const countAdjacentEnemies = (r, c) => {
    let n = 0;
    for (const [dr, dc] of ORTHO_DIRS) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nr < JUNQI_ROWS && nc >= 0 && nc < JUNQI_COLS) {
        const cell = board[nr][nc];
        if (cell && cell.side === opp) n += 1;
      }
    }
    return n;
  };

  const scored = [];
  for (let r = 0; r < JUNQI_ROWS; r += 1) {
    for (let c = 0; c < JUNQI_COLS; c += 1) {
      const piece = board[r][c];
      if (!piece || piece.side !== side) continue;
      const legal = model?.getLegalMoves ? model.getLegalMoves({ r, c }) : [];
      if (legal.length === 0) continue;

      const pVal = JUNQI_PIECE_VALUES[piece.type] ?? 30;
      const fromDist = distToGoal(r, c);
      const fromCamp = isCamp(r, c);
      const fromAdjEnemies = countAdjacentEnemies(r, c);

      for (const to of legal) {
        const target = board[to.r][to.c];
        const toDist = distToGoal(to.r, to.c);
        const distGain = fromDist - toDist;
        let score = 0;

        if (target && target.side === opp) {
          // 1. Instant Win: Revealed enemy Flag!
          if (target.type === 'FLAG' && !target.hidden) {
            score = 100000;
          } else if (isHQ(to.r, to.c)) {
            // Attacking enemy HQ (likely Flag, especially if only 1 HQ occupied!)
            score += occupiedOppHQs.length === 1 ? 3000 : 480;
            if (piece.type === 'ENGINEER') score += 160;
            else if (piece.type === 'PLATOON' || piece.type === 'COMPANY') score += 90;
          } else if (oppBackTwoCheck(to.r)) {
            // Enemy back-2-row piece: high probability of Mine!
            if (piece.type === 'ENGINEER') {
              score += 240; // Engineers shine here
            } else if (piece.type === 'COMMANDER') {
              score -= myMobileCount > 4 ? 280 : 30;
            } else if (piece.type === 'ARMY') {
              score -= myMobileCount > 4 ? 220 : 20;
            } else if (piece.type === 'DIVISION') {
              score -= myMobileCount > 5 ? 140 : 10;
            } else if (piece.type === 'BOMB') {
              score -= 45;
            } else {
              // Low/mid-rank scouts probing back rows
              score += 75;
            }
          } else {
            // Active enemy piece outside back-2 rows (CANNOT be Mine or Flag!)
            const isIntruder = myHalfCheck(to.r);
            if (piece.type === 'COMMANDER') {
              score += isIntruder ? 230 : 175;
            } else if (piece.type === 'ARMY') {
              score += isIntruder ? 190 : 140;
            } else if (piece.type === 'DIVISION') {
              score += isIntruder ? 150 : 110;
            } else if (piece.type === 'BOMB') {
              score += isIntruder ? 175 : 85;
            } else if (piece.type === 'ENGINEER') {
              score += isIntruder ? 20 : -70;
            } else if (piece.type === 'BRIGADE' || piece.type === 'REGIMENT') {
              score += isIntruder ? 115 : 85;
            } else {
              score += isIntruder ? 80 : 60;
            }
          }

          // Bonus if attacking an enemy threatening our Flag
          if (myFlag) {
            const enemyDistToMyFlag = Math.abs(to.r - myFlag.r) + Math.abs(to.c - myFlag.c);
            if (enemyDistToMyFlag <= 3) score += 140;
          }
        } else {
          // Quiet move
          if (isHQ(to.r, to.c) && to.r === myBack) {
            // Never trap own piece inside own empty HQ!
            score -= 600;
          }

          // Camp control
          if (isCamp(to.r, to.c)) {
            score += 45 + (pVal >= 65 ? 35 : 15) + (fromAdjEnemies > 0 ? 35 : 0);
          }
          if (fromCamp) {
            score -= 22;
          }

          // Advancing toward enemy Flag / HQ
          if (revealedOppFlag) {
            score += distGain * 65;
          } else if (piece.type === 'ENGINEER') {
            score += distGain * 34;
          } else {
            score += distGain * 20;
          }

          // Defensive repositioning when enemies penetrate our half
          if (intruders.length > 0 && myFlag && pVal >= 58) {
            const nearestIntruderBefore = Math.min(
              ...intruders.map((e) => Math.abs(r - e.r) + Math.abs(c - e.c)),
            );
            const nearestIntruderAfter = Math.min(
              ...intruders.map((e) => Math.abs(to.r - e.r) + Math.abs(to.c - e.c)),
            );
            if (nearestIntruderAfter < nearestIntruderBefore) {
              score += (nearestIntruderBefore - nearestIntruderAfter) * 24;
            }
          }

          // Avoid immediate reversal of lastMove
          if (state.lastMove?.from && state.lastMove?.to) {
            if (state.lastMove.to.r === r && state.lastMove.to.c === c
              && state.lastMove.from.r === to.r && state.lastMove.from.c === to.c) {
              score -= 35;
            }
          }
        }

        // Tiny deterministic-friendly jitter for ties
        scored.push({
          action: { type: 'move', from: { r, c }, to: { r: to.r, c: to.c } },
          score,
        });
      }
    }
  }

  return pickWeightedByDifficulty(scored, level, rng);
}

// ============================================================================
// 3. BATTLESHIP (海戰棋) — Exact Bayesian Probability Density Heatmap
// ============================================================================

function chooseBattleshipAction({ state, side, difficulty, rng }) {
  if (!state || state.winner !== null) return null;

  // Setup phase: BattleshipModel already generates a legal fleet; lock in cleanly with zero loops
  if (state.phase === 'setup') {
    if (state.ready?.[side]) return null;
    return { type: 'ready', side };
  }

  if (state.turn !== side) return null;

  const level = normalizeDifficulty(difficulty);
  const size = state.size || BS_GRID_SIZE;
  const shots = state.shots?.[side];
  const enemyShips = state.ships?.[1 - side] || [];
  if (!shots) return null;

  // Identify sunk ship cells (public once sunk!) vs active unsunk hit cells
  const sunkSet = new Set();
  const remainingSizes = [];
  for (const ship of enemyShips) {
    if (ship.sunk) {
      for (const pt of getShipCells(ship)) {
        sunkSet.add(`${pt.r},${pt.c}`);
      }
    } else {
      remainingSizes.push(ship.size);
    }
  }

  const unshot = [];
  const activeHits = [];
  const activeHitSet = new Set();
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      const cell = shots[r][c];
      if (cell === null) {
        unshot.push({ r, c });
      } else if (cell === 'hit' && !sunkSet.has(`${r},${c}`)) {
        activeHits.push({ r, c });
        activeHitSet.add(`${r},${c}`);
      }
    }
  }

  if (unshot.length === 0) return null;

  // Easy: mostly random, occasional adjacent follow-up on hits
  if (level === 'easy') {
    if (activeHits.length > 0 && rng() < 0.55) {
      const adj = [];
      const seen = new Set();
      for (const hit of activeHits) {
        for (const [dr, dc] of ORTHO_DIRS) {
          const nr = hit.r + dr;
          const nc = hit.c + dc;
          const k = `${nr},${nc}`;
          if (nr >= 0 && nr < size && nc >= 0 && nc < size && shots[nr][nc] === null && !seen.has(k)) {
            seen.add(k);
            adj.push({ r: nr, c: nc });
          }
        }
      }
      if (adj.length > 0) {
        const p = pickRandom(adj, rng);
        return { type: 'fire', side, r: p.r, c: p.c };
      }
    }
    const p = pickRandom(unshot, rng);
    return { type: 'fire', side, r: p.r, c: p.c };
  }

  // Medium: Classic Hunt / Target with line continuation & checkerboard parity
  if (level === 'medium') {
    if (activeHits.length > 0) {
      const candidates = new Map();
      for (const hit of activeHits) {
        for (const [dr, dc] of ORTHO_DIRS) {
          const nr = hit.r + dr;
          const nc = hit.c + dc;
          if (nr < 0 || nr >= size || nc < 0 || nc >= size || shots[nr][nc] !== null) continue;
          const k = `${nr},${nc}`;
          let bonus = 10;
          // Line continuation bonus if opposite side is also an active hit
          const oppR = hit.r - dr;
          const oppC = hit.c - dc;
          if (activeHitSet.has(`${oppR},${oppC}`)) {
            bonus += 40;
          }
          candidates.set(k, (candidates.get(k) || 0) + bonus);
        }
      }
      if (candidates.size > 0) {
        let bestScore = -Infinity;
        let bestCells = [];
        for (const [k, sc] of candidates.entries()) {
          const [r, c] = k.split(',').map(Number);
          if (sc > bestScore) {
            bestScore = sc;
            bestCells = [{ r, c }];
          } else if (sc === bestScore) {
            bestCells.push({ r, c });
          }
        }
        const pick = pickRandom(bestCells, rng);
        return { type: 'fire', side, r: pick.r, c: pick.c };
      }
    }

    // Hunt mode: checkerboard parity
    const parityCells = unshot.filter((pt) => (pt.r + pt.c) % 2 === 0);
    const pool = parityCells.length > 0 ? parityCells : unshot;
    const pick = pickRandom(pool, rng);
    return { type: 'fire', side, r: pick.r, c: pick.c };
  }

  // Hard: Exact Bayesian Probability Density Heatmap
  const minShipSize = remainingSizes.length > 0 ? Math.min(...remainingSizes) : 2;
  const heat = Array.from({ length: size }, () => Array(size).fill(0));
  const isBlocked = (r, c) => shots[r][c] === 'miss' || sunkSet.has(`${r},${c}`);

  const accumulateHeatmap = (requireHitCover) => {
    for (const shipLen of remainingSizes) {
      // Horizontal placements
      for (let r = 0; r < size; r += 1) {
        for (let c = 0; c <= size - shipLen; c += 1) {
          let blocked = false;
          let hitOverlap = 0;
          for (let i = 0; i < shipLen; i += 1) {
            const cc = c + i;
            if (isBlocked(r, cc)) {
              blocked = true;
              break;
            }
            if (activeHitSet.has(`${r},${cc}`)) hitOverlap += 1;
          }
          if (blocked) continue;
          if (requireHitCover && hitOverlap === 0) continue;
          const weight = requireHitCover ? 1000 * hitOverlap * hitOverlap : 1;
          for (let i = 0; i < shipLen; i += 1) {
            const cc = c + i;
            if (shots[r][cc] === null) heat[r][cc] += weight;
          }
        }
      }

      // Vertical placements
      for (let r = 0; r <= size - shipLen; r += 1) {
        for (let c = 0; c < size; c += 1) {
          let blocked = false;
          let hitOverlap = 0;
          for (let i = 0; i < shipLen; i += 1) {
            const rr = r + i;
            if (isBlocked(rr, c)) {
              blocked = true;
              break;
            }
            if (activeHitSet.has(`${rr},${c}`)) hitOverlap += 1;
          }
          if (blocked) continue;
          if (requireHitCover && hitOverlap === 0) continue;
          const weight = requireHitCover ? 1000 * hitOverlap * hitOverlap : 1;
          for (let i = 0; i < shipLen; i += 1) {
            const rr = r + i;
            if (shots[rr][c] === null) heat[rr][c] += weight;
          }
        }
      }
    }
  };

  const hasActiveHits = activeHits.length > 0;
  accumulateHeatmap(hasActiveHits);

  let maxHeat = 0;
  for (const pt of unshot) {
    if (heat[pt.r][pt.c] > maxHeat) maxHeat = heat[pt.r][pt.c];
  }

  // Fallback if active hits couldn't be covered (defensive)
  if (maxHeat <= 0 && hasActiveHits) {
    accumulateHeatmap(false);
    for (const pt of unshot) {
      if (heat[pt.r][pt.c] > maxHeat) maxHeat = heat[pt.r][pt.c];
    }
  }

  // Slight parity tie-breaker in Hunt mode
  let bestScore = -Infinity;
  let bestCells = [];
  for (const pt of unshot) {
    let sc = heat[pt.r][pt.c];
    if (!hasActiveHits && (pt.r + pt.c) % minShipSize === 0) {
      sc += 0.05;
    }
    if (sc > bestScore + 1e-9) {
      bestScore = sc;
      bestCells = [pt];
    } else if (Math.abs(sc - bestScore) <= 1e-9) {
      bestCells.push(pt);
    }
  }

  const pick = pickRandom(bestCells, rng) || unshot[0];
  return { type: 'fire', side, r: pick.r, c: pick.c };
}

// ============================================================================
// 4. TAIWAN MONOPOLY (台灣環島大富翁) — Strict State Machine & Zero Loops
// ============================================================================

function estimateUpcomingTollRisk(state, side) {
  const me = state.players?.[side];
  if (!me || !Array.isArray(state.tiles)) return 0;
  const n = state.tiles.length;
  let maxToll = 0;
  for (let step = 1; step <= 6; step += 1) {
    const tile = state.tiles[(me.pos + step) % n];
    if (tile && tile.type !== 'corner' && tile.owner !== null && tile.owner !== side && !tile.mortgaged) {
      const owner = state.players[tile.owner];
      if (!owner || owner.bankrupt) continue;
      let toll = getBaseToll(tile, state.housingMult);
      if (state.globalDoubleZone && tile.zone === state.globalDoubleZone) toll *= 2;
      if (owner.doubleRentRegion && tile.region === owner.doubleRentRegion) toll *= 2;
      if (toll > maxToll) maxToll = toll;
    }
  }
  return maxToll;
}

function estimateTileFairValue(tile, state, side) {
  const live = tile.livePrice ?? getLivePrice(tile, state.housingMult);
  let buildInvested = 0;
  for (let lv = 1; lv <= (tile.lv || 0); lv += 1) {
    buildInvested += getUpgradeCost(tile, lv);
  }
  const regionOwned = state.tiles.filter(
    (t) => t.type !== 'corner' && t.region === tile.region && t.owner === side,
  ).length;
  const zoneMult = tile.zone === 'metro' ? 1.08 : tile.zone === 'tech' ? 1.04 : 1.0;
  const synergyMult = 1 + regionOwned * 0.05;
  const mortgagePenalty = tile.mortgaged ? (tile.mortgageLoan || 0) : 0;
  return Math.max(100, Math.round((live + buildInvested * 0.72) * zoneMult * synergyMult - mortgagePenalty));
}

function evaluateTradeResponse(state, side, level) {
  const tr = state.pendingTrade;
  const tile = state.tiles?.[tr.tileId];
  const fromP = state.players?.[tr.fromSide];
  const toP = state.players?.[tr.toSide];
  if (!tile || !fromP || !toP) {
    return { type: 'respondTrade', side, accept: false };
  }

  const buyer = tr.direction === 'buy' ? fromP : toP;
  const seller = tr.direction === 'buy' ? toP : fromP;
  // Must verify legality before ever returning accept: true
  if (tile.owner !== seller.side || buyer.cash < tr.price) {
    return { type: 'respondTrade', side, accept: false };
  }

  const fairValue = estimateTileFairValue(tile, state, side);
  let accept = false;

  if (tr.direction === 'buy') {
    // Opponent wants to BUY our property
    const mult = level === 'hard' ? 1.2 : level === 'medium' ? 1.1 : 0.95;
    accept = tr.price >= fairValue * mult || (toP.cash < 200 && tr.price >= fairValue * 0.85);
  } else {
    // Opponent wants to SELL their property to us
    const reserve = level === 'hard' ? 350 : level === 'medium' ? 220 : 100;
    const mult = level === 'hard' ? 0.9 : level === 'medium' ? 0.98 : 1.12;
    accept = (toP.cash - tr.price >= reserve) && (tr.price <= fairValue * mult);
  }

  return { type: 'respondTrade', side, accept };
}

function chooseDebtResolutionAction(state, side) {
  const me = state.players[side];
  const deficit = Math.max(1, -me.cash);

  // 1. Sell ETF holdings first (prefer inverse / decaying ETFs, then largest holding)
  const holdings = me.etfHoldings || {};
  const etfOrder = ['反2', '反1', '正2', '0050'];
  for (const code of etfOrder) {
    const shares = holdings[code] || 0;
    if (shares <= 0) continue;
    const etf = state.etfs?.find((e) => e.code === code);
    const price = Math.max(1, etf?.price || 1);
    const sellQty = Math.min(shares, Math.ceil(deficit / price));
    if (sellQty > 0) {
      return { type: 'tradeStock', side, code, delta: -sellQty };
    }
  }

  // 2. Mortgage unmortgaged property (lowest level, then lowest livePrice)
  const unmortgaged = state.tiles
    .filter((t) => t.owner === side && !t.mortgaged)
    .sort((a, b) => (a.lv - b.lv) || ((a.livePrice || a.price) - (b.livePrice || b.price)));
  if (unmortgaged.length > 0) {
    return { type: 'mortgage', side, tileId: unmortgaged[0].id };
  }

  // 3. QuickSell property that yields net > 0 cash
  const sellable = state.tiles
    .filter((t) => t.owner === side)
    .map((t) => {
      const live = t.livePrice ?? getLivePrice(t, state.housingMult);
      const net = Math.max(0, Math.round(live * 0.8) - (t.mortgaged ? t.mortgageLoan : 0));
      return { tile: t, net };
    })
    .filter((x) => x.net > 0)
    .sort((a, b) => (a.tile.lv - b.tile.lv) || (a.net - b.net));
  if (sellable.length > 0) {
    return { type: 'quickSell', side, tileId: sellable[0].tile.id };
  }

  // 4. Last resort: declare bankrupt (only legal when cash < 0)
  return { type: 'declareBankrupt', side };
}

function choosePreRollAssetAction(state, side, level) {
  if (level === 'easy') return null;
  const me = state.players[side];
  const upcomingRisk = estimateUpcomingTollRisk(state, side);

  // 1. Strictly monotonic: redeem mortgaged property if cash comfortably covers loan + buffer
  const redeemBuffer = (level === 'hard' ? 600 : 800) + Math.round(upcomingRisk * 0.5);
  const mortgaged = state.tiles
    .filter((t) => t.owner === side && t.mortgaged && t.mortgageLoan > 0)
    .sort((a, b) => (b.lv - a.lv) || ((b.livePrice || b.price) - (a.livePrice || a.price)));
  for (const t of mortgaged) {
    if (me.cash - t.mortgageLoan >= redeemBuffer) {
      return { type: 'redeem', side, tileId: t.id };
    }
  }

  // 2. ETF profit-taking / risk trimming (sets me.lastStockSale.round = state.round)
  const holdings = me.etfHoldings || {};
  const basisMap = me.etfCostBasis || {};
  const pnlMap = me.etfUnrealizedPnl || {};
  const nearEnd = state.maxRounds > 0 && state.round >= state.maxRounds - 1;
  let totalShares = 0;

  for (const etf of (state.etfs || [])) {
    const shares = holdings[etf.code] || 0;
    totalShares += shares;
    if (shares <= 0) continue;
    const basis = basisMap[etf.code] || (shares * etf.price);
    const pnl = pnlMap[etf.code] ?? (shares * etf.price - basis);
    const takeProfit = basis > 0 && pnl >= basis * 0.18;
    const cutInverse = (etf.code === '反1' || etf.code === '反2') && (nearEnd || (state.taiexPct || 0) >= 4);
    const needLiquidity = me.cash < 300;
    if (takeProfit || cutInverse || needLiquidity) {
      return { type: 'tradeStock', side, code: etf.code, delta: -shares };
    }
  }

  // 3. Strictly bounded ETF buy: ONLY if totalShares === 0 AND we did NOT already sell in this round!
  //    Because totalShares becomes > 0 after buying, this can execute at most ONCE and NEVER loops!
  if (
    totalShares === 0
    && me.lastStockSale?.round !== state.round
    && (!state.maxRounds || state.round < state.maxRounds)
  ) {
    const triggerCash = level === 'hard' ? 1800 : 2400;
    const keepCash = Math.max(1100, upcomingRisk + 500);
    if (me.cash >= triggerCash && me.cash > keepCash) {
      // Pick 0050 (steady + dividends) or 正2 on hard during strong bull/dip rebound
      const preferCode = (level === 'hard' && (state.taiexPct || 0) <= -5) ? '正2' : '0050';
      const targetEtf = state.etfs?.find((e) => e.code === preferCode) || state.etfs?.[0];
      if (targetEtf && targetEtf.price > 0) {
        const budget = Math.min(Math.round((me.cash - keepCash) * 0.35), 1000);
        const qty = Math.floor(budget / targetEtf.price);
        if (qty >= 1 && qty * targetEtf.price <= me.cash - keepCash) {
          return { type: 'tradeStock', side, code: targetEtf.code, delta: qty };
        }
      }
    }
  }

  return null;
}

function chooseTransitTarget(state, side, level) {
  const me = state.players[side];
  const hasFreeTicket = (me.buffs?.freeTicket || 0) > 0;
  const fee = hasFreeTicket ? 0 : TM_TRANSIT_FEE;
  const minAfterFee = level === 'hard' ? 250 : level === 'medium' ? 150 : 50;
  if (me.cash < fee) return null;
  if (!hasFreeTicket && me.cash < fee + minAfterFee) return null;

  let bestId = null;
  let bestScore = hasFreeTicket ? 1 : fee + 40;

  for (const tile of state.tiles) {
    if (tile.id === 9 || tile.id === 16) continue;
    let sc = 0;

    if (tile.type === 'corner') {
      if (tile.corner === 'start') {
        // Flying to Start pays startPassBonus (e.g. +300) + Dragon Mountain Temple!
        sc = (state.startPassBonus || 0) + 45;
      } else if (tile.corner === 'rest') {
        sc = 75;
      }
    } else if (tile.owner === null) {
      const live = tile.livePrice ?? getLivePrice(tile, state.housingMult);
      const cost = (me.buffs?.buyDiscount > 0) ? Math.round(live * 0.9) : live;
      if (me.cash - fee - cost >= minAfterFee) {
        const regionCount = state.tiles.filter(
          (t) => t.type !== 'corner' && t.region === tile.region && t.owner === side,
        ).length;
        const zoneBonus = tile.zone === 'metro' ? 180 : tile.zone === 'tech' ? 110 : 50;
        sc = 320 + Math.round(live * 0.18) + zoneBonus + regionCount * 55;
      } else {
        sc = 10;
      }
    } else if (tile.owner === side) {
      if (!tile.mortgaged && tile.lv < 4) {
        const upCost = getUpgradeCost(tile, tile.lv + 1);
        if (me.cash - fee - upCost >= minAfterFee) {
          const curToll = getBaseToll(tile, state.housingMult);
          const nextToll = getBaseToll({ ...tile, lv: tile.lv + 1 }, state.housingMult);
          sc = 260 + (nextToll - curToll) * 1.4;
        }
      }
    } else if (!tile.mortgaged) {
      // Enemy property: avoid paying toll!
      const toll = getBaseToll(tile, state.housingMult);
      sc = -toll * 3 - 200;
    }

    if (sc > bestScore) {
      bestScore = sc;
      bestId = tile.id;
    }
  }

  return bestId;
}

function chooseTaiwanMonopolyAction({ state, side, difficulty, rng }) {
  if (!state || state.winner !== null) return null;
  const level = normalizeDifficulty(difficulty);

  // 1. Pending trade takes absolute priority (off-turn recipient may respond)
  if (state.pendingTrade) {
    if (state.pendingTrade.toSide === side) {
      return evaluateTradeResponse(state, side, level);
    }
    if (state.pendingTrade.fromSide === side && state.turn === side) {
      return { type: 'cancelTrade', side };
    }
    return null;
  }

  const me = state.players?.[side];
  if (!me || me.bankrupt || state.turn !== side) return null;

  // 2. Pending toll must be paid before any other post-roll action
  if (state.pendingToll) {
    return { type: 'payToll', side };
  }

  // 3. Debt resolution whenever cash < 0
  if (me.cash < 0) {
    return chooseDebtResolutionAction(state, side);
  }

  // 4. Pre-roll phase
  if (state.phase === 'pre_roll') {
    if (me.hospitalTurns > 0) {
      const dischargeThreshold = level === 'easy' ? 600 : 400;
      if (me.cash >= Math.max(TM_HOSPITAL_DISCHARGE_FEE, dischargeThreshold)) {
        return { type: 'hospitalDischarge', side };
      }
      return { type: 'hospitalSkip', side };
    }
    if (me.skipTurns > 0) {
      return { type: 'skipTurn', side };
    }

    const assetAction = choosePreRollAssetAction(state, side, level);
    if (assetAction) return assetAction;

    return { type: 'roll', side };
  }

  // 5. Post-roll phase
  if (state.phase === 'post_roll') {
    const tile = state.tiles?.[me.pos];
    if (!tile) return { type: 'endTurn', side };

    // 5a. Corner actions
    if (tile.corner === 'rest' && !state.restLotteryUsed) {
      return { type: 'restLottery', side };
    }
    if (tile.corner === 'transit' && !state.transitUsed) {
      const targetTileId = chooseTransitTarget(state, side, level);
      if (targetTileId !== null) {
        return { type: 'transitFly', side, targetTileId };
      }
    }

    // 5b. Temple draw
    if (tile.temple && !state.templeUsed && me.cash >= TM_TEMPLE_FEE) {
      const templeCashMin = level === 'easy' ? 100 : 200;
      const highLandlordRisk = level === 'hard'
        && me.recentHighToll
        && state.tiles.filter((t) => t.owner === side && t.lv >= 2).length >= 3;
      if (me.cash >= templeCashMin && !highLandlordRisk) {
        return { type: 'drawTemple', side };
      }
    }

    const upcomingRisk = estimateUpcomingTollRisk(state, side);

    // 5c. Buy unowned station (property tiles have tile.type !== 'corner' && tile.owner === null)
    if (tile.type !== 'corner' && tile.owner === null) {
      const rawPrice = tile.livePrice ?? getLivePrice(tile, state.housingMult);
      const cost = (me.buffs?.buyDiscount > 0) ? Math.round(rawPrice * 0.9) : rawPrice;
      const buffer = level === 'hard'
        ? Math.max(250, Math.round(upcomingRisk * 0.65))
        : level === 'medium'
          ? 200
          : 50;
      const skipEasy = level === 'easy' && rng() < 0.15;
      if (!skipEasy && me.cash >= cost && me.cash - cost >= buffer) {
        return { type: 'buy', side };
      }
    }

    // 5d. Upgrade own unmortgaged station
    if (
      tile.type !== 'corner'
      && tile.owner === side
      && !tile.mortgaged
      && tile.lv < 4
      && (!state.builtThisTurn || state.allowMultiUpgrade)
    ) {
      const cost = getUpgradeCost(tile, tile.lv + 1);
      const multiExtra = state.allowMultiUpgrade ? tile.lv * 180 : 0;
      const buffer = (level === 'hard'
        ? Math.max(350, Math.round(upcomingRisk * 0.8))
        : level === 'medium'
          ? 300
          : 150) + multiExtra;
      const skipEasy = level === 'easy' && state.allowMultiUpgrade && tile.lv >= 2 && rng() < 0.5;
      if (!skipEasy && me.cash >= cost && me.cash - cost >= buffer) {
        return { type: 'upgrade', side };
      }
    }

    return { type: 'endTurn', side };
  }

  return null;
}

// ============================================================================
// Unified Dispatcher
// ============================================================================

export function chooseAction({ gameId, model, state, side, difficulty = 'medium', rng = Math.random }) {
  switch (gameId) {
    case 'banqi':
      return chooseBanqiAction({ model, state, side, difficulty, rng });
    case 'junqi':
      return chooseJunqiAction({ model, state, side, difficulty, rng });
    case 'battleship':
      return chooseBattleshipAction({ model, state, side, difficulty, rng });
    case 'taiwan-monopoly':
      return chooseTaiwanMonopolyAction({ model, state, side, difficulty, rng });
    default:
      return null;
  }
}
