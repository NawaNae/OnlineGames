import { JUNQI_PIECES, isCamp, isHQ } from './JunqiModel.js';
import { getViewportMetrics, resolveBoardRotation } from '../../core/DisplayMode.js';

function buildJunqiSvg(horizontal = false) {
  // Vertical: viewBox 0 0 500 1200; cell (r,c) -> (c*100+50, r*100+50)
  // Horizontal (90deg CCW): viewBox 0 0 1200 500; cell (r,c) -> (r*100+50, (4-c)*100+50)
  const roads = [];
  const rails = [];
  const pt = (r, c) => (horizontal
    ? { x: r * 100 + 50, y: (4 - c) * 100 + 50 }
    : { x: c * 100 + 50, y: r * 100 + 50 });
  const seg = (arr, r1, c1, r2, c2) => {
    const a = pt(r1, c1);
    const b = pt(r2, c2);
    arr.push(`<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" />`);
  };

  // Row connections
  for (let r = 0; r < 12; r += 1) {
    const isRailRow = r === 1 || r === 5 || r === 6 || r === 10;
    seg(isRailRow ? rails : roads, r, 0, r, 4);
  }
  // Col connections
  for (let c = 0; c < 5; c += 1) {
    seg(roads, 0, c, 5, c);
    seg(roads, 6, c, 11, c);
    if (c === 0 || c === 4) {
      seg(rails, 1, c, 10, c);
    }
    if (c === 2) {
      seg(rails, 5, 2, 6, 2);
    }
  }
  // Diagonal camp connections
  const campCoords = [
    [2, 1], [2, 3], [3, 2], [4, 1], [4, 3],
    [7, 1], [7, 3], [8, 2], [9, 1], [9, 3],
  ];
  for (const [r, c] of campCoords) {
    for (const [dr, dc] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      seg(roads, r, c, r + dr, c + dc);
    }
  }

  const badges = [];
  for (let r = 0; r < 12; r += 1) {
    for (let c = 0; c < 5; c += 1) {
      const p = pt(r, c);
      if (isCamp(r, c)) {
        badges.push(`<circle cx="${p.x}" cy="${p.y}" r="34" fill="var(--bg-surface)" fill-opacity="0.55" stroke="var(--board-grid-line)" stroke-width="2.5" />`);
        badges.push(`<text x="${p.x}" y="${p.y + 6}" text-anchor="middle" font-size="18" fill="var(--board-grid-line)" opacity="0.72">行營</text>`);
      } else if (isHQ(r, c)) {
        badges.push(`<rect x="${p.x - 38}" y="${p.y - 26}" width="76" height="52" rx="10" fill="var(--accent-soft)" stroke="var(--board-grid-line)" stroke-width="2.5" />`);
        badges.push(`<text x="${p.x}" y="${p.y + 6}" text-anchor="middle" font-size="16" fill="var(--board-grid-line)" opacity="0.72">大本營</text>`);
      }
    }
  }

  const m1 = pt(5.5, 1);
  const m2 = pt(5.5, 3);
  const viewBox = horizontal ? '0 0 1200 500' : '0 0 500 1200';

  return `
    <svg class="jq-svg" viewBox="${viewBox}" aria-hidden="true">
      <g stroke="var(--board-grid-line)" stroke-width="2" opacity="0.7">${roads.join('')}</g>
      <g stroke="var(--board-grid-line)" stroke-width="6" stroke-dasharray="10 8" opacity="0.88">${rails.join('')}</g>
      <rect x="${m1.x - 35}" y="${m1.y - 16}" width="70" height="32" rx="6" fill="var(--board-wood-frame)" opacity="0.75" />
      <text x="${m1.x}" y="${m1.y + 6}" text-anchor="middle" font-size="17" fill="#fff">山界</text>
      <rect x="${m2.x - 35}" y="${m2.y - 16}" width="70" height="32" rx="6" fill="var(--board-wood-frame)" opacity="0.75" />
      <text x="${m2.x}" y="${m2.y + 6}" text-anchor="middle" font-size="17" fill="#fff">山界</text>
      ${badges.join('')}
    </svg>
  `;
}

const BATTLE_TEXT = {
  win: '⚔️ 進攻方勝出！',
  lose: '🛡️ 防守方守住陣地！',
  draw: '💥 雙方同歸於盡！',
  flag: '🚩 成功奪取軍旗！',
};

export class JunqiView {
  constructor(mount) {
    this.mount = mount;
    this.selected = null;
    this.lastState = null;
    this.lastCtx = null;
    this.rotateOverride = null;
    this._renderedHorizontal = null;

    this.mount.innerHTML = `
      <div class="game-controls-bar" id="jq-controls"></div>
      <div class="board-frame jq-frame" id="jq-frame">
        <div class="jq-board" id="jq-board">
          <div class="jq-svg-host" id="jq-svg-host">${buildJunqiSvg(false)}</div>
          <div class="jq-grid" id="jq-grid"></div>
        </div>
      </div>
      <div class="score-summary" id="jq-battle"></div>
    `;
    this.controlsEl = this.mount.querySelector('#jq-controls');
    this.frameEl = this.mount.querySelector('#jq-frame');
    this.boardEl = this.mount.querySelector('#jq-board');
    this.svgHostEl = this.mount.querySelector('#jq-svg-host');
    this.grid = this.mount.querySelector('#jq-grid');
    this.battleEl = this.mount.querySelector('#jq-battle');
    this._renderedHorizontal = false;

    this.grid.addEventListener('click', (ev) => this._onClick(ev));
    this.controlsEl.addEventListener('click', (ev) => this._onControlClick(ev));

    this._onLayoutChange = () => {
      if (this.lastState && this.lastCtx) this.render(this.lastState, this.lastCtx);
    };
    if (typeof window !== 'undefined') {
      window.addEventListener('tabletop:layoutchange', this._onLayoutChange);
    }
  }

  _isHorizontalBoard() {
    const isFullscreen = typeof document !== 'undefined' && document.body?.classList?.contains('is-game-fullscreen');
    const metrics = getViewportMetrics();
    return resolveBoardRotation('junqi', {
      isFullscreen,
      orientation: metrics.orientation,
      isHandheld: metrics.isHandheld,
      override: this.rotateOverride,
    });
  }

  _onControlClick(ev) {
    const btn = ev.target.closest('button[data-action]');
    if (!btn || !this.lastCtx) return;
    const { dispatch, localSide } = this.lastCtx;
    const action = btn.dataset.action;

    if (action === 'toggle-rotate') {
      const curH = this._isHorizontalBoard();
      this.rotateOverride = curH ? 'natural' : 'rotated';
      if (this.lastState && this.lastCtx) this.render(this.lastState, this.lastCtx);
      return;
    }

    if (action === 'rand') {
      const side = Number(btn.dataset.side);
      dispatch({ type: 'randomize', side, seed: Math.floor(Math.random() * 1e8) });
      this.selected = null;
    } else if (action === 'ready') {
      const side = Number(btn.dataset.side);
      dispatch({ type: 'ready', side });
      this.selected = null;
    } else if (action === 'start-both' && localSide === null) {
      if (!this.lastState.ready[0]) dispatch({ type: 'ready', side: 0 });
      if (!this.lastState.ready[1]) dispatch({ type: 'ready', side: 1 });
      this.selected = null;
    }
  }

  _onClick(ev) {
    const cell = ev.target.closest('button[data-r]');
    if (!cell || !this.lastState || !this.lastCtx) return;
    const r = Number(cell.dataset.r);
    const c = Number(cell.dataset.c);
    const { board, phase, turn, ready, winner } = this.lastState;
    const { localSide, dispatch, getLegalMoves } = this.lastCtx;
    if (winner !== null) return;

    const clicked = board[r][c];

    if (phase === 'setup') {
      const editableSide = localSide !== null ? localSide : clicked?.side;
      if (this.selected) {
        if (this.selected.r === r && this.selected.c === c) {
          this.selected = null;
          this.render(this.lastState, this.lastCtx);
          return;
        }
        const swaps = getLegalMoves(this.selected);
        if (swaps.some((m) => m.r === r && m.c === c)) {
          const from = this.selected;
          this.selected = null;
          dispatch({ type: 'swap', from, to: { r, c } });
          return;
        }
      }
      if (clicked && !clicked.hidden && clicked.side === editableSide && !ready[clicked.side]) {
        this.selected = { r, c };
      } else {
        this.selected = null;
      }
      this.render(this.lastState, this.lastCtx);
      return;
    }

    if (localSide !== null && localSide !== turn) return;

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

    if (clicked && !clicked.hidden && clicked.side === turn) {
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
    const isHorizontal = this._isHorizontalBoard();

    this.frameEl?.classList?.toggle('is-horizontal', isHorizontal);
    this.boardEl?.classList?.toggle('is-horizontal', isHorizontal);
    this.grid?.classList?.toggle('is-horizontal', isHorizontal);
    if (this.svgHostEl && this._renderedHorizontal !== isHorizontal) {
      this.svgHostEl.innerHTML = buildJunqiSvg(isHorizontal);
      this._renderedHorizontal = isHorizontal;
    }

    const rotateBtnHtml = `<button type="button" class="btn btn-sm jq-rotate-btn" data-action="toggle-rotate" title="切換棋盤橫向／直向">${isHorizontal ? '🔄 轉直盤' : '🔄 轉橫盤'}</button>`;

    if (state.phase === 'setup') {
      if (ctx.localSide === null) {
        this.controlsEl.innerHTML = `
          <button type="button" class="btn btn-sm" data-action="rand" data-side="0">紅軍隨機佈陣</button>
          <button type="button" class="btn btn-sm" data-action="rand" data-side="1">藍軍隨機佈陣</button>
          <button type="button" class="btn btn-primary btn-sm" data-action="start-both">雙方就緒・立即開戰</button>
          ${rotateBtnHtml}
        `;
      } else {
        const myReady = state.ready[ctx.localSide];
        this.controlsEl.innerHTML = myReady
          ? `<span class="tag">已送出佈陣，等待對手準備完成…</span>${rotateBtnHtml}`
          : `
            <button type="button" class="btn btn-sm" data-action="rand" data-side="${ctx.localSide}">隨機佈陣</button>
            <button type="button" class="btn btn-primary btn-sm" data-action="ready" data-side="${ctx.localSide}">佈陣完成・準備開戰</button>
            ${rotateBtnHtml}
          `;
      }
    } else {
      this.controlsEl.innerHTML = `
        <span class="muted jq-rule-hint">工兵可沿鐵路轉彎並排雷｜行營內棋子受保護｜司令陣亡將亮出軍旗</span>
        ${rotateBtnHtml}
      `;
    }

    const legalMoves = this.selected ? ctx.getLegalMoves(this.selected) : [];
    const legalSet = new Set(legalMoves.map((m) => `${m.r},${m.c}`));

    const cells = [];
    const vRows = isHorizontal ? 5 : 12;
    const vCols = isHorizontal ? 12 : 5;
    for (let vr = 0; vr < vRows; vr += 1) {
      for (let vc = 0; vc < vCols; vc += 1) {
        const baseR = isHorizontal ? vc : vr;
        const baseC = isHorizontal ? 4 - vr : vc;
        const r = flip ? 11 - baseR : baseR;
        const c = flip ? 4 - baseC : baseC;
        const p = state.board[r][c];
        const isSel = this.selected?.r === r && this.selected?.c === c;
        const isLegal = legalSet.has(`${r},${c}`);
        const isLast =
          (state.lastMove?.from?.r === r && state.lastMove?.from?.c === c) ||
          (state.lastMove?.to?.r === r && state.lastMove?.to?.c === c);

        const cls = [
          'jq-cell',
          isSel ? 'selected' : '',
          isLast ? 'last-move' : '',
          isLegal && p ? 'legal-capture' : '',
        ].filter(Boolean).join(' ');

        let inner = '';
        if (p) {
          const label = p.hidden ? '密' : (JUNQI_PIECES[p.type]?.label || p.type);
          inner = `<span class="jq-tile side-${p.side} ${p.hidden ? 'hidden' : ''}">${label}</span>`;
        } else if (isLegal) {
          inner = '<span class="legal-dot"></span>';
        }
        cells.push(`<button type="button" class="${cls}" data-r="${r}" data-c="${c}" aria-label="軍棋格 ${r},${c}">${inner}</button>`);
      }
    }
    this.grid.innerHTML = cells.join('');

    this.battleEl.textContent = state.lastBattle
      ? (BATTLE_TEXT[state.lastBattle.outcome] || '')
      : '';
  }

  destroy() {
    if (typeof window !== 'undefined') {
      window.removeEventListener('tabletop:layoutchange', this._onLayoutChange);
    }
    this.mount.innerHTML = '';
  }
}
