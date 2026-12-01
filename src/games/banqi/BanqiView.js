import { BANQI_LABELS, BANQI_RULE_DESCRIPTIONS } from './BanqiModel.js';
import { getViewportMetrics, resolveBoardRotation } from '../../core/DisplayMode.js';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export class BanqiView {
  constructor(mount, hooks = {}) {
    this.mount = mount;
    this.hooks = hooks;
    this.selected = null;
    this.lastState = null;
    this.lastCtx = null;
    this.openTipKey = null;
    this.rotateOverride = null;

    this.mount.innerHTML = `
      <div class="game-controls-bar bq-rules-bar" id="bq-rules-bar"></div>
      <div class="game-controls-bar" id="bq-status"></div>
      <div class="board-frame bq-frame" id="bq-frame">
        <div class="bq-board" id="bq-board"></div>
      </div>
      <div class="score-summary" id="bq-captured"></div>
    `;
    this.rulesBar = this.mount.querySelector('#bq-rules-bar');
    this.statusBar = this.mount.querySelector('#bq-status');
    this.frameEl = this.mount.querySelector('#bq-frame');
    this.boardEl = this.mount.querySelector('#bq-board');
    this.capturedEl = this.mount.querySelector('#bq-captured');

    this.rulesBar.addEventListener('click', (ev) => {
      const tipBtn = ev.target.closest('button[data-rule-tip]');
      if (!tipBtn) return;
      ev.stopPropagation();
      const key = tipBtn.dataset.ruleTip;
      this.openTipKey = this.openTipKey === key ? null : key;
      this.render(this.lastState, this.lastCtx);
    });

    this.statusBar.addEventListener('click', (ev) => {
      if (ev.target.closest('button[data-action="end-chain"]')) {
        this.selected = null;
        this.lastCtx?.dispatch({ type: 'endChain' });
        return;
      }
      if (ev.target.closest('button[data-action="toggle-rotate"]')) {
        const curVertical = this._isVerticalBoard();
        this.rotateOverride = curVertical ? 'natural' : 'rotated';
        if (this.lastState && this.lastCtx) this.render(this.lastState, this.lastCtx);
      }
    });

    this._onDocClick = (ev) => {
      if (this.openTipKey && !ev.target.closest('.rule-help-wrap')) {
        this.openTipKey = null;
        if (this.lastState && this.lastCtx) this.render(this.lastState, this.lastCtx);
      }
    };
    this._onLayoutChange = () => {
      if (this.lastState && this.lastCtx) this.render(this.lastState, this.lastCtx);
    };
    if (typeof document !== 'undefined') {
      document.addEventListener('click', this._onDocClick);
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('tabletop:layoutchange', this._onLayoutChange);
    }
    this.boardEl.addEventListener('click', (ev) => this._onClick(ev));
  }

  _isVerticalBoard() {
    const isFullscreen = typeof document !== 'undefined' && document.body?.classList?.contains('is-game-fullscreen');
    const metrics = getViewportMetrics();
    return resolveBoardRotation('banqi', {
      isFullscreen,
      orientation: metrics.orientation,
      isHandheld: metrics.isHandheld,
      override: this.rotateOverride,
    });
  }

  _onClick(ev) {
    const cell = ev.target.closest('button[data-r]');
    if (!cell || !this.lastState || !this.lastCtx) return;
    const r = Number(cell.dataset.r);
    const c = Number(cell.dataset.c);
    const { board, turn, sideColors, winner, chainPos } = this.lastState;
    const { localSide, dispatch, getLegalMoves } = this.lastCtx;
    if (winner !== null) return;
    if (localSide !== null && localSide !== turn) return;

    if (chainPos) {
      const legal = getLegalMoves(chainPos);
      if (legal.some((m) => m.r === r && m.c === c)) {
        dispatch({ type: 'move', from: chainPos, to: { r, c } });
      }
      return;
    }

    const clicked = board[r][c];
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

    if (clicked && !clicked.revealed) {
      this.selected = null;
      dispatch({ type: 'flip', at: { r, c } });
      return;
    }

    const myColor = sideColors[turn];
    if (clicked && clicked.revealed && myColor && clicked.color === myColor) {
      this.selected = { r, c };
    } else {
      this.selected = null;
    }
    this.render(this.lastState, this.lastCtx);
  }

  _buildRuleBadges(options) {
    const badges = [];
    if (options.enableRookCharge) {
      const desc = options.rookChargeIgnoreRank
        ? `${BANQI_RULE_DESCRIPTIONS.enableRookCharge} ${BANQI_RULE_DESCRIPTIONS.rookChargeIgnoreRank}`
        : `${BANQI_RULE_DESCRIPTIONS.enableRookCharge}（目前為限階級衝撞）`;
      badges.push({
        key: 'rook',
        label: options.rookChargeIgnoreRank ? '⚡ 車衝(破階)' : '⚡ 車衝',
        desc,
      });
    }
    if (options.enableHorseDiag) {
      const desc = options.horseDiagIgnoreRank
        ? `${BANQI_RULE_DESCRIPTIONS.enableHorseDiag} ${BANQI_RULE_DESCRIPTIONS.horseDiagIgnoreRank}`
        : BANQI_RULE_DESCRIPTIONS.enableHorseDiag;
      badges.push({
        key: 'horse',
        label: options.horseDiagIgnoreRank ? '🐴 馬斜(跨階)' : '🐴 馬斜',
        desc,
      });
    }
    if (options.enableCavalry) {
      badges.push({ key: 'cavalry', label: '🏇 騎兵', desc: BANQI_RULE_DESCRIPTIONS.enableCavalry });
    }
    if (options.enableChainCapture) {
      badges.push({ key: 'chain', label: '🔥 連吃', desc: BANQI_RULE_DESCRIPTIONS.enableChainCapture });
    }
    if (badges.length === 0) {
      badges.push({ key: 'classic', label: '♟ 普通暗棋', desc: BANQI_RULE_DESCRIPTIONS.classic });
    }
    return badges;
  }

  render(state, ctx) {
    this.lastState = state;
    this.lastCtx = ctx;

    const activeSel = state.chainPos || this.selected;
    const legalMoves = activeSel ? ctx.getLegalMoves(activeSel) : [];
    const legalMap = new Map(legalMoves.map((m) => [`${m.r},${m.c}`, m]));

    const ruleBadges = this._buildRuleBadges(state.options || {});
    this.rulesBar.innerHTML = `
      <span class="muted" style="font-weight:700;font-size:0.78rem;">本局規則（點或移入看說明）：</span>
      ${ruleBadges.map((b) => `
        <span class="rule-help-wrap ${this.openTipKey === b.key ? 'is-open' : ''}">
          <button type="button" class="bq-rule-chip" data-rule-tip="${b.key}" aria-expanded="${this.openTipKey === b.key}">
            <span>${escapeHtml(b.label)}</span>
            <span class="rule-help-dot" aria-hidden="true">?</span>
          </button>
          <span class="rule-help-popover" role="tooltip">${escapeHtml(b.desc)}</span>
        </span>
      `).join('')}
    `;

    const nameOf = (s) => (ctx.getPlayerName ? ctx.getPlayerName(s) : `座位 ${s + 1}`);
    const colorText = (c) => (c === 'red' ? '🔴 紅方' : c === 'black' ? '⚫ 黑方' : '待首翻決定');
    const canAct = state.winner === null && (ctx.localSide === null || ctx.localSide === state.turn);
    const chainBtnHtml = state.chainPos && canAct
      ? `<button type="button" class="btn btn-primary btn-sm" data-action="end-chain">✋ 結束連吃（換對手）</button>`
      : '';

    const isVertical = this._isVerticalBoard();
    this.frameEl?.classList?.toggle('is-vertical', isVertical);
    this.boardEl?.classList?.toggle('is-vertical', isVertical);

    this.statusBar.innerHTML = `
      <span class="tag">${escapeHtml(nameOf(0))}：${colorText(state.sideColors[0])}</span>
      <span class="tag">${escapeHtml(nameOf(1))}：${colorText(state.sideColors[1])}</span>
      <button type="button" class="btn btn-sm bq-rotate-btn" data-action="toggle-rotate" title="切換棋盤直向／橫向">
        ${isVertical ? '🔄 轉橫盤' : '🔄 轉直盤'}
      </button>
      ${chainBtnHtml}
    `;

    const moveKey = state.lastMove ? JSON.stringify(state.lastMove) : '';
    const isFreshMove = Boolean(moveKey) && moveKey !== this._prevMoveKey;
    this._prevMoveKey = moveKey;

    const cells = [];
    const vRows = isVertical ? 8 : 4;
    const vCols = isVertical ? 4 : 8;
    for (let vr = 0; vr < vRows; vr += 1) {
      for (let vc = 0; vc < vCols; vc += 1) {
        const r = isVertical ? 3 - vc : vr;
        const c = isVertical ? vr : vc;
        const p = state.board[r][c];
        const isSel = activeSel?.r === r && activeSel?.c === c;
        const legal = legalMap.get(`${r},${c}`);
        const isLastTo = state.lastMove?.to?.r === r && state.lastMove?.to?.c === c;
        const isLast =
          (state.lastMove?.from?.r === r && state.lastMove?.from?.c === c) || isLastTo;

        const cls = [
          'bq-cell',
          isSel ? 'selected' : '',
          isLast ? 'last-move' : '',
          legal?.combine ? 'legal-combine' : (legal && p ? 'legal-capture' : ''),
          legal?.special ? `legal-special-${legal.special}` : '',
        ].filter(Boolean).join(' ');

        let inner = '';
        if (p) {
          if (!p.revealed) {
            inner = `<span class="bq-piece hidden-tile" aria-label="未翻開棋子"></span>`;
          } else {
            const label = BANQI_LABELS[p.color][p.type];
            const cavCls = p.type === 'V' ? 'cavalry-piece' : '';
            const animCls = isFreshMove && isLastTo
              ? (state.lastMove?.type === 'flip' ? 'anim-piece-flip' : 'anim-piece-land')
              : '';
            inner = `<span class="bq-piece ${p.color} ${cavCls} ${animCls}"><span class="xq-glyph">${label}</span></span>`;
            if (legal?.combine) {
              inner += '<span class="bq-combine-badge">合體</span>';
            }
          }
        } else if (legal) {
          inner = '<span class="legal-dot"></span>';
        }
        cells.push(`<button type="button" class="${cls}" data-r="${r}" data-c="${c}" aria-label="暗棋格 ${r},${c}">${inner}</button>`);
      }
    }
    this.boardEl.innerHTML = cells.join('');

    const redCap = state.captured.red.map((t) => BANQI_LABELS.red[t]).join(' ') || '無';
    const blackCap = state.captured.black.map((t) => BANQI_LABELS.black[t]).join(' ') || '無';
    this.capturedEl.textContent = `已陣亡紅棋：${redCap} ｜ 已陣亡黑棋：${blackCap}`;
  }

  destroy() {
    if (typeof document !== 'undefined') {
      document.removeEventListener('click', this._onDocClick);
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('tabletop:layoutchange', this._onLayoutChange);
    }
    this.mount.innerHTML = '';
  }
}
