export class ReversiView {
  constructor(mount) {
    this.mount = mount;
    this.lastState = null;
    this.lastCtx = null;
    this._prevMoveCount = -1;

    this.mount.innerHTML = `
      <div class="game-controls-bar" id="rv-status"></div>
      <div class="board-frame rv-frame">
        <div class="rv-board" id="rv-board"></div>
      </div>
      <div class="score-summary" id="rv-summary"></div>
    `;

    this.statusEl = this.mount.querySelector('#rv-status');
    this.boardEl = this.mount.querySelector('#rv-board');
    this.summaryEl = this.mount.querySelector('#rv-summary');

    this.boardEl.addEventListener('click', (ev) => {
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

    const [blackCnt, whiteCnt] = state.counts || [0, 0];
    const isEnded = state.winner !== null;
    const canAct = !isEnded && (ctx.localSide === null || ctx.localSide === state.turn);
    const isFresh = state.moveCount !== this._prevMoveCount;
    this._prevMoveCount = state.moveCount;

    this.statusEl.innerHTML = `
      <span class="rv-score-pill ${state.turn === 0 && !isEnded ? 'active' : ''}">
        <span class="rv-mini-disc black"></span>
        <span>${ctx.getPlayerName ? ctx.getPlayerName(0) : '黑棋'}</span>
        <strong>${blackCnt}</strong>
      </span>
      <span class="rv-score-pill ${state.turn === 1 && !isEnded ? 'active' : ''}">
        <span class="rv-mini-disc white"></span>
        <span>${ctx.getPlayerName ? ctx.getPlayerName(1) : '白棋'}</span>
        <strong>${whiteCnt}</strong>
      </span>
      ${state.passedSide !== null ? `<span class="tag" style="background:var(--accent-soft);color:var(--accent);">${state.passedSide === 0 ? '黑棋' : '白棋'}無合法步，自動讓先！</span>` : ''}
    `;

    const legalMap = new Map();
    if (canAct) {
      for (const m of state.legalMoves || []) {
        legalMap.set(`${m.r},${m.c}`, m.flips);
      }
    }
    const flippedSet = new Set(
      isFresh ? (state.lastFlipped || []).map((f) => `${f.r},${f.c}`) : [],
    );

    const cells = [];
    for (let r = 0; r < 8; r += 1) {
      for (let c = 0; c < 8; c += 1) {
        const piece = state.board[r][c];
        const key = `${r},${c}`;
        const flips = legalMap.get(key) || 0;
        const isLast = state.lastMove && state.lastMove.r === r && state.lastMove.c === c;
        const isFlipped = flippedSet.has(key);

        let inner = '';
        if (piece !== null) {
          const discCls = [
            'rv-disc',
            piece === 0 ? 'black' : 'white',
            isLast ? 'is-last' : '',
            isFlipped ? 'anim-rv-flip' : '',
            isFresh && isLast ? 'anim-stone-drop' : '',
          ].filter(Boolean).join(' ');
          inner = `<span class="${discCls}"></span>`;
        } else if (flips > 0) {
          inner = `<span class="rv-hint-dot" data-flips="+${flips}"></span>`;
        }

        const cellCls = [
          'rv-cell',
          flips > 0 ? 'is-legal' : '',
          isLast ? 'is-last-cell' : '',
        ].filter(Boolean).join(' ');

        cells.push(
          `<button type="button" class="${cellCls}" data-r="${r}" data-c="${c}" aria-label="黑白棋 ${String.fromCharCode(65 + c)}${r + 1}${flips > 0 ? ` 可翻 ${flips} 子` : ''}">${inner}</button>`,
        );
      }
    }
    this.boardEl.innerHTML = cells.join('');

    if (state.winner === 'draw') {
      this.summaryEl.textContent = `棋局結束，雙方各 ${blackCnt} 子平手！`;
    } else if (state.winner !== null) {
      const winnerLabel = ctx.getPlayerName ? ctx.getPlayerName(state.winner) : (state.winner === 0 ? '黑棋' : '白棋');
      this.summaryEl.textContent = `🏆 ${winnerLabel} 以 ${Math.max(blackCnt, whiteCnt)} ： ${Math.min(blackCnt, whiteCnt)} 獲勝！`;
    } else if (state.passedSide !== null) {
      const passer = state.passedSide === 0 ? '黑棋' : '白棋';
      this.summaryEl.textContent = `${passer}無子可下，由對手繼續落子（綠點為合法落點）。`;
    } else {
      this.summaryEl.textContent = canAct
        ? `點擊綠點落子翻轉對手棋子（目前有 ${legalMap.size} 個合法落點）。`
        : '等待對手思考落子…';
    }
  }

  destroy() {
    this.mount.innerHTML = '';
  }
}
