import {
  STAR_HOLES,
  HOLE_MAP,
  VALID_PLAYER_COUNTS,
  PLAYER_STYLES,
} from './ChineseCheckersModel.js';

const SQRT3_2 = Math.sqrt(3) / 2;
const SCALE = 29;
const CX = 300;
const CY = 295;

// Exact 3 corner hole vertices for each of the 6 star triangles
const ZONE_TRI_VERTICES = {
  north: [{ q: 4, r: -8 }, { q: 1, r: -5 }, { q: 4, r: -5 }],
  south: [{ q: -4, r: 8 }, { q: -4, r: 5 }, { q: -1, r: 5 }],
  sw: [{ q: -8, r: 4 }, { q: -5, r: 1 }, { q: -5, r: 4 }],
  ne: [{ q: 8, r: -4 }, { q: 5, r: -4 }, { q: 5, r: -1 }],
  nw: [{ q: -4, r: -4 }, { q: -4, r: -1 }, { q: -1, r: -4 }],
  se: [{ q: 4, r: 4 }, { q: 1, r: 4 }, { q: 4, r: 1 }],
};

// Tip vertex for each zone (used to place goal badges cleanly outside the triangle)
const ZONE_TIPS = {
  north: { q: 4, r: -8 },
  south: { q: -4, r: 8 },
  sw: { q: -8, r: 4 },
  ne: { q: 8, r: -4 },
  nw: { q: -4, r: -4 },
  se: { q: 4, r: 4 },
};

function projectHole(h, flip) {
  const q = flip ? -h.q : h.q;
  const r = flip ? -h.r : h.r;
  const x = CX + (q + r * 0.5) * SCALE;
  const y = CY + r * SQRT3_2 * SCALE;
  return { x, y };
}

function expandTriangle(pts, pad) {
  const mx = (pts[0].x + pts[1].x + pts[2].x) / 3;
  const my = (pts[0].y + pts[1].y + pts[2].y) / 3;
  return pts.map((p) => {
    const dx = p.x - mx;
    const dy = p.y - my;
    const len = Math.hypot(dx, dy) || 1;
    return { x: p.x + (dx / len) * pad, y: p.y + (dy / len) * pad };
  });
}

function toPoly(pts) {
  return pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
}

function badgePosForZone(zone, flip) {
  const tip = projectHole(ZONE_TIPS[zone], flip);
  const dx = tip.x - CX;
  const dy = tip.y - CY;
  const len = Math.hypot(dx, dy) || 1;
  // Place top/bottom vertically above/below tip; side tips slightly above/below outward
  if (Math.abs(dx) < 10) {
    return { x: CX, y: dy < 0 ? 24 : 566 };
  }
  const bx = Math.max(66, Math.min(534, tip.x + (dx / len) * 26));
  const by = dy < 0 ? tip.y - 34 : tip.y + 36;
  return { x: bx, y: by };
}

function buildStarBackdrop(state, flip) {
  const edges = [];
  const drawn = new Set();
  const dirs = [[1, 0], [0, 1], [1, -1]];
  for (const h of STAR_HOLES) {
    const p1 = projectHole(h, flip);
    for (const [dq, dr] of dirs) {
      const n = HOLE_MAP.get(`${h.q + dq},${h.r + dr}`);
      if (!n) continue;
      const key = `${h.key}|${n.key}`;
      if (drawn.has(key)) continue;
      drawn.add(key);
      const p2 = projectHole(n, flip);
      edges.push(`<line x1="${p1.x.toFixed(1)}" y1="${p1.y.toFixed(1)}" x2="${p2.x.toFixed(1)}" y2="${p2.y.toFixed(1)}" />`);
    }
  }

  // Main 6-pointed star silhouette
  const tipPts = [
    projectHole({ q: 4, r: -8 }, flip),
    projectHole({ q: 4, r: 4 }, flip),
    projectHole({ q: -8, r: 4 }, flip),
  ];
  const invTipPts = [
    projectHole({ q: -4, r: 8 }, flip),
    projectHole({ q: -4, r: -4 }, flip),
    projectHole({ q: 8, r: -4 }, flip),
  ];

  // Painted goal triangles & badges for EVERY active player!
  const goalTriangles = [];
  const goalBadges = [];

  for (let side = 0; side < state.playerCount; side += 1) {
    const zone = state.goalZones[side];
    const style = PLAYER_STYLES[side];
    const isActive = state.winner === null && state.turn === side;
    const triPts = expandTriangle(
      ZONE_TRI_VERTICES[zone].map((v) => projectHole(v, flip)),
      18,
    );
    goalTriangles.push(
      `<polygon points="${toPoly(triPts)}" class="cc-goal-tri color-${style.id} ${isActive ? 'active-goal' : ''}" />`,
    );

    const pos = badgePosForZone(zone, flip);
    const label = state.playerCount === 2
      ? `${style.emoji} ${style.name}目標區 ${pos.y < CY ? '▲' : '▼'}`
      : `${style.emoji} ${style.short}方目標`;
    const halfW = state.playerCount === 2 ? 78 : 56;
    goalBadges.push(`
      <g class="cc-goal-badge color-${style.id} ${isActive ? 'active' : ''}" transform="translate(${pos.x.toFixed(1)}, ${pos.y.toFixed(1)})">
        <rect x="${-halfW}" y="-14" width="${halfW * 2}" height="28" rx="14" />
        <text x="0" y="4.5" text-anchor="middle">${label}</text>
      </g>
    `);
  }

  return `
    <polygon points="${toPoly(tipPts)}" class="cc-star-poly" />
    <polygon points="${toPoly(invTipPts)}" class="cc-star-poly" />
    ${goalTriangles.join('')}
    <g class="cc-grid-lines">${edges.join('')}</g>
    ${goalBadges.join('')}
  `;
}

export class ChineseCheckersView {
  constructor(mount, hooks = {}) {
    this.mount = mount;
    this.hooks = hooks;
    this.selected = null;
    this.lastState = null;
    this.lastCtx = null;

    this.mount.innerHTML = `
      <div class="game-controls-bar" id="cc-controls"></div>
      <div class="game-controls-bar" id="cc-status"></div>
      <div class="board-frame cc-frame">
        <div class="cc-board" id="cc-board"></div>
      </div>
      <div class="score-summary" id="cc-summary"></div>
    `;
    this.controlsEl = this.mount.querySelector('#cc-controls');
    this.statusEl = this.mount.querySelector('#cc-status');
    this.boardEl = this.mount.querySelector('#cc-board');
    this.summaryEl = this.mount.querySelector('#cc-summary');

    this.controlsEl.addEventListener('click', (ev) => {
      const btn = ev.target.closest('button[data-players]');
      if (!btn) return;
      const n = Number(btn.dataset.players);
      this.selected = null;
      this.hooks.onResetWithOptions?.({ playerCount: n });
    });

    this.boardEl.addEventListener('click', (ev) => this._onClick(ev));
  }

  _onClick(ev) {
    const holeEl = ev.target.closest('[data-key]');
    if (!holeEl || !this.lastState || !this.lastCtx) return;
    const key = holeEl.dataset.key;
    const { board, turn, winner } = this.lastState;
    const { localSide, dispatch, getLegalMoves } = this.lastCtx;
    if (winner !== null) return;
    if (localSide !== null && localSide !== turn) return;

    if (this.selected) {
      if (this.selected === key) {
        this.selected = null;
        this.render(this.lastState, this.lastCtx);
        return;
      }
      const legal = getLegalMoves(this.selected);
      if (legal.some((m) => m.to === key)) {
        const from = this.selected;
        this.selected = null;
        dispatch({ type: 'move', from, to: key });
        return;
      }
    }

    if (board[key] === turn) {
      this.selected = key;
    } else {
      this.selected = null;
    }
    this.render(this.lastState, this.lastCtx);
  }

  render(state, ctx) {
    this.lastState = state;
    this.lastCtx = ctx;
    // Flip 180° for 2-player Guest (Side 1); keep upright canonical star for 3/4/6 players
    const flip = state.playerCount === 2 && ctx.localSide === 1;

    this.controlsEl.innerHTML = `
      <span class="muted" style="font-weight:600;">玩家人數：</span>
      <div class="segmented" role="group" aria-label="跳棋玩家人數">
        ${VALID_PLAYER_COUNTS.map((n) => `
          <button type="button" class="${state.playerCount === n ? 'active' : ''}" data-players="${n}">${n} 人</button>
        `).join('')}
      </div>
      <span class="tag">${state.playerCount === 3 ? '岔開跳對角空區' : '對面互跳'}</span>
    `;

    const nameOf = (s) => (ctx.getPlayerName ? ctx.getPlayerName(s) : PLAYER_STYLES[s].name);
    this.statusEl.innerHTML = state.progress.map((done, side) => {
      const st = PLAYER_STYLES[side];
      const resigned = state.resignedSides?.includes(side);
      return `<span class="tag cc-tag-${st.id} ${state.turn === side && state.winner === null ? 'is-turn' : ''}">${st.emoji} ${nameOf(side)} ${done}/10${resigned ? ' (棄)' : ''}</span>`;
    }).join('') + `<span class="tag">步數 ${state.moveCount}</span>`;

    // Build map from zone -> colorId of the player whose GOAL is that zone
    const goalZoneColor = {};
    for (let side = 0; side < state.playerCount; side += 1) {
      goalZoneColor[state.goalZones[side]] = PLAYER_STYLES[side].id;
    }

    const legalMoves = this.selected ? ctx.getLegalMoves(this.selected) : [];
    const legalMap = new Map(legalMoves.map((m) => [m.to, m]));

    let trailSvg = '';
    if (state.lastMove?.path?.length >= 2) {
      const pts = state.lastMove.path
        .map((k) => HOLE_MAP.get(k))
        .filter(Boolean)
        .map((h) => projectHole(h, flip))
        .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
        .join(' ');
      trailSvg = `<polyline points="${pts}" class="cc-jump-trail" />`;
    }

    // Render holes layer first, then 3D pawn pieces sorted top-to-bottom (painter's order)
    // so front pawns naturally overlap pawns behind them in 2.5D relief!
    const projectedHoles = STAR_HOLES.map((h) => ({ h, ...projectHole(h, flip) }));
    projectedHoles.sort((a, b) => a.y - b.y || a.x - b.x);

    const holesLayerSvg = projectedHoles.map(({ h, x, y }) => {
      const legal = legalMap.get(h.key);
      const isLast = state.lastMove && (state.lastMove.from === h.key || state.lastMove.to === h.key);
      const isSel = this.selected === h.key;
      const goalColor = goalZoneColor[h.zone];
      const zoneCls = goalColor ? `zone-goal-${goalColor}` : 'zone-mid';

      const legalDot = legal
        ? `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${legal.isJump ? 6.5 : 5}" class="cc-legal-dot ${legal.isJump ? 'jump' : ''}" />`
        : '';

      return `
        <g class="cc-hole-group ${isLast ? 'last-move' : ''} ${isSel ? 'is-selected-hole' : ''}" data-key="${h.key}" role="button" tabindex="0" aria-label="跳棋洞 ${h.key}">
          <circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="11.8" class="cc-hole ${zoneCls} ${legal ? 'legal-target' : ''}" />
          ${isSel ? `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="13.8" class="cc-sel-ring" />` : ''}
          ${legalDot}
        </g>
      `;
    }).join('');

    const piecesLayerSvg = projectedHoles.map(({ h, x, y }) => {
      const val = state.board[h.key];
      if (val === null || !PLAYER_STYLES[val]) return '';
      const cid = PLAYER_STYLES[val].id;
      const isSel = this.selected === h.key;
      const isLastTo = state.lastMove?.to === h.key;
      const tx = x.toFixed(1);
      const ty = y.toFixed(1);

      return `
        <g class="cc-piece-group ${isSel ? 'selected' : ''} ${isLastTo ? 'is-last-to' : ''}" data-key="${h.key}" transform="translate(${tx}, ${ty})" role="button" tabindex="0" aria-label="跳棋棋子 ${h.key}">
          <!-- 3D Glossy Pawn Peg (Tactile Mode) -->
          <g class="cc-pawn-3d ${cid}">
            <ellipse cx="1.8" cy="3.6" rx="10.4" ry="5.8" fill="rgba(0,0,0,0.34)" />
            <ellipse cx="0" cy="1.8" rx="9.8" ry="5.4" class="cc-pawn-base ${cid}" />
            <path d="M-8.8 1.2 C-8.4 -3.2 -5.8 -6.4 -4.1 -11.8 H4.1 C5.8 -6.4 8.4 -3.2 8.8 1.2 C8.8 4.4 4.8 6.4 0 6.4 C-4.8 6.4 -8.8 4.4 -8.8 1.2 Z" class="cc-pawn-body ${cid}" />
            <ellipse cx="0" cy="-11.6" rx="5.3" ry="2.1" class="cc-pawn-collar ${cid}" />
            <circle cx="0" cy="-16.5" r="5.9" class="cc-pawn-head ${cid}" />
            <!-- Specular Gloss Highlights -->
            <path d="M-5.5 -1.4 C-5.1 -4.6 -3.8 -7.4 -2.8 -10.2" fill="none" stroke="rgba(255,255,255,0.52)" stroke-width="1.6" stroke-linecap="round" />
            <ellipse cx="-2.1" cy="-18.6" rx="2.1" ry="1.35" transform="rotate(-26 -2.1 -18.6)" fill="rgba(255,255,255,0.78)" />
            <path d="M-6.2 2.4 Q-1.5 4.6 3.5 3.8" fill="none" stroke="rgba(255,255,255,0.38)" stroke-width="1.2" stroke-linecap="round" />
          </g>
          <!-- Clean Flat Disc (Minimal Mode) -->
          <circle cx="0" cy="0" r="10.2" class="cc-flat-disc ${cid} ${isSel ? 'selected' : ''}" />
        </g>
      `;
    }).join('');

    this.boardEl.innerHTML = `
      <svg class="cc-svg" viewBox="0 0 600 590" aria-label="中國跳棋星盤">
        <defs>
          <radialGradient id="cc-grad-red" cx="32%" cy="28%" r="70%">
            <stop offset="0%" stop-color="#ff9a9a"/><stop offset="42%" stop-color="#dc2626"/><stop offset="100%" stop-color="#7f1d1d"/>
          </radialGradient>
          <linearGradient id="cc-body-red" x1="8%" y1="10%" x2="94%" y2="85%">
            <stop offset="0%" stop-color="#f87171"/><stop offset="35%" stop-color="#dc2626"/><stop offset="78%" stop-color="#991b1b"/><stop offset="100%" stop-color="#b91c1c"/>
          </linearGradient>

          <radialGradient id="cc-grad-blue" cx="32%" cy="28%" r="70%">
            <stop offset="0%" stop-color="#93c5fd"/><stop offset="42%" stop-color="#2563eb"/><stop offset="100%" stop-color="#1e3a8a"/>
          </radialGradient>
          <linearGradient id="cc-body-blue" x1="8%" y1="10%" x2="94%" y2="85%">
            <stop offset="0%" stop-color="#60a5fa"/><stop offset="35%" stop-color="#2563eb"/><stop offset="78%" stop-color="#1e3a8a"/><stop offset="100%" stop-color="#1d4ed8"/>
          </linearGradient>

          <radialGradient id="cc-grad-green" cx="32%" cy="28%" r="70%">
            <stop offset="0%" stop-color="#86efac"/><stop offset="42%" stop-color="#16a34a"/><stop offset="100%" stop-color="#14532d"/>
          </radialGradient>
          <linearGradient id="cc-body-green" x1="8%" y1="10%" x2="94%" y2="85%">
            <stop offset="0%" stop-color="#4ade80"/><stop offset="35%" stop-color="#16a34a"/><stop offset="78%" stop-color="#14532d"/><stop offset="100%" stop-color="#15803d"/>
          </linearGradient>

          <radialGradient id="cc-grad-orange" cx="32%" cy="28%" r="70%">
            <stop offset="0%" stop-color="#fdba74"/><stop offset="42%" stop-color="#ea580c"/><stop offset="100%" stop-color="#7c2d12"/>
          </radialGradient>
          <linearGradient id="cc-body-orange" x1="8%" y1="10%" x2="94%" y2="85%">
            <stop offset="0%" stop-color="#fb923c"/><stop offset="35%" stop-color="#ea580c"/><stop offset="78%" stop-color="#9a3412"/><stop offset="100%" stop-color="#c2410c"/>
          </linearGradient>

          <radialGradient id="cc-grad-purple" cx="32%" cy="28%" r="70%">
            <stop offset="0%" stop-color="#d8b4fe"/><stop offset="42%" stop-color="#9333ea"/><stop offset="100%" stop-color="#4c1d95"/>
          </radialGradient>
          <linearGradient id="cc-body-purple" x1="8%" y1="10%" x2="94%" y2="85%">
            <stop offset="0%" stop-color="#c084fc"/><stop offset="35%" stop-color="#9333ea"/><stop offset="78%" stop-color="#581c87"/><stop offset="100%" stop-color="#7e22ce"/>
          </linearGradient>

          <radialGradient id="cc-grad-yellow" cx="32%" cy="28%" r="70%">
            <stop offset="0%" stop-color="#fef08a"/><stop offset="42%" stop-color="#eab308"/><stop offset="100%" stop-color="#854d0e"/>
          </radialGradient>
          <linearGradient id="cc-body-yellow" x1="8%" y1="10%" x2="94%" y2="85%">
            <stop offset="0%" stop-color="#fde047"/><stop offset="35%" stop-color="#eab308"/><stop offset="78%" stop-color="#a16207"/><stop offset="100%" stop-color="#ca8a04"/>
          </linearGradient>
        </defs>
        ${buildStarBackdrop(state, flip)}
        ${trailSvg}
        ${holesLayerSvg}
        ${piecesLayerSvg}
      </svg>
    `;

    if (state.winner !== null) {
      const w = PLAYER_STYLES[state.winner];
      this.summaryEl.textContent = `${w.emoji} ${w.name}已率先佔滿目標區獲勝！`;
    } else {
      const cur = PLAYER_STYLES[state.turn];
      this.summaryEl.textContent = `目前輪到 ${cur.emoji} ${cur.name}：將 10 顆棋子全數跳入高亮的「${cur.emoji} ${cur.short}方目標」三角區即勝（支援多段連跳）。`;
    }
  }

  destroy() {
    this.mount.innerHTML = '';
  }
}
