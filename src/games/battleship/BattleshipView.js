import { BATTLESHIP_FLEET, GRID_SIZE, getShipCells } from './BattleshipModel.js';

const COL_LABELS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'];

function buildShipMap(ships = []) {
  const map = new Map();
  for (const s of ships) {
    if (s.hidden) continue;
    const cells = getShipCells(s);
    cells.forEach((pt, idx) => {
      map.set(`${pt.r},${pt.c}`, {
        ship: s,
        idx,
        isHead: idx === 0,
        isTail: idx === cells.length - 1,
      });
    });
  }
  return map;
}

export class BattleshipView {
  constructor(mount) {
    this.mount = mount;
    this.lastState = null;
    this.lastCtx = null;
    this.selectedShipId = BATTLESHIP_FLEET[0].id;
    this.horizontal = true;
    this.localSetupSide = 0;
    this.mobileTab = 'attack'; // 'attack' | 'fleet'
    this.localPeekOwn = false;

    this.mount.innerHTML = `
      <div class="game-controls-bar" id="bs-controls"></div>
      <div class="bs-wrap" id="bs-wrap"></div>
      <div class="score-summary" id="bs-summary"></div>
    `;

    this.controlsEl = this.mount.querySelector('#bs-controls');
    this.wrapEl = this.mount.querySelector('#bs-wrap');
    this.summaryEl = this.mount.querySelector('#bs-summary');

    this.controlsEl.addEventListener('click', (ev) => this._onControlClick(ev));
    this.wrapEl.addEventListener('click', (ev) => this._onWrapClick(ev));
  }

  _getSetupSide() {
    if (this.lastCtx?.localSide === 0 || this.lastCtx?.localSide === 1) {
      return this.lastCtx.localSide;
    }
    return this.localSetupSide;
  }

  _onControlClick(ev) {
    const btn = ev.target.closest('button[data-bs-act]');
    if (!btn || !this.lastState || !this.lastCtx) return;
    const act = btn.dataset.bsAct;
    const { dispatch, localSide } = this.lastCtx;
    const side = this._getSetupSide();

    if (act === 'rotate') {
      this.horizontal = !this.horizontal;
      this.render(this.lastState, this.lastCtx);
    } else if (act === 'randomize') {
      dispatch({ type: 'randomize', side, seed: Math.floor(Math.random() * 1e8) });
    } else if (act === 'ready') {
      dispatch({ type: 'ready', side });
    } else if (act === 'start-both' && localSide === null) {
      if (!this.lastState.ready[0]) dispatch({ type: 'ready', side: 0 });
      if (!this.lastState.ready[1]) dispatch({ type: 'ready', side: 1 });
    } else if (act === 'switch-setup-side') {
      this.localSetupSide = Number(btn.dataset.side);
      this.render(this.lastState, this.lastCtx);
    } else if (act === 'tab-attack') {
      this.mobileTab = 'attack';
      this.render(this.lastState, this.lastCtx);
    } else if (act === 'tab-fleet') {
      this.mobileTab = 'fleet';
      this.render(this.lastState, this.lastCtx);
    } else if (act === 'toggle-peek') {
      this.localPeekOwn = !this.localPeekOwn;
      this.render(this.lastState, this.lastCtx);
    }
  }

  _onWrapClick(ev) {
    if (!this.lastState || !this.lastCtx) return;

    const shipBtn = ev.target.closest('button[data-ship-id]');
    if (shipBtn) {
      const id = shipBtn.dataset.shipId;
      if (this.selectedShipId === id) {
        this.horizontal = !this.horizontal;
      } else {
        this.selectedShipId = id;
        const side = this._getSetupSide();
        const found = this.lastState.ships[side]?.find((s) => s.id === id);
        if (found && !found.hidden) this.horizontal = Boolean(found.horizontal);
      }
      this.render(this.lastState, this.lastCtx);
      return;
    }

    const cell = ev.target.closest('button[data-grid][data-r]');
    if (!cell) return;
    const gridType = cell.dataset.grid;
    const r = Number(cell.dataset.r);
    const c = Number(cell.dataset.c);
    const { dispatch, localSide } = this.lastCtx;

    if (this.lastState.phase === 'setup' && gridType === 'setup') {
      const side = this._getSetupSide();
      if (this.lastState.ready[side]) return;
      const shipAtCell = buildShipMap(this.lastState.ships[side]).get(`${r},${c}`);
      if (shipAtCell && shipAtCell.ship.id !== this.selectedShipId) {
        this.selectedShipId = shipAtCell.ship.id;
        this.horizontal = Boolean(shipAtCell.ship.horizontal);
        this.render(this.lastState, this.lastCtx);
        return;
      }
      dispatch({
        type: 'placeShip',
        side,
        shipId: this.selectedShipId,
        r,
        c,
        horizontal: this.horizontal,
      });
      return;
    }

    if (this.lastState.phase === 'playing' && gridType === 'attack') {
      if (this.lastState.winner !== null) return;
      if (localSide === -1) return;
      const attacker = localSide !== null ? localSide : this.lastState.turn;
      if (attacker !== this.lastState.turn) return;
      this.localPeekOwn = false;
      dispatch({ type: 'fire', r, c, side: attacker });
    }
  }

  _renderGrid({ gridType, ships = [], shots = null, lastShot = null, isLastBoard = false, interactive = false, selectedShipId = null, hideShips = false }) {
    const shipMap = hideShips ? new Map() : buildShipMap(ships);
    const headerRow = `<div class="bs-coord-corner"></div>${COL_LABELS.map((ch) => `<div class="bs-coord-label">${ch}</div>`).join('')}`;
    const rowsHtml = [];

    for (let r = 0; r < GRID_SIZE; r += 1) {
      rowsHtml.push(`<div class="bs-coord-label">${r + 1}</div>`);
      for (let c = 0; c < GRID_SIZE; c += 1) {
        const key = `${r},${c}`;
        const info = shipMap.get(key);
        const shot = shots ? shots[r][c] : null;
        const isLast = isLastBoard && lastShot && lastShot.r === r && lastShot.c === c;
        const isSel = selectedShipId && info?.ship?.id === selectedShipId;

        const cls = [
          'bs-cell',
          interactive && !shot ? 'is-targetable' : '',
          info ? 'has-ship' : '',
          info?.ship?.sunk ? 'is-sunk' : '',
          info?.ship?.horizontal ? 'ship-h' : (info ? 'ship-v' : ''),
          info?.isHead ? 'ship-head' : '',
          info?.isTail ? 'ship-tail' : '',
          isSel ? 'is-selected-ship' : '',
          shot === 'hit' ? 'is-hit' : '',
          shot === 'miss' ? 'is-miss' : '',
          isLast ? 'is-last-shot' : '',
        ].filter(Boolean).join(' ');

        let marker = '';
        if (shot === 'hit') marker = '<span class="bs-peg hit" aria-hidden="true">🔥</span>';
        else if (shot === 'miss') marker = '<span class="bs-peg miss" aria-hidden="true"></span>';

        rowsHtml.push(
          `<button type="button" class="${cls}" data-grid="${gridType}" data-r="${r}" data-c="${c}" aria-label="${COL_LABELS[c]}${r + 1}">${marker}</button>`,
        );
      }
    }

    return `<div class="bs-grid">${headerRow}${rowsHtml.join('')}</div>`;
  }

  _renderFleetPills(ships = [], { selectable = false, selectedId = null } = {}) {
    return `
      <div class="bs-fleet-pills">
        ${ships.map((s) => {
          const isSel = selectable && s.id === selectedId;
          const segs = '■'.repeat(s.size);
          if (selectable) {
            return `
              <button type="button" class="bs-ship-pill ${isSel ? 'active' : ''}" data-ship-id="${s.id}">
                <span>${s.name}</span>
                <span class="bs-ship-segs">${segs}</span>
              </button>
            `;
          }
          return `
            <span class="bs-ship-pill ${s.sunk ? 'sunk' : ''}">
              <span>${s.name}</span>
              <span class="bs-ship-segs">${segs}</span>
            </span>
          `;
        }).join('')}
      </div>
    `;
  }

  render(state, ctx) {
    this.lastState = state;
    this.lastCtx = ctx;
    const isLocal = ctx.localSide === null;
    const isSpectator = ctx.localSide === -1;

    // ---------------- SETUP PHASE ----------------
    if (state.phase === 'setup') {
      if (isSpectator) {
        this.controlsEl.innerHTML = '<span class="tag">👁️ 雙方正在秘密佈艦中，開戰後將即時同步戰況…</span>';
        this.wrapEl.innerHTML = '';
        this.summaryEl.textContent = `佈艦進度：${ctx.getPlayerName(0)} ${state.ready[0] ? '✅' : '⏳'} ｜ ${ctx.getPlayerName(1)} ${state.ready[1] ? '✅' : '⏳'}`;
        return;
      }

      const side = this._getSetupSide();
      const myReady = state.ready[side];

      if (isLocal) {
        this.controlsEl.innerHTML = `
          <div class="segmented" role="group" aria-label="本地測試佈艦陣營">
            <button type="button" class="${side === 0 ? 'active' : ''}" data-bs-act="switch-setup-side" data-side="0">${ctx.getPlayerName(0)}${state.ready[0] ? ' ✓' : ''}</button>
            <button type="button" class="${side === 1 ? 'active' : ''}" data-bs-act="switch-setup-side" data-side="1">${ctx.getPlayerName(1)}${state.ready[1] ? ' ✓' : ''}</button>
          </div>
          <button type="button" class="btn btn-sm" data-bs-act="rotate" ${myReady ? 'disabled' : ''}>↻ ${this.horizontal ? '水平放置' : '垂直放置'}</button>
          <button type="button" class="btn btn-sm" data-bs-act="randomize" ${myReady ? 'disabled' : ''}>🎲 隨機佈艦</button>
          <button type="button" class="btn btn-primary btn-sm" data-bs-act="start-both">🚀 雙方就緒・立即開戰</button>
        `;
      } else if (myReady) {
        this.controlsEl.innerHTML = '<span class="tag">✅ 艦隊已部署完成，等待對手佈艦就緒…</span>';
      } else {
        this.controlsEl.innerHTML = `
          <button type="button" class="btn btn-sm" data-bs-act="rotate">↻ 方向：${this.horizontal ? '水平 →' : '垂直 ↓'}</button>
          <button type="button" class="btn btn-sm" data-bs-act="randomize">🎲 隨機佈艦</button>
          <button type="button" class="btn btn-primary btn-sm" data-bs-act="ready">✅ 佈艦完成・準備開戰</button>
        `;
      }

      this.wrapEl.innerHTML = `
        <div class="bs-setup-stage">
          ${this._renderFleetPills(state.ships[side], { selectable: !myReady, selectedId: this.selectedShipId })}
          <div class="board-frame bs-frame">
            <div class="bs-board-title">⚓ ${ctx.getPlayerName(side)} 的海域部署（點選下方船艦再點擊格子放置）</div>
            ${this._renderGrid({
              gridType: 'setup',
              ships: state.ships[side],
              interactive: !myReady,
              selectedShipId: myReady ? null : this.selectedShipId,
            })}
          </div>
        </div>
      `;
      this.summaryEl.textContent = '點擊船艦標籤可選取／再點一次可旋轉方向；或直接按「隨機佈艦」。';
      return;
    }

    // ---------------- PLAYING / ENDED PHASE ----------------
    const viewerSide = isSpectator ? 0 : (isLocal ? state.turn : ctx.localSide);
    const enemySide = 1 - viewerSide;
    const isEnded = state.winner !== null;
    const isMyTurn = !isEnded && !isSpectator && (isLocal || viewerSide === state.turn);
    const hideOwnForLocal = isLocal && !isEnded && !this.localPeekOwn;

    this.controlsEl.innerHTML = `
      <div class="segmented bs-mobile-tabs" role="group" aria-label="海域切換">
        <button type="button" class="${this.mobileTab === 'attack' ? 'active' : ''}" data-bs-act="tab-attack">🎯 敵方海域（開火）</button>
        <button type="button" class="${this.mobileTab === 'fleet' ? 'active' : ''}" data-bs-act="tab-fleet">⚓ 己方艦隊</button>
      </div>
      <span class="tag">${state.options?.extraTurnOnHit ? '🔥 命中連射' : '🔄 輪流單發'}</span>
      <span class="tag">已擊沉敵艦 ${state.sunkCounts[viewerSide]}/${state.totalShips}</span>
      ${isLocal && !isEnded ? `<button type="button" class="btn btn-sm" data-bs-act="toggle-peek">${this.localPeekOwn ? '🙈 隱藏己方艦隊' : '👁️ 檢視己方艦隊'}</button>` : ''}
    `;

    const attackBoardHtml = `
      <div class="bs-board-col ${this.mobileTab === 'attack' ? 'mobile-show' : 'mobile-hide'}">
        <div class="board-frame bs-frame bs-frame-attack">
          <div class="bs-board-title">
            <span>🎯 ${isSpectator ? `${ctx.getPlayerName(1)} 海域` : `敵方海域（${ctx.getPlayerName(enemySide)}）`}</span>
            <span class="bs-board-sub">${isMyTurn ? '點擊座標開火！' : (isEnded ? '全艦揭曉' : '等待中…')}</span>
          </div>
          ${this._renderGrid({
            gridType: 'attack',
            ships: state.ships[enemySide],
            shots: state.shots[viewerSide],
            lastShot: state.lastShot,
            isLastBoard: state.lastShot?.attacker === viewerSide,
            interactive: isMyTurn,
          })}
        </div>
        ${this._renderFleetPills(state.ships[enemySide])}
      </div>
    `;

    const fleetBoardHtml = `
      <div class="bs-board-col ${this.mobileTab === 'fleet' ? 'mobile-show' : 'mobile-hide'}">
        <div class="board-frame bs-frame bs-frame-own">
          <div class="bs-board-title">
            <span>⚓ ${isSpectator ? `${ctx.getPlayerName(0)} 海域` : `己方海域（${ctx.getPlayerName(viewerSide)}）`}</span>
            <span class="bs-board-sub">${hideOwnForLocal ? '本地防窺已隱藏' : `損失 ${state.sunkCounts[enemySide]}/${state.totalShips} 艦`}</span>
          </div>
          ${this._renderGrid({
            gridType: 'own',
            ships: state.ships[viewerSide],
            shots: state.shots[enemySide],
            lastShot: state.lastShot,
            isLastBoard: state.lastShot?.attacker === enemySide,
            interactive: false,
            hideShips: hideOwnForLocal,
          })}
        </div>
        ${this._renderFleetPills(state.ships[viewerSide])}
      </div>
    `;

    this.wrapEl.innerHTML = `<div class="bs-dual-boards">${attackBoardHtml}${fleetBoardHtml}</div>`;

    if (state.winner !== null) {
      this.summaryEl.textContent = `🏆 ${ctx.getPlayerName(state.winner)} 擊沉敵方所有艦艇，贏得海戰勝利！`;
    } else if (state.lastShot) {
      const ls = state.lastShot;
      const coord = `${COL_LABELS[ls.c]}${ls.r + 1}`;
      const shooter = ctx.getPlayerName(ls.attacker);
      if (ls.result === 'sunk') {
        this.summaryEl.textContent = `💥 ${shooter} 砲擊 ${coord} 擊沉了「${ls.shipName}」！`;
      } else if (ls.result === 'hit') {
        this.summaryEl.textContent = `🔥 ${shooter} 砲擊 ${coord} 命中敵艦！${state.options?.extraTurnOnHit ? '（獲得連射機會）' : ''}`;
      } else {
        this.summaryEl.textContent = `🌊 ${shooter} 砲擊 ${coord} 落海未命中。`;
      }
    } else {
      this.summaryEl.textContent = '全艦就定位！鎖定敵方座標點擊開火，率先擊沉 5 艘敵艦獲勝。';
    }
  }

  destroy() {
    this.mount.innerHTML = '';
  }
}
