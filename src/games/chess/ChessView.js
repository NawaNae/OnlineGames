import { CHESS_SYMBOLS } from './ChessModel.js';

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const MATERIAL_STORAGE_KEY = 'tabletop_chess_material';

// Sculpted 3D Staunton figurine SVG paths (viewBox 0 0 64 72) with turned pedestals,
// cylindrical shading, metallic gold/ivory trim, and cast shadows for Tactile mode.
// Minimalist theme strips 3D overlays cleanly via CSS (.ch-3d-fx).
function buildChessPieceParts(type, side, material) {
  const s = side === 0 ? 'w' : 'b';
  const body = `url(#ch3d-${material}-${s})`;
  const trim = `url(#ch3d-trim-${material}-${s})`;
  const shine = side === 0 ? 'rgba(255,255,255,0.68)' : 'rgba(255,244,214,0.28)';
  const shade = side === 0 ? 'rgba(84,48,16,0.22)' : 'rgba(0,0,0,0.45)';
  const stroke = 'var(--ch-piece-stroke)';

  const pedestal = `
    <ellipse class="ch-3d-fx" cx="34" cy="65.2" rx="20" ry="5" fill="rgba(0,0,0,0.38)"/>
    <ellipse cx="32" cy="62.2" rx="18.2" ry="4.6" fill="${body}" stroke="${stroke}" stroke-width="1.5"/>
    <path d="M14.5 61.5 C14.5 57.2 18.5 55.2 20 53.5 H44 C45.5 55.2 49.5 57.2 49.5 61.5 C49.5 64 41.5 65.5 32 65.5 C22.5 65.5 14.5 64 14.5 61.5 Z" fill="${body}" stroke="${stroke}" stroke-width="1.5"/>
    <ellipse class="ch-3d-fx" cx="32" cy="54.2" rx="13.5" ry="3.2" fill="${body}" stroke="${stroke}" stroke-width="1.2"/>
    <path class="ch-3d-fx" d="M18.5 60.2 Q26 62.6 34 62.2" fill="none" stroke="${shine}" stroke-width="1.6" stroke-linecap="round"/>
  `;

  switch (type) {
    case 'K':
      return `
        ${pedestal}
        <path d="M22.5 53.5 L25.5 31 H38.5 L41.5 53.5 C38 55.3 26 55.3 22.5 53.5 Z" fill="${body}" stroke="${stroke}" stroke-width="1.5"/>
        <path class="ch-3d-fx" d="M27.5 32.5 L25.8 52.5 M31.5 32.5 L31.2 53 M36.2 32.5 L37.8 52.5" stroke="${shade}" stroke-width="1.2" opacity="0.7"/>
        <ellipse cx="32" cy="30.5" rx="10.2" ry="2.8" fill="${body}" stroke="${stroke}" stroke-width="1.4"/>
        <ellipse class="ch-3d-fx" cx="32" cy="27.2" rx="7.6" ry="2.1" fill="${trim}" stroke="${stroke}" stroke-width="1"/>
        <path d="M24.2 26.2 C20.5 22.2 20 15.6 25 14.2 C27.8 13.5 29.8 15.2 32 15.2 C34.2 15.2 36.2 13.5 39 14.2 C44 15.6 43.5 22.2 39.8 26.2 Z" fill="${body}" stroke="${stroke}" stroke-width="1.5"/>
        <path class="ch-3d-fx" d="M24.2 26 C27.5 24.4 36.5 24.4 39.8 26" fill="none" stroke="${trim}" stroke-width="2.6" stroke-linecap="round"/>
        <path d="M32 14.6 V5.2 M27.5 9.2 H36.5" fill="none" stroke="${trim}" stroke-width="3.2" stroke-linecap="round"/>
        <path d="M32 14.6 V5.2 M27.5 9.2 H36.5" fill="none" stroke="${stroke}" stroke-width="0.9" stroke-linecap="round"/>
        <circle class="ch-3d-fx" cx="25" cy="18.2" r="1.2" fill="${trim}"/>
        <circle class="ch-3d-fx" cx="32" cy="17.5" r="1.3" fill="${trim}"/>
        <circle class="ch-3d-fx" cx="39" cy="18.2" r="1.2" fill="${trim}"/>
        <path class="ch-3d-fx" d="M25.8 34 L24.2 51" fill="none" stroke="${shine}" stroke-width="1.8" stroke-linecap="round"/>
      `;
    case 'Q':
      return `
        ${pedestal}
        <path d="M23 53.5 L26 30.5 H38 L41 53.5 C37.5 55.2 26.5 55.2 23 53.5 Z" fill="${body}" stroke="${stroke}" stroke-width="1.5"/>
        <path class="ch-3d-fx" d="M28 32 L26.5 52.5 M32 32 V53 M36 32 L37.5 52.5" stroke="${shade}" stroke-width="1.15" opacity="0.68"/>
        <ellipse cx="32" cy="30" rx="10" ry="2.7" fill="${body}" stroke="${stroke}" stroke-width="1.4"/>
        <ellipse class="ch-3d-fx" cx="32" cy="26.8" rx="7.2" ry="2" fill="${trim}" stroke="${stroke}" stroke-width="1"/>
        <path d="M24 26 L17.5 14.8 L25.5 20.5 L25.5 11.5 L31 19.6 L32 10.8 L33 19.6 L38.5 11.5 L38.5 20.5 L46.5 14.8 L40 26 Z" fill="${body}" stroke="${stroke}" stroke-width="1.45" stroke-linejoin="round"/>
        <circle cx="17.5" cy="14" r="2.2" fill="${trim}" stroke="${stroke}" stroke-width="1"/>
        <circle cx="25.5" cy="11" r="2.2" fill="${trim}" stroke="${stroke}" stroke-width="1"/>
        <circle cx="32" cy="8.2" r="3" fill="${trim}" stroke="${stroke}" stroke-width="1.1"/>
        <circle cx="38.5" cy="11" r="2.2" fill="${trim}" stroke="${stroke}" stroke-width="1"/>
        <circle cx="46.5" cy="14" r="2.2" fill="${trim}" stroke="${stroke}" stroke-width="1"/>
        <path class="ch-3d-fx" d="M26.2 33.5 L24.6 51" fill="none" stroke="${shine}" stroke-width="1.8" stroke-linecap="round"/>
      `;
    case 'R':
      return `
        ${pedestal}
        <path d="M22 53.5 L24.5 26 H39.5 L42 53.5 C38 55.2 26 55.2 22 53.5 Z" fill="${body}" stroke="${stroke}" stroke-width="1.5"/>
        <path class="ch-3d-fx" d="M24 35 Q32 37 40 35 M23.2 44 Q32 46 40.8 44" fill="none" stroke="${shade}" stroke-width="1.2"/>
        <path d="M20 26 L22.5 23 H41.5 L44 26 C40 28 24 28 20 26 Z" fill="${trim}" stroke="${stroke}" stroke-width="1.3"/>
        <path d="M20 23 V12.5 H25.2 V16.8 H29.5 V12.5 H34.5 V16.8 H38.8 V12.5 H44 V23 Z" fill="${body}" stroke="${stroke}" stroke-width="1.5" stroke-linejoin="round"/>
        <path class="ch-3d-fx" d="M25.8 29 L24.4 51" fill="none" stroke="${shine}" stroke-width="2" stroke-linecap="round"/>
      `;
    case 'B':
      return `
        ${pedestal}
        <path d="M23.5 53.5 L26.5 34 H37.5 L40.5 53.5 C37 55.2 27 55.2 23.5 53.5 Z" fill="${body}" stroke="${stroke}" stroke-width="1.5"/>
        <ellipse cx="32" cy="33.5" rx="9.2" ry="2.6" fill="${trim}" stroke="${stroke}" stroke-width="1.3"/>
        <path d="M25.5 31.8 C21.5 26.5 22.8 16.5 32 12 C41.2 16.5 42.5 26.5 38.5 31.8 Z" fill="${body}" stroke="${stroke}" stroke-width="1.5"/>
        <path d="M35.5 17.5 L29.2 24.5" fill="none" stroke="${trim}" stroke-width="2.4" stroke-linecap="round"/>
        <circle cx="32" cy="9.2" r="3" fill="${trim}" stroke="${stroke}" stroke-width="1.2"/>
        <path class="ch-3d-fx" d="M27.4 17.5 Q25 23 27 29.5" fill="none" stroke="${shine}" stroke-width="1.8" stroke-linecap="round"/>
      `;
    case 'N':
      return `
        ${pedestal}
        <ellipse class="ch-3d-fx" cx="32" cy="52" rx="11.2" ry="2.8" fill="${trim}" stroke="${stroke}" stroke-width="1.2"/>
        <path d="M21 51.5 C21 43 24.5 37.5 25.5 32 C22.8 33.8 19.6 35.4 16.8 34.4 C15.2 33.8 15 31.2 16.6 29.2 C18.5 26.8 21.8 22.8 23.2 18.8 C24.4 15.4 25.4 12.2 27.6 10.6 L28.4 7.5 L32 10.6 C39 11.4 45.2 17.8 46.2 29.5 C46.8 37.5 45 45.8 43.2 51.5 C38 53.6 26 53.6 21 51.5 Z" fill="${body}" stroke="${stroke}" stroke-width="1.55" stroke-linejoin="round"/>
        <!-- Sculpted golden/carved flowing mane echoing 3D equestrian figurine -->
        <path class="ch-3d-fx" d="M32.5 11.5 C39.2 12.6 44.2 19.2 44.8 29.5 C45.2 36.2 43.5 43.2 42 48.2 C39.5 43.5 39.8 35.8 39 29.8 C38.2 24.2 35.6 18.6 31.5 15.2 Z" fill="${trim}" opacity="0.88"/>
        <path class="ch-3d-fx" d="M34 15.5 C38.5 18.5 41.4 24.5 41.8 33" fill="none" stroke="${stroke}" stroke-width="1.1" opacity="0.6"/>
        <circle cx="26.5" cy="18.8" r="1.4" fill="${trim}" stroke="${stroke}" stroke-width="0.7"/>
        <path class="ch-3d-fx" d="M20.2 29.2 Q23.2 24.2 25.6 18.6" fill="none" stroke="${shine}" stroke-width="1.7" stroke-linecap="round"/>
      `;
    case 'P':
    default:
      return `
        ${pedestal}
        <path d="M22.2 53.5 C23.6 43.5 26.2 37.5 27.6 32.5 H36.4 C37.8 37.5 40.4 43.5 41.8 53.5 C38 55.2 26 55.2 22.2 53.5 Z" fill="${body}" stroke="${stroke}" stroke-width="1.5"/>
        <ellipse cx="32" cy="31.8" rx="8.8" ry="2.5" fill="${trim}" stroke="${stroke}" stroke-width="1.3"/>
        <circle cx="32" cy="22.4" r="9" fill="${body}" stroke="${stroke}" stroke-width="1.55"/>
        <ellipse class="ch-3d-fx" cx="28.6" cy="19.2" rx="3" ry="2" transform="rotate(-28 28.6 19.2)" fill="${shine}"/>
        <path class="ch-3d-fx" d="M27.4 36.5 Q25.8 43.8 25.2 50.8" fill="none" stroke="${shine}" stroke-width="1.8" stroke-linecap="round"/>
      `;
  }
}

function renderPieceSvg(type, side, material, extraClass = '') {
  return `
    <svg class="ch-piece-svg ${side === 0 ? 'white' : 'black'} ${extraClass}" viewBox="0 0 64 72" aria-hidden="true">
      ${buildChessPieceParts(type, side, material)}
    </svg>
  `;
}

function buildPieceDefsSvg() {
  return `
    <svg width="0" height="0" style="position:absolute;pointer-events:none;" aria-hidden="true">
      <defs>
        <!-- Wood 3D Cylindrical Gradients (Carved Ivory-Boxwood light / Matte Ebony dark) -->
        <linearGradient id="ch3d-wood-w" x1="8%" y1="12%" x2="94%" y2="85%">
          <stop offset="0%" stop-color="#fffdf8"/>
          <stop offset="28%" stop-color="#f8e4bc"/>
          <stop offset="68%" stop-color="#d7ab6c"/>
          <stop offset="88%" stop-color="#a87439"/>
          <stop offset="100%" stop-color="#cfa060"/>
        </linearGradient>
        <linearGradient id="ch3d-wood-b" x1="8%" y1="12%" x2="94%" y2="85%">
          <stop offset="0%" stop-color="#5d4c40"/>
          <stop offset="28%" stop-color="#2c2420"/>
          <stop offset="70%" stop-color="#14100e"/>
          <stop offset="90%" stop-color="#090706"/>
          <stop offset="100%" stop-color="#3c3129"/>
        </linearGradient>
        <linearGradient id="ch3d-trim-wood-w" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#fef3c7"/>
          <stop offset="50%" stop-color="#d99a2b"/>
          <stop offset="100%" stop-color="#925410"/>
        </linearGradient>
        <linearGradient id="ch3d-trim-wood-b" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#fef08a"/>
          <stop offset="48%" stop-color="#eab308"/>
          <stop offset="100%" stop-color="#854d0e"/>
        </linearGradient>

        <!-- Stone 3D Cylindrical Gradients (Carrara Marble light / Obsidian Slate dark) -->
        <linearGradient id="ch3d-stone-w" x1="8%" y1="12%" x2="94%" y2="85%">
          <stop offset="0%" stop-color="#ffffff"/>
          <stop offset="30%" stop-color="#eceff4"/>
          <stop offset="68%" stop-color="#c3ccd8"/>
          <stop offset="90%" stop-color="#8d99aa"/>
          <stop offset="100%" stop-color="#d2dae4"/>
        </linearGradient>
        <linearGradient id="ch3d-stone-b" x1="8%" y1="12%" x2="94%" y2="85%">
          <stop offset="0%" stop-color="#64748b"/>
          <stop offset="28%" stop-color="#2e3746"/>
          <stop offset="70%" stop-color="#151b24"/>
          <stop offset="90%" stop-color="#090c11"/>
          <stop offset="100%" stop-color="#414d60"/>
        </linearGradient>
        <linearGradient id="ch3d-trim-stone-w" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#f8fafc"/>
          <stop offset="50%" stop-color="#cbd5e1"/>
          <stop offset="100%" stop-color="#64748b"/>
        </linearGradient>
        <linearGradient id="ch3d-trim-stone-b" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#fef08a"/>
          <stop offset="50%" stop-color="#d4a017"/>
          <stop offset="100%" stop-color="#7c5609"/>
        </linearGradient>
      </defs>
    </svg>
  `;
}

function loadSavedMaterial() {
  try {
    const val = window.localStorage?.getItem(MATERIAL_STORAGE_KEY);
    return val === 'stone' ? 'stone' : 'wood';
  } catch {
    return 'wood';
  }
}

export class ChessView {
  constructor(mount) {
    this.mount = mount;
    this.selected = null;
    this.pendingPromotion = null; // { from, to, side }
    this.material = loadSavedMaterial(); // 'wood' | 'stone'
    this.lastState = null;
    this.lastCtx = null;

    this.mount.innerHTML = `
      ${buildPieceDefsSvg()}
      <div class="game-controls-bar" id="ch-controls"></div>
      <div id="ch-promo-slot"></div>
      <div class="board-frame ch-frame" id="ch-frame" data-chess-material="${this.material}">
        <div class="ch-board" id="ch-board"></div>
      </div>
    `;
    this.controlsEl = this.mount.querySelector('#ch-controls');
    this.promoSlot = this.mount.querySelector('#ch-promo-slot');
    this.frameEl = this.mount.querySelector('#ch-frame');
    this.boardEl = this.mount.querySelector('#ch-board');

    this.controlsEl.addEventListener('click', (ev) => {
      const btn = ev.target.closest('button[data-material]');
      if (!btn) return;
      this.material = btn.dataset.material === 'stone' ? 'stone' : 'wood';
      try {
        window.localStorage?.setItem(MATERIAL_STORAGE_KEY, this.material);
      } catch {
        // ignore storage restrictions
      }
      if (this.lastState && this.lastCtx) this.render(this.lastState, this.lastCtx);
    });

    this.boardEl.addEventListener('click', (ev) => this._onClick(ev));
    this.promoSlot.addEventListener('click', (ev) => {
      const btn = ev.target.closest('button[data-promo]');
      if (!btn || !this.pendingPromotion || !this.lastCtx) return;
      const { from, to } = this.pendingPromotion;
      this.pendingPromotion = null;
      this.selected = null;
      this.lastCtx.dispatch({ type: 'move', from, to, promotion: btn.dataset.promo });
    });
  }

  _onClick(ev) {
    const cell = ev.target.closest('button[data-r]');
    if (!cell || !this.lastState || !this.lastCtx) return;
    const r = Number(cell.dataset.r);
    const c = Number(cell.dataset.c);
    const { board, turn, winner } = this.lastState;
    const { localSide, dispatch, getLegalMoves } = this.lastCtx;
    if (winner !== null) return;
    if (localSide !== null && localSide !== turn) return;

    this.pendingPromotion = null;
    const clicked = board[r][c];

    if (this.selected) {
      if (this.selected.r === r && this.selected.c === c) {
        this.selected = null;
        this.render(this.lastState, this.lastCtx);
        return;
      }
      const legal = getLegalMoves(this.selected);
      if (legal.some((m) => m.r === r && m.c === c)) {
        const moving = board[this.selected.r][this.selected.c];
        const promoRow = moving.side === 0 ? 0 : 7;
        if (moving.type === 'P' && r === promoRow) {
          this.pendingPromotion = { from: this.selected, to: { r, c }, side: moving.side };
          this.render(this.lastState, this.lastCtx);
          return;
        }
        const from = this.selected;
        this.selected = null;
        dispatch({ type: 'move', from, to: { r, c } });
        return;
      }
    }

    if (clicked && clicked.side === turn) {
      this.selected = { r, c };
    } else {
      this.selected = null;
    }
    this.render(this.lastState, this.lastCtx);
  }

  render(state, ctx) {
    this.lastState = state;
    this.lastCtx = ctx;
    const flip = ctx.localSide === 1;

    this.frameEl.dataset.chessMaterial = this.material;
    this.controlsEl.innerHTML = `
      <span class="muted" style="font-weight:600;">棋盤與棋子材質：</span>
      <div class="segmented" role="group" aria-label="西洋棋材質風格">
        <button type="button" class="${this.material === 'wood' ? 'active' : ''}" data-material="wood">🪵 木頭風格</button>
        <button type="button" class="${this.material === 'stone' ? 'active' : ''}" data-material="stone">🪨 石頭風格</button>
      </div>
    `;

    if (this.pendingPromotion) {
      const s = this.pendingPromotion.side;
      this.promoSlot.innerHTML = `
        <div class="promo-bar">
          <span style="font-size:0.85rem;font-weight:700;">選擇升變棋子：</span>
          ${['Q', 'R', 'B', 'N'].map((t) => `<button type="button" class="btn btn-sm" data-promo="${t}">${CHESS_SYMBOLS[s][t]}</button>`).join('')}
        </div>
      `;
    } else {
      this.promoSlot.innerHTML = '';
    }

    const legalMoves = this.selected ? ctx.getLegalMoves(this.selected) : [];
    const legalSet = new Set(legalMoves.map((m) => `${m.r},${m.c}`));

    const moveKey = state.lastMove ? JSON.stringify(state.lastMove) : '';
    const isFreshMove = Boolean(moveKey) && moveKey !== this._prevMoveKey;
    this._prevMoveKey = moveKey;

    const cells = [];
    for (let vr = 0; vr < 8; vr += 1) {
      for (let vc = 0; vc < 8; vc += 1) {
        const r = flip ? 7 - vr : vr;
        const c = flip ? 7 - vc : vc;
        const p = state.board[r][c];
        const isLight = (r + c) % 2 === 0;
        const isSel = this.selected?.r === r && this.selected?.c === c;
        const isLegal = legalSet.has(`${r},${c}`);
        const isLastTo = state.lastMove?.to?.r === r && state.lastMove?.to?.c === c;
        const isLast =
          (state.lastMove?.from?.r === r && state.lastMove?.from?.c === c) || isLastTo;
        const isCheckKing =
          (state.status === 'check' || state.status === 'checkmate') &&
          p?.type === 'K' &&
          p?.side === state.turn;

        const cls = [
          'ch-cell',
          isLight ? 'light' : 'dark',
          isSel ? 'selected' : '',
          isLast ? 'last-move' : '',
          isCheckKing ? 'in-check' : '',
          isLegal && p ? 'legal-capture' : '',
        ].filter(Boolean).join(' ');

        const coordRank = vc === 0 ? `<span class="ch-coord rank">${8 - r}</span>` : '';
        const coordFile = vr === 7 ? `<span class="ch-coord file">${FILES[c]}</span>` : '';
        const pieceHtml = p
          ? renderPieceSvg(p.type, p.side, this.material, isFreshMove && isLastTo ? 'anim-piece-land' : '')
          : (isLegal ? '<span class="legal-dot"></span>' : '');

        cells.push(`<button type="button" class="${cls}" data-r="${r}" data-c="${c}" aria-label="${FILES[c]}${8 - r}">${coordRank}${coordFile}${pieceHtml}</button>`);
      }
    }
    this.boardEl.innerHTML = cells.join('');
  }

  destroy() {
    this.mount.innerHTML = '';
  }
}
