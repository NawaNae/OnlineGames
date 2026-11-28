const STAR_POINTS_15 = [
  [3, 3], [3, 11],
  [7, 7],
  [11, 3], [11, 11],
];

function buildGomokuSvg(size) {
  const step = 100;
  const full = size * step;
  const start = step / 2;
  const end = full - step / 2;
  const lines = [];
  for (let i = 0; i < size; i += 1) {
    const pos = start + i * step;
    lines.push(`<line x1="${start}" y1="${pos}" x2="${end}" y2="${pos}" />`);
    lines.push(`<line x1="${pos}" y1="${start}" x2="${pos}" y2="${end}" />`);
  }
  const stars = (size === 15 ? STAR_POINTS_15 : []).map(
    ([r, c]) => `<circle cx="${start + c * step}" cy="${start + r * step}" r="11" fill="var(--board-grid-line)" />`,
  );

  return `
    <svg class="go-svg" viewBox="0 0 ${full} ${full}" aria-hidden="true">
      <g stroke="var(--board-grid-line)" stroke-width="3">
        ${lines.join('')}
      </g>
      ${stars.join('')}
    </svg>
  `;
}

export class GomokuView {
  constructor(mount) {
    this.mount = mount;
    this.renderedSize = null;
    this.lastState = null;
    this.lastCtx = null;

    this.mount.innerHTML = `
      <div class="game-controls-bar" id="gm-status"></div>
      <div class="board-frame">
        <div class="go-board gm-board" id="gm-board"></div>
      </div>
      <div class="score-summary" id="gm-summary"></div>
    `;
    this.statusEl = this.mount.querySelector('#gm-status');
    this.boardWrap = this.mount.querySelector('#gm-board');
    this.summaryEl = this.mount.querySelector('#gm-summary');

    this.boardWrap.addEventListener('click', (ev) => {
      const cell = ev.target.closest('button[data-r]');
      if (!cell || !this.lastState || !this.lastCtx) return;
      const r = Number(cell.dataset.r);
      const c = Number(cell.dataset.c);
      this.lastCtx.dispatch({ type: 'place', r, c });
    });
  }

  render(state, ctx) {
    this.lastState = state;
    this.lastCtx = ctx;

    const isEnded = state.winner !== null;
    const canAct = !isEnded && (ctx.localSide === null || ctx.localSide === state.turn);
    this.boardWrap.dataset.turn = state.turn === 0 ? 'black' : 'white';
    this.boardWrap.dataset.canAct = canAct ? 'true' : 'false';

    this.statusEl.innerHTML = `
      <span class="tag">15×15 標準盤</span>
      <span class="tag">已落子 ${state.moveCount} 手</span>
      <span class="tag">五子連線即獲勝</span>
    `;

    if (this.renderedSize !== state.size) {
      this.renderedSize = state.size;
      this.boardWrap.innerHTML = `
        ${buildGomokuSvg(state.size)}
        <div class="go-grid" id="gm-grid" style="grid-template-columns:repeat(${state.size},1fr);grid-template-rows:repeat(${state.size},1fr);"></div>
      `;
    }

    const moveKey = state.lastMove ? `${state.lastMove.r},${state.lastMove.c}` : '';
    const isFreshMove = Boolean(moveKey) && moveKey !== this._prevMoveKey;
    this._prevMoveKey = moveKey;

    const winSet = new Set((state.winningLine || []).map((p) => `${p.r},${p.c}`));
    const grid = this.boardWrap.querySelector('#gm-grid');
    const cells = [];
    for (let r = 0; r < state.size; r += 1) {
      for (let c = 0; c < state.size; c += 1) {
        const stone = state.board[r][c];
        const isLast = state.lastMove && state.lastMove.r === r && state.lastMove.c === c;
        const isWin = winSet.has(`${r},${c}`);
        const stoneHtml = stone !== null
          ? `<span class="go-stone ${stone === 0 ? 'black' : 'white'} ${isLast ? 'last' : ''} ${isWin ? 'win-stone' : ''} ${isFreshMove && isLast ? 'anim-stone-drop' : ''}"></span>`
          : '';
        cells.push(`<button type="button" class="go-cell ${stone !== null ? 'has-stone' : ''}" data-r="${r}" data-c="${c}" aria-label="五子棋 ${r},${c}">${stoneHtml}</button>`);
      }
    }
    grid.innerHTML = cells.join('');

    if (state.winner === 'draw') {
      this.summaryEl.textContent = '棋盤已滿，雙方和局！';
    } else if (state.winner !== null) {
      this.summaryEl.textContent = `${state.winner === 0 ? '⚫ 黑棋' : '⚪ 白棋'}率先連成五子獲勝！（已標記勝利連線）`;
    } else {
      this.summaryEl.textContent = '點擊交叉點落子，橫、豎或斜向連成五子即勝。';
    }
  }

  destroy() {
    this.mount.innerHTML = '';
  }
}
