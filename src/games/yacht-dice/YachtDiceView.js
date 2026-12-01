import { YACHT_CATEGORIES } from './YachtDiceModel.js';
import { renderPlayerHudStrip } from '../../ui/PlayerHud.js';

const PIP_POSITIONS = {
  1: [[50, 50]],
  2: [[28, 28], [72, 72]],
  3: [[28, 28], [50, 50], [72, 72]],
  4: [[28, 28], [72, 28], [28, 72], [72, 72]],
  5: [[28, 28], [72, 28], [50, 50], [28, 72], [72, 72]],
  6: [[28, 24], [72, 24], [28, 50], [72, 50], [28, 76], [72, 76]],
};

function renderDieSvg(val, blank = false) {
  const pips = blank
    ? '<text x="50" y="62" text-anchor="middle" font-size="38" font-weight="800" fill="currentColor" opacity="0.35">?</text>'
    : (PIP_POSITIONS[val] || []).map(([x, y]) => (
      `<circle cx="${x}" cy="${y}" r="8.8" fill="${val === 1 ? '#dc2626' : 'currentColor'}" />`
    )).join('');
  return `<svg class="yd-die-svg" viewBox="0 0 100 100" aria-hidden="true">${pips}</svg>`;
}

export class YachtDiceView {
  constructor(mount, hooks = {}) {
    this.mount = mount;
    this.hooks = hooks;
    this.lastState = null;
    this.lastCtx = null;

    // Roll animation state
    this.lastRollSeq = 0;
    this._rollingMask = null;
    this._displayDice = null;
    this._rollTimer = null;

    // Score delta pop state
    this.lastScoreSeq = 0;
    this._scoreFlash = null;
    this._scoreTimer = null;

    this.mount.innerHTML = `<div class="yd-table" id="yd-table"></div>`;
    this.tableEl = this.mount.querySelector('#yd-table');
    this.tableEl.addEventListener('click', (ev) => this._onClick(ev));
  }

  _clearRollAnim() {
    if (this._rollTimer) {
      clearTimeout(this._rollTimer);
      this._rollTimer = null;
    }
    this._rollingMask = null;
    this._displayDice = null;
  }

  _clearScoreFlash() {
    if (this._scoreTimer) {
      clearTimeout(this._scoreTimer);
      this._scoreTimer = null;
    }
    this._scoreFlash = null;
  }

  _startRollAnim(finalDice, mask) {
    this._clearRollAnim();
    const reduced = this.lastCtx?.motionMode === 'reduced';
    const totalTicks = reduced ? 2 : 6;
    const stepMs = reduced ? 120 : 75;
    let tick = 0;

    const runTick = () => {
      if (tick >= totalTicks) {
        this._clearRollAnim();
        this._renderNow();
        return;
      }
      tick += 1;
      this._rollingMask = mask;
      this._displayDice = finalDice.map((val, i) => (
        mask[i] ? (((val + tick * 2 + i) % 6) + 1) : val
      ));
      this._renderNow();
      this._rollTimer = setTimeout(runTick, stepMs);
    };

    runTick();
  }

  _triggerScoreFlash(scored) {
    this._clearScoreFlash();
    if (!scored) return;
    this._scoreFlash = scored;
    this._scoreTimer = setTimeout(() => {
      this._clearScoreFlash();
      this._renderNow();
    }, 1400);
  }

  _onClick(ev) {
    if (!this.lastState || !this.lastCtx) return;
    if (this._rollingMask) return; // Wait for dice to settle
    const state = this.lastState;
    const { localSide, dispatch } = this.lastCtx;

    if (state.winner !== null) return;
    if (localSide === -1) return;
    if (localSide !== null && localSide !== state.turn) return;

    const rollBtn = ev.target.closest('button[data-action="roll"]');
    if (rollBtn) {
      dispatch({ type: 'roll' });
      return;
    }

    const dieBtn = ev.target.closest('button[data-die-idx]');
    if (dieBtn) {
      dispatch({ type: 'toggleHold', index: Number(dieBtn.dataset.dieIdx) });
      return;
    }

    const catBtn = ev.target.closest('button[data-score-cat]');
    if (catBtn) {
      dispatch({ type: 'score', category: catBtn.dataset.scoreCat });
    }
  }

  render(state, ctx) {
    if (state.rollSeq === 0 && this.lastRollSeq > 0) {
      this._clearRollAnim();
      this.lastRollSeq = 0;
    }
    if (!state.lastScored && this.lastScoreSeq > 0) {
      this._clearScoreFlash();
      this.lastScoreSeq = 0;
    }

    this.lastState = state;
    this.lastCtx = ctx;

    if (ctx.roomPhase !== 'lobby' && state.rollSeq > this.lastRollSeq) {
      this.lastRollSeq = state.rollSeq;
      const mask = state.lastRolledMask || [true, true, true, true, true];
      this._startRollAnim(state.dice, mask);
      return;
    }

    if (ctx.roomPhase !== 'lobby' && state.lastScored && state.lastScored.seq > this.lastScoreSeq) {
      this.lastScoreSeq = state.lastScored.seq;
      this._triggerScoreFlash(state.lastScored);
    }

    this._renderNow();
  }

  _renderNow() {
    const state = this.lastState;
    const ctx = this.lastCtx;
    if (!state || !ctx) return;

    const players = ctx.players || [];
    const nameOf = (s) => ctx.getPlayerName ? ctx.getPlayerName(s) : (players[s]?.nickname || `座位 ${s + 1}`);
    const isRolling = Boolean(this._rollingMask);
    const diceToShow = this._displayDice || state.dice;
    const isSpectator = ctx.localSide === -1;
    const canAct = !isRolling && !isSpectator && state.winner === null && (ctx.localSide === null || ctx.localSide === state.turn);
    const hasRolled = state.rollsLeft < 3;
    const canHold = canAct && hasRolled && state.rollsLeft > 0;

    // Unified Player HUD with real names + top-right corner total score + floating score delta!
    const hudItems = state.totals.map((t, s) => {
      const p = players[s] || { nickname: nameOf(s), avatar: '👤', isSelf: false };
      const isTurn = state.winner === null && state.turn === s;
      const resigned = state.resignedSides.includes(s);
      const flashed = this._scoreFlash && this._scoreFlash.side === s;
      return {
        name: p.nickname,
        avatar: p.avatar,
        self: p.isSelf,
        active: isTurn,
        dimmed: resigned,
        pulse: Boolean(flashed),
        scoreText: `${t.total} 分`,
        scoreTone: t.upperBonus ? 'ok' : 'accent',
        scoreTitle: `目前總分 ${t.total} 分（上區 ${t.upperSum}/63）`,
        deltaText: flashed ? `+${this._scoreFlash.pts} (${this._scoreFlash.label})` : '',
        deltaTone: this._scoreFlash?.pts > 0 ? 'ok' : 'muted',
        statusText: resigned
          ? '已退出'
          : (isTurn ? (isRolling ? '🎲 擲骰中…' : `剩 ${state.rollsLeft} 次擲骰`) : `已填 ${t.filled}/12 格`),
      };
    });

    // Dice UI: Locked die shows crisp 🔒 lock icon & darkened pressed surface; Unlocked die shows NO text/badge!
    const diceHtml = diceToShow.map((val, idx) => {
      const isHeld = state.held[idx];
      const dieRolling = Boolean(this._rollingMask?.[idx]);
      const cls = [
        'yd-die',
        isHeld ? 'held' : '',
        !hasRolled && !isRolling ? 'unrolled' : '',
        dieRolling ? 'rolling' : '',
      ].filter(Boolean).join(' ');

      return `
        <button type="button" class="${cls}"
          data-die-idx="${idx}" ${canHold ? '' : 'disabled'}
          aria-pressed="${isHeld ? 'true' : 'false'}"
          aria-label="第 ${idx + 1} 顆骰子 ${hasRolled ? val : '未擲'}${isHeld ? '（已鎖定）' : ''}">
          ${isHeld ? '<span class="yd-lock-badge" aria-hidden="true">🔒</span>' : ''}
          ${renderDieSvg(val, !hasRolled && !isRolling)}
        </button>
      `;
    }).join('');

    const upperCats = YACHT_CATEGORIES.filter((c) => c.section === 'upper');
    const lowerCats = YACHT_CATEGORIES.filter((c) => c.section === 'lower');

    const renderRow = (cat) => {
      const cells = state.sheets.map((sheet, side) => {
        const val = sheet[cat.id];
        const isActiveCol = state.winner === null && state.turn === side;
        const justScored = this._scoreFlash && this._scoreFlash.side === side && this._scoreFlash.category === cat.id;
        if (val !== null) {
          return `<td class="yd-cell filled ${isActiveCol ? 'active-col' : ''} ${justScored ? 'just-scored' : ''}">${val}</td>`;
        }
        if (isActiveCol && canAct && hasRolled) {
          const preview = state.previews[cat.id] ?? 0;
          return `
            <td class="yd-cell active-col">
              <button type="button" class="yd-score-btn ${preview > 0 ? 'positive' : ''}" data-score-cat="${cat.id}">
                +${preview}
              </button>
            </td>
          `;
        }
        return `<td class="yd-cell empty ${isActiveCol ? 'active-col' : ''}">—</td>`;
      }).join('');

      return `
        <tr>
          <th class="yd-cat-th">
            <span class="yd-cat-name">${cat.label}</span>
            <span class="yd-cat-desc">${cat.desc}</span>
          </th>
          ${cells}
        </tr>
      `;
    };

    const headerCells = Array.from({ length: state.playerCount }, (_, s) => `
      <th class="${state.winner === null && state.turn === s ? 'active-col' : ''}">
        ${nameOf(s)}
      </th>
    `).join('');

    const upperSubRow = `
      <tr class="yd-summary-row">
        <th>上區小計 / 獎勵 (滿63 +35)</th>
        ${state.totals.map((t, s) => `
          <td class="${state.winner === null && state.turn === s ? 'active-col' : ''}">
            ${t.upperSum}/63 ${t.upperBonus ? '<strong class="yd-bonus-hit">+35</strong>' : ''}
          </td>
        `).join('')}
      </tr>
    `;

    const totalRow = `
      <tr class="yd-total-row">
        <th>總分 Total</th>
        ${state.totals.map((t, s) => `
          <td class="${state.winner === null && state.turn === s ? 'active-col' : ''}">${t.total}</td>
        `).join('')}
      </tr>
    `;

    const resolvedLog = isRolling
      ? `🎲 ${nameOf(state.turn)} 正在擲骰…`
      : String(state.lastEvent || '').replace(/玩家\s*(\d+)/g, (_, num) => nameOf(Number(num) - 1));

    this.tableEl.innerHTML = `
      ${renderPlayerHudStrip(hudItems)}
      <div class="fixed-action-dock">
        <span class="tag">回合 ${Math.min(12, state.round)} / 12</span>
        <span class="dock-status-text">${resolvedLog}</span>
      </div>

      <div class="yd-tray-frame">
        <div class="yd-dice-row">${diceHtml}</div>
        <div class="yd-roll-bar">
          <button type="button" class="btn btn-primary" data-action="roll" ${canAct && state.rollsLeft > 0 ? '' : 'disabled'}>
            🎲 ${isRolling ? '擲骰中…' : (hasRolled ? `重擲未鎖定骰子（剩 ${state.rollsLeft} 次）` : '擲骰子（剩 3 次）')}
          </button>
          <span class="muted">${canHold ? '點擊骰子可鎖定／解鎖' : (hasRolled && canAct ? '點擊下方計分表空格登記分數' : '點擊擲骰開始本回合')}</span>
        </div>
      </div>

      <div class="yd-sheet-wrap">
        <div class="yd-sheet-split">
          <table class="yd-sheet yd-sheet-upper">
            <thead>
              <tr>
                <th>上區項目</th>
                ${headerCells}
              </tr>
            </thead>
            <tbody>
              ${upperCats.map(renderRow).join('')}
              ${upperSubRow}
            </tbody>
          </table>
          <table class="yd-sheet yd-sheet-lower">
            <thead>
              <tr>
                <th>下區組合</th>
                ${headerCells}
              </tr>
            </thead>
            <tbody>
              ${lowerCats.map(renderRow).join('')}
              ${totalRow}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  destroy() {
    this._clearRollAnim();
    this._clearScoreFlash();
    this.mount.innerHTML = '';
  }
}
