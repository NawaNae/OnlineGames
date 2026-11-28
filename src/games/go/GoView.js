const STAR_POINTS = {
  9: [[2, 2], [2, 6], [4, 4], [6, 2], [6, 6]],
  13: [[3, 3], [3, 9], [6, 6], [9, 3], [9, 9]],
  19: [
    [3, 3], [3, 9], [3, 15],
    [9, 3], [9, 9], [9, 15],
    [15, 3], [15, 9], [15, 15],
  ],
};

function buildGobanSvg(size) {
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
  const stars = (STAR_POINTS[size] || []).map(
    ([r, c]) => `<circle cx="${start + c * step}" cy="${start + r * step}" r="${size >= 19 ? 13 : 9}" fill="var(--board-grid-line)" />`,
  );

  return `
    <svg class="go-svg" viewBox="0 0 ${full} ${full}" aria-hidden="true">
      <g stroke="var(--board-grid-line)" stroke-width="${size >= 19 ? 3.8 : 2.6}">
        ${lines.join('')}
      </g>
      ${stars.join('')}
    </svg>
  `;
}

function renderScoreCard(analysis, isFinal) {
  const leadText = analysis.black > analysis.white
    ? `黑方領先 ${analysis.diff} 子`
    : `白方領先 ${analysis.diff} 子`;
  const finalResult = analysis.black > analysis.white
    ? `🏆 黑方勝 ${analysis.diff} 子`
    : `🏆 白方勝 ${analysis.diff} 子`;

  return `
    <div class="go-score-card">
      <div class="go-score-header">
        <strong>${isFinal ? '終局數子明細' : '即時地盤試算（中國數子法）'}</strong>
        <span class="tag">${isFinal ? finalResult : leadText}</span>
      </div>
      <div class="go-score-formula">
        計分規則：<strong>總子數 = 盤面活子 + 獨佔空地（圍地）</strong>，白方加計貼目 <strong>+${analysis.komi}</strong>；同時鄰接黑白的空點為公氣，不計入任一方地盤。
      </div>
      <div class="go-score-cols">
        <div class="go-score-box black-side">
          <div class="go-score-label"><span class="go-legend-sq black"></span>黑方總計 <strong>${analysis.black}</strong> 子</div>
          <div class="go-score-detail">盤面黑子 <b>${analysis.blackStones}</b> + 黑方地盤 <b>${analysis.blackTerritory}</b></div>
        </div>
        <div class="go-score-box white-side">
          <div class="go-score-label"><span class="go-legend-sq white"></span>白方總計 <strong>${analysis.white}</strong> 子</div>
          <div class="go-score-detail">盤面白子 <b>${analysis.whiteStones}</b> + 白方地盤 <b>${analysis.whiteTerritory}</b> + 貼目 <b>${analysis.komi}</b></div>
        </div>
      </div>
      <div class="go-score-legend">
        <span><span class="go-legend-sq black"></span>黑方地盤</span>
        <span><span class="go-legend-sq white"></span>白方地盤</span>
        <span><span class="go-legend-sq neutral"></span>公氣 / 未歸屬空點：${analysis.neutral} 點</span>
      </div>
    </div>
  `;
}

export class GoView {
  constructor(mount, hooks = {}) {
    this.mount = mount;
    this.hooks = hooks;
    this.renderedSize = null;
    this.showTerritory = false;
    this.lastState = null;
    this.lastCtx = null;

    this.mount.innerHTML = `
      <div class="game-controls-bar" id="go-controls"></div>
      <div class="board-frame">
        <div class="go-board" id="go-board"></div>
      </div>
      <div class="score-summary" id="go-summary"></div>
    `;
    this.controlsEl = this.mount.querySelector('#go-controls');
    this.boardWrap = this.mount.querySelector('#go-board');
    this.summaryEl = this.mount.querySelector('#go-summary');

    this.controlsEl.addEventListener('click', (ev) => {
      const btn = ev.target.closest('button[data-act]');
      if (!btn) return;
      if (btn.dataset.act === 'pass') {
        this.lastCtx?.dispatch({ type: 'pass' });
      } else if (btn.dataset.act === 'finish') {
        this.lastCtx?.requestFinishScore?.();
      } else if (btn.dataset.act === 'toggle-territory') {
        this.showTerritory = !this.showTerritory;
        if (this.lastState && this.lastCtx) this.render(this.lastState, this.lastCtx);
      } else if (btn.dataset.act === 'size') {
        this.showTerritory = false;
        this.hooks.onResetWithOptions?.({ size: Number(btn.dataset.size) });
      }
    });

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
    const activeAnalysis = state.score || (this.showTerritory ? state.territoryPreview : null);
    const territoryMap = activeAnalysis?.territoryMap || null;

    this.boardWrap.dataset.turn = state.turn === 0 ? 'black' : 'white';
    this.boardWrap.dataset.canAct = canAct ? 'true' : 'false';

    this.controlsEl.innerHTML = `
      <div class="segmented" role="group" aria-label="棋盤路數">
        ${[19, 13, 9].map((s) => `<button type="button" class="${state.size === s ? 'active' : ''}" data-act="size" data-size="${s}">${s} 路${s === 19 ? ' (標準)' : ''}</button>`).join('')}
      </div>
      <button type="button" class="btn btn-sm" data-act="pass" ${isEnded ? 'disabled' : ''}>虛手 (Pass)</button>
      <button type="button" class="btn btn-sm ${this.showTerritory && !isEnded ? 'btn-primary' : ''}" data-act="toggle-territory" ${isEnded ? 'disabled' : ''}>${this.showTerritory ? '隱藏地盤試算' : '地盤試算'}</button>
      <button type="button" class="btn btn-sm" data-act="finish" ${isEnded ? 'disabled' : ''}>提前數子結算</button>
      <span class="tag">黑提子 ${state.captures[0]}</span>
      <span class="tag">白提子 ${state.captures[1]}</span>
    `;

    if (this.renderedSize !== state.size) {
      this.renderedSize = state.size;
      this.boardWrap.innerHTML = `
        ${buildGobanSvg(state.size)}
        <div class="go-grid" id="go-grid" style="grid-template-columns:repeat(${state.size},1fr);grid-template-rows:repeat(${state.size},1fr);"></div>
      `;
    }

    const moveKey = state.lastMove ? JSON.stringify(state.lastMove) : '';
    const isFreshMove = Boolean(moveKey) && moveKey !== this._prevMoveKey;
    this._prevMoveKey = moveKey;

    const grid = this.boardWrap.querySelector('#go-grid');
    const cells = [];
    for (let r = 0; r < state.size; r += 1) {
      for (let c = 0; c < state.size; c += 1) {
        const stone = state.board[r][c];
        const isLast = state.lastMove?.type === 'place' && state.lastMove.r === r && state.lastMove.c === c;
        let innerHtml = '';
        let extraCls = '';
        if (stone !== null) {
          extraCls = 'has-stone';
          innerHtml = `<span class="go-stone ${stone === 0 ? 'black' : 'white'} ${isLast ? 'last' : ''} ${isFreshMove && isLast ? 'anim-stone-drop' : ''}"></span>`;
        } else if (territoryMap) {
          const owner = territoryMap[r][c];
          if (owner === 0) {
            extraCls = 'terr-black';
            innerHtml = '<span class="go-territory black" title="黑方地盤"></span>';
          } else if (owner === 1) {
            extraCls = 'terr-white';
            innerHtml = '<span class="go-territory white" title="白方地盤"></span>';
          } else {
            innerHtml = '<span class="go-territory neutral" title="公氣 / 未歸屬"></span>';
          }
        }
        cells.push(`<button type="button" class="go-cell ${extraCls}" data-r="${r}" data-c="${c}" aria-label="圍棋 ${r},${c}">${innerHtml}</button>`);
      }
    }
    grid.innerHTML = cells.join('');

    if (state.score) {
      this.summaryEl.innerHTML = renderScoreCard(state.score, true);
    } else if (this.showTerritory && state.territoryPreview) {
      this.summaryEl.innerHTML = renderScoreCard(state.territoryPreview, false);
    } else if (state.consecutivePasses === 1) {
      this.summaryEl.innerHTML = `<div class="muted">對手已虛手一次，再虛手將直接終局數子（可點「地盤試算」預覽雙方圍地）。</div>`;
    } else {
      this.summaryEl.innerHTML = `<div class="muted">中國數子法：活子 + 獨佔空地，白方貼目 +${state.komi}｜點「地盤試算」可隨時標示雙方地盤歸屬</div>`;
    }
  }

  destroy() {
    this.mount.innerHTML = '';
  }
}
