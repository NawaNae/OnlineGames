import { XIANGQI_LABELS } from './XiangqiModel.js';

function buildStarMark(cx, cy, side = 'both') {
  const g = 10;
  const len = 18;
  const parts = [];
  if (side === 'both' || side === 'left') {
    parts.push(`M${cx - g - len} ${cy - g} H${cx - g} V${cy - g - len}`);
    parts.push(`M${cx - g - len} ${cy + g} H${cx - g} V${cy + g + len}`);
  }
  if (side === 'both' || side === 'right') {
    parts.push(`M${cx + g + len} ${cy - g} H${cx + g} V${cy - g - len}`);
    parts.push(`M${cx + g + len} ${cy + g} H${cx + g} V${cy + g + len}`);
  }
  return `<path d="${parts.join(' ')}" fill="none" stroke-width="2.4" />`;
}

function buildGridSvg() {
  const lines = [];
  // 9 cols (x = 50..850), 10 rows (y = 50..950) in viewBox 0 0 900 1000
  for (let r = 0; r < 10; r += 1) {
    const y = r * 100 + 50;
    lines.push(`<line x1="50" y1="${y}" x2="850" y2="${y}" />`);
  }
  for (let c = 0; c < 9; c += 1) {
    const x = c * 100 + 50;
    if (c === 0 || c === 8) {
      lines.push(`<line x1="${x}" y1="50" x2="${x}" y2="950" />`);
    } else {
      lines.push(`<line x1="${x}" y1="50" x2="${x}" y2="450" />`);
      lines.push(`<line x1="${x}" y1="550" x2="${x}" y2="950" />`);
    }
  }
  // Palace diagonals
  lines.push('<line x1="350" y1="50" x2="550" y2="250" />');
  lines.push('<line x1="550" y1="50" x2="350" y2="250" />');
  lines.push('<line x1="350" y1="750" x2="550" y2="950" />');
  lines.push('<line x1="550" y1="750" x2="350" y2="950" />');

  // Traditional cannon & soldier star crosshairs
  const marks = [
    buildStarMark(150, 250), buildStarMark(750, 250),
    buildStarMark(150, 750), buildStarMark(750, 750),
    buildStarMark(50, 350, 'right'), buildStarMark(250, 350), buildStarMark(450, 350), buildStarMark(650, 350), buildStarMark(850, 350, 'left'),
    buildStarMark(50, 650, 'right'), buildStarMark(250, 650), buildStarMark(450, 650), buildStarMark(650, 650), buildStarMark(850, 650, 'left'),
  ];

  return `
    <svg class="xq-svg" viewBox="0 0 900 1000" aria-hidden="true">
      <g stroke="var(--xq-grid-line)" stroke-width="2.6" stroke-linecap="square">
        <rect x="34" y="34" width="832" height="932" fill="none" stroke-width="5" />
        <rect x="44" y="44" width="812" height="912" fill="none" stroke-width="2.2" />
        ${lines.join('')}
        ${marks.join('')}
      </g>
      <text x="245" y="516" text-anchor="middle" font-size="48" font-weight="700" font-family="var(--font-calligraphy)" fill="var(--xq-river-text)" letter-spacing="10">楚河</text>
      <text x="655" y="516" text-anchor="middle" font-size="48" font-weight="700" font-family="var(--font-calligraphy)" fill="var(--xq-river-text)" letter-spacing="10">漢界</text>
    </svg>
  `;
}

export class XiangqiView {
  constructor(mount) {
    this.mount = mount;
    this.selected = null;
    this.lastCtx = null;
    this.lastState = null;

    this.mount.innerHTML = `
      <div class="board-frame xq-frame">
        <div class="xq-board">
          ${buildGridSvg()}
          <div class="xq-grid" id="xq-grid"></div>
        </div>
      </div>
    `;
    this.grid = this.mount.querySelector('#xq-grid');
    this.grid.addEventListener('click', (ev) => this._onClick(ev));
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

    const clickedPiece = board[r][c];
    if (this.selected) {
      if (this.selected.r === r && this.selected.c === c) {
        this.selected = null;
        this.render(this.lastState, this.lastCtx);
        return;
      }
      const legal = getLegalMoves(this.selected);
      if (legal.some((m) => m.r === r && m.c === c)) {
        const from = this.selected;
        this.selected = null;
        dispatch({ type: 'move', from, to: { r, c } });
        return;
      }
    }

    if (clickedPiece && clickedPiece.side === turn) {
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
    const legalMoves = this.selected ? ctx.getLegalMoves(this.selected) : [];
    const legalSet = new Set(legalMoves.map((m) => `${m.r},${m.c}`));

    const moveKey = state.lastMove ? JSON.stringify(state.lastMove) : '';
    const isFreshMove = Boolean(moveKey) && moveKey !== this._prevMoveKey;
    this._prevMoveKey = moveKey;

    const cells = [];
    for (let vr = 0; vr < 10; vr += 1) {
      for (let vc = 0; vc < 9; vc += 1) {
        const r = flip ? 9 - vr : vr;
        const c = flip ? 8 - vc : vc;
        const p = state.board[r][c];
        const isSel = this.selected?.r === r && this.selected?.c === c;
        const isLegal = legalSet.has(`${r},${c}`);
        const isLastTo = state.lastMove?.to?.r === r && state.lastMove?.to?.c === c;
        const isLast =
          (state.lastMove?.from?.r === r && state.lastMove?.from?.c === c) || isLastTo;

        const cls = [
          'xq-cell',
          isSel ? 'selected' : '',
          isLast ? 'last-move' : '',
          isLegal && p ? 'legal-capture' : '',
        ].filter(Boolean).join(' ');

        const label = p ? XIANGQI_LABELS[p.side][p.type] : '';
        const animCls = isFreshMove && isLastTo ? 'anim-piece-land' : '';
        cells.push(`
          <button type="button" class="${cls}" data-r="${r}" data-c="${c}" aria-label="象棋格 ${r},${c} ${label}">
            ${p ? `<span class="xq-piece ${p.side === 0 ? 'red' : 'black'} ${animCls}"><span class="xq-glyph">${label}</span></span>` : ''}
            ${isLegal && !p ? '<span class="legal-dot"></span>' : ''}
          </button>
        `);
      }
    }
    this.grid.innerHTML = cells.join('');
  }

  destroy() {
    this.mount.innerHTML = '';
  }
}
