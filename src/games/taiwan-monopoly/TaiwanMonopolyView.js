import {
  TM_ZONES,
  TM_SVG_PATHS,
  TM_HOSPITAL_DISCHARGE_FEE,
  TM_TRANSIT_FEE,
  TM_TEMPLE_FEE,
  getLivePrice,
  getUpgradeCost,
  getBuildingName,
} from './TaiwanMonopolyData.js';

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function fmtNum(n) {
  return Number(n || 0).toLocaleString('en-US');
}

function fmtPct(pct) {
  const num = Number(pct || 0);
  const sign = num > 0 ? '+' : '';
  return `${sign}${num.toFixed(1)}%`;
}

function renderDiceSvg(val) {
  const pips = {
    1: [[22, 22]],
    2: [[13, 13], [31, 31]],
    3: [[13, 13], [22, 22], [31, 31]],
    4: [[13, 13], [31, 13], [13, 31], [31, 31]],
    5: [[13, 13], [31, 13], [22, 22], [13, 31], [31, 31]],
    6: [[13, 12], [31, 12], [13, 22], [31, 22], [13, 32], [31, 32]],
  }[val] || [[22, 22]];

  return `<svg width="42" height="42" viewBox="0 0 44 44" aria-hidden="true">
    <rect x="2" y="2" width="40" height="40" rx="10" fill="#FFFFFF"/>
    ${pips.map(([cx, cy]) => `<circle cx="${cx}" cy="${cy}" r="3.6" fill="#0A84FF"/>`).join('')}
  </svg>`;
}

function getStatusBadges(player, isTurn) {
  const badges = [];
  if (player.bankrupt) return [{ text: '破產淘汰', tone: 'danger' }];
  if (isTurn) badges.push({ text: '回合中', tone: 'primary' });
  if (player.hospitalTurns > 0) badges.push({ text: `住院(${player.hospitalTurns})`, tone: 'danger' });
  if (player.skipTurns > 0) badges.push({ text: `塞車(${player.skipTurns})`, tone: 'warn' });
  if (player.buffs?.mazuShield > 0) badges.push({ text: `媽祖×${player.buffs.mazuShield}`, tone: 'bull' });
  if (player.buffs?.wealthGod > 0) badges.push({ text: `財神(${player.buffs.wealthGod})`, tone: 'bull' });
  if (player.buffs?.survivorLuck > 0) badges.push({ text: `大難不死(${player.buffs.survivorLuck})`, tone: 'bull' });
  if (player.buffs?.buyDiscount > 0) badges.push({ text: '購地9折', tone: 'bull' });
  if (player.buffs?.freeTicket > 0) badges.push({ text: '免費機票', tone: 'info' });
  if (player.buffs?.diceBonus > 0) badges.push({ text: `東泉+${player.buffs.diceBonus}`, tone: 'bull' });
  if (player.debuffs?.cursed > 0) badges.push({ text: `衰神(${player.debuffs.cursed})`, tone: 'danger' });
  if (badges.length === 0) badges.push({ text: '備戰中', tone: 'muted' });
  return badges;
}

export class TaiwanMonopolyView {
  constructor(mount, _hooks = {}) {
    this.mount = mount;
    this.lastState = null;
    this.lastCtx = null;
    this.openModalId = null; // 'stock' | 'mortgage' | 'log' | 'trade' | 'inspect' | 'transit' | null
    this.inspectedTileId = null;
    this.mobileTab = 'board'; // 'board' | 'map'
    this.showSurgePct = false;
    this.isRollingAnim = false;
    this.tradeDirection = 'buy';
    this.tradeTargetTileId = null;
    this.tradeDraftPrice = 1500;

    this._lastBroadcastSeq = 0;
    this._activeToast = null;
    this._toastTimer = null;
    this._rollTimer = null;
    this._surgeTimer = null;

    this._onClick = (ev) => this._handleClick(ev);
    this._onInput = (ev) => this._handleInput(ev);
    this._onKeyDown = (ev) => {
      if (ev.key === 'Escape' && this.openModalId) {
        this.openModalId = null;
        this._renderNow();
      }
    };

    if (this.mount && typeof this.mount.addEventListener === 'function') {
      this.mount.addEventListener('click', this._onClick);
      this.mount.addEventListener('input', this._onInput);
    }
    if (typeof document !== 'undefined') {
      document.addEventListener('keydown', this._onKeyDown);
    }
    if (typeof setInterval === 'function' && typeof window !== 'undefined') {
      this._surgeTimer = setInterval(() => {
        if (!this.lastState) return;
        const hasSurge = this.lastState.tiles.some((t) => t.surge && t.surge !== 0);
        if (!hasSurge) return;
        this.showSurgePct = !this.showSurgePct;
        this._updateSurgeLabelsOnly();
      }, 2400);
    }
  }

  _updateSurgeLabelsOnly() {
    if (!this.mount || typeof this.mount.querySelectorAll !== 'function' || !this.lastState) return;
    const priceEls = this.mount.querySelectorAll('.tm-tile[data-surge="1"] .tm-tile-price');
    for (const el of priceEls) {
      const id = Number(el.dataset.tileId);
      const t = this.lastState.tiles[id];
      if (!t) continue;
      if (this.showSurgePct) {
        el.textContent = `${t.surge > 0 ? '▲+' : '▼'}${t.surge}%`;
        el.classList.add('hot-pct');
        el.classList.remove('hot-num');
      } else {
        el.textContent = `${t.livePrice}萬`;
        el.classList.add('hot-num');
        el.classList.remove('hot-pct');
      }
    }
  }

  _getViewerSide(state, ctx) {
    if (ctx.localSide === null || ctx.localSide === undefined) return state.turn;
    return ctx.localSide; // 0..3 or -1 for spectator
  }

  _nameOf(side) {
    if (this.lastCtx?.getPlayerName) return this.lastCtx.getPlayerName(side);
    return `${side + 1} 號玩家`;
  }

  _canActLocally(state, ctx) {
    if (state.winner !== null) return false;
    if (ctx.localSide === -1) return false;
    if (ctx.localSide === null || ctx.localSide === undefined) return true;
    return ctx.localSide === state.turn;
  }

  _formatBroadcastText(text) {
    if (!text || !this.lastState) return text || '';
    let out = String(text);
    for (let i = 0; i < this.lastState.playerCount; i += 1) {
      const realName = this._nameOf(i);
      out = out.replaceAll(`${i + 1} 號玩家`, realName);
    }
    return out;
  }

  _syncBroadcastToast(state) {
    if (!state.lastBroadcast || state.broadcastSeq === this._lastBroadcastSeq) return;
    this._lastBroadcastSeq = state.broadcastSeq;
    this._activeToast = {
      ...state.lastBroadcast,
      text: this._formatBroadcastText(state.lastBroadcast.text),
    };
    if (this._toastTimer) clearTimeout(this._toastTimer);
    if (typeof setTimeout === 'function' && typeof window !== 'undefined') {
      this._toastTimer = setTimeout(() => {
        this._activeToast = null;
        const el = this.mount?.querySelector?.('.tm-broadcast-toast');
        if (el) el.classList.add('is-hidden');
      }, 3600);
    }
  }

  render(state, ctx = {}) {
    this.lastState = state;
    this.lastCtx = ctx;
    this._syncBroadcastToast(state);
    this._renderNow();
  }

  _renderNow() {
    if (!this.mount || !this.lastState) return;
    const state = this.lastState;
    const ctx = this.lastCtx || {};
    const viewerSide = this._getViewerSide(state, ctx);
    const isSpectator = viewerSide === -1;
    const mySide = isSpectator ? state.turn : viewerSide;
    const myPlayer = state.players[mySide] || state.players[0];
    const activePlayer = state.players[state.turn] || state.players[0];
    const canAct = this._canActLocally(state, ctx);

    const taiexUp = state.taiexPct >= 0;
    const taiexArrow = state.taiexPct > 0 ? '▲' : (state.taiexPct < 0 ? '▼' : '▬');

    // Broadcast Toast HTML
    const toast = this._activeToast;
    const toastPlayer = toast && Number.isInteger(toast.side) ? state.players[toast.side] : null;
    const toastHtml = toast
      ? `<div class="tm-broadcast-toast tone-${esc(toast.tone || 'info')}" role="status" aria-live="polite">
          ${toastPlayer ? `<span class="tm-toast-dot" style="background:${toastPlayer.color};">${toastPlayer.side + 1}</span>` : '<span class="tm-toast-dot is-sys">🌐</span>'}
          <span class="tm-toast-text">${esc(toast.text)}</span>
          <button type="button" class="tm-toast-close" data-tm-act="dismiss-toast" aria-label="關閉快訊">✕</button>
        </div>`
      : '';

    this.mount.innerHTML = `
      <div class="tm-shell" data-mobile-tab="${esc(this.mobileTab)}">
        <div class="tm-stock-bar" role="button" tabindex="0" data-tm-open="stock" aria-label="展開台股看盤與下單">
          <div class="tm-stock-bar-left">
            <div class="tm-taiex-label tm-num">
              <span>台股 ${fmtNum(state.taiex)}</span>
              <span class="${taiexUp ? 'tm-up' : 'tm-down'}">${taiexArrow}${fmtPct(state.taiexPct)}</span>
            </div>
            ${state.etfs.map((e, idx) => {
              const up = e.pct >= 0;
              return `<span class="tm-etf-chip ${up ? 'up' : 'down'} ${idx >= 2 ? 'hide-sm' : ''} tm-num">${esc(e.code)} ${fmtPct(e.pct)}</span>`;
            }).join('')}
            <span class="tm-expand-pill">展開看盤 ▾</span>
          </div>
          <div class="tm-round-meta tm-num">${state.maxRounds === 0 ? `第 ${state.round} 回合（無限破產戰）` : `第 ${state.round} / ${state.maxRounds} 回合`} ｜ 房價 ${state.housingMult.toFixed(2)}×</div>
        </div>

        ${toastHtml}

        <div class="tm-main-grid">
          <div class="tm-board-wrap ${this.mobileTab === 'map' ? 'show-map' : ''}">
            <div class="tm-board-grid">
              ${this._renderTilesHtml(state, activePlayer)}
              <div class="tm-board-center">
                ${this._renderMapPanelHtml(state, activePlayer)}
                ${this._renderStagePanelHtml(state, ctx, activePlayer, myPlayer, canAct)}
              </div>
            </div>
          </div>

          <aside class="tm-sidebar">
            ${this._renderSidebarHtml(state, ctx, myPlayer, isSpectator, canAct)}
          </aside>
        </div>

        <nav class="tm-mobile-nav" aria-label="行動版快速切換">
          <button type="button" class="${this.mobileTab === 'board' ? 'active' : ''}" data-tm-tab="board">棋盤與操作</button>
          <button type="button" class="${this.mobileTab === 'map' ? 'active' : ''}" data-tm-tab="map">台灣實景地圖</button>
          <button type="button" data-tm-open="stock">台股下單</button>
          <button type="button" data-tm-open="trade">玩家交易</button>
        </nav>

        ${this._renderModalHtml(state, ctx, myPlayer, isSpectator, canAct)}
      </div>
    `;
  }

  _renderTilesHtml(state, activePlayer) {
    return state.tiles.map((t) => {
      const classes = ['tm-tile', t.edge];
      if (t.type === 'corner') classes.push(`corner-${t.corner}`);
      if (t.surge > 0) classes.push('surge-hot');
      if (activePlayer.pos === t.id && !activePlayer.bankrupt) classes.push('active-tile');
      if (t.mortgaged) classes.push('is-mortgaged');

      const ownerObj = t.owner !== null && t.owner !== undefined ? state.players[t.owner] : null;
      if (ownerObj) classes.push('is-owned');
      const tileStyle = `grid-row:${t.row};grid-column:${t.col};${ownerObj ? `--tm-owner-color:${ownerObj.color};` : ''}`;

      let priceText = '';
      let priceCls = 'tm-tile-price tm-num';
      if (t.type === 'corner') {
        priceText = t.sub;
      } else if (t.surge && t.surge !== 0) {
        if (this.showSurgePct) {
          priceText = `${t.surge > 0 ? '▲+' : '▼'}${t.surge}%`;
          priceCls += ' hot-pct';
        } else {
          priceText = `${t.livePrice}萬`;
          priceCls += ' hot-num';
        }
      } else {
        priceText = `${t.livePrice}萬`;
      }

      const pipsHtml = ownerObj && t.lv > 0
        ? `<div class="tm-lv-pips">${Array.from({ length: t.lv }, () => `<span class="tm-lv-pip" style="background:${ownerObj.color};"></span>`).join('')}</div>`
        : '';

      const here = state.players.filter((p) => !p.bankrupt && p.pos === t.id);
      if (here.length > 0) classes.push('has-tokens');
      if (here.length >= 3) classes.push('many-tokens');
      const tokensHtml = here.length > 0
        ? `<div class="tm-tile-tokens">${here.map((p) => `<span class="tm-p-dot ${p.side === state.turn ? 'is-turn' : ''}" style="background:${p.color};" title="${esc(this._nameOf(p.side))}">${p.side + 1}</span>`).join('')}</div>`
        : '';

      const badgesHtml = `${t.temple ? '<span class="tm-tile-temple" title="宮廟求籤站">⛩</span>' : ''}${t.mortgaged ? '<span class="tm-tile-lock" title="抵押中">抵</span>' : ''}`;

      return `
        <button
          type="button"
          class="${classes.join(' ')}"
          style="${tileStyle}"
          data-tm-inspect="${t.id}"
          data-surge="${t.surge ? '1' : '0'}"
          aria-label="${esc(t.name)} ${esc(priceText)}"
        >
          ${ownerObj ? `<span class="tm-edge-bar" style="background:${ownerObj.color};" title="地主：${esc(this._nameOf(ownerObj.side))}"></span>` : ''}
          ${badgesHtml}
          <span class="tm-tile-name">${esc(t.name)}</span>
          <span class="${priceCls}" data-tile-id="${t.id}">${esc(priceText)}</span>
          ${pipsHtml}
          ${tokensHtml}
        </button>
      `;
    }).join('');
  }

  _renderMapPanelHtml(state, activePlayer) {
    // Layer 2: Building POI pins
    const buildingsSvg = state.tiles
      .filter((t) => t.owner !== null && t.owner !== undefined && t.xy)
      .map((t) => {
        const owner = state.players[t.owner];
        if (!owner) return '';
        const [x, y] = t.xy;
        const icon = TM_ZONES[t.zone]?.icon || '🏠';
        return `
          <g transform="translate(${x}, ${y})" filter="url(#tmPinShadow)">
            <circle cx="0" cy="0" r="9.2" fill="${owner.color}" stroke="#FFFFFF" stroke-width="1.4" opacity="${t.mortgaged ? '0.6' : '1'}"/>
            <text x="0" y="3.4" font-size="9" text-anchor="middle">${icon}</text>
            <circle cx="7.4" cy="6.2" r="4.6" fill="#0B111E" stroke="${owner.color}" stroke-width="1"/>
            <text x="7.4" y="8.8" fill="#FFF" font-size="6.5" font-weight="700" text-anchor="middle">${t.lv}</text>
          </g>
        `;
      })
      .join('');

    // Surge hotspots
    const surgeSvg = state.tiles
      .filter((t) => t.surge > 0 && t.xy)
      .map((t) => `
        <g>
          <circle cx="${t.xy[0]}" cy="${t.xy[1]}" r="7.5" fill="rgba(255,69,58,0.28)"/>
          <circle cx="${t.xy[0]}" cy="${t.xy[1]}" r="3" fill="#FF453A"/>
        </g>
      `)
      .join('');

    // Layer 3 (TOPMOST): Player tokens
    const alive = state.players.filter((p) => !p.bankrupt);
    const playersSvg = alive.map((p) => {
      const tile = state.tiles[p.pos];
      if (!tile || !tile.xy) return '';
      const sameTile = alive.filter((other) => other.pos === p.pos);
      const idxOnTile = sameTile.findIndex((other) => other.side === p.side);
      const baseOff = tile.owner !== null && tile.owner !== undefined ? [-6.5, -6.5] : [0, 0];
      const spreadX = sameTile.length > 1 ? (idxOnTile - (sameTile.length - 1) / 2) * 8 : 0;
      const x = tile.xy[0] + baseOff[0] + spreadX;
      const y = tile.xy[1] + baseOff[1];
      const isTurn = p.side === activePlayer.side;
      const r = isTurn ? 8.2 : 6.6;
      return `
        <g transform="translate(${x}, ${y})" filter="${isTurn ? 'url(#tmActiveGlow)' : 'url(#tmPinShadow)'}">
          ${isTurn ? '<circle cx="0" cy="0" r="13" fill="rgba(10,132,255,0.28)"/>' : ''}
          <circle cx="0" cy="0" r="${r}" fill="${p.color}" stroke="#FFFFFF" stroke-width="${isTurn ? 2.1 : 1.6}"/>
          <text x="0" y="3.1" fill="#FFF" font-size="${isTurn ? 8.8 : 7.4}" font-weight="700" text-anchor="middle">${p.side + 1}</text>
        </g>
      `;
    }).join('');

    return `
      <div class="tm-map-panel">
        <div class="tm-map-legend">
          <strong>環島實況路網</strong>
          <span>— 台鐵　- - 高鐵</span>
        </div>
        <button type="button" class="tm-map-back-btn" data-tm-tab="board">← 返回操作</button>
        <svg class="tm-taiwan-svg" viewBox="0 0 210 360" xmlns="http://www.w3.org/2000/svg" aria-label="台灣環島實況地圖">
          <defs>
            <linearGradient id="tmTwLand" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" style="stop-color:var(--tm-land-start);stop-opacity:0.95;"/>
              <stop offset="100%" style="stop-color:var(--tm-land-end);stop-opacity:0.98;"/>
            </linearGradient>
            <filter id="tmPinShadow" x="-40%" y="-40%" width="180%" height="180%">
              <feDropShadow dx="0" dy="1.5" stdDeviation="1.8" flood-color="#000" flood-opacity="0.38"/>
            </filter>
            <filter id="tmActiveGlow" x="-50%" y="-50%" width="200%" height="200%">
              <feDropShadow dx="0" dy="0" stdDeviation="3.8" flood-color="#0A84FF" flood-opacity="0.85"/>
            </filter>
          </defs>
          <path class="tm-svg-island" d="${TM_SVG_PATHS.island}" fill="url(#tmTwLand)" stroke-width="1.35"/>
          <path class="tm-svg-tra" d="${TM_SVG_PATHS.tra}" fill="none" stroke-width="1.25"/>
          <path class="tm-svg-thsr" d="${TM_SVG_PATHS.thsr}" fill="none" stroke-width="1.35" stroke-dasharray="3,2"/>
          <g>${buildingsSvg}${surgeSvg}</g>
          <g>${playersSvg}</g>
        </svg>
      </div>
    `;
  }

  _renderStagePanelHtml(state, ctx, activePlayer, myPlayer, canAct) {
    const tile = state.tiles[activePlayer.pos];
    const activeName = this._nameOf(activePlayer.side);
    const geTone = state.globalEvent?.tone || 'calm';
    const globalStripHtml = `<div class="tm-global-event-strip tone-${esc(geTone)}">${esc(state.globalEvent?.text || '')}</div>`;

    // Pending trade banner (visible to everyone; actionable by recipient or proposer)
    let tradeBannerHtml = '';
    if (state.pendingTrade) {
      const tr = state.pendingTrade;
      const trTile = state.tiles[tr.tileId];
      const fromName = this._nameOf(tr.fromSide);
      const toName = this._nameOf(tr.toSide);
      const verb = tr.direction === 'buy' ? '收購' : '出售';
      const canReply = ctx.localSide === null || ctx.localSide === undefined || ctx.localSide === tr.toSide;
      const canCancel = ctx.localSide === null || ctx.localSide === undefined || ctx.localSide === tr.fromSide;
      tradeBannerHtml = `
        <div class="tm-trade-banner">
          <div class="tm-trade-banner-text">
            🤝 <strong>${esc(fromName)}</strong> 提議以 <strong class="tm-num">${fmtNum(tr.price)} 萬</strong>向 <strong>${esc(toName)}</strong> ${verb}「${esc(trTile.name)} (Lv.${trTile.lv})」
          </div>
          <div class="tm-trade-banner-actions">
            ${canReply ? `<button type="button" class="tm-btn tm-btn-primary tm-btn-sm" data-tm-act="trade-accept">同意成交</button>
            <button type="button" class="tm-btn tm-btn-ghost tm-btn-sm" data-tm-act="trade-reject">婉拒</button>` : ''}
            ${!canReply && canCancel ? '<button type="button" class="tm-btn tm-btn-ghost tm-btn-sm" data-tm-act="trade-cancel">取消提案</button>' : ''}
          </div>
        </div>
      `;
    }

    const stageRightBtns = `
      <div class="tm-stage-head-btns">
        <button type="button" class="tm-log-btn tm-map-toggle-btn" data-tm-tab="map">🗺️ 地圖</button>
        <button type="button" class="tm-log-btn" data-tm-open="log">📜 紀錄</button>
      </div>
    `;

    // Game over summary inside stage
    if (state.winner !== null) {
      const winText = state.winner === 'draw'
        ? '🏁 環島商戰平手落幕！'
        : `🏆 恭喜 ${esc(this._nameOf(state.winner))} 奪得台灣股房霸主！`;
      return `
        <div class="tm-stage-panel">
          <div class="tm-stage-header">
            <div class="tm-stage-title">${winText}</div>
            ${stageRightBtns}
          </div>
          ${globalStripHtml}
          <div class="tm-local-event-box tone-bull">
            <div class="tm-event-headline">${winText}</div>
            <div class="tm-event-desc">全體持股明細已解鎖公開！可點擊右上方「📜 紀錄」回顧整局歷史事件，或使用結算畫面再來一局。</div>
          </div>
        </div>
      `;
    }

    // Spec 5.1 Correction #1: Opponent Turn Live POV (when in P2P and it's opponent's turn)
    if (!canAct) {
      const ev = state.lastLocalEvent;
      const evDesc = ev ? this._formatBroadcastText(ev.desc) : `等待 ${activeName} 擲骰前進…`;
      const evTitle = ev ? this._formatBroadcastText(ev.title) : `目前停留於「${tile.name}」`;
      return `
        <div class="tm-stage-panel is-opponent-pov">
          <div class="tm-stage-header">
            <div class="tm-stage-title">
              <span class="tm-actor-dot" style="background:${activePlayer.color};">${activePlayer.side + 1}</span>
              對手實況 · ${esc(activeName)}
            </div>
            ${stageRightBtns}
          </div>
          ${globalStripHtml}
          ${tradeBannerHtml}
          <div class="tm-local-event-box tone-${esc(ev?.tone || 'info')}">
            <div class="tm-event-meta-row">
              <span class="tm-event-badge">👀 對手行動實況</span>
              <span class="tm-event-ref">${state.phase === 'pre_roll' ? '準備擲骰' : `擲出 ${state.lastDice}${state.lastDiceBonus ? `+${state.lastDiceBonus}` : ''} 點 · ${esc(tile.name)}`}</span>
            </div>
            <div class="tm-event-headline">${esc(evTitle)}</div>
            <div class="tm-event-desc">${esc(evDesc)}</div>
          </div>
          <div class="tm-pov-footer">
            目前為 ${esc(activeName)} 的回合，你可以先查看台股行情或歷史紀錄。
          </div>
        </div>
      `;
    }

    // Active Player PRE-ROLL stage
    if (state.phase === 'pre_roll') {
      let bodyHtml = '';
      if (state.mustResolveDebt || activePlayer.cash < 0) {
        bodyHtml = `
          <div class="tm-local-event-box tone-danger">
            <div class="tm-event-headline">⚠️ 現金流負債（${fmtNum(activePlayer.cash)} 萬）</div>
            <div class="tm-event-desc">現金為負無法繼續擲骰，請先賣出台股、抵押房產或急售變現，使現金回正！</div>
          </div>
          <div class="tm-action-row">
            <button type="button" class="tm-btn tm-btn-primary" data-tm-open="stock">賣股變現</button>
            <button type="button" class="tm-btn tm-btn-amber" data-tm-open="mortgage">抵押 / 急售</button>
            <button type="button" class="tm-btn tm-btn-danger tm-btn-full" data-tm-act="declare-bankrupt">宣告破產退場</button>
          </div>
        `;
      } else if (activePlayer.hospitalTurns > 0) {
        const canAfford = activePlayer.cash >= TM_HOSPITAL_DISCHARGE_FEE;
        bodyHtml = `
          <div class="tm-local-event-box tone-danger">
            <div class="tm-event-meta-row">
              <span class="tm-event-badge">🏥 急診室休養</span>
              <span class="tm-event-ref">剩餘 ${activePlayer.hospitalTurns} 回合</span>
            </div>
            <div class="tm-event-headline">住院休養中</div>
            <div class="tm-event-desc">可付自費單人病房費 ${TM_HOSPITAL_DISCHARGE_FEE} 萬立刻出院擲骰，或選擇乖乖休養跳過本回合。</div>
          </div>
          <div class="tm-action-row">
            <button type="button" class="tm-btn tm-btn-primary" data-tm-act="hospital-discharge" ${canAfford ? '' : 'disabled'}>自費出院 · ${TM_HOSPITAL_DISCHARGE_FEE}萬</button>
            <button type="button" class="tm-btn tm-btn-ghost" data-tm-act="hospital-skip">休養跳過</button>
          </div>
        `;
      } else if (activePlayer.skipTurns > 0) {
        bodyHtml = `
          <div class="tm-local-event-box tone-warn">
            <div class="tm-event-meta-row">
              <span class="tm-event-badge">🚗 交通壅塞</span>
              <span class="tm-event-ref">剩餘 ${activePlayer.skipTurns} 回合</span>
            </div>
            <div class="tm-event-headline">受困車陣動彈不得</div>
            <div class="tm-event-desc">本回合必須暫停前進 1 次，點擊下方按鈕交棒給下一位玩家。</div>
          </div>
          <div class="tm-action-row">
            <button type="button" class="tm-btn tm-btn-amber tm-btn-full" data-tm-act="skip-turn">確認停走 · 換下一位</button>
          </div>
        `;
      } else {
        const bonusNote = activePlayer.buffs?.diceBonus > 0 ? `（東泉辣椒醬加成 +${activePlayer.buffs.diceBonus}）` : '';
        bodyHtml = `
          <div class="tm-dice-stage">
            <button type="button" class="tm-dice-btn ${this.isRollingAnim ? 'rolling' : ''}" data-tm-act="roll" aria-label="擲骰子" ${this.isRollingAnim || state.pendingTrade ? 'disabled' : ''}>
              ${renderDiceSvg(state.lastDice)}
            </button>
            <div class="tm-dice-hint">點擊骰子前進${esc(bonusNote)} · 隨時可點上方展開看盤</div>
          </div>
        `;
      }

      return `
        <div class="tm-stage-panel">
          <div class="tm-stage-header">
            <div class="tm-stage-title">
              <span class="tm-actor-dot" style="background:${activePlayer.color};">${activePlayer.side + 1}</span>
              輪到 ${esc(activeName)}（目前：${esc(tile.name)}）
            </div>
            ${stageRightBtns}
          </div>
          ${globalStripHtml}
          ${tradeBannerHtml}
          ${bodyHtml}
        </div>
      `;
    }

    // Active Player POST-ROLL stage
    const ev = state.lastLocalEvent;
    const evBadge = ev?.badge || (tile.temple ? `⛩️ ${tile.templeName}` : '在地站點');
    const evTitle = ev ? this._formatBroadcastText(ev.title) : `📍 抵達 ${tile.name}`;
    const evDesc = ev ? this._formatBroadcastText(ev.desc) : `即時市值 ${fmtNum(tile.livePrice)} 萬。`;
    const evTone = ev?.tone || 'calm';

    const actionBtns = [];
    const lockedByTrade = Boolean(state.pendingTrade);

    if (state.pendingToll) {
      const landlordName = this._nameOf(state.pendingToll.toSide);
      actionBtns.push(
        `<button type="button" class="tm-btn tm-btn-amber tm-btn-full" data-tm-act="pay-toll" ${lockedByTrade ? 'disabled' : ''}>💸 付過路費給 ${esc(landlordName)} · ${fmtNum(state.pendingToll.amount)}萬</button>`,
      );
    } else if (state.mustResolveDebt || activePlayer.cash < 0) {
      actionBtns.push(
        `<button type="button" class="tm-btn tm-btn-primary" data-tm-open="stock">賣股變現</button>`,
        `<button type="button" class="tm-btn tm-btn-amber" data-tm-open="mortgage">抵押 / 急售</button>`,
        `<button type="button" class="tm-btn tm-btn-danger tm-btn-full" data-tm-act="declare-bankrupt">宣告破產退場</button>`,
      );
    } else {
      // Station / Corner primary action
      if (tile.type === 'corner') {
        if (tile.corner === 'rest' && !state.restLotteryUsed) {
          actionBtns.push(`<button type="button" class="tm-btn tm-btn-primary" data-tm-act="rest-lottery" ${lockedByTrade ? 'disabled' : ''}>🧾 雲端發票對獎</button>`);
        } else if (tile.corner === 'transit' && !state.transitUsed) {
          const feeLabel = activePlayer.buffs?.freeTicket > 0 ? '免費票' : `${TM_TRANSIT_FEE}萬`;
          const canFly = activePlayer.buffs?.freeTicket > 0 || activePlayer.cash >= TM_TRANSIT_FEE;
          actionBtns.push(`<button type="button" class="tm-btn tm-btn-primary" data-tm-open="transit" ${!canFly || lockedByTrade ? 'disabled' : ''}>✈️ 選站直飛 (${feeLabel})</button>`);
        }
      } else if (tile.owner === null) {
        const hasDisc = activePlayer.buffs?.buyDiscount > 0;
        const cost = hasDisc ? Math.round(tile.livePrice * 0.9) : tile.livePrice;
        const canBuy = activePlayer.cash >= cost;
        actionBtns.push(
          `<button type="button" class="tm-btn tm-btn-primary" data-tm-act="buy" ${!canBuy || lockedByTrade ? 'disabled' : ''}>買地 Lv.0${hasDisc ? '(9折)' : ''} · ${fmtNum(cost)}萬</button>`,
        );
      } else if (tile.owner === activePlayer.side) {
        if (tile.mortgaged) {
          actionBtns.push(`<button type="button" class="tm-btn tm-btn-ghost" data-tm-open="mortgage">抵押中（點擊贖回）</button>`);
        } else if (tile.lv < 4) {
          const nextLv = tile.lv + 1;
          const upCost = getUpgradeCost(tile, nextLv);
          const canUp = activePlayer.cash >= upCost;
          actionBtns.push(
            `<button type="button" class="tm-btn tm-btn-primary" data-tm-act="upgrade" ${!canUp || lockedByTrade ? 'disabled' : ''}>升級 Lv.${nextLv} · ${fmtNum(upCost)}萬</button>`,
          );
        } else {
          actionBtns.push(`<button type="button" class="tm-btn tm-btn-ghost" disabled>已達頂規 Lv.4</button>`);
        }
      }

      // Temple action (all 8 temple stations including 台北車站!)
      if (tile.temple) {
        const canPray = !state.templeUsed && activePlayer.cash >= TM_TEMPLE_FEE;
        actionBtns.push(
          `<button type="button" class="tm-btn tm-btn-amber" data-tm-act="draw-temple" ${!canPray || lockedByTrade ? 'disabled' : ''}>⛩️ ${state.templeUsed ? '已求籤' : `求籤 · ${TM_TEMPLE_FEE}萬`}</button>`,
        );
      }

      // End turn / extra roll
      const endFull = actionBtns.length === 0 || actionBtns.length === 2;
      const endLabel = state.extraRollThisTurn ? '🎲 額外擲骰（繼續回合）' : '結束回合（換下一位）';
      actionBtns.push(
        `<button type="button" class="tm-btn ${actionBtns.length === 0 ? 'tm-btn-primary' : 'tm-btn-ghost'} ${endFull ? 'tm-btn-full' : ''}" data-tm-act="end-turn" ${lockedByTrade ? 'disabled' : ''}>${endLabel}</button>`,
      );
    }

    const diceNote = state.lastTurnSummary?.dice
      ? `擲出 ${state.lastTurnSummary.dice} 點`
      : '轉運抵達';

    return `
      <div class="tm-stage-panel">
        <div class="tm-stage-header">
          <div class="tm-stage-title">
            <span class="tm-actor-dot" style="background:${activePlayer.color};">${activePlayer.side + 1}</span>
            ${esc(tile.name)} · ${esc(diceNote)}
          </div>
          ${stageRightBtns}
        </div>
        ${globalStripHtml}
        ${tradeBannerHtml}
        <div class="tm-local-event-box tone-${esc(evTone)}">
          <div class="tm-event-meta-row">
            <span class="tm-event-badge">${esc(evBadge)}</span>
            <span class="tm-event-ref">${esc(tile.ref || (tile.type === 'corner' ? '特殊機能格' : ''))}</span>
          </div>
          <div class="tm-event-headline">${esc(evTitle)}</div>
          <div class="tm-event-desc">${esc(evDesc)}</div>
        </div>
        <div class="tm-action-row">
          ${actionBtns.join('')}
        </div>
      </div>
    `;
  }

  _renderSidebarHtml(state, ctx, myPlayer, isSpectator, canAct) {
    const others = state.players.filter((p) => p.side !== myPlayer.side);
    const othersHtml = others.map((p) => {
      const badges = getStatusBadges(p, p.side === state.turn);
      const topBadge = badges[0];
      return `
        <div class="tm-player-card ${p.side === state.turn ? 'is-turn' : ''} ${p.bankrupt ? 'is-bankrupt' : ''}">
          <div class="tm-p-avatar" style="background:${p.color};">${p.side + 1}</div>
          <div class="tm-p-info">
            <div class="tm-p-top">
              <span class="tm-p-name">${esc(this._nameOf(p.side))}</span>
              <span class="tm-status-tag tone-${esc(topBadge.tone)}">${esc(topBadge.text)}</span>
            </div>
            <div class="tm-p-sub tm-num">淨值 ${fmtNum(p.netWorth)}萬 · 現金 ${fmtNum(p.cash)}萬 · <span class="tm-nowrap">${p.propertyCount}房</span></div>
          </div>
        </div>
      `;
    }).join('');

    const myName = this._nameOf(myPlayer.side);
    const myProps = state.tiles.filter((t) => t.owner === myPlayer.side);
    const holdings = myPlayer.etfHoldings;
    const heldEtfs = holdings
      ? state.etfs.filter((e) => (holdings[e.code] || 0) > 0)
      : [];
    const myBadges = getStatusBadges(myPlayer, myPlayer.side === state.turn);

    const cardLabel = isSpectator
      ? `觀戰視角（目前回合：${myName} · 持股保密）`
      : (ctx.localSide === null || ctx.localSide === undefined
        ? `目前回合資產（${myName} · 同機視角）`
        : `我的資產明細（${myName} · 僅自己可見）`);

    const holdingsHtml = holdings === null
      ? '<div class="tm-muted-note">持股明細保密中（對局結束後公開）</div>'
      : (heldEtfs.length > 0
        ? heldEtfs.map((e) => {
          const up = e.pct >= 0;
          return `
            <div class="tm-mini-row tm-num">
              <span>${esc(e.code)} · ${holdings[e.code]} 張</span>
              <span class="${up ? 'tm-up' : 'tm-down'} tm-fw600">${fmtPct(e.pct)}</span>
            </div>
          `;
        }).join('')
        : '<div class="tm-muted-note">目前空手（可隨時點擊展開買賣）</div>');

    const propsHtml = myProps.length > 0
      ? myProps.map((t) => `
        <div class="tm-mini-row tm-num">
          <span>${esc(t.name)} · ${TM_ZONES[t.zone]?.icon || '🏠'} Lv.${t.lv}</span>
          <span class="${t.mortgaged ? 'tm-warn-txt' : 'tm-muted-txt'}">${t.mortgaged ? '已抵押' : `${fmtNum(t.livePrice)}萬`}</span>
        </div>
      `).join('')
      : '<div class="tm-muted-note">尚無持有房產</div>';

    return `
      <div class="tm-sidebar-block">
        <div class="tm-section-label">對手總覽（持股明細保密）</div>
        <div class="tm-others-list">${othersHtml}</div>
      </div>

      <div class="tm-sidebar-block">
        <div class="tm-section-label is-accent">${esc(cardLabel)}</div>
        <div class="tm-my-card">
          <div class="tm-my-metrics">
            <div>
              <div class="tm-metric-lbl">可用現金</div>
              <div class="tm-metric-val tm-num ${myPlayer.cash < 0 ? 'tm-danger-txt' : ''}">${fmtNum(myPlayer.cash)}萬</div>
            </div>
            <div class="tm-metric-right">
              <div class="tm-metric-lbl">總淨值（負債 ${fmtNum(myPlayer.debt)}萬）</div>
              <div class="tm-metric-val tm-num">${fmtNum(myPlayer.netWorth)}萬</div>
            </div>
          </div>
          <div class="tm-badge-strip">
            ${myBadges.map((b) => `<span class="tm-status-tag tone-${esc(b.tone)}">${esc(b.text)}</span>`).join('')}
          </div>
          <div class="tm-divider"></div>
          <div class="tm-mini-list">
            <div class="tm-mini-head">台股持股${myPlayer.stockValue !== null ? `（市值 ${fmtNum(myPlayer.stockValue)}萬）` : ''}</div>
            ${holdingsHtml}
          </div>
          <div class="tm-divider"></div>
          <div class="tm-mini-list tm-props-scroll">
            <div class="tm-mini-head">持有房產（${myProps.length} 處）</div>
            ${propsHtml}
          </div>
          <div class="tm-action-row tm-card-actions">
            <button type="button" class="tm-btn tm-btn-primary" data-tm-open="stock" ${isSpectator ? 'disabled' : ''}>展開買賣股票</button>
            <button type="button" class="tm-btn tm-btn-ghost" data-tm-open="mortgage" ${isSpectator ? 'disabled' : ''}>抵押 / 急售</button>
            <button type="button" class="tm-btn tm-btn-ghost tm-btn-full" data-tm-open="trade" ${!canAct || state.tradeUsedThisTurn || Boolean(state.pendingTrade) ? 'disabled' : ''}>${state.tradeUsedThisTurn ? '本回合已發起交易' : '向其他玩家發起交易'}</button>
          </div>
        </div>
      </div>
    `;
  }

  _renderModalHtml(state, ctx, myPlayer, isSpectator, canAct) {
    if (!this.openModalId) return '';

    let title = '';
    let subtitle = '';
    let bodyHtml = '';

    if (this.openModalId === 'stock') {
      title = '📈 台股看盤與下單';
      subtitle = `加權指數 ${fmtNum(state.taiex)} (${fmtPct(state.taiexPct)}) · 僅自己可見倉位`;
      const canTradeNow = canAct && !isSpectator && !state.pendingTrade && state.winner === null;
      const holdings = myPlayer.etfHoldings || {};
      bodyHtml = `
        <div class="tm-modal-stat-bar">
          <span>可用現金</span>
          <strong class="tm-num">${fmtNum(myPlayer.cash)} 萬</strong>
        </div>
        ${!canTradeNow ? '<div class="tm-modal-note">僅限輪到自己的回合才能買賣下單（可先閱覽行情）。</div>' : ''}
        ${state.etfs.map((e) => {
          const shares = holdings[e.code] || 0;
          const up = e.pct >= 0;
          return `
            <div class="tm-etf-row">
              <div>
                <div class="tm-etf-title">${esc(e.code)} <span class="tm-etf-mult">(${esc(e.multLabel)})</span></div>
                <div class="tm-num tm-etf-price ${up ? 'tm-up' : 'tm-down'}">${fmtNum(e.price)}萬/張 · ${fmtPct(e.pct)}</div>
                <div class="tm-etf-desc">${esc(e.desc)}</div>
              </div>
              <div class="tm-num tm-etf-shares">${shares} 張</div>
              <div class="tm-qty-ctrl">
                <button type="button" class="tm-qty-btn" data-tm-stock="${esc(e.code)}" data-tm-delta="-5" ${!canTradeNow || shares < 5 ? 'disabled' : ''}>-5</button>
                <button type="button" class="tm-qty-btn" data-tm-stock="${esc(e.code)}" data-tm-delta="-1" ${!canTradeNow || shares < 1 ? 'disabled' : ''}>-1</button>
                <button type="button" class="tm-qty-btn buy" data-tm-stock="${esc(e.code)}" data-tm-delta="1" ${!canTradeNow || myPlayer.cash < e.price ? 'disabled' : ''}>+1</button>
                <button type="button" class="tm-qty-btn buy" data-tm-stock="${esc(e.code)}" data-tm-delta="5" ${!canTradeNow || myPlayer.cash < e.price * 5 ? 'disabled' : ''}>+5</button>
              </div>
            </div>
          `;
        }).join('')}
      `;
    } else if (this.openModalId === 'mortgage') {
      title = '🏦 房產抵押與急售';
      subtitle = '抵押貸出 70%（每輪息 3%）｜急售銀行 80% 變現';
      const props = state.tiles.filter((t) => t.owner === myPlayer.side);
      const canManage = canAct && !isSpectator && !state.pendingTrade && state.winner === null;
      bodyHtml = props.length > 0
        ? props.map((t) => {
          const val = t.livePrice;
          const loan = Math.round(val * 0.7);
          const sellNet = Math.max(0, Math.round(val * 0.8) - (t.mortgaged ? t.mortgageLoan : 0));
          return `
            <div class="tm-etf-row">
              <div>
                <div class="tm-etf-title">${esc(t.name)} ${TM_ZONES[t.zone]?.icon || ''} Lv.${t.lv}</div>
                <div class="tm-num tm-etf-desc">即時市值 ${fmtNum(val)}萬 · ${t.mortgaged ? `已抵押（欠 ${fmtNum(t.mortgageLoan)}萬）` : '未抵押'}</div>
              </div>
              <div class="tm-qty-ctrl">
                ${t.mortgaged
                  ? `<button type="button" class="tm-qty-btn" data-tm-redeem="${t.id}" ${!canManage || myPlayer.cash < t.mortgageLoan ? 'disabled' : ''}>贖回 -${fmtNum(t.mortgageLoan)}萬</button>`
                  : `<button type="button" class="tm-qty-btn buy" data-tm-mortgage="${t.id}" ${!canManage ? 'disabled' : ''}>抵押 +${fmtNum(loan)}萬</button>`}
                <button type="button" class="tm-qty-btn danger" data-tm-sell="${t.id}" ${!canManage ? 'disabled' : ''}>急售 +${fmtNum(sellNet)}萬</button>
              </div>
            </div>
          `;
        }).join('')
        : '<div class="tm-modal-note">目前名下無房產。</div>';
    } else if (this.openModalId === 'log') {
      title = '📜 歷史事件與交易紀錄';
      subtitle = `共 ${state.logs.length} 筆最新實況紀錄`;
      bodyHtml = state.logs.length > 0
        ? state.logs.map((line) => `<div class="tm-log-item">${esc(this._formatBroadcastText(line))}</div>`).join('')
        : '<div class="tm-modal-note">尚無紀錄。</div>';
    } else if (this.openModalId === 'trade') {
      title = '🤝 發起玩家交易提案';
      subtitle = '每回合限提 1 次買賣車站提案，對手同意後即時過戶';
      const buyTargets = state.tiles.filter((t) => t.type !== 'corner' && t.owner !== null && t.owner !== myPlayer.side && !state.players[t.owner]?.bankrupt);
      const sellTargets = state.tiles.filter((t) => t.type !== 'corner' && t.owner === myPlayer.side);
      const opponents = state.players.filter((p) => p.side !== myPlayer.side && !p.bankrupt);

      const list = this.tradeDirection === 'buy' ? buyTargets : sellTargets;
      if (!list.some((t) => t.id === this.tradeTargetTileId)) {
        this.tradeTargetTileId = list[0]?.id ?? null;
        if (list[0]) this.tradeDraftPrice = Math.round(list[0].livePrice * 1.15);
      }
      const chosenTile = list.find((t) => t.id === this.tradeTargetTileId) || null;
      const defaultSellTo = opponents[0]?.side ?? null;

      bodyHtml = `
        <div class="tm-seg-tabs">
          <button type="button" class="${this.tradeDirection === 'buy' ? 'active' : ''}" data-tm-trade-dir="buy">收購對手車站 (${buyTargets.length})</button>
          <button type="button" class="${this.tradeDirection === 'sell' ? 'active' : ''}" data-tm-trade-dir="sell">出售己方車站 (${sellTargets.length})</button>
        </div>
        ${list.length === 0
          ? `<div class="tm-modal-note">${this.tradeDirection === 'buy' ? '目前對手名下皆無可收購的車站。' : '你目前名下無可出售的車站。'}</div>`
          : `
            <div class="tm-trade-pick-list">
              ${list.map((t) => `
                <button type="button" class="tm-trade-pick-item ${t.id === chosenTile?.id ? 'active' : ''}" data-tm-trade-tile="${t.id}">
                  <span><strong>${esc(t.name)}</strong> (Lv.${t.lv}) · ${esc(this._nameOf(t.owner))}</span>
                  <span class="tm-num">市值 ${fmtNum(t.livePrice)}萬</span>
                </button>
              `).join('')}
            </div>
            ${chosenTile ? `
              <div class="tm-trade-offer-box">
                <label class="tm-trade-label">
                  開價金額（萬）
                  <input type="number" class="tm-trade-input tm-num" id="tm-trade-price-input" min="100" max="20000" step="50" value="${this.tradeDraftPrice}" />
                </label>
                <div class="tm-preset-row">
                  ${[0.85, 1.0, 1.15, 1.3].map((r) => {
                    const p = Math.max(100, Math.round((chosenTile.livePrice * r) / 10) * 10);
                    return `<button type="button" class="tm-qty-btn" data-tm-trade-preset="${p}">${Math.round(r * 100)}% (${p}萬)</button>`;
                  }).join('')}
                </div>
                ${this.tradeDirection === 'sell' && opponents.length > 0 ? `
                  <div class="tm-trade-to-row">
                    ${opponents.map((op) => `
                      <button type="button" class="tm-btn tm-btn-primary tm-btn-sm" data-tm-submit-trade="${op.side}">
                        開價賣給 ${esc(this._nameOf(op.side))}（${fmtNum(this.tradeDraftPrice)}萬）
                      </button>
                    `).join('')}
                  </div>
                ` : `
                  <button type="button" class="tm-btn tm-btn-primary tm-btn-full" data-tm-submit-trade="${chosenTile.owner}" ${myPlayer.cash < this.tradeDraftPrice ? 'disabled' : ''}>
                    向 ${esc(this._nameOf(chosenTile.owner))} 送出收購提案（${fmtNum(this.tradeDraftPrice)}萬）
                  </button>
                `}
              </div>
            ` : ''}
          `}
        ${defaultSellTo === null && this.tradeDirection === 'sell' ? '<div class="tm-modal-note">無可交易對象。</div>' : ''}
      `;
    } else if (this.openModalId === 'inspect' && this.inspectedTileId !== null) {
      const t = state.tiles[this.inspectedTileId];
      if (t) {
        title = `${t.temple ? '⛩️ ' : ''}${t.name}`;
        if (t.type === 'corner') {
          subtitle = `特殊機能轉角格 · ${t.sub}`;
          bodyHtml = `<div class="tm-log-item">${t.corner === 'start' ? '經過或停留領取政府普發現金 +300 萬，同步可於龍山寺求籤！' : (t.corner === 'hosp' ? '意外住院休養處，隨時可付 150 萬自費單人病房提早出院。' : (t.corner === 'rest' ? '清水休息站：免事喘口氣，免費進行「雲端發票對獎」。' : '高鐵／國內線轉運樞紐：付 150 萬（或用免費機票）任意飛往地圖上任一車站。'))}</div>`;
        } else {
          const z = TM_ZONES[t.zone];
          const ownerText = t.owner !== null ? `${this._nameOf(t.owner)}（Lv.${t.lv} ${getBuildingName(t.zone, t.lv)}）` : '空地（尚無地主）';
          const riskMap = { flood: '🌊淹水區', quake: '🌋地震區', typhoon: '🌀強風區' };
          const riskText = t.risks.length > 0 ? t.risks.map((r) => riskMap[r] || r).join('、') : '地質平穩';
          subtitle = `${z.tier} ${z.label} · 實登參考 ${t.ref}`;
          bodyHtml = `
            <div class="tm-inspect-grid tm-num">
              <div class="tm-inspect-kv"><span>即時房價</span><strong>${fmtNum(t.livePrice)} 萬</strong></div>
              <div class="tm-inspect-kv"><span>基準地價</span><strong>${fmtNum(t.price)} 萬</strong></div>
              <div class="tm-inspect-kv"><span>目前持有</span><strong>${esc(ownerText)}</strong></div>
              <div class="tm-inspect-kv"><span>天災地形</span><strong>${esc(riskText)}</strong></div>
              ${t.temple ? `<div class="tm-inspect-kv"><span>在地宮廟</span><strong>⛩️ ${esc(t.templeName)}</strong></div>` : ''}
              ${t.surge ? `<div class="tm-inspect-kv"><span>題材漲幅</span><strong class="tm-up">+${t.surge}%</strong></div>` : ''}
            </div>
            <div class="tm-inspect-table">
              <div class="tm-mini-head" style="margin-bottom:6px;">建築升級造價與過路費收益率（${z.tier}）</div>
              ${[0, 1, 2, 3, 4].map((lv) => {
                const upCost = lv === 0 ? t.livePrice : getUpgradeCost(t, lv);
                const toll = Math.round(t.livePrice * z.tollRates[lv]);
                return `
                  <div class="tm-mini-row tm-num ${t.owner !== null && t.lv === lv ? 'is-current-lv' : ''}">
                    <span>Lv.${lv} ${esc(z.levelNames[lv])}</span>
                    <span>${lv === 0 ? '買地' : `造價 ${fmtNum(upCost)}萬`} ｜ 過路費 ${fmtNum(toll)}萬 (${Math.round(z.tollRates[lv] * 100)}%)</span>
                  </div>
                `;
              }).join('')}
            </div>
          `;
        }
      }
    } else if (this.openModalId === 'transit') {
      title = '✈️ 高鐵／國內線航點選擇';
      subtitle = myPlayer.buffs?.freeTicket > 0 ? '使用免費國內線機票（本次 0 萬）' : `票價 ${TM_TRANSIT_FEE} 萬 · 選擇要直飛的車站`;
      const targets = state.tiles.filter((t) => t.id !== 16 && t.id !== 9);
      bodyHtml = `
        <div class="tm-transit-grid">
          ${targets.map((t) => {
            const ownerName = t.owner !== null ? this._nameOf(t.owner) : '空地';
            const badge = t.type === 'corner' ? t.sub : `${t.livePrice}萬 · ${ownerName}`;
            return `
              <button type="button" class="tm-transit-item" data-tm-fly="${t.id}">
                <span class="tm-transit-name">${t.temple ? '⛩️' : ''}${esc(t.name)}</span>
                <span class="tm-transit-sub tm-num">${esc(badge)}</span>
              </button>
            `;
          }).join('')}
        </div>
      `;
    }

    return `
      <div class="tm-modal-backdrop open" data-tm-backdrop="1" role="dialog" aria-modal="true" aria-label="${esc(title)}">
        <div class="tm-modal-sheet">
          <div class="tm-modal-head">
            <div>
              <div class="tm-modal-title">${esc(title)}</div>
              ${subtitle ? `<div class="tm-modal-sub">${esc(subtitle)}</div>` : ''}
            </div>
            <button type="button" class="tm-close-x" data-tm-close="1" aria-label="關閉">✕</button>
          </div>
          <div class="tm-modal-body">${bodyHtml}</div>
        </div>
      </div>
    `;
  }

  _handleInput(ev) {
    if (ev.target?.id === 'tm-trade-price-input') {
      const val = Math.round(Number(ev.target.value));
      if (Number.isFinite(val) && val > 0) {
        this.tradeDraftPrice = val;
      }
    }
  }

  _handleClick(ev) {
    const target = ev.target;
    if (!target || !this.lastState || !this.lastCtx) return;

    if (target.dataset?.tmBackdrop === '1' || target.closest?.('[data-tm-close]')) {
      this.openModalId = null;
      this._renderNow();
      return;
    }

    const dismissBtn = target.closest?.('[data-tm-act="dismiss-toast"]');
    if (dismissBtn) {
      this._activeToast = null;
      this._renderNow();
      return;
    }

    const tabBtn = target.closest?.('[data-tm-tab]');
    if (tabBtn) {
      this.mobileTab = tabBtn.dataset.tmTab;
      this._renderNow();
      return;
    }

    const openBtn = target.closest?.('[data-tm-open]');
    if (openBtn) {
      this.openModalId = openBtn.dataset.tmOpen;
      this._renderNow();
      return;
    }

    const inspectBtn = target.closest?.('[data-tm-inspect]');
    if (inspectBtn) {
      this.inspectedTileId = Number(inspectBtn.dataset.tmInspect);
      this.openModalId = 'inspect';
      this._renderNow();
      return;
    }

    const stockBtn = target.closest?.('[data-tm-stock]');
    if (stockBtn) {
      this.lastCtx.dispatch?.({
        type: 'tradeStock',
        code: stockBtn.dataset.tmStock,
        delta: Number(stockBtn.dataset.tmDelta),
      });
      return;
    }

    const mortBtn = target.closest?.('[data-tm-mortgage]');
    if (mortBtn) {
      this.lastCtx.dispatch?.({ type: 'mortgage', tileId: Number(mortBtn.dataset.tmMortgage) });
      return;
    }

    const redeemBtn = target.closest?.('[data-tm-redeem]');
    if (redeemBtn) {
      this.lastCtx.dispatch?.({ type: 'redeem', tileId: Number(redeemBtn.dataset.tmRedeem) });
      return;
    }

    const sellBtn = target.closest?.('[data-tm-sell]');
    if (sellBtn) {
      this.lastCtx.dispatch?.({ type: 'quickSell', tileId: Number(sellBtn.dataset.tmSell) });
      return;
    }

    const flyBtn = target.closest?.('[data-tm-fly]');
    if (flyBtn) {
      this.openModalId = null;
      this.lastCtx.dispatch?.({ type: 'transitFly', targetTileId: Number(flyBtn.dataset.tmFly) });
      return;
    }

    const tradeDirBtn = target.closest?.('[data-tm-trade-dir]');
    if (tradeDirBtn) {
      this.tradeDirection = tradeDirBtn.dataset.tmTradeDir;
      this.tradeTargetTileId = null;
      this._renderNow();
      return;
    }

    const tradeTileBtn = target.closest?.('[data-tm-trade-tile]');
    if (tradeTileBtn) {
      this.tradeTargetTileId = Number(tradeTileBtn.dataset.tmTradeTile);
      const t = this.lastState.tiles[this.tradeTargetTileId];
      if (t) this.tradeDraftPrice = Math.round(t.livePrice * 1.15);
      this._renderNow();
      return;
    }

    const presetBtn = target.closest?.('[data-tm-trade-preset]');
    if (presetBtn) {
      this.tradeDraftPrice = Number(presetBtn.dataset.tmTradePreset);
      this._renderNow();
      return;
    }

    const submitTradeBtn = target.closest?.('[data-tm-submit-trade]');
    if (submitTradeBtn && this.tradeTargetTileId !== null) {
      const toSide = Number(submitTradeBtn.dataset.tmSubmitTrade);
      const inputEl = this.mount.querySelector('#tm-trade-price-input');
      const price = Math.round(Number(inputEl?.value || this.tradeDraftPrice));
      const res = this.lastCtx.dispatch?.({
        type: 'proposeTrade',
        toSide,
        tileId: this.tradeTargetTileId,
        direction: this.tradeDirection,
        price,
      });
      if (res?.ok) {
        this.openModalId = null;
        this._renderNow();
      }
      return;
    }

    const actBtn = target.closest?.('[data-tm-act]');
    if (!actBtn) return;
    const act = actBtn.dataset.tmAct;

    if (act === 'roll') {
      if (this.isRollingAnim) return;
      if (this.lastCtx.motionMode === 'reduced' || typeof window === 'undefined') {
        this.lastCtx.dispatch?.({ type: 'roll' });
        return;
      }
      this.isRollingAnim = true;
      this.lastCtx.onAnimationStateChange?.(true);
      this._renderNow();
      this._rollTimer = setTimeout(() => {
        this.isRollingAnim = false;
        this.lastCtx.onAnimationStateChange?.(false);
        this.lastCtx.dispatch?.({ type: 'roll' });
      }, 380);
    } else if (act === 'buy') {
      this.lastCtx.dispatch?.({ type: 'buy' });
    } else if (act === 'upgrade') {
      this.lastCtx.dispatch?.({ type: 'upgrade' });
    } else if (act === 'pay-toll') {
      this.lastCtx.dispatch?.({ type: 'payToll' });
    } else if (act === 'draw-temple') {
      this.lastCtx.dispatch?.({ type: 'drawTemple' });
    } else if (act === 'rest-lottery') {
      this.lastCtx.dispatch?.({ type: 'restLottery' });
    } else if (act === 'hospital-discharge') {
      this.lastCtx.dispatch?.({ type: 'hospitalDischarge' });
    } else if (act === 'hospital-skip') {
      this.lastCtx.dispatch?.({ type: 'hospitalSkip' });
    } else if (act === 'skip-turn') {
      this.lastCtx.dispatch?.({ type: 'skipTurn' });
    } else if (act === 'declare-bankrupt') {
      this.lastCtx.dispatch?.({ type: 'declareBankrupt' });
    } else if (act === 'end-turn') {
      this.lastCtx.dispatch?.({ type: 'endTurn' });
    } else if (act === 'trade-accept') {
      this.lastCtx.dispatch?.({ type: 'respondTrade', accept: true });
    } else if (act === 'trade-reject') {
      this.lastCtx.dispatch?.({ type: 'respondTrade', accept: false });
    } else if (act === 'trade-cancel') {
      this.lastCtx.dispatch?.({ type: 'cancelTrade' });
    }
  }

  destroy() {
    if (this._surgeTimer) clearInterval(this._surgeTimer);
    if (this._toastTimer) clearTimeout(this._toastTimer);
    if (this._rollTimer) clearTimeout(this._rollTimer);
    if (this.mount && typeof this.mount.removeEventListener === 'function') {
      this.mount.removeEventListener('click', this._onClick);
      this.mount.removeEventListener('input', this._onInput);
    }
    if (typeof document !== 'undefined') {
      document.removeEventListener('keydown', this._onKeyDown);
    }
  }
}
