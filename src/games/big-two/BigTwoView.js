import { renderPlayerHudStrip } from '../../ui/PlayerHud.js';
import {
  SUIT_META,
  formatCardShort,
  renderMiniCardBackFan,
  renderPlayingCard,
} from '../shared/playingCards.js';
import { CardFlightManager, captureAnchorRects } from '../shared/cardMotion.js';
import {
  canBeatBigTwo,
  evaluateBigTwoHand,
  getBigTwoCardStrength,
} from './BigTwoModel.js';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatCardIdShort(cardId) {
  if (!cardId || typeof cardId !== 'string') return '';
  const [suit, rankStr] = cardId.split('-');
  const rank = Number(rankStr);
  if (!SUIT_META[suit] || !Number.isFinite(rank)) return cardId;
  return formatCardShort({ id: cardId, suit, rank });
}

function sortHandCards(cards, sortMode) {
  const arr = [...cards];
  if (sortMode === 'suit') {
    return arr.sort((a, b) => {
      const sa = SUIT_META[a.suit]?.order ?? 9;
      const sb = SUIT_META[b.suit]?.order ?? 9;
      if (sa !== sb) return sa - sb;
      return getBigTwoCardStrength(a) - getBigTwoCardStrength(b);
    });
  }
  return arr.sort((a, b) => getBigTwoCardStrength(a) - getBigTwoCardStrength(b));
}

export class BigTwoView {
  constructor(mount, hooks = {}) {
    this.mount = mount;
    this.hooks = hooks;
    this.lastState = null;
    this.lastCtx = null;
    this.selectedIds = new Set();
    this.sortMode = 'rank'; // 'rank' | 'suit'
    this.localRevealedTurn = null;
    this._lastAnimSeq = 0;
    this._flights = new CardFlightManager();

    this.mount.innerHTML = '<div class="pc-table" id="bt-table"></div>';
    this.tableEl = this.mount.querySelector('#bt-table');
    this.tableEl.addEventListener('click', (ev) => this._onClick(ev));
  }

  _getViewerSide(state, ctx) {
    if (ctx.localSide === -1) return -1;
    if (ctx.localSide === null) return state.turn;
    return ctx.localSide;
  }

  _onClick(ev) {
    if (!this.lastState || !this.lastCtx) return;
    const state = this.lastState;
    const ctx = this.lastCtx;

    if (ev.target.closest('button[data-action="reveal-hand"]')) {
      this.localRevealedTurn = state.turn;
      this._renderNow();
      return;
    }

    if (ev.target.closest('button[data-action="hide-hand"]')) {
      this.localRevealedTurn = null;
      this._renderNow();
      return;
    }

    if (ev.target.closest('button[data-action="toggle-sort"]')) {
      this.sortMode = this.sortMode === 'rank' ? 'suit' : 'rank';
      this._renderNow();
      return;
    }

    if (ev.target.closest('button[data-action="clear"]')) {
      this.selectedIds.clear();
      this._renderNow();
      return;
    }

    if (ctx.localSide === -1 || state.winner !== null) return;

    const isLocal = ctx.localSide === null;
    const viewerSide = this._getViewerSide(state, ctx);
    const canAct = isLocal || ctx.localSide === state.turn;
    if (!canAct) return;

    const cardBtn = ev.target.closest('button[data-card-id]');
    if (cardBtn) {
      const id = cardBtn.dataset.cardId;
      if (this.selectedIds.has(id)) {
        this.selectedIds.delete(id);
      } else {
        this.selectedIds.add(id);
      }
      this._renderNow();
      return;
    }

    if (ev.target.closest('button[data-action="play"]')) {
      if (this.selectedIds.size === 0) return;
      const cardIds = [...this.selectedIds];
      const res = ctx.dispatch({ type: 'play', side: viewerSide, cardIds });
      if (res?.ok) {
        this.selectedIds.clear();
      }
      return;
    }

    if (ev.target.closest('button[data-action="pass"]')) {
      this.selectedIds.clear();
      ctx.dispatch({ type: 'pass', side: viewerSide });
    }
  }

  render(state, ctx) {
    const prevTurn = this.lastState?.turn;
    const prevSeed = this.lastState?.seed;
    const prevWinner = this.lastState?.winner;
    const preRects = captureAnchorRects(this.tableEl);

    if (
      (prevTurn !== undefined && prevTurn !== state.turn)
      || (prevSeed !== undefined && prevSeed !== state.seed)
      || (prevWinner !== null && prevWinner !== undefined && state.winner === null)
    ) {
      this.localRevealedTurn = null;
      this.selectedIds.clear();
    }

    if ((state.actionSeq || 0) === 0 && this._lastAnimSeq > 0) {
      this._flights.cancel({ notify: true });
      this._lastAnimSeq = 0;
    }

    this.lastState = state;
    this.lastCtx = ctx;
    this._renderNow();

    if (ctx.roomPhase !== 'lobby' && (state.actionSeq || 0) > this._lastAnimSeq && state.lastMove) {
      this._lastAnimSeq = state.actionSeq;
      this._playMoveFlight(state.lastMove, preRects);
    }
  }

  _playMoveFlight(move, preRects) {
    const ctx = this.lastCtx;
    if (!ctx || move.type !== 'play' || !move.cards?.length) return;
    const players = ctx.players || [];
    const nameOf = (s) => (ctx.getPlayerName ? ctx.getPlayerName(s) : (players[s]?.nickname || `座位 ${s + 1}`));
    const isSelfOrigin = ctx.localSide === null || ctx.localSide === move.side;
    const flights = move.cards.map((card, idx) => ({
      from: isSelfOrigin
        ? [`card:${card.id}`, 'hand', `player-${move.side}`]
        : [`player-${move.side}`],
      to: ['table'],
      cardHtml: renderPlayingCard(card, { compact: true }),
      delayMs: idx * 65,
      durationMs: 440,
      label: idx === 0 ? `${nameOf(move.side)} ➜ 桌面` : '',
    }));
    this._flights.play(this.tableEl, flights, {
      reduced: ctx.motionMode === 'reduced',
      preRects,
      onBusyChange: (busy) => ctx.onAnimationStateChange?.(busy),
    });
  }

  _renderNow() {
    const state = this.lastState;
    const ctx = this.lastCtx;
    if (!state || !ctx || !this.tableEl) return;

    const players = ctx.players || [];
    const nameOf = (s) => (
      ctx.getPlayerName ? ctx.getPlayerName(s) : (players[s]?.nickname || `座位 ${s + 1}`)
    );

    const isLocal = ctx.localSide === null;
    const isSpectator = ctx.localSide === -1;
    const viewerSide = this._getViewerSide(state, ctx);
    const canAct = !isSpectator && state.winner === null && (isLocal || ctx.localSide === state.turn);
    const needPrivacyCover = isLocal && state.winner === null && this.localRevealedTurn !== state.turn;

    const rawHand = viewerSide >= 0 ? (state.hands[viewerSide] || []) : [];
    const myHand = rawHand.filter((c) => c && !c.hidden);

    // Prune stale selections not in current hand
    const validHandIds = new Set(myHand.map((c) => c.id));
    for (const id of [...this.selectedIds]) {
      if (!validHandIds.has(id)) this.selectedIds.delete(id);
    }

    const sortedHand = sortHandCards(myHand, this.sortMode);
    const selectedCards = myHand.filter((c) => this.selectedIds.has(c.id));
    const selectedCombo = selectedCards.length > 0 ? evaluateBigTwoHand(selectedCards) : null;
    const starterShort = formatCardIdShort(state.starterCardId);

    const isFreeLead = state.tablePlay === null || state.tablePlay.side === state.turn;
    const canPass = canAct && !needPrivacyCover && !isFreeLead && !state.mustIncludeStarter;

    // Evaluate legality of current selection
    let canPlaySelected = false;
    let comboChipClass = 'pc-combo-chip';
    let comboChipText = '請點選要出的牌';

    if (selectedCards.length > 0) {
      if (!selectedCombo) {
        comboChipClass = 'pc-combo-chip invalid';
        comboChipText = `非合法牌型（已選 ${selectedCards.length} 張）`;
      } else if (state.mustIncludeStarter && !this.selectedIds.has(state.starterCardId)) {
        comboChipClass = 'pc-combo-chip invalid';
        comboChipText = `${selectedCombo.label}（首手須含 ${starterShort}）`;
      } else if (!isFreeLead && !canBeatBigTwo(selectedCombo, state.tablePlay.combo)) {
        comboChipClass = 'pc-combo-chip invalid';
        comboChipText = `${selectedCombo.label}（無法壓過 ${state.tablePlay.combo.label}）`;
      } else {
        canPlaySelected = canAct && !needPrivacyCover;
        comboChipClass = 'pc-combo-chip valid';
        comboChipText = `✓ ${selectedCombo.label}`;
      }
    }

    // 1. Player HUD strip
    const hudItems = [];
    for (let s = 0; s < state.playerCount; s += 1) {
      const cnt = state.handCounts[s] ?? 0;
      const isResigned = state.resignedSides.includes(s);
      const isPassed = state.passedSides.includes(s);
      const isTurn = state.winner === null && state.turn === s;

      let statusText = '等待中';
      if (state.winner === s) statusText = '🏆 獲勝！';
      else if (isResigned) statusText = '已認輸';
      else if (isTurn) statusText = '輪到出牌';
      else if (isPassed) statusText = '已 Pass';

      hudItems.push({
        name: nameOf(s),
        avatar: players[s]?.avatar || '👤',
        active: isTurn,
        self: !isSpectator && s === viewerSide,
        alert: state.winner === null && cnt <= 2 && !isResigned,
        dimmed: isResigned || isPassed,
        scoreText: `${cnt} 張`,
        scoreTitle: `剩餘 ${cnt} 張牌`,
        scoreTone: cnt <= 2 ? 'danger' : (cnt <= 5 ? 'warm' : 'accent'),
        statusText,
        extraHtml: renderMiniCardBackFan(cnt, { alert: state.winner === null && cnt <= 2 && !isResigned }),
      });
    }

    // 2. Table area (.pc-felt-mat)
    const tableBodyHtml = state.tablePlay
      ? `
        <div class="pc-felt-head" style="justify-content:center;">
          <span class="pc-felt-pill">${escapeHtml(nameOf(state.tablePlay.side))} 打出</span>
          <span class="pc-felt-pill">${escapeHtml(state.tablePlay.combo.label)}</span>
        </div>
        <div class="pc-cards-row" data-motion-anchor="table">
          ${state.tablePlay.cards.map((card) => renderPlayingCard(card)).join('')}
        </div>
      `
      : `
        <div class="pc-cards-row" data-motion-anchor="table" style="min-height:92px;align-items:center;text-align:center;">
          <span class="pc-felt-pill">自由出牌回合 — 可出任意合法牌型${state.mustIncludeStarter ? `（首手須含 ${escapeHtml(starterShort)}）` : ''}</span>
        </div>
      `;

    // 3. Event log in fixed-action-dock (replace 玩家 N with real names)
    const resolvedLog = String(state.lastEvent || '').replace(
      /玩家\s*(\d+)/g,
      (_, num) => nameOf(Number(num) - 1),
    );

    // 4. Hand zone (.hf-zone.fixed-hand-dock)
    let handContentHtml = '';
    if (isSpectator) {
      handContentHtml = `
        <div class="table-privacy-gate">
          <div>👁️ 觀戰模式：各玩家手牌保密中，牌桌出牌與剩餘張數即時同步。</div>
        </div>
      `;
    } else if (needPrivacyCover) {
      handContentHtml = `
        <div class="table-privacy-gate">
          <div>請將裝置交給 <strong>${escapeHtml(nameOf(viewerSide))}</strong></div>
          <button type="button" class="btn btn-primary btn-sm" data-action="reveal-hand">
            👁️ 查看 ${escapeHtml(nameOf(viewerSide))} 的手牌（${myHand.length} 張）
          </button>
        </div>
      `;
    } else {
      handContentHtml = `
        <div class="pc-hand-row">
          ${sortedHand.map((card) => renderPlayingCard(card, {
            interactive: canAct,
            selected: this.selectedIds.has(card.id),
            badge: state.mustIncludeStarter && card.id === state.starterCardId ? '首' : '',
          })).join('') || '<span class="muted">已無手牌</span>'}
        </div>
        <div class="pc-action-bar" style="margin-top:10px;">
          <span class="${comboChipClass}">${escapeHtml(comboChipText)}</span>
          <button type="button" class="btn btn-primary btn-sm" data-action="play" ${canPlaySelected ? '' : 'disabled'}>出牌</button>
          <button type="button" class="btn btn-sm" data-action="pass" ${canPass ? '' : 'disabled'}>Pass / 不出</button>
          <button type="button" class="btn btn-sm" data-action="clear" ${this.selectedIds.size > 0 ? '' : 'disabled'}>清除選牌</button>
          <button type="button" class="btn btn-sm" data-action="toggle-sort">排序：${this.sortMode === 'rank' ? '點數' : '花色'}</button>
        </div>
      `;
    }

    this.tableEl.innerHTML = `
      ${renderPlayerHudStrip(hudItems)}

      <div class="pc-felt-mat">
        <div class="pc-felt-head">
          <span class="pc-felt-pill">
            ${state.winner !== null
              ? `🏆 勝者：${escapeHtml(nameOf(state.winner))}`
              : `輪到：${escapeHtml(nameOf(state.turn))}`}
          </span>
          ${state.mustIncludeStarter
            ? `<span class="pc-felt-pill">首手必含 ${escapeHtml(starterShort)}</span>`
            : `<span class="pc-felt-pill">${state.tablePlay ? `壓牌：${escapeHtml(state.tablePlay.combo.label)}` : '自由出牌'}</span>`}
        </div>
        ${tableBodyHtml}
      </div>

      <div class="fixed-action-dock">
        <span class="dock-status-text">${escapeHtml(resolvedLog)}</span>
      </div>

      <div class="hf-zone fixed-hand-dock" data-motion-anchor="hand">
        <div class="hf-zone-label" style="display:flex;justify-content:space-between;align-items:center;">
          <span>${isSpectator ? '👁️ 觀戰視角' : `${escapeHtml(nameOf(viewerSide))} 的手牌 · ${myHand.length} 張`}</span>
          ${isLocal && !needPrivacyCover && state.winner === null
            ? '<button type="button" class="btn btn-sm" data-action="hide-hand">遮蔽手牌</button>'
            : ''}
        </div>
        ${handContentHtml}
      </div>
    `;
  }

  destroy() {
    this._flights.destroy();
    this.selectedIds.clear();
    this.lastState = null;
    this.lastCtx = null;
    if (this.mount) this.mount.innerHTML = '';
  }
}
