import {
  normalizeDifficulty,
  pickWeightedByDifficulty,
  nowMs,
} from './aiCore.js';
import {
  HOLE_MAP,
  CORNER_ZONES,
} from '../../games/chinese-checkers/ChineseCheckersModel.js';

// ============================================================================
// 1. XIANGQI (Chinese Chess) — Negamax + Alpha-Beta + ID + MVV-LVA + PST + QSearch
// ============================================================================

const XQ_ROWS = 10;
const XQ_COLS = 9;
// Encodings: 0 = empty, +1..+7 = Red (side 0), -1..-7 = Black (side 1)
// 1=P, 2=A, 3=E, 4=N, 5=C, 6=R, 7=K
const XQ_TYPE_TO_CODE = { P: 1, A: 2, E: 3, N: 4, C: 5, R: 6, K: 7 };
const XQ_PIECE_VAL = [0, 100, 200, 200, 410, 460, 920, 10000];
const XQ_MATE_SCORE = 100000;

// Classic PSTs oriented for Red (side 0: row 0 = Black back rank, row 9 = Red back rank)
// Black (side 1) mirrors row vertically: (9 - r) * 9 + c
const XQ_PST = {
  1: [ // Pawn (P) — strong bonus after crossing river (r <= 4)
    0,  3,  6,  9, 12,  9,  6,  3,  0,
   18, 36, 56, 80,100, 80, 56, 36, 18,
   14, 26, 42, 60, 80, 60, 42, 26, 14,
   10, 20, 30, 40, 50, 40, 30, 20, 10,
    6, 12, 18, 22, 26, 22, 18, 12,  6,
    2,  0,  8,  0, 10,  0,  8,  0,  2,
    0,  0, -2,  0,  4,  0, -2,  0,  0,
    0,  0,  0,  0,  0,  0,  0,  0,  0,
    0,  0,  0,  0,  0,  0,  0,  0,  0,
    0,  0,  0,  0,  0,  0,  0,  0,  0,
  ],
  2: [ // Advisor (A)
    0,  0,  0,  0,  0,  0,  0,  0,  0,
    0,  0,  0,  0,  0,  0,  0,  0,  0,
    0,  0,  0,  0,  0,  0,  0,  0,  0,
    0,  0,  0,  0,  0,  0,  0,  0,  0,
    0,  0,  0,  0,  0,  0,  0,  0,  0,
    0,  0,  0,  0,  0,  0,  0,  0,  0,
    0,  0,  0,  0,  0,  0,  0,  0,  0,
    0,  0,  0, 16,  0, 16,  0,  0,  0,
    0,  0,  0,  0, 24,  0,  0,  0,  0,
    0,  0,  0, 18,  0, 18,  0,  0,  0,
  ],
  3: [ // Elephant (E)
    0,  0,  0,  0,  0,  0,  0,  0,  0,
    0,  0,  0,  0,  0,  0,  0,  0,  0,
    0,  0,  0,  0,  0,  0,  0,  0,  0,
    0,  0,  0,  0,  0,  0,  0,  0,  0,
    0,  0,  0,  0,  0,  0,  0,  0,  0,
    0,  0, 14,  0,  0,  0, 14,  0,  0,
    0,  0,  0,  0,  0,  0,  0,  0,  0,
   12,  0,  0,  0, 24,  0,  0,  0, 12,
    0,  0,  0,  0,  0,  0,  0,  0,  0,
    0,  0, 18,  0,  0,  0, 18,  0,  0,
  ],
  4: [ // Horse / Knight (N)
    4,  8, 16, 12,  4, 12, 16,  8,  4,
    4, 10, 28, 16,  8, 16, 28, 10,  4,
   12, 14, 16, 22, 20, 22, 16, 14, 12,
    8, 24, 18, 24, 22, 24, 18, 24,  8,
    6, 16, 14, 18, 16, 18, 14, 16,  6,
    4, 12, 16, 14, 12, 14, 16, 12,  4,
    2,  6,  8,  6, 10,  6,  8,  6,  2,
    4,  2,  8,  8,  4,  8,  8,  2,  4,
    0,  2,  4,  4, -4,  4,  4,  2,  0,
    0, -6,  0,  0,  0,  0,  0, -6,  0,
  ],
  5: [ // Cannon (C)
    6,  4,  0,-10,-12,-10,  0,  4,  6,
    2,  2,  0, -4,-14, -4,  0,  2,  2,
    2,  2,  0,-10, -8,-10,  0,  2,  2,
    0,  0, -2,  4, 10,  4, -2,  0,  0,
    0,  0,  0,  2,  8,  2,  0,  0,  0,
   -2,  0,  4,  2,  6,  2,  4,  0, -2,
    0,  0,  0,  2,  4,  2,  0,  0,  0,
    4,  0,  8,  6, 14,  6,  8,  0,  4,
    0,  2,  4,  6,  6,  6,  4,  2,  0,
    0,  0,  2,  6,  6,  6,  2,  0,  0,
  ],
  6: [ // Chariot / Rook (R)
   14, 14, 12, 18, 16, 18, 12, 14, 14,
   16, 20, 18, 24, 26, 24, 18, 20, 16,
   12, 12, 12, 18, 18, 18, 12, 12, 12,
   12, 18, 16, 22, 22, 22, 16, 18, 12,
   12, 14, 12, 18, 18, 18, 12, 14, 12,
   12, 16, 14, 20, 20, 20, 14, 16, 12,
    6, 10,  8, 14, 14, 14,  8, 10,  6,
    4,  8,  6, 14, 12, 14,  6,  8,  4,
    8,  4,  8, 16,  8, 16,  8,  4,  8,
   -2, 10,  6, 14, 12, 14,  6, 10, -2,
  ],
  7: [ // King (K)
    0,  0,  0,  0,  0,  0,  0,  0,  0,
    0,  0,  0,  0,  0,  0,  0,  0,  0,
    0,  0,  0,  0,  0,  0,  0,  0,  0,
    0,  0,  0,  0,  0,  0,  0,  0,  0,
    0,  0,  0,  0,  0,  0,  0,  0,  0,
    0,  0,  0,  0,  0,  0,  0,  0,  0,
    0,  0,  0,  0,  0,  0,  0,  0,  0,
    0,  0,  0, -4, -6, -4,  0,  0,  0,
    0,  0,  0,  0,  2,  0,  0,  0,  0,
    0,  0,  0,  6, 12,  6,  0,  0,  0,
  ],
};

const XQ_ORTHO = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const XQ_DIAG = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
const XQ_HORSE = [
  [-2, -1, -1, 0], [-2, 1, -1, 0],
  [2, -1, 1, 0], [2, 1, 1, 0],
  [-1, -2, 0, -1], [1, -2, 0, -1],
  [-1, 2, 0, 1], [1, 2, 0, 1],
];

function xqInPalace(r, c, side) {
  if (c < 3 || c > 5) return false;
  return side === 0 ? r >= 7 && r <= 9 : r >= 0 && r <= 2;
}

function xqBoardFromState(stateBoard) {
  const b = new Int8Array(90);
  const kings = [-1, -1];
  for (let r = 0; r < XQ_ROWS; r += 1) {
    for (let c = 0; c < XQ_COLS; c += 1) {
      const p = stateBoard[r][c];
      if (!p) continue;
      const code = XQ_TYPE_TO_CODE[p.type] || 0;
      const idx = r * 9 + c;
      b[idx] = p.side === 0 ? code : -code;
      if (code === 7) kings[p.side] = idx;
    }
  }
  return { b, kings };
}

function xqIsInCheck(b, kings, side) {
  const kIdx = kings[side];
  if (kIdx < 0) return true;
  const kr = (kIdx / 9) | 0;
  const kc = kIdx % 9;
  const sign = side === 0 ? 1 : -1;
  const enemySign = -sign;

  // 1. Orthogonal rays: Rook, Cannon, Flying General
  for (let d = 0; d < 4; d += 1) {
    const dr = XQ_ORTHO[d][0];
    const dc = XQ_ORTHO[d][1];
    let nr = kr + dr;
    let nc = kc + dc;
    let jumped = false;
    while (nr >= 0 && nr < XQ_ROWS && nc >= 0 && nc < XQ_COLS) {
      const v = b[nr * 9 + nc];
      if (v !== 0) {
        if (!jumped) {
          if (v === enemySign * 6 || v === enemySign * 7) return true;
          jumped = true;
        } else {
          if (v === enemySign * 5) return true;
          break;
        }
      }
      nr += dr;
      nc += dc;
    }
  }

  // 2. Enemy Horse (reverse check: leg is always at (kr + sign(dr), kc + sign(dc)))
  const enemyHorse = enemySign * 4;
  for (let i = 0; i < 8; i += 1) {
    const dr = XQ_HORSE[i][0];
    const dc = XQ_HORSE[i][1];
    const nr = kr + dr;
    const nc = kc + dc;
    if (nr < 0 || nr >= XQ_ROWS || nc < 0 || nc >= XQ_COLS) continue;
    if (b[nr * 9 + nc] === enemyHorse) {
      const legR = kr + (dr > 0 ? 1 : -1);
      const legC = kc + (dc > 0 ? 1 : -1);
      if (b[legR * 9 + legC] === 0) return true;
    }
  }

  // 3. Enemy Pawn (enemy forward toward own king, plus sideways since own king is past enemy river)
  const enemyPawn = enemySign * 1;
  const pawnFromR = side === 0 ? kr - 1 : kr + 1;
  if (pawnFromR >= 0 && pawnFromR < XQ_ROWS && b[pawnFromR * 9 + kc] === enemyPawn) return true;
  if (kc > 0 && b[kr * 9 + kc - 1] === enemyPawn) return true;
  if (kc < XQ_COLS - 1 && b[kr * 9 + kc + 1] === enemyPawn) return true;

  return false;
}

function xqEvaluate(b, sideToMove) {
  let score0 = 0; // Red - Black
  for (let idx = 0; idx < 90; idx += 1) {
    const v = b[idx];
    if (v === 0) continue;
    const r = (idx / 9) | 0;
    const c = idx % 9;
    if (v > 0) {
      score0 += XQ_PIECE_VAL[v] + XQ_PST[v][idx];
    } else {
      const t = -v;
      score0 -= XQ_PIECE_VAL[t] + XQ_PST[t][(9 - r) * 9 + c];
    }
  }
  return sideToMove === 0 ? score0 : -score0;
}

function xqGenerateLegalMoves(b, kings, side, capturesOnly = false) {
  const moves = [];
  const sign = side === 0 ? 1 : -1;

  const tryPush = (fromIdx, toIdx, pieceType) => {
    const cap = b[toIdx];
    if (cap !== 0 && (cap > 0) === (sign > 0)) return;
    if (capturesOnly && cap === 0) return;

    // Make move to check legality
    const origFrom = b[fromIdx];
    const prevKing = kings[side];
    b[toIdx] = origFrom;
    b[fromIdx] = 0;
    if (pieceType === 7) kings[side] = toIdx;

    const illegal = xqIsInCheck(b, kings, side);

    // Unmake
    b[fromIdx] = origFrom;
    b[toIdx] = cap;
    kings[side] = prevKing;

    if (!illegal) {
      const capType = cap < 0 ? -cap : cap;
      const orderScore = capType > 0 ? XQ_PIECE_VAL[capType] * 10 - XQ_PIECE_VAL[pieceType] : 0;
      moves.push({ from: fromIdx, to: toIdx, cap, order: orderScore });
    }
  };

  for (let idx = 0; idx < 90; idx += 1) {
    const v = b[idx];
    if (v === 0 || (v > 0) !== (sign > 0)) continue;
    const type = v > 0 ? v : -v;
    const r = (idx / 9) | 0;
    const c = idx % 9;

    if (type === 7) { // King
      for (let d = 0; d < 4; d += 1) {
        const nr = r + XQ_ORTHO[d][0];
        const nc = c + XQ_ORTHO[d][1];
        if (xqInPalace(nr, nc, side)) tryPush(idx, nr * 9 + nc, 7);
      }
    } else if (type === 2) { // Advisor
      for (let d = 0; d < 4; d += 1) {
        const nr = r + XQ_DIAG[d][0];
        const nc = c + XQ_DIAG[d][1];
        if (xqInPalace(nr, nc, side)) tryPush(idx, nr * 9 + nc, 2);
      }
    } else if (type === 3) { // Elephant
      for (let d = 0; d < 4; d += 1) {
        const dr = XQ_DIAG[d][0] * 2;
        const dc = XQ_DIAG[d][1] * 2;
        const nr = r + dr;
        const nc = c + dc;
        if (nr < 0 || nr >= XQ_ROWS || nc < 0 || nc >= XQ_COLS) continue;
        if (side === 0 && nr < 5) continue;
        if (side === 1 && nr > 4) continue;
        if (b[(r + XQ_DIAG[d][0]) * 9 + (c + XQ_DIAG[d][1])] !== 0) continue;
        tryPush(idx, nr * 9 + nc, 3);
      }
    } else if (type === 4) { // Horse
      for (let i = 0; i < 8; i += 1) {
        const [dr, dc, lr, lc] = XQ_HORSE[i];
        const nr = r + dr;
        const nc = c + dc;
        if (nr < 0 || nr >= XQ_ROWS || nc < 0 || nc >= XQ_COLS) continue;
        if (b[(r + lr) * 9 + (c + lc)] !== 0) continue;
        tryPush(idx, nr * 9 + nc, 4);
      }
    } else if (type === 6) { // Chariot
      for (let d = 0; d < 4; d += 1) {
        const dr = XQ_ORTHO[d][0];
        const dc = XQ_ORTHO[d][1];
        let nr = r + dr;
        let nc = c + dc;
        while (nr >= 0 && nr < XQ_ROWS && nc >= 0 && nc < XQ_COLS) {
          const tIdx = nr * 9 + nc;
          const target = b[tIdx];
          if (target === 0) {
            if (!capturesOnly) tryPush(idx, tIdx, 6);
          } else {
            if ((target > 0) !== (sign > 0)) tryPush(idx, tIdx, 6);
            break;
          }
          nr += dr;
          nc += dc;
        }
      }
    } else if (type === 5) { // Cannon
      for (let d = 0; d < 4; d += 1) {
        const dr = XQ_ORTHO[d][0];
        const dc = XQ_ORTHO[d][1];
        let nr = r + dr;
        let nc = c + dc;
        let jumped = false;
        while (nr >= 0 && nr < XQ_ROWS && nc >= 0 && nc < XQ_COLS) {
          const tIdx = nr * 9 + nc;
          const target = b[tIdx];
          if (!jumped) {
            if (target === 0) {
              if (!capturesOnly) tryPush(idx, tIdx, 5);
            } else {
              jumped = true;
            }
          } else if (target !== 0) {
            if ((target > 0) !== (sign > 0)) tryPush(idx, tIdx, 5);
            break;
          }
          nr += dr;
          nc += dc;
        }
      }
    } else if (type === 1) { // Pawn
      const fwd = side === 0 ? -1 : 1;
      const nr = r + fwd;
      if (nr >= 0 && nr < XQ_ROWS) tryPush(idx, nr * 9 + c, 1);
      const crossed = side === 0 ? r <= 4 : r >= 5;
      if (crossed) {
        if (c > 0) tryPush(idx, r * 9 + c - 1, 1);
        if (c < XQ_COLS - 1) tryPush(idx, r * 9 + c + 1, 1);
      }
    }
  }
  return moves;
}

function chooseXiangqiAction({ state, side, difficulty, rng }) {
  const { b, kings } = xqBoardFromState(state.board);
  const rootMoves = xqGenerateLegalMoves(b, kings, side, false);
  if (rootMoves.length === 0) return null;

  const toAction = (m) => ({
    type: 'move',
    from: { r: (m.from / 9) | 0, c: m.from % 9 },
    to: { r: (m.to / 9) | 0, c: m.to % 9 },
  });

  if (rootMoves.length === 1) return toAction(rootMoves[0]);

  const budgetMs = difficulty === 'hard' ? 115 : (difficulty === 'medium' ? 42 : 15);
  const maxDepth = difficulty === 'hard' ? 6 : (difficulty === 'medium' ? 4 : 1);
  const qMaxDepth = difficulty === 'hard' ? 2 : 0;
  const deadline = nowMs() + budgetMs;
  let nodes = 0;
  let aborted = false;

  const makeMove = (m, s) => {
    const moved = b[m.from];
    const cap = b[m.to];
    const prevK = kings[s];
    const prevEnemyK = kings[1 - s];
    b[m.to] = moved;
    b[m.from] = 0;
    if (moved === 7 || moved === -7) kings[s] = m.to;
    if (cap === 7 || cap === -7) kings[1 - s] = -1;
    return { moved, cap, prevK, prevEnemyK };
  };

  const unmakeMove = (m, s, u) => {
    b[m.from] = u.moved;
    b[m.to] = u.cap;
    kings[s] = u.prevK;
    kings[1 - s] = u.prevEnemyK;
  };

  const quiesce = (s, alpha, beta, qDepth, ply) => {
    nodes += 1;
    if ((nodes & 255) === 0 && nowMs() >= deadline) {
      aborted = true;
      return 0;
    }
    const standPat = xqEvaluate(b, s);
    if (standPat >= beta) return standPat;
    if (standPat > alpha) alpha = standPat;
    if (qDepth <= 0) return alpha;

    const caps = xqGenerateLegalMoves(b, kings, s, true);
    if (caps.length === 0) return alpha;
    caps.sort((a, c) => c.order - a.order);

    for (let i = 0; i < caps.length; i += 1) {
      const m = caps[i];
      const u = makeMove(m, s);
      const score = -quiesce(1 - s, -beta, -alpha, qDepth - 1, ply + 1);
      unmakeMove(m, s, u);
      if (aborted) return 0;
      if (score >= beta) return score;
      if (score > alpha) alpha = score;
    }
    return alpha;
  };

  const negamax = (s, depth, alpha, beta, ply) => {
    nodes += 1;
    if ((nodes & 255) === 0 && nowMs() >= deadline) {
      aborted = true;
      return 0;
    }
    if (depth === 0) {
      return qMaxDepth > 0 ? quiesce(s, alpha, beta, qMaxDepth, ply) : xqEvaluate(b, s);
    }

    const moves = xqGenerateLegalMoves(b, kings, s, false);
    if (moves.length === 0) {
      return -(XQ_MATE_SCORE - ply);
    }
    moves.sort((a, c) => c.order - a.order);

    let best = -Infinity;
    for (let i = 0; i < moves.length; i += 1) {
      const m = moves[i];
      const u = makeMove(m, s);
      const score = -negamax(1 - s, depth - 1, -beta, -alpha, ply + 1);
      unmakeMove(m, s, u);
      if (aborted) return 0;
      if (score > best) best = score;
      if (score > alpha) alpha = score;
      if (alpha >= beta) break;
    }
    return best;
  };

  // Easy: fast depth-1 scoring + weighted pick
  if (difficulty === 'easy') {
    const scored = rootMoves.map((m) => {
      const u = makeMove(m, side);
      const oppHasMove = xqGenerateLegalMoves(b, kings, 1 - side, false).length > 0;
      const sc = oppHasMove ? -xqEvaluate(b, 1 - side) : XQ_MATE_SCORE - 1;
      unmakeMove(m, side, u);
      return { action: toAction(m), score: sc };
    });
    return pickWeightedByDifficulty(scored, 'easy', rng);
  }

  rootMoves.sort((a, c) => c.order - a.order);
  let lastCompletedScored = null;
  let pvFrom = -1;
  let pvTo = -1;

  for (let depth = 1; depth <= maxDepth; depth += 1) {
    if (depth > 1 && nowMs() >= deadline) break;
    aborted = false;

    // Order PV move first
    if (pvFrom >= 0) {
      const pvIdx = rootMoves.findIndex((m) => m.from === pvFrom && m.to === pvTo);
      if (pvIdx > 0) {
        const [pv] = rootMoves.splice(pvIdx, 1);
        rootMoves.unshift(pv);
      }
    }

    const currentScored = [];
    let bestScore = -Infinity;
    let bestMove = rootMoves[0];
    let alpha = -Infinity;

    for (let i = 0; i < rootMoves.length; i += 1) {
      const m = rootMoves[i];
      const u = makeMove(m, side);
      const useWindow = difficulty === 'hard' && i >= 1;
      const searchAlpha = useWindow ? alpha : -Infinity;
      const rawScore = -negamax(1 - side, depth - 1, -Infinity, -searchAlpha, 1);
      unmakeMove(m, side, u);

      if (aborted && depth > 1) break;
      const score = (useWindow && rawScore <= alpha) ? alpha - 1 : rawScore;
      currentScored.push({ action: toAction(m), score, m });
      if (rawScore > bestScore) {
        bestScore = rawScore;
        bestMove = m;
        if (rawScore > alpha) alpha = rawScore;
      }
      if (bestScore >= XQ_MATE_SCORE - 10) break;
    }

    if (!aborted || depth === 1) {
      lastCompletedScored = currentScored;
      pvFrom = bestMove.from;
      pvTo = bestMove.to;
      if (bestScore >= XQ_MATE_SCORE - 10) break;
    }
  }

  if (!lastCompletedScored || lastCompletedScored.length === 0) {
    return toAction(rootMoves[0]);
  }
  return pickWeightedByDifficulty(lastCompletedScored, difficulty, rng);
}

// ============================================================================
// 2. CHESS — Negamax + Alpha-Beta + ID + MVV-LVA + PST + Castling/EP/Promo + QSearch
// ============================================================================

// Encodings: 0=empty, +1..+6 = White (P,N,B,R,Q,K), -1..-6 = Black
const CH_TYPE_TO_CODE = { P: 1, N: 2, B: 3, R: 4, Q: 5, K: 6 };
const CH_PIECE_VAL = [0, 100, 320, 330, 500, 900, 20000];
const CH_MATE_SCORE = 100000;

// White PSTs (row 0 = Black back rank, row 7 = White back rank). Black mirrors (7 - r) * 8 + c.
const CH_PST = {
  1: [ // Pawn
     0,  0,  0,  0,  0,  0,  0,  0,
    50, 50, 50, 50, 50, 50, 50, 50,
    10, 10, 20, 30, 30, 20, 10, 10,
     5,  5, 10, 25, 25, 10,  5,  5,
     0,  0,  0, 20, 20,  0,  0,  0,
     5, -5,-10,  0,  0,-10, -5,  5,
     5, 10, 10,-20,-20, 10, 10,  5,
     0,  0,  0,  0,  0,  0,  0,  0,
  ],
  2: [ // Knight
   -50,-40,-30,-30,-30,-30,-40,-50,
   -40,-20,  0,  0,  0,  0,-20,-40,
   -30,  0, 10, 15, 15, 10,  0,-30,
   -30,  5, 15, 20, 20, 15,  5,-30,
   -30,  0, 15, 20, 20, 15,  0,-30,
   -30,  5, 10, 15, 15, 10,  5,-30,
   -40,-20,  0,  5,  5,  0,-20,-40,
   -50,-40,-30,-30,-30,-30,-40,-50,
  ],
  3: [ // Bishop
   -20,-10,-10,-10,-10,-10,-10,-20,
   -10,  0,  0,  0,  0,  0,  0,-10,
   -10,  0,  5, 10, 10,  5,  0,-10,
   -10,  5,  5, 10, 10,  5,  5,-10,
   -10,  0, 10, 10, 10, 10,  0,-10,
   -10, 10, 10, 10, 10, 10, 10,-10,
   -10,  5,  0,  0,  0,  0,  5,-10,
   -20,-10,-10,-10,-10,-10,-10,-20,
  ],
  4: [ // Rook
     0,  0,  0,  0,  0,  0,  0,  0,
     5, 10, 10, 10, 10, 10, 10,  5,
    -5,  0,  0,  0,  0,  0,  0, -5,
    -5,  0,  0,  0,  0,  0,  0, -5,
    -5,  0,  0,  0,  0,  0,  0, -5,
    -5,  0,  0,  0,  0,  0,  0, -5,
    -5,  0,  0,  0,  0,  0,  0, -5,
     0,  0,  0,  5,  5,  0,  0,  0,
  ],
  5: [ // Queen
   -20,-10,-10, -5, -5,-10,-10,-20,
   -10,  0,  0,  0,  0,  0,  0,-10,
   -10,  0,  5,  5,  5,  5,  0,-10,
    -5,  0,  5,  5,  5,  5,  0, -5,
     0,  0,  5,  5,  5,  5,  0, -5,
   -10,  5,  5,  5,  5,  5,  0,-10,
   -10,  0,  5,  0,  0,  0,  0,-10,
   -20,-10,-10, -5, -5,-10,-10,-20,
  ],
  6: [ // King (Midgame)
   -30,-40,-40,-50,-50,-40,-40,-30,
   -30,-40,-40,-50,-50,-40,-40,-30,
   -30,-40,-40,-50,-50,-40,-40,-30,
   -30,-40,-40,-50,-50,-40,-40,-30,
   -20,-30,-30,-40,-40,-30,-30,-20,
   -10,-20,-20,-20,-20,-20,-20,-10,
    20, 20,  0,  0,  0,  0, 20, 20,
    20, 30, 10,  0,  0, 10, 30, 20,
  ],
};

const CH_KNIGHT_DIRS = [[-2, -1], [-2, 1], [2, -1], [2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2]];
const CH_ORTHO = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const CH_DIAG = [[1, 1], [1, -1], [-1, 1], [-1, -1]];

function chStateToInternal(state) {
  const b = new Int8Array(64);
  const kings = [-1, -1];
  for (let r = 0; r < 8; r += 1) {
    for (let c = 0; c < 8; c += 1) {
      const p = state.board[r][c];
      if (!p) continue;
      const code = CH_TYPE_TO_CODE[p.type] || 0;
      const idx = r * 8 + c;
      b[idx] = p.side === 0 ? code : -code;
      if (code === 6) kings[p.side] = idx;
    }
  }
  const cast = state.castling || {};
  const castling =
    (cast.wK ? 1 : 0) |
    (cast.wQ ? 2 : 0) |
    (cast.bK ? 4 : 0) |
    (cast.bQ ? 8 : 0);
  const ep = state.enPassant ? state.enPassant.r * 8 + state.enPassant.c : -1;
  return { b, kings, castling, ep };
}

function chIsSquareAttacked(b, sq, bySide) {
  const tr = sq >> 3;
  const tc = sq & 7;
  const sign = bySide === 0 ? 1 : -1;

  // Pawn attacks
  const pr = bySide === 0 ? tr + 1 : tr - 1;
  if (pr >= 0 && pr < 8) {
    const pawn = sign * 1;
    if (tc > 0 && b[pr * 8 + tc - 1] === pawn) return true;
    if (tc < 7 && b[pr * 8 + tc + 1] === pawn) return true;
  }

  // Knight attacks
  const knight = sign * 2;
  for (let i = 0; i < 8; i += 1) {
    const nr = tr + CH_KNIGHT_DIRS[i][0];
    const nc = tc + CH_KNIGHT_DIRS[i][1];
    if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8 && b[nr * 8 + nc] === knight) return true;
  }

  // King attacks
  const king = sign * 6;
  for (let dr = -1; dr <= 1; dr += 1) {
    const nr = tr + dr;
    if (nr < 0 || nr >= 8) continue;
    for (let dc = -1; dc <= 1; dc += 1) {
      if (dr === 0 && dc === 0) continue;
      const nc = tc + dc;
      if (nc >= 0 && nc < 8 && b[nr * 8 + nc] === king) return true;
    }
  }

  // Orthogonal Rook / Queen
  const rook = sign * 4;
  const queen = sign * 5;
  for (let d = 0; d < 4; d += 1) {
    const dr = CH_ORTHO[d][0];
    const dc = CH_ORTHO[d][1];
    let nr = tr + dr;
    let nc = tc + dc;
    while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
      const v = b[nr * 8 + nc];
      if (v !== 0) {
        if (v === rook || v === queen) return true;
        break;
      }
      nr += dr;
      nc += dc;
    }
  }

  // Diagonal Bishop / Queen
  const bishop = sign * 3;
  for (let d = 0; d < 4; d += 1) {
    const dr = CH_DIAG[d][0];
    const dc = CH_DIAG[d][1];
    let nr = tr + dr;
    let nc = tc + dc;
    while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
      const v = b[nr * 8 + nc];
      if (v !== 0) {
        if (v === bishop || v === queen) return true;
        break;
      }
      nr += dr;
      nc += dc;
    }
  }
  return false;
}

function chIsInCheck(b, kings, side) {
  const k = kings[side];
  if (k < 0) return true;
  return chIsSquareAttacked(b, k, 1 - side);
}

function chMakeMove(pos, m, side) {
  const { b, kings } = pos;
  const moved = b[m.from];
  const cap = b[m.to];
  const prevCastling = pos.castling;
  const prevEp = pos.ep;
  const prevKing = kings[side];
  const prevEnemyKing = kings[1 - side];
  let epCapSq = -1;
  let epCapPiece = 0;

  b[m.to] = m.promo ? (side === 0 ? m.promo : -m.promo) : moved;
  b[m.from] = 0;

  if (m.flag === 1) { // En passant
    epCapSq = ((m.from >> 3) * 8) + (m.to & 7);
    epCapPiece = b[epCapSq];
    b[epCapSq] = 0;
  } else if (m.flag === 2) { // Castle K
    const row = m.from & 56;
    b[row + 5] = b[row + 7];
    b[row + 7] = 0;
  } else if (m.flag === 3) { // Castle Q
    const row = m.from & 56;
    b[row + 3] = b[row];
    b[row] = 0;
  }

  if (moved === 6 || moved === -6) {
    kings[side] = m.to;
    pos.castling &= side === 0 ? ~3 : ~12;
  }
  if (cap === 6 || cap === -6) kings[1 - side] = -1;

  // Update rook castling rights
  if (m.from === 63 || m.to === 63) pos.castling &= ~1;
  if (m.from === 56 || m.to === 56) pos.castling &= ~2;
  if (m.from === 7 || m.to === 7) pos.castling &= ~4;
  if (m.from === 0 || m.to === 0) pos.castling &= ~8;

  pos.ep = m.flag === 4 ? ((m.from + m.to) >> 1) : -1;

  return { moved, cap, prevCastling, prevEp, prevKing, prevEnemyKing, epCapSq, epCapPiece };
}

function chUnmakeMove(pos, m, side, u) {
  const { b, kings } = pos;
  b[m.from] = u.moved;
  b[m.to] = u.cap;
  if (m.flag === 1) {
    b[u.epCapSq] = u.epCapPiece;
  } else if (m.flag === 2) {
    const row = m.from & 56;
    b[row + 7] = b[row + 5];
    b[row + 5] = 0;
  } else if (m.flag === 3) {
    const row = m.from & 56;
    b[row] = b[row + 3];
    b[row + 3] = 0;
  }
  pos.castling = u.prevCastling;
  pos.ep = u.prevEp;
  kings[side] = u.prevKing;
  kings[1 - side] = u.prevEnemyKing;
}

function chGenerateLegalMoves(pos, side, capturesOnly = false) {
  const { b, kings, castling, ep } = pos;
  const moves = [];
  const sign = side === 0 ? 1 : -1;
  const promoRow = side === 0 ? 0 : 7;

  const tryPush = (from, to, pieceType, flag = 0, promo = 0) => {
    const cap = b[to];
    const isCap = cap !== 0 || flag === 1;
    if (capturesOnly && !isCap && promo === 0) return;
    const m = { from, to, flag, promo, order: 0 };
    const u = chMakeMove(pos, m, side);
    const illegal = chIsInCheck(b, kings, side);
    chUnmakeMove(pos, m, side, u);
    if (!illegal) {
      const capType = flag === 1 ? 1 : (cap < 0 ? -cap : cap);
      let ord = 0;
      if (capType > 0) ord += CH_PIECE_VAL[capType] * 10 - CH_PIECE_VAL[pieceType];
      if (promo > 0) ord += CH_PIECE_VAL[promo] * 8;
      m.order = ord;
      moves.push(m);
    }
  };

  for (let sq = 0; sq < 64; sq += 1) {
    const v = b[sq];
    if (v === 0 || (v > 0) !== (sign > 0)) continue;
    const type = v > 0 ? v : -v;
    const r = sq >> 3;
    const c = sq & 7;

    if (type === 1) { // Pawn
      const dir = side === 0 ? -1 : 1;
      const startRow = side === 0 ? 6 : 1;
      const nr = r + dir;
      if (nr >= 0 && nr < 8) {
        const fwdSq = nr * 8 + c;
        if (b[fwdSq] === 0) {
          if (nr === promoRow) {
            tryPush(sq, fwdSq, 1, 0, 5);
            tryPush(sq, fwdSq, 1, 0, 2);
          } else if (!capturesOnly) {
            tryPush(sq, fwdSq, 1, 0, 0);
            if (r === startRow) {
              const dblSq = (r + dir * 2) * 8 + c;
              if (b[dblSq] === 0) tryPush(sq, dblSq, 1, 4, 0);
            }
          }
        }
        for (const dc of [-1, 1]) {
          const nc = c + dc;
          if (nc < 0 || nc >= 8) continue;
          const capSq = nr * 8 + nc;
          const target = b[capSq];
          if (target !== 0 && (target > 0) !== (sign > 0)) {
            if (nr === promoRow) {
              tryPush(sq, capSq, 1, 0, 5);
              tryPush(sq, capSq, 1, 0, 2);
            } else {
              tryPush(sq, capSq, 1, 0, 0);
            }
          } else if (ep === capSq) {
            tryPush(sq, capSq, 1, 1, 0);
          }
        }
      }
    } else if (type === 2) { // Knight
      for (let i = 0; i < 8; i += 1) {
        const nr = r + CH_KNIGHT_DIRS[i][0];
        const nc = c + CH_KNIGHT_DIRS[i][1];
        if (nr < 0 || nr >= 8 || nc < 0 || nc >= 8) continue;
        const tSq = nr * 8 + nc;
        const t = b[tSq];
        if (t === 0 || (t > 0) !== (sign > 0)) tryPush(sq, tSq, 2);
      }
    } else if (type === 6) { // King
      for (let dr = -1; dr <= 1; dr += 1) {
        const nr = r + dr;
        if (nr < 0 || nr >= 8) continue;
        for (let dc = -1; dc <= 1; dc += 1) {
          if (dr === 0 && dc === 0) continue;
          const nc = c + dc;
          if (nc < 0 || nc >= 8) continue;
          const tSq = nr * 8 + nc;
          const t = b[tSq];
          if (t === 0 || (t > 0) !== (sign > 0)) tryPush(sq, tSq, 6);
        }
      }
      // Castling
      if (!capturesOnly) {
        const homeRow = side === 0 ? 7 : 0;
        const base = homeRow * 8;
        const canK = side === 0 ? (castling & 1) !== 0 : (castling & 4) !== 0;
        const canQ = side === 0 ? (castling & 2) !== 0 : (castling & 8) !== 0;
        const ownRook = sign * 4;
        if (r === homeRow && c === 4 && !chIsSquareAttacked(b, sq, 1 - side)) {
          if (
            canK &&
            b[base + 5] === 0 &&
            b[base + 6] === 0 &&
            b[base + 7] === ownRook &&
            !chIsSquareAttacked(b, base + 5, 1 - side) &&
            !chIsSquareAttacked(b, base + 6, 1 - side)
          ) {
            tryPush(sq, base + 6, 6, 2);
          }
          if (
            canQ &&
            b[base + 3] === 0 &&
            b[base + 2] === 0 &&
            b[base + 1] === 0 &&
            b[base] === ownRook &&
            !chIsSquareAttacked(b, base + 3, 1 - side) &&
            !chIsSquareAttacked(b, base + 2, 1 - side)
          ) {
            tryPush(sq, base + 2, 6, 3);
          }
        }
      }
    } else { // Sliding: B (3), R (4), Q (5)
      if (type === 4 || type === 5) {
        for (let d = 0; d < 4; d += 1) {
          const dr = CH_ORTHO[d][0];
          const dc = CH_ORTHO[d][1];
          let nr = r + dr;
          let nc = c + dc;
          while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
            const tSq = nr * 8 + nc;
            const t = b[tSq];
            if (t === 0) {
              if (!capturesOnly) tryPush(sq, tSq, type);
            } else {
              if ((t > 0) !== (sign > 0)) tryPush(sq, tSq, type);
              break;
            }
            nr += dr;
            nc += dc;
          }
        }
      }
      if (type === 3 || type === 5) {
        for (let d = 0; d < 4; d += 1) {
          const dr = CH_DIAG[d][0];
          const dc = CH_DIAG[d][1];
          let nr = r + dr;
          let nc = c + dc;
          while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
            const tSq = nr * 8 + nc;
            const t = b[tSq];
            if (t === 0) {
              if (!capturesOnly) tryPush(sq, tSq, type);
            } else {
              if ((t > 0) !== (sign > 0)) tryPush(sq, tSq, type);
              break;
            }
            nr += dr;
            nc += dc;
          }
        }
      }
    }
  }
  return moves;
}

function chEvaluate(pos, sideToMove) {
  const { b } = pos;
  let score0 = 0;
  let nonPawnMat = 0;
  let wB = 0;
  let bB = 0;

  for (let sq = 0; sq < 64; sq += 1) {
    const v = b[sq];
    if (v === 0) continue;
    const r = sq >> 3;
    const c = sq & 7;
    if (v > 0) {
      score0 += CH_PIECE_VAL[v] + CH_PST[v][sq];
      if (v === 3) wB += 1;
      if (v >= 2 && v <= 5) nonPawnMat += CH_PIECE_VAL[v];
    } else {
      const t = -v;
      score0 -= CH_PIECE_VAL[t] + CH_PST[t][(7 - r) * 8 + c];
      if (t === 3) bB += 1;
      if (t >= 2 && t <= 5) nonPawnMat += CH_PIECE_VAL[t];
    }
  }
  // Bishop pair bonus
  if (wB >= 2) score0 += 30;
  if (bB >= 2) score0 -= 30;

  // Endgame king centralization bonus when material is low
  if (nonPawnMat <= 2400) {
    for (let s = 0; s < 2; s += 1) {
      const k = pos.kings[s];
      if (k >= 0) {
        const kr = k >> 3;
        const kc = k & 7;
        const centerDist = Math.abs(kr - 3.5) + Math.abs(kc - 3.5);
        const bonus = Math.round((7 - centerDist) * 10);
        score0 += s === 0 ? bonus : -bonus;
      }
    }
  }
  return sideToMove === 0 ? score0 : -score0;
}

const CH_CODE_TO_PROMO = { 5: 'Q', 4: 'R', 3: 'B', 2: 'N' };

function chooseChessAction({ state, side, difficulty, rng }) {
  const pos = chStateToInternal(state);
  const rootMoves = chGenerateLegalMoves(pos, side, false);
  if (rootMoves.length === 0) return null;

  const toAction = (m) => {
    const act = {
      type: 'move',
      from: { r: m.from >> 3, c: m.from & 7 },
      to: { r: m.to >> 3, c: m.to & 7 },
    };
    if (m.promo) act.promotion = CH_CODE_TO_PROMO[m.promo] || 'Q';
    return act;
  };

  if (rootMoves.length === 1) return toAction(rootMoves[0]);

  const budgetMs = difficulty === 'hard' ? 115 : (difficulty === 'medium' ? 42 : 15);
  const maxDepth = difficulty === 'hard' ? 6 : (difficulty === 'medium' ? 4 : 1);
  const qMaxDepth = difficulty === 'hard' ? 3 : 0;
  const deadline = nowMs() + budgetMs;
  let nodes = 0;
  let aborted = false;

  const quiesce = (s, alpha, beta, qDepth) => {
    nodes += 1;
    if ((nodes & 255) === 0 && nowMs() >= deadline) {
      aborted = true;
      return 0;
    }
    const standPat = chEvaluate(pos, s);
    if (standPat >= beta) return standPat;
    if (standPat > alpha) alpha = standPat;
    if (qDepth <= 0) return alpha;

    const caps = chGenerateLegalMoves(pos, s, true);
    if (caps.length === 0) return alpha;
    caps.sort((a, c) => c.order - a.order);

    for (let i = 0; i < caps.length; i += 1) {
      const m = caps[i];
      const u = chMakeMove(pos, m, s);
      const score = -quiesce(1 - s, -beta, -alpha, qDepth - 1);
      chUnmakeMove(pos, m, s, u);
      if (aborted) return 0;
      if (score >= beta) return score;
      if (score > alpha) alpha = score;
    }
    return alpha;
  };

  const negamax = (s, depth, alpha, beta, ply) => {
    nodes += 1;
    if ((nodes & 255) === 0 && nowMs() >= deadline) {
      aborted = true;
      return 0;
    }
    if (depth === 0) {
      return qMaxDepth > 0 ? quiesce(s, alpha, beta, qMaxDepth) : chEvaluate(pos, s);
    }

    const moves = chGenerateLegalMoves(pos, s, false);
    if (moves.length === 0) {
      return chIsInCheck(pos.b, pos.kings, s) ? -(CH_MATE_SCORE - ply) : 0;
    }
    moves.sort((a, c) => c.order - a.order);

    let best = -Infinity;
    for (let i = 0; i < moves.length; i += 1) {
      const m = moves[i];
      const u = chMakeMove(pos, m, s);
      const score = -negamax(1 - s, depth - 1, -beta, -alpha, ply + 1);
      chUnmakeMove(pos, m, s, u);
      if (aborted) return 0;
      if (score > best) best = score;
      if (score > alpha) alpha = score;
      if (alpha >= beta) break;
    }
    return best;
  };

  if (difficulty === 'easy') {
    const scored = rootMoves.map((m) => {
      const u = chMakeMove(pos, m, side);
      const oppMoves = chGenerateLegalMoves(pos, 1 - side, false);
      let sc;
      if (oppMoves.length === 0) {
        sc = chIsInCheck(pos.b, pos.kings, 1 - side) ? CH_MATE_SCORE - 1 : 0;
      } else {
        sc = -chEvaluate(pos, 1 - side);
      }
      chUnmakeMove(pos, m, side, u);
      return { action: toAction(m), score: sc };
    });
    return pickWeightedByDifficulty(scored, 'easy', rng);
  }

  rootMoves.sort((a, c) => c.order - a.order);
  let lastCompletedScored = null;
  let pvKey = '';

  for (let depth = 1; depth <= maxDepth; depth += 1) {
    if (depth > 1 && nowMs() >= deadline) break;
    aborted = false;

    if (pvKey) {
      const pvIdx = rootMoves.findIndex((m) => `${m.from}-${m.to}-${m.promo}` === pvKey);
      if (pvIdx > 0) {
        const [pv] = rootMoves.splice(pvIdx, 1);
        rootMoves.unshift(pv);
      }
    }

    const currentScored = [];
    let bestScore = -Infinity;
    let bestMove = rootMoves[0];
    let alpha = -Infinity;

    for (let i = 0; i < rootMoves.length; i += 1) {
      const m = rootMoves[i];
      const u = chMakeMove(pos, m, side);
      const useWindow = difficulty === 'hard' && i >= 1;
      const searchAlpha = useWindow ? alpha : -Infinity;
      const rawScore = -negamax(1 - side, depth - 1, -Infinity, -searchAlpha, 1);
      chUnmakeMove(pos, m, side, u);

      if (aborted && depth > 1) break;
      const score = (useWindow && rawScore <= alpha) ? alpha - 1 : rawScore;
      currentScored.push({ action: toAction(m), score, m });
      if (rawScore > bestScore) {
        bestScore = rawScore;
        bestMove = m;
        if (rawScore > alpha) alpha = rawScore;
      }
      if (bestScore >= CH_MATE_SCORE - 10) break;
    }

    if (!aborted || depth === 1) {
      lastCompletedScored = currentScored;
      pvKey = `${bestMove.from}-${bestMove.to}-${bestMove.promo}`;
      if (bestScore >= CH_MATE_SCORE - 10) break;
    }
  }

  if (!lastCompletedScored || lastCompletedScored.length === 0) {
    return toAction(rootMoves[0]);
  }
  return pickWeightedByDifficulty(lastCompletedScored, difficulty, rng);
}

// ============================================================================
// 3. GOMOKU — Threat-Space Pattern Evaluation + Candidate Radius + Alpha-Beta
// ============================================================================

const GM_AXES = [[0, 1], [1, 0], [1, 1], [1, -1]];
const GM_WIN_SCORE = 1000000;

function gmIsFiveAt(b, size, r, c, side) {
  for (let a = 0; a < 4; a += 1) {
    const dr = GM_AXES[a][0];
    const dc = GM_AXES[a][1];
    let count = 1;
    let nr = r + dr;
    let nc = c + dc;
    while (nr >= 0 && nr < size && nc >= 0 && nc < size && b[nr * size + nc] === side) {
      count += 1;
      nr += dr;
      nc += dc;
    }
    nr = r - dr;
    nc = c - dc;
    while (nr >= 0 && nr < size && nc >= 0 && nc < size && b[nr * size + nc] === side) {
      count += 1;
      nr -= dr;
      nc -= dc;
    }
    if (count >= 5) return true;
  }
  return false;
}

// Evaluate the tactical pattern strength of placing `side` at (r, c)
function gmScorePointForSide(b, size, r, c, side) {
  let open4 = 0;
  let closed4 = 0;
  let open3 = 0;
  let closed3 = 0;
  let open2 = 0;
  let score = 0;

  for (let a = 0; a < 4; a += 1) {
    const dr = GM_AXES[a][0];
    const dc = GM_AXES[a][1];

    // Contiguous run plus 1-gap lookahead on both sides
    let cnt = 1;
    let openEnds = 0;
    let splitRunPos = 0;
    let splitOpenPos = false;
    let splitRunNeg = 0;
    let splitOpenNeg = false;

    // Positive direction
    let nr = r + dr;
    let nc = c + dc;
    while (nr >= 0 && nr < size && nc >= 0 && nc < size && b[nr * size + nc] === side) {
      cnt += 1;
      nr += dr;
      nc += dc;
    }
    if (nr >= 0 && nr < size && nc >= 0 && nc < size && b[nr * size + nc] === -1) {
      openEnds += 1;
      // Check beyond 1 empty cell for split threats (e.g. XX_XX or XX_X)
      let sr = nr + dr;
      let sc = nc + dc;
      while (sr >= 0 && sr < size && sc >= 0 && sc < size && b[sr * size + sc] === side) {
        splitRunPos += 1;
        sr += dr;
        sc += dc;
      }
      if (splitRunPos > 0 && sr >= 0 && sr < size && sc >= 0 && sc < size && b[sr * size + sc] === -1) {
        splitOpenPos = true;
      }
    }

    // Negative direction
    nr = r - dr;
    nc = c - dc;
    while (nr >= 0 && nr < size && nc >= 0 && nc < size && b[nr * size + nc] === side) {
      cnt += 1;
      nr -= dr;
      nc -= dc;
    }
    if (nr >= 0 && nr < size && nc >= 0 && nc < size && b[nr * size + nc] === -1) {
      openEnds += 1;
      let sr = nr - dr;
      let sc = nc - dc;
      while (sr >= 0 && sr < size && sc >= 0 && sc < size && b[sr * size + sc] === side) {
        splitRunNeg += 1;
        sr -= dr;
        sc -= dc;
      }
      if (splitRunNeg > 0 && sr >= 0 && sr < size && sc >= 0 && sc < size && b[sr * size + sc] === -1) {
        splitOpenNeg = true;
      }
    }

    if (cnt >= 5) return GM_WIN_SCORE;

    if (cnt === 4) {
      if (openEnds === 2) { open4 += 1; score += 60000; }
      else if (openEnds === 1) { closed4 += 1; score += 8000; }
    } else {
      // Check split-4 (e.g. XXX.X or XX.XX)
      const maxSplit = Math.max(splitRunPos, splitRunNeg);
      if (cnt + maxSplit >= 4) {
        closed4 += 1;
        score += 7500;
      } else if (cnt === 3) {
        if (openEnds === 2) { open3 += 1; score += 5500; }
        else if (openEnds === 1) { closed3 += 1; score += 600; }
      } else if (cnt + splitRunPos === 3 && splitOpenPos && openEnds === 2) {
        open3 += 1;
        score += 4800;
      } else if (cnt + splitRunNeg === 3 && splitOpenNeg && openEnds === 2) {
        open3 += 1;
        score += 4800;
      } else if (cnt === 2) {
        if (openEnds === 2) { open2 += 1; score += 420; }
        else if (openEnds === 1) { score += 80; }
      } else if (cnt === 1 && openEnds === 2) {
        score += 20;
      }
    }
  }

  // Compound unstoppable threat bonuses
  if (open4 >= 1 || closed4 >= 2) score += 90000;
  else if (closed4 >= 1 && open3 >= 1) score += 75000;
  else if (open3 >= 2) score += 45000;
  else if (open3 >= 1 && closed3 >= 1) score += 4000;
  else if (open2 >= 2) score += 600;

  return score;
}

function gmGenerateCandidates(b, size) {
  const candidates = [];
  const seen = new Uint8Array(size * size);
  let hasStone = false;

  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      if (b[r * size + c] === -1) continue;
      hasStone = true;
      const r0 = Math.max(0, r - 2);
      const r1 = Math.min(size - 1, r + 2);
      const c0 = Math.max(0, c - 2);
      const c1 = Math.min(size - 1, c + 2);
      for (let nr = r0; nr <= r1; nr += 1) {
        for (let nc = c0; nc <= c1; nc += 1) {
          const idx = nr * size + nc;
          if (b[idx] === -1 && seen[idx] === 0) {
            seen[idx] = 1;
            candidates.push({ r: nr, c: nc, idx });
          }
        }
      }
    }
  }

  if (!hasStone) {
    const mid = (size / 2) | 0;
    return [{ r: mid, c: mid, idx: mid * size + mid }];
  }
  return candidates;
}

function gmEvalBoard(b, size, sideToMove) {
  const stats = [
    { five: 0, open4: 0, closed4: 0, open3: 0, closed3: 0, open2: 0, closed2: 0 },
    { five: 0, open4: 0, closed4: 0, open3: 0, closed3: 0, open2: 0, closed2: 0 },
  ];

  const scanLine = (sr, sc, dr, dc) => {
    let r = sr;
    let c = sc;
    let prevCell = -2; // -2 = wall/border, -1 = empty, 0/1 = stone
    let runColor = -1;
    let runLen = 0;
    let runOpenStart = false;

    const flushRun = (openEnd) => {
      if (runLen === 0 || runColor < 0) return;
      const st = stats[runColor];
      const opens = (runOpenStart ? 1 : 0) + (openEnd ? 1 : 0);
      if (runLen >= 5) st.five += 1;
      else if (runLen === 4) {
        if (opens === 2) st.open4 += 1;
        else if (opens === 1) st.closed4 += 1;
      } else if (runLen === 3) {
        if (opens === 2) st.open3 += 1;
        else if (opens === 1) st.closed3 += 1;
      } else if (runLen === 2) {
        if (opens === 2) st.open2 += 1;
        else if (opens === 1) st.closed2 += 1;
      }
      runLen = 0;
      runColor = -1;
    };

    while (r >= 0 && r < size && c >= 0 && c < size) {
      const cell = b[r * size + c];
      if (cell === -1) {
        flushRun(true);
      } else if (cell === runColor) {
        runLen += 1;
      } else {
        flushRun(false);
        runColor = cell;
        runLen = 1;
        runOpenStart = prevCell === -1;
      }
      prevCell = cell;
      r += dr;
      c += dc;
    }
    flushRun(false);
  };

  // Horizontal & Vertical
  for (let i = 0; i < size; i += 1) {
    scanLine(i, 0, 0, 1);
    scanLine(0, i, 1, 0);
  }
  // Diagonals (length >= 5)
  for (let i = 0; i <= size - 5; i += 1) {
    scanLine(0, i, 1, 1);
    if (i > 0) scanLine(i, 0, 1, 1);
    scanLine(0, size - 1 - i, 1, -1);
    if (i > 0) scanLine(i, size - 1, 1, -1);
  }

  const me = stats[sideToMove];
  const opp = stats[1 - sideToMove];

  if (me.five > 0) return GM_WIN_SCORE;
  if (opp.five > 0) return -GM_WIN_SCORE;
  if (me.open4 > 0 || me.closed4 > 0) return 450000;
  if (opp.open4 > 0 || opp.closed4 >= 2) return -400000;

  const sideScore = (st, isTurn) => {
    let s =
      st.open4 * 120000 +
      st.closed4 * (isTurn ? 22000 : 12000) +
      st.open3 * (isTurn ? 15000 : 8500) +
      st.closed3 * 750 +
      st.open2 * 400 +
      st.closed2 * 55;
    if (st.open3 >= 2) s += isTurn ? 65000 : 35000;
    if (st.closed4 >= 1 && st.open3 >= 1) s += isTurn ? 90000 : 50000;
    return s;
  };

  return sideScore(me, true) - sideScore(opp, false) * 1.08;
}

function chooseGomokuAction({ state, side, difficulty, rng }) {
  const size = state.size || state.board.length;
  const b = new Int8Array(size * size);
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      const v = state.board[r][c];
      b[r * size + c] = v === null ? -1 : v;
    }
  }

  const candidates = gmGenerateCandidates(b, size);
  if (candidates.length === 0) return null;
  if (candidates.length === 1) {
    return { type: 'place', r: candidates[0].r, c: candidates[0].c };
  }

  const opp = 1 - side;
  const mid = (size - 1) / 2;

  // Score every candidate tactically (offense + defense + center bias)
  const scoredCands = candidates.map((cand) => {
    const atk = gmScorePointForSide(b, size, cand.r, cand.c, side);
    const def = gmScorePointForSide(b, size, cand.r, cand.c, opp);
    const centerBias = (size - (Math.abs(cand.r - mid) + Math.abs(cand.c - mid))) * 2;
    return {
      ...cand,
      atk,
      def,
      heuristic: atk * 1.12 + def + centerBias,
    };
  });
  scoredCands.sort((a, c) => c.heuristic - a.heuristic);

  // Strict immediate tactical rules on medium & hard:
  // 1. MUST take 5-in-a-row win immediately
  const winningMoves = scoredCands.filter((c) => c.atk >= GM_WIN_SCORE);
  if (winningMoves.length > 0 && difficulty !== 'easy') {
    return { type: 'place', r: winningMoves[0].r, c: winningMoves[0].c };
  }

  // 2. MUST block opponent's immediate 5-in-a-row threat (4-in-a-row or split-4)
  const urgentBlocks = scoredCands.filter((c) => c.def >= GM_WIN_SCORE);
  if (urgentBlocks.length > 0 && difficulty !== 'easy') {
    return { type: 'place', r: urgentBlocks[0].r, c: urgentBlocks[0].c };
  }

  // Easy: depth 1 tactical heuristic + slight noise via pickWeightedByDifficulty
  if (difficulty === 'easy') {
    const easyPool = scoredCands.slice(0, 12).map((c) => ({
      action: { type: 'place', r: c.r, c: c.c },
      score: c.heuristic + (rng() - 0.5) * 400,
    }));
    return pickWeightedByDifficulty(easyPool, 'easy', rng);
  }

  // Alpha-Beta search for medium (depth 2) and hard (ID depth 2..4 within 95ms)
  const budgetMs = difficulty === 'hard' ? 95 : 40;
  const maxDepth = difficulty === 'hard' ? 4 : 2;
  const rootWidth = difficulty === 'hard' ? 14 : 10;
  const innerWidth = difficulty === 'hard' ? 10 : 8;
  const deadline = nowMs() + budgetMs;
  let nodes = 0;
  let aborted = false;

  const orderLocal = (s, limit) => {
    const cands = gmGenerateCandidates(b, size);
    const other = 1 - s;
    for (let i = 0; i < cands.length; i += 1) {
      const c = cands[i];
      const atk = gmScorePointForSide(b, size, c.r, c.c, s);
      const def = gmScorePointForSide(b, size, c.r, c.c, other);
      c.ord = atk * 1.1 + def;
    }
    cands.sort((a, c) => c.ord - a.ord);
    return cands.slice(0, limit);
  };

  const negamax = (s, depth, alpha, beta, ply) => {
    nodes += 1;
    if ((nodes & 63) === 0 && nowMs() >= deadline) {
      aborted = true;
      return 0;
    }
    if (depth === 0) return gmEvalBoard(b, size, s);

    const moves = orderLocal(s, innerWidth);
    if (moves.length === 0) return 0;

    // Immediate win check
    if (moves[0].ord >= GM_WIN_SCORE * 1.05 && gmIsFiveAt(b, size, moves[0].r, moves[0].c, s)) {
      return GM_WIN_SCORE - ply;
    }

    let best = -Infinity;
    for (let i = 0; i < moves.length; i += 1) {
      const m = moves[i];
      b[m.idx] = s;
      let sc;
      if (gmIsFiveAt(b, size, m.r, m.c, s)) {
        sc = GM_WIN_SCORE - ply;
      } else {
        sc = -negamax(1 - s, depth - 1, -beta, -alpha, ply + 1);
      }
      b[m.idx] = -1;
      if (aborted) return 0;
      if (sc > best) best = sc;
      if (sc > alpha) alpha = sc;
      if (alpha >= beta) break;
    }
    return best;
  };

  const topRoot = scoredCands.slice(0, rootWidth);
  let lastCompleted = null;

  for (let depth = 2; depth <= maxDepth; depth += 1) {
    if (depth > 2 && nowMs() >= deadline) break;
    aborted = false;
    const current = [];
    let alpha = -Infinity;

    for (let i = 0; i < topRoot.length; i += 1) {
      const m = topRoot[i];
      b[m.idx] = side;
      const useWindow = difficulty === 'hard' && i >= 1;
      const searchAlpha = useWindow ? alpha : -Infinity;
      const rawSc = -negamax(opp, depth - 1, -Infinity, -searchAlpha, 1);
      b[m.idx] = -1;
      if (aborted && depth > 2) break;
      const sc = (useWindow && rawSc <= alpha) ? alpha - 1 : rawSc;
      current.push({ action: { type: 'place', r: m.r, c: m.c }, score: sc, m });
      if (rawSc > alpha) alpha = rawSc;
      if (rawSc >= GM_WIN_SCORE - 20) break;
    }

    if (!aborted || depth === 2) {
      current.sort((a, c) => c.score - a.score);
      lastCompleted = current;
      // Reorder root for next ID iteration
      const ordered = current.map((x) => x.m);
      for (const m of topRoot) {
        if (!ordered.includes(m)) ordered.push(m);
      }
      topRoot.splice(0, topRoot.length, ...ordered);
      if (current[0].score >= GM_WIN_SCORE - 20) break;
    }
  }

  if (!lastCompleted || lastCompleted.length === 0) {
    return { type: 'place', r: scoredCands[0].r, c: scoredCands[0].c };
  }
  return pickWeightedByDifficulty(lastCompleted, difficulty, rng);
}

// ============================================================================
// 4. REVERSI — Classic Alpha-Beta + Corner/X/C/Mobility/Frontier + Exact Endgame
// ============================================================================

const RV_DIRS = [
  [-1, -1], [-1, 0], [-1, 1],
  [0, -1],           [0, 1],
  [1, -1],  [1, 0],  [1, 1],
];

const RV_WEIGHTS = [
    0,   0,  16,   8,   8,  16,   0,   0,
    0,   0,  -4,  -2,  -2,  -4,   0,   0,
   16,  -4,   8,   2,   2,   8,  -4,  16,
    8,  -2,   2,   1,   1,   2,  -2,   8,
    8,  -2,   2,   1,   1,   2,  -2,   8,
   16,  -4,   8,   2,   2,   8,  -4,  16,
    0,   0,  -4,  -2,  -2,  -4,   0,   0,
    0,   0,  16,   8,   8,  16,   0,   0,
];

const RV_ORDER_WEIGHTS = [
  220, -28,  16,   8,   8,  16, -28, 220,
  -28, -60,  -4,  -2,  -2,  -4, -60, -28,
   16,  -4,   8,   2,   2,   8,  -4,  16,
    8,  -2,   2,   1,   1,   2,  -2,   8,
    8,  -2,   2,   1,   1,   2,  -2,   8,
   16,  -4,   8,   2,   2,   8,  -4,  16,
  -28, -60,  -4,  -2,  -2,  -4, -60, -28,
  220, -28,  16,   8,   8,  16, -28, 220,
];

const RV_CORNER_INFO = [
  { corner: 0, x: 9, c1: 1, c2: 8 },
  { corner: 7, x: 14, c1: 6, c2: 15 },
  { corner: 56, x: 49, c1: 48, c2: 57 },
  { corner: 63, x: 54, c1: 55, c2: 62 },
];

function rvGetFlips(b, idx, side) {
  if (b[idx] !== -1) return null;
  const r = idx >> 3;
  const c = idx & 7;
  const opp = 1 - side;
  let flips = null;

  for (let d = 0; d < 8; d += 1) {
    const dr = RV_DIRS[d][0];
    const dc = RV_DIRS[d][1];
    let nr = r + dr;
    let nc = c + dc;
    let count = 0;
    while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8 && b[nr * 8 + nc] === opp) {
      count += 1;
      nr += dr;
      nc += dc;
    }
    if (count > 0 && nr >= 0 && nr < 8 && nc >= 0 && nc < 8 && b[nr * 8 + nc] === side) {
      if (!flips) flips = [];
      let fr = r + dr;
      let fc = c + dc;
      for (let k = 0; k < count; k += 1) {
        flips.push(fr * 8 + fc);
        fr += dr;
        fc += dc;
      }
    }
  }
  return flips;
}

function rvGetLegalMoves(b, side) {
  const moves = [];
  for (let idx = 0; idx < 64; idx += 1) {
    if (b[idx] !== -1) continue;
    const flips = rvGetFlips(b, idx, side);
    if (flips) {
      moves.push({ idx, flips, order: RV_ORDER_WEIGHTS[idx] });
    }
  }
  return moves;
}

function rvCountMoves(b, side) {
  let count = 0;
  for (let idx = 0; idx < 64; idx += 1) {
    if (b[idx] !== -1) continue;
    const r = idx >> 3;
    const c = idx & 7;
    const opp = 1 - side;
    let legal = false;
    for (let d = 0; d < 8 && !legal; d += 1) {
      const dr = RV_DIRS[d][0];
      const dc = RV_DIRS[d][1];
      let nr = r + dr;
      let nc = c + dc;
      if (nr < 0 || nr >= 8 || nc < 0 || nc >= 8 || b[nr * 8 + nc] !== opp) continue;
      nr += dr;
      nc += dc;
      while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8 && b[nr * 8 + nc] === opp) {
        nr += dr;
        nc += dc;
      }
      if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8 && b[nr * 8 + nc] === side) {
        legal = true;
      }
    }
    if (legal) count += 1;
  }
  return count;
}

function rvEvaluate(b, side) {
  const opp = 1 - side;
  let posScore = 0;
  let myDiscs = 0;
  let oppDiscs = 0;
  let myFrontier = 0;
  let oppFrontier = 0;

  for (let idx = 0; idx < 64; idx += 1) {
    const v = b[idx];
    if (v === -1) continue;
    const r = idx >> 3;
    const c = idx & 7;
    if (v === side) {
      myDiscs += 1;
      posScore += RV_WEIGHTS[idx];
    } else {
      oppDiscs += 1;
      posScore -= RV_WEIGHTS[idx];
    }

    // Frontier check (adjacent to at least one empty square)
    let isFrontier = false;
    for (let d = 0; d < 8; d += 1) {
      const nr = r + RV_DIRS[d][0];
      const nc = c + RV_DIRS[d][1];
      if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8 && b[nr * 8 + nc] === -1) {
        isFrontier = true;
        break;
      }
    }
    if (isFrontier) {
      if (v === side) myFrontier += 1;
      else oppFrontier += 1;
    }
  }

  // Dynamic Corner, X-square, and C-square evaluation
  for (let i = 0; i < 4; i += 1) {
    const { corner, x, c1, c2 } = RV_CORNER_INFO[i];
    const cv = b[corner];
    if (cv === -1) {
      // Corner empty: owning X-square or C-square risks giving away the corner
      if (b[x] === side) posScore -= 60;
      else if (b[x] === opp) posScore += 60;
      if (b[c1] === side) posScore -= 28;
      else if (b[c1] === opp) posScore += 28;
      if (b[c2] === side) posScore -= 28;
      else if (b[c2] === opp) posScore += 28;
    } else {
      // Corner owned: huge bonus for corner + stability bonus for adjacent same-color discs
      const sgn = cv === side ? 1 : -1;
      posScore += sgn * 220;
      if (b[x] === cv) posScore += sgn * 20;
      if (b[c1] === cv) posScore += sgn * 35;
      if (b[c2] === cv) posScore += sgn * 35;
    }
  }

  const totalDiscs = myDiscs + oppDiscs;
  const empty = 64 - totalDiscs;
  const myMob = rvCountMoves(b, side);
  const oppMob = rvCountMoves(b, opp);
  const mobScore = (myMob - oppMob) * (empty > 18 ? 16 : 10);
  const frontierScore = (oppFrontier - myFrontier) * (empty > 16 ? 7 : 3);
  const discWeight = empty <= 14 ? 8 : (empty <= 28 ? 1 : -1);
  const discScore = (myDiscs - oppDiscs) * discWeight;
  // Parity bonus: having the last move on odd empty count
  const parityScore = empty <= 20 ? ((empty & 1) === 1 ? 12 : -12) : 0;

  return posScore + mobScore + frontierScore + discScore + parityScore;
}

function rvExactScore(b, side) {
  let diff = 0;
  for (let i = 0; i < 64; i += 1) {
    if (b[i] === side) diff += 1;
    else if (b[i] === 1 - side) diff -= 1;
  }
  return diff === 0 ? 0 : (diff > 0 ? 50000 + diff * 100 : -50000 + diff * 100);
}

function chooseReversiAction({ state, side, difficulty, rng }) {
  const b = new Int8Array(64);
  let emptyCount = 0;
  for (let r = 0; r < 8; r += 1) {
    for (let c = 0; c < 8; c += 1) {
      const v = state.board[r][c];
      if (v === null) {
        b[r * 8 + c] = -1;
        emptyCount += 1;
      } else {
        b[r * 8 + c] = v;
      }
    }
  }

  const rootMoves = rvGetLegalMoves(b, side);
  if (rootMoves.length === 0) return null;

  const toAction = (m) => ({ type: 'place', r: m.idx >> 3, c: m.idx & 7 });
  if (rootMoves.length === 1) return toAction(rootMoves[0]);

  const applyAndUndo = (board, m, s, fn) => {
    board[m.idx] = s;
    const flips = m.flips;
    for (let i = 0; i < flips.length; i += 1) board[flips[i]] = s;
    const res = fn();
    board[m.idx] = -1;
    const opp = 1 - s;
    for (let i = 0; i < flips.length; i += 1) board[flips[i]] = opp;
    return res;
  };

  // Easy: depth 1 + noise
  if (difficulty === 'easy') {
    const scored = rootMoves.map((m) => {
      const sc = applyAndUndo(b, m, side, () => rvEvaluate(b, side));
      return { action: toAction(m), score: sc + (rng() - 0.5) * 45 };
    });
    return pickWeightedByDifficulty(scored, 'easy', rng);
  }

  const exactEndgame = difficulty === 'hard' && emptyCount <= 10;
  const maxDepth = exactEndgame ? emptyCount : (difficulty === 'hard' ? 5 : 3);
  const budgetMs = difficulty === 'hard' ? 95 : 40;
  const deadline = nowMs() + budgetMs;
  let nodes = 0;
  let aborted = false;

  const negamax = (s, depth, alpha, beta, prevPassed) => {
    nodes += 1;
    if ((nodes & 255) === 0 && nowMs() >= deadline) {
      aborted = true;
      return 0;
    }

    const moves = rvGetLegalMoves(b, s);
    if (moves.length === 0) {
      if (prevPassed) return rvExactScore(b, s);
      return -negamax(1 - s, depth, -beta, -alpha, true);
    }

    if (depth <= 0) {
      return exactEndgame ? rvExactScore(b, s) : rvEvaluate(b, s);
    }

    moves.sort((a, c) => c.order - a.order);
    let best = -Infinity;
    for (let i = 0; i < moves.length; i += 1) {
      const m = moves[i];
      const sc = applyAndUndo(b, m, s, () => -negamax(1 - s, depth - 1, -beta, -alpha, false));
      if (aborted) return 0;
      if (sc > best) best = sc;
      if (sc > alpha) alpha = sc;
      if (alpha >= beta) break;
    }
    return best;
  };

  rootMoves.sort((a, c) => c.order - a.order);
  let lastCompleted = null;
  const startDepth = exactEndgame ? Math.min(4, maxDepth) : (difficulty === 'hard' ? 3 : maxDepth);

  for (let depth = startDepth; depth <= maxDepth; depth += 1) {
    if (depth > startDepth && nowMs() >= deadline) break;
    aborted = false;
    const current = [];
    let alpha = -Infinity;

    for (let i = 0; i < rootMoves.length; i += 1) {
      const m = rootMoves[i];
      const useWindow = difficulty === 'hard' && i >= 1;
      const searchAlpha = useWindow ? alpha : -Infinity;
      const rawSc = applyAndUndo(b, m, side, () => -negamax(1 - side, depth - 1, -Infinity, -searchAlpha, false));
      if (aborted && depth > startDepth) break;
      const sc = (useWindow && rawSc <= alpha) ? alpha - 1 : rawSc;
      current.push({ action: toAction(m), score: sc, m });
      if (rawSc > alpha) alpha = rawSc;
    }

    if (!aborted || depth === startDepth) {
      current.sort((a, c) => c.score - a.score);
      lastCompleted = current;
      const ordered = current.map((x) => x.m);
      rootMoves.splice(0, rootMoves.length, ...ordered);
    }
  }

  if (!lastCompleted || lastCompleted.length === 0) {
    return toAction(rootMoves[0]);
  }
  return pickWeightedByDifficulty(lastCompleted, difficulty, rng);
}

// ============================================================================
// 5. GO (9x9, 13x13, 19x19) — Fast Liberty/Atari/Eye/Pattern + 1-Ply Tactical Check
// ============================================================================

const GO_DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const GO_DIAGS = [[1, 1], [1, -1], [-1, 1], [-1, -1]];

function goStarPoints(size) {
  if (size === 9) {
    return new Set([2 * 9 + 2, 2 * 9 + 6, 6 * 9 + 2, 6 * 9 + 6, 4 * 9 + 4]);
  }
  if (size === 13) {
    const pts = [3, 6, 9];
    const set = new Set();
    for (const r of pts) for (const c of pts) set.add(r * 13 + c);
    return set;
  }
  const pts = [3, 9, 15];
  const set = new Set();
  for (const r of pts) for (const c of pts) set.add(r * size + c);
  return set;
}

function goHashFlat(b, size) {
  let out = '';
  for (let r = 0; r < size; r += 1) {
    if (r > 0) out += '/';
    const base = r * size;
    for (let c = 0; c < size; c += 1) {
      const v = b[base + c];
      out += v === -1 ? '.' : v;
    }
  }
  return out;
}

function goBuildGroupInfo(b, size) {
  const n = size * size;
  const groupId = new Int32Array(n).fill(-1);
  const groupColor = [];
  const groupSize = [];
  const groupLibs = [];
  const groupLibPoint = []; // If libs === 1, stores that liberty index
  const queue = new Int32Array(n);
  const libStamp = new Int32Array(n);
  let stamp = 0;
  let gid = 0;

  for (let i = 0; i < n; i += 1) {
    const color = b[i];
    if (color === -1 || groupId[i] !== -1) continue;
    stamp += 1;
    let head = 0;
    let tail = 0;
    queue[tail++] = i;
    groupId[i] = gid;
    let libs = 0;
    let lastLib = -1;

    while (head < tail) {
      const cur = queue[head++];
      const r = (cur / size) | 0;
      const c = cur % size;
      if (r > 0) {
        const ni = cur - size;
        const nv = b[ni];
        if (nv === -1) {
          if (libStamp[ni] !== stamp) { libStamp[ni] = stamp; libs += 1; lastLib = ni; }
        } else if (nv === color && groupId[ni] === -1) {
          groupId[ni] = gid; queue[tail++] = ni;
        }
      }
      if (r < size - 1) {
        const ni = cur + size;
        const nv = b[ni];
        if (nv === -1) {
          if (libStamp[ni] !== stamp) { libStamp[ni] = stamp; libs += 1; lastLib = ni; }
        } else if (nv === color && groupId[ni] === -1) {
          groupId[ni] = gid; queue[tail++] = ni;
        }
      }
      if (c > 0) {
        const ni = cur - 1;
        const nv = b[ni];
        if (nv === -1) {
          if (libStamp[ni] !== stamp) { libStamp[ni] = stamp; libs += 1; lastLib = ni; }
        } else if (nv === color && groupId[ni] === -1) {
          groupId[ni] = gid; queue[tail++] = ni;
        }
      }
      if (c < size - 1) {
        const ni = cur + 1;
        const nv = b[ni];
        if (nv === -1) {
          if (libStamp[ni] !== stamp) { libStamp[ni] = stamp; libs += 1; lastLib = ni; }
        } else if (nv === color && groupId[ni] === -1) {
          groupId[ni] = gid; queue[tail++] = ni;
        }
      }
    }

    groupColor.push(color);
    groupSize.push(tail);
    groupLibs.push(libs);
    groupLibPoint.push(libs === 1 ? lastLib : -1);
    gid += 1;
  }

  return { groupId, groupColor, groupSize, groupLibs, groupLibPoint };
}

function goIsOwnTrueEye(b, size, r, c, side) {
  // All orthogonal neighbors must be own stones
  for (let d = 0; d < 4; d += 1) {
    const nr = r + GO_DIRS[d][0];
    const nc = c + GO_DIRS[d][1];
    if (nr >= 0 && nr < size && nc >= 0 && nc < size) {
      if (b[nr * size + nc] !== side) return false;
    }
  }
  const enemy = 1 - side;
  let diagTotal = 0;
  let diagEnemy = 0;
  for (let d = 0; d < 4; d += 1) {
    const nr = r + GO_DIAGS[d][0];
    const nc = c + GO_DIAGS[d][1];
    if (nr >= 0 && nr < size && nc >= 0 && nc < size) {
      diagTotal += 1;
      if (b[nr * size + nc] === enemy) diagEnemy += 1;
    }
  }
  return diagTotal === 4 ? diagEnemy <= 1 : diagEnemy === 0;
}

// Simulates placing `side` at `idx` on a scratch copy of `b`.
// Returns null if illegal (suicide or Ko), otherwise { nextBoard, captured, ownLibs, ownSize }.
function goSimulateMove(b, size, idx, side, prevBoardHash, scratchVisit) {
  if (b[idx] !== -1) return null;
  const n = size * size;
  const next = new Int8Array(b);
  next[idx] = side;
  const enemy = 1 - side;
  const r0 = (idx / size) | 0;
  const c0 = idx % size;
  const queue = new Int32Array(n);

  const measureGroup = (startIdx, color) => {
    scratchVisit.stamp += 1;
    const st = scratchVisit.stamp;
    const vis = scratchVisit.arr;
    const libVis = scratchVisit.libArr;
    let head = 0;
    let tail = 0;
    queue[tail++] = startIdx;
    vis[startIdx] = st;
    let libs = 0;

    while (head < tail) {
      const cur = queue[head++];
      const r = (cur / size) | 0;
      const c = cur % size;
      for (let d = 0; d < 4; d += 1) {
        const nr = r + GO_DIRS[d][0];
        const nc = c + GO_DIRS[d][1];
        if (nr < 0 || nr >= size || nc < 0 || nc >= size) continue;
        const ni = nr * size + nc;
        const nv = next[ni];
        if (nv === -1) {
          if (libVis[ni] !== st) { libVis[ni] = st; libs += 1; }
        } else if (nv === color && vis[ni] !== st) {
          vis[ni] = st;
          queue[tail++] = ni;
        }
      }
    }
    return { size: tail, libs, stones: queue };
  };

  let captured = 0;
  for (let d = 0; d < 4; d += 1) {
    const nr = r0 + GO_DIRS[d][0];
    const nc = c0 + GO_DIRS[d][1];
    if (nr < 0 || nr >= size || nc < 0 || nc >= size) continue;
    const ni = nr * size + nc;
    if (next[ni] === enemy) {
      const grp = measureGroup(ni, enemy);
      if (grp.libs === 0) {
        for (let k = 0; k < grp.size; k += 1) {
          next[grp.stones[k]] = -1;
        }
        captured += grp.size;
      }
    }
  }

  const ownGrp = measureGroup(idx, side);
  if (ownGrp.libs === 0) return null; // Suicide

  if (prevBoardHash && captured > 0) {
    if (goHashFlat(next, size) === prevBoardHash) return null; // Simple Ko
  }

  return { nextBoard: next, captured, ownLibs: ownGrp.libs, ownSize: ownGrp.size };
}

function chooseGoAction({ model, state, side, difficulty, rng }) {
  const size = state.size || state.board.length;
  const n = size * size;
  const b = new Int8Array(n);
  let totalStones = 0;
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      const v = state.board[r][c];
      if (v === null) {
        b[r * size + c] = -1;
      } else {
        b[r * size + c] = v;
        totalStones += 1;
      }
    }
  }

  const prevBoardHash = state.prevBoardHash ?? model?.prevBoardHash ?? null;
  const enemy = 1 - side;
  const starPts = goStarPoints(size);
  const gInfo = goBuildGroupInfo(b, size);
  const territoryMap = state.territoryPreview?.territoryMap || null;
  const scratchVisit = { arr: new Int32Array(n), libArr: new Int32Array(n), stamp: 0 };

  const lastR = state.lastMove?.type === 'place' ? state.lastMove.r : -99;
  const lastC = state.lastMove?.type === 'place' ? state.lastMove.c : -99;
  const isOpening = totalStones < Math.round(n * 0.14);

  const candidates = [];

  for (let idx = 0; idx < n; idx += 1) {
    if (b[idx] !== -1) continue;
    const r = (idx / size) | 0;
    const c = idx % size;

    // Gather orthogonal adjacent groups quickly before full simulation
    let adjEmpty = 0;
    const ownAdjGroups = [];
    const enemyAdjGroups = [];
    let savesOwnAtari = 0;
    let capturesEnemyAtari = 0;
    let putsEnemyInAtari = 0;

    for (let d = 0; d < 4; d += 1) {
      const nr = r + GO_DIRS[d][0];
      const nc = c + GO_DIRS[d][1];
      if (nr < 0 || nr >= size || nc < 0 || nc >= size) continue;
      const ni = nr * size + nc;
      const nv = b[ni];
      if (nv === -1) {
        adjEmpty += 1;
      } else {
        const gid = gInfo.groupId[ni];
        if (nv === side) {
          if (!ownAdjGroups.includes(gid)) {
            ownAdjGroups.push(gid);
            if (gInfo.groupLibs[gid] === 1) savesOwnAtari += gInfo.groupSize[gid];
          }
        } else if (!enemyAdjGroups.includes(gid)) {
          enemyAdjGroups.push(gid);
          if (gInfo.groupLibs[gid] === 1) capturesEnemyAtari += gInfo.groupSize[gid];
          else if (gInfo.groupLibs[gid] === 2) putsEnemyInAtari += gInfo.groupSize[gid];
        }
      }
    }

    // Fast eye filter: never fill own true eye unless capturing enemy
    const isTrueEye = capturesEnemyAtari === 0 && goIsOwnTrueEye(b, size, r, c, side);
    if (isTrueEye) continue;

    // Fast suicide pre-check (if no adjEmpty, no captures, and all own adj groups have 1 lib -> definitely suicide)
    if (adjEmpty === 0 && capturesEnemyAtari === 0) {
      let hasMultiLibOwn = false;
      for (let i = 0; i < ownAdjGroups.length; i += 1) {
        if (gInfo.groupLibs[ownAdjGroups[i]] > 1) { hasMultiLibOwn = true; break; }
      }
      if (!hasMultiLibOwn) continue;
    }

    // Full exact legality + post-move liberty check
    const sim = goSimulateMove(b, size, idx, side, prevBoardHash, scratchVisit);
    if (!sim) continue;

    let score = 0;

    // 1. Capturing enemy stones (massive priority)
    if (sim.captured > 0) {
      score += 420 + sim.captured * 240;
    }

    // 2. Saving own group in atari
    if (savesOwnAtari > 0) {
      if (sim.ownLibs >= 2) {
        score += 310 + savesOwnAtari * 160 + Math.min(sim.ownLibs, 5) * 18;
      } else if (sim.captured === 0) {
        // Playing into own atari without escaping (self-atari extension)
        score -= 220 + savesOwnAtari * 70;
      }
    }

    // 3. Putting enemy group in atari
    if (putsEnemyInAtari > 0 && sim.ownLibs >= 2) {
      score += 120 + putsEnemyInAtari * 50;
    }

    // 4. Self-atari penalty (don't throw stones away)
    if (sim.ownLibs === 1 && sim.captured === 0) {
      score -= 260 + sim.ownSize * 75;
    } else {
      score += Math.min(sim.ownLibs, 6) * 14;
    }

    // 5. Cut & Connect
    if (ownAdjGroups.length >= 2) {
      let endangered = false;
      for (let i = 0; i < ownAdjGroups.length; i += 1) {
        if (gInfo.groupLibs[ownAdjGroups[i]] <= 3) endangered = true;
      }
      score += endangered ? 95 : 42;
    }
    if (enemyAdjGroups.length >= 2 && sim.ownLibs >= 2) {
      score += 80; // Cutting move
    }

    // 6. Local shape & contact patterns (hane, kosumi, diagonal, avoiding empty triangles)
    let diagOwn = 0;
    let diagEnemy = 0;
    for (let d = 0; d < 4; d += 1) {
      const nr = r + GO_DIAGS[d][0];
      const nc = c + GO_DIAGS[d][1];
      if (nr >= 0 && nr < size && nc >= 0 && nc < size) {
        const dv = b[nr * size + nc];
        if (dv === side) diagOwn += 1;
        else if (dv === enemy) diagEnemy += 1;
      }
    }
    if (enemyAdjGroups.length > 0 && diagOwn > 0 && sim.ownLibs >= 2) score += 32; // Hane / tiger's mouth
    if (ownAdjGroups.length === 0 && enemyAdjGroups.length === 0) {
      if (diagOwn > 0) score += 22; // Diagonal (kosumi)
      if (diagEnemy > 0) score += 18; // Shoulder / approach
    }

    // Penalize empty triangle (3 own stones in a 2x2 without enemy stone in the 4th corner)
    if (sim.captured === 0 && savesOwnAtari === 0 && putsEnemyInAtari === 0) {
      for (const [dr, dc] of GO_DIAGS) {
        const r1 = r + dr;
        const c1 = c + dc;
        if (r1 >= 0 && r1 < size && c1 >= 0 && c1 < size) {
          if (b[r1 * size + c] === side && b[r * size + c1] === side && b[r1 * size + c1] === -1) {
            score -= 28;
          }
        }
      }
    }

    // 7. Opening framework: star points & 3rd/4th line
    const edgeDist = Math.min(r, size - 1 - r, c, size - 1 - c);
    if (isOpening) {
      if (starPts.has(idx)) {
        score += 75;
      } else if (edgeDist === 2 || edgeDist === 3) {
        score += 36;
      } else if (edgeDist === 0) {
        score -= 45;
      } else if (edgeDist === 1) {
        score -= 12;
      }
      // Prefer open areas away from existing stones for opening expansion
      let nearbyStones = 0;
      for (let dr = -2; dr <= 2; dr += 1) {
        const nr = r + dr;
        if (nr < 0 || nr >= size) continue;
        for (let dc = -2; dc <= 2; dc += 1) {
          const nc = c + dc;
          if (nc >= 0 && nc < size && b[nr * size + nc] !== -1) nearbyStones += 1;
        }
      }
      if (nearbyStones === 0 && (edgeDist === 2 || edgeDist === 3)) score += 34;
    } else {
      // Mid/late game line balance
      if (edgeDist === 0 && sim.captured === 0 && savesOwnAtari === 0 && enemyAdjGroups.length === 0) {
        score -= 35;
      }
      if (edgeDist >= 2 && edgeDist <= 3) score += 8;
    }

    // Local response tenacity near opponent's last move
    const distLast = Math.abs(r - lastR) + Math.abs(c - lastC);
    if (distLast >= 1 && distLast <= 3) score += 20 - distLast * 4;

    // 8. Territory awareness: don't waste moves inside already-secure own territory
    if (territoryMap && territoryMap[r][c] === side) {
      if (sim.captured === 0 && savesOwnAtari === 0 && enemyAdjGroups.length === 0 && diagEnemy === 0) {
        score -= 190;
      }
    } else if (territoryMap && territoryMap[r][c] === null) {
      // Contested neutral frontier point
      score += 18;
    } else if (territoryMap && territoryMap[r][c] === enemy && sim.ownLibs >= 2) {
      score += 24;
    }

    candidates.push({ r, c, idx, score, sim });
  }

  // Smart passing check
  if (candidates.length === 0) return { type: 'pass' };
  candidates.sort((a, c) => c.score - a.score);

  const preview = state.territoryPreview;
  const myAhead = preview
    ? (side === 0 ? preview.black > preview.white : preview.white > preview.black)
    : false;

  if (state.consecutivePasses >= 1) {
    if (candidates[0].score < 25 || (myAhead && candidates[0].score < 55)) {
      return { type: 'pass' };
    }
  } else if (candidates[0].score < -20) {
    return { type: 'pass' };
  }

  // Hard difficulty: 1-ply opponent tactical counter-atari verification on top ~14 candidates
  if (difficulty === 'hard') {
    const deadline = nowMs() + 105;
    const topK = Math.min(14, candidates.length);
    const nextHashForOpp = goHashFlat(b, size);

    for (let i = 0; i < topK; i += 1) {
      if (i > 0 && nowMs() >= deadline) break;
      const cand = candidates[i];
      const nb = cand.sim.nextBoard;
      const ng = goBuildGroupInfo(nb, size);

      // Check opponent's strongest immediate tactical counter (capturing any of our groups in atari)
      let worstCounter = 0;
      const checkedLibs = new Set();
      for (let g = 0; g < ng.groupColor.length; g += 1) {
        if (ng.groupColor[g] === side && ng.groupLibs[g] === 1) {
          const libIdx = ng.groupLibPoint[g];
          if (libIdx >= 0 && !checkedLibs.has(libIdx)) {
            checkedLibs.add(libIdx);
            const oppSim = goSimulateMove(nb, size, libIdx, enemy, nextHashForOpp, scratchVisit);
            if (oppSim && oppSim.captured > 0) {
              const penalty = 220 + oppSim.captured * 190;
              if (penalty > worstCounter) worstCounter = penalty;
            }
          }
        }
      }
      cand.score -= worstCounter;
    }
  }

  const scoredActions = candidates.slice(0, 16).map((c) => ({
    action: { type: 'place', r: c.r, c: c.c },
    score: c.score,
  }));

  // Final safety check: never violate Ko even in edge cases
  const chosen = pickWeightedByDifficulty(scoredActions, difficulty, rng);
  if (!chosen) return { type: 'pass' };
  if (chosen.type === 'place' && prevBoardHash) {
    const idx = chosen.r * size + chosen.c;
    const check = goSimulateMove(b, size, idx, side, prevBoardHash, scratchVisit);
    if (!check || goHashFlat(check.nextBoard, size) === prevBoardHash) {
      return { type: 'pass' };
    }
  }
  return chosen;
}

// ============================================================================
// 6. CHINESE CHECKERS (2/3/4/6 players) — Axial Goal Progress + Straggler + 2-Ply
// ============================================================================

const CC_HEX_DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, -1], [-1, 1]];

const CC_ZONE_TIP = {
  south: HOLE_MAP.get('-4,8'),
  north: HOLE_MAP.get('4,-8'),
  sw: HOLE_MAP.get('-8,4'),
  ne: HOLE_MAP.get('8,-4'),
  nw: HOLE_MAP.get('-4,-4'),
  se: HOLE_MAP.get('4,4'),
};

function ccHexDist(a, b) {
  return (Math.abs(a.q - b.q) + Math.abs(a.r - b.r) + Math.abs(a.s - b.s)) / 2;
}

// Forward progress coordinate along the star axis toward `goalZone` (-8..+8)
function ccAxisProgress(hole, goalZone) {
  switch (goalZone) {
    case 'north': return -hole.r;
    case 'south': return hole.r;
    case 'ne': return hole.q;
    case 'sw': return -hole.q;
    case 'nw': return hole.s;
    case 'se': return -hole.s;
    default: return 0;
  }
}

// Lateral distance from the central corridor connecting startZone <-> goalZone
function ccLateralDist(hole, goalZone) {
  switch (goalZone) {
    case 'north':
    case 'south':
      return Math.abs(hole.q - hole.s) / 2;
    case 'ne':
    case 'sw':
      return Math.abs(hole.r - hole.s) / 2;
    case 'nw':
    case 'se':
      return Math.abs(hole.q - hole.r) / 2;
    default:
      return 0;
  }
}

function ccGetLegalMovesForPiece(board, fromKey) {
  const hole = HOLE_MAP.get(fromKey);
  if (!hole) return [];
  const moves = [];
  const visited = new Set([fromKey]);

  // Single adjacent steps
  for (let d = 0; d < 6; d += 1) {
    const nk = `${hole.q + CC_HEX_DIRS[d][0]},${hole.r + CC_HEX_DIRS[d][1]}`;
    if (HOLE_MAP.has(nk) && board[nk] === null) {
      visited.add(nk);
      moves.push({ from: fromKey, to: nk, isJump: false, hops: 1 });
    }
  }

  // Multi-hop BFS chain jumps
  const jumpVisited = new Set([fromKey]);
  const queue = [{ q: hole.q, r: hole.r, hops: 0 }];
  let head = 0;

  while (head < queue.length) {
    const cur = queue[head++];
    for (let d = 0; d < 6; d += 1) {
      const dq = CC_HEX_DIRS[d][0];
      const dr = CC_HEX_DIRS[d][1];
      const midKey = `${cur.q + dq},${cur.r + dr}`;
      const landQ = cur.q + dq * 2;
      const landR = cur.r + dr * 2;
      const landKey = `${landQ},${landR}`;

      if (!HOLE_MAP.has(midKey) || !HOLE_MAP.has(landKey)) continue;
      if (board[midKey] !== null && board[landKey] === null && !jumpVisited.has(landKey)) {
        jumpVisited.add(landKey);
        const nextHops = cur.hops + 1;
        if (!visited.has(landKey)) {
          visited.add(landKey);
          moves.push({ from: fromKey, to: landKey, isJump: true, hops: nextHops });
        }
        queue.push({ q: landQ, r: landR, hops: nextHops });
      }
    }
  }
  return moves;
}

function ccGenerateAllMoves(board, side) {
  const all = [];
  for (const [key, val] of Object.entries(board)) {
    if (val === side) {
      const pm = ccGetLegalMovesForPiece(board, key);
      for (let i = 0; i < pm.length; i += 1) all.push(pm[i]);
    }
  }
  return all;
}

function ccScoreMove(board, move, side, goalZone, goalKeys, goalSet, minProg, deepestOpenGoal) {
  const fromH = HOLE_MAP.get(move.from);
  const toH = HOLE_MAP.get(move.to);

  // Check immediate win
  const wasInGoal = goalSet.has(move.from);
  const nowInGoal = goalSet.has(move.to);
  if (!wasInGoal && nowInGoal) {
    let filled = 1;
    for (let i = 0; i < goalKeys.length; i += 1) {
      if (board[goalKeys[i]] === side) filled += 1;
    }
    if (filled === goalKeys.length) return 1000000;
  }

  const progFrom = ccAxisProgress(fromH, goalZone);
  const progTo = ccAxisProgress(toH, goalZone);
  const progGain = progTo - progFrom;

  // Distance improvement toward deepest unoccupied goal hole
  const targetH = deepestOpenGoal || CC_ZONE_TIP[goalZone];
  const distGain = ccHexDist(fromH, targetH) - ccHexDist(toH, targetH);

  let score = progGain * 26 + distGain * 14;

  // Chain-jump bonus
  if (move.isJump && progGain > 0) {
    score += move.hops * 6 + progGain * 4;
  }

  // Straggler relief: strongly encourage moving furthest-behind marbles forward
  const behindGap = progFrom - minProg; // 0 for the furthest-behind marble
  if (progGain > 0 && behindGap <= 3) {
    score += (4 - behindGap) * progGain * 3.8;
  }
  // Extra nudge to clear marbles still sitting in the starting zone (prog <= -5)
  if (progFrom <= -5 && progGain > 0) {
    score += 18;
  }

  // Center corridor preference (keeps marbles aligned for long chain jumps)
  const latFrom = ccLateralDist(fromH, goalZone);
  const latTo = ccLateralDist(toH, goalZone);
  score += (latFrom - latTo) * 4.5 - latTo * 1.4;

  // Goal-zone retention & deep filling
  if (!wasInGoal && nowInGoal) {
    score += 34 + (progTo - 4) * 9;
  } else if (wasInGoal && !nowInGoal) {
    score -= 65;
  } else if (wasInGoal && nowInGoal) {
    // Repositioning deeper inside goal zone to open entrance slots
    score += progGain > 0 ? progGain * 18 : progGain * 22;
  }

  return score;
}

function chooseChineseCheckersAction({ state, side, difficulty, rng }) {
  const board = { ...state.board };
  const goalZone = state.goalZones[side];
  const goalKeys = CORNER_ZONES[goalZone];
  const goalSet = new Set(goalKeys);

  const moves = ccGenerateAllMoves(board, side);
  if (moves.length === 0) return null;
  if (moves.length === 1) {
    return { type: 'move', from: moves[0].from, to: moves[0].to };
  }

  // Compute current straggler baseline & deepest unoccupied goal hole
  let minProg = Infinity;
  for (const [k, v] of Object.entries(board)) {
    if (v === side) {
      const p = ccAxisProgress(HOLE_MAP.get(k), goalZone);
      if (p < minProg) minProg = p;
    }
  }

  const findDeepestOpenGoal = (bObj) => {
    let bestH = null;
    let bestProg = -Infinity;
    for (let i = 0; i < goalKeys.length; i += 1) {
      const k = goalKeys[i];
      if (bObj[k] !== side) {
        const h = HOLE_MAP.get(k);
        const p = ccAxisProgress(h, goalZone);
        if (p > bestProg) {
          bestProg = p;
          bestH = h;
        }
      }
    }
    return bestH;
  };

  const deepestOpenGoal = findDeepestOpenGoal(board);
  const scored = moves.map((m) => ({
    m,
    action: { type: 'move', from: m.from, to: m.to },
    score: ccScoreMove(board, m, side, goalZone, goalKeys, goalSet, minProg, deepestOpenGoal),
  }));
  scored.sort((a, c) => c.score - a.score);

  // Always take immediate win on medium/hard
  if (scored[0].score >= 900000 && difficulty !== 'easy') {
    return scored[0].action;
  }

  if (difficulty !== 'hard') {
    return pickWeightedByDifficulty(scored, difficulty, rng);
  }

  // Hard: 2-ply lookahead (own best follow-up chain jump + next opponent jump interference) within 85ms
  const deadline = nowMs() + 85;
  const topK = Math.min(14, scored.length);
  const playerCount = state.playerCount || 2;
  const resigned = state.resignedSides || [];

  let nextOpp = -1;
  for (let step = 1; step < playerCount; step += 1) {
    const cand = (side + step) % playerCount;
    if (!resigned.includes(cand)) { nextOpp = cand; break; }
  }
  const oppGoalZone = nextOpp >= 0 ? state.goalZones[nextOpp] : null;

  for (let i = 0; i < topK; i += 1) {
    if (i > 0 && nowMs() >= deadline) break;
    const item = scored[i];
    const { from, to } = item.m;

    // Apply move
    board[from] = null;
    board[to] = side;

    // 1. Evaluate our own best next-turn follow-up jump / advance
    let nextMinProg = Infinity;
    for (const [k, v] of Object.entries(board)) {
      if (v === side) {
        const p = ccAxisProgress(HOLE_MAP.get(k), goalZone);
        if (p < nextMinProg) nextMinProg = p;
      }
    }
    const nextDeepest = findDeepestOpenGoal(board);
    const followUps = ccGenerateAllMoves(board, side);
    let bestFollow = -Infinity;
    for (let j = 0; j < followUps.length; j += 1) {
      const fScore = ccScoreMove(board, followUps[j], side, goalZone, goalKeys, goalSet, nextMinProg, nextDeepest);
      if (fScore > bestFollow) bestFollow = fScore;
    }

    // 2. Check if our landing spot gifts the next opponent a huge forward jump
    let oppBonusJump = 0;
    if (nextOpp >= 0 && oppGoalZone) {
      const toH = HOLE_MAP.get(to);
      // Only check opponent pieces within distance 2 of our landing hole for speed
      for (const [ok, ov] of Object.entries(board)) {
        if (ov !== nextOpp) continue;
        const oh = HOLE_MAP.get(ok);
        if (ccHexDist(oh, toH) <= 2) {
          const oppMoves = ccGetLegalMovesForPiece(board, ok);
          const pFrom = ccAxisProgress(oh, oppGoalZone);
          for (let j = 0; j < oppMoves.length; j += 1) {
            if (!oppMoves[j].isJump) continue;
            const gain = ccAxisProgress(HOLE_MAP.get(oppMoves[j].to), oppGoalZone) - pFrom;
            if (gain > oppBonusJump) oppBonusJump = gain;
          }
        }
      }
    }

    // Undo move
    board[to] = null;
    board[from] = side;

    if (bestFollow > -Infinity) {
      item.score += Math.min(bestFollow, 400) * 0.45;
    }
    item.score -= oppBonusJump * 8;
  }

  return pickWeightedByDifficulty(scored.slice(0, topK), 'hard', rng);
}

// ============================================================================
// PUBLIC DISPATCHER
// ============================================================================

export function chooseAction({
  gameId,
  model,
  state,
  side,
  difficulty = 'medium',
  rng = Math.random,
} = {}) {
  const effectiveState = state || model?.getState?.();
  if (!effectiveState) return null;
  if (effectiveState.winner !== null && effectiveState.winner !== undefined) return null;

  const mySide = side ?? effectiveState.turn;
  if (effectiveState.turn !== mySide) return null;

  const level = normalizeDifficulty(difficulty);
  const ctx = { model, state: effectiveState, side: mySide, difficulty: level, rng };

  switch (gameId) {
    case 'xiangqi':
      return chooseXiangqiAction(ctx);
    case 'chess':
      return chooseChessAction(ctx);
    case 'gomoku':
      return chooseGomokuAction(ctx);
    case 'reversi':
      return chooseReversiAction(ctx);
    case 'go':
      return chooseGoAction(ctx);
    case 'chinese-checkers':
      return chooseChineseCheckersAction(ctx);
    default:
      return null;
  }
}
