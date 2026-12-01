import { renderPlayerHudStrip } from '../../ui/PlayerHud.js';
import {
  formatCardLabel,
  formatRank,
  renderMiniCardBackFan,
  renderPlayingCard,
} from '../shared/playingCards.js';
import { CardFlightManager, captureAnchorRects } from '../shared/cardMotion.js';
import { formatCallLabel } from './HeartAttackModel.js';

const LOCAL_SLAP_KEYS = Object.freeze({
  2: ['A', 'L'],
  3: ['A', 'G', 'L'],
  4: ['A', 'F', 'J', 'L'],
  5: ['A', 'D', 'G', 'J', 'L'],
  6: ['A', 'S', 'D', 'J', 'K', 'L'],
});

const SEAT_ACCENTS = Object.freeze(['rose', 'blue', 'emerald', 'amber', 'violet', 'cyan']);

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getLocalKeys(playerCount) {
  return LOCAL_SLAP_KEYS[playerCount] || LOCAL_SLAP_KEYS[6].slice(0, playerCount);
}

export class HeartAttackView {
  constructor(mount, hooks = {}) {
    this.mount = mount;
    this.hooks = hooks;
    this.lastState = null;
    this.lastCtx = null;
    this._lastAnimSeq = 0;
    this._flights = new CardFlightManager();

    this.mount.innerHTML = `<div class="pc-table ha-table" id="ha-table"></div>`;
    this.tableEl = this.mount.querySelector('#ha-table');
    this._onClickBound = (ev) => this._onClick(ev);
    this._onKeyDownBound = (ev) => this._onKeyDown(ev);
    this.tableEl.addEventListener('click', this._onClickBound);
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener('keydown', this._onKeyDownBound);
    }
  }

  _dispatchAction(action) {
    const dispatch = this.lastCtx?.dispatch || this.hooks?.onAction;
    if (typeof dispatch === 'function') {
      dispatch(action);
    }
  }

  _onClick(ev) {
    const state = this.lastState;
    const ctx = this.lastCtx;
    if (!state || !ctx || ctx.roomPhase === 'lobby') return;
    if (ctx.localSide === -1 || state.winner !== null) return;

    const flipBtn = ev.target.closest('button[data-action="flip"]');
    if (flipBtn && !flipBtn.disabled) {
      const side = ctx.localSide === null ? state.turn : ctx.localSide;
      this._dispatchAction({ type: 'flip', side });
      return;
    }

    const slapEl = ev.target.closest('[data-action="slap"]');
    if (slapEl && !slapEl.disabled) {
      const rawSide = slapEl.dataset.side;
      const side = rawSide !== undefined && rawSide !== ''
        ? Number(rawSide)
        : (ctx.localSide !== null ? ctx.localSide : state.turn);
      if (Number.isInteger(side) && side >= 0) {
        this._dispatchAction({ type: 'slap', side, pileSeq: state.pileSeq });
      }
    }
  }

  _onKeyDown(ev) {
    const state = this.lastState;
    const ctx = this.lastCtx;
    if (!state || !ctx || ctx.roomPhase === 'lobby' || state.winner !== null) return;
    if (ctx.localSide === -1 || ev.repeat || ev.ctrlKey || ev.metaKey || ev.altKey) return;

    const tag = ev.target?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || ev.target?.isContentEditable) {
      return;
    }

    const code = ev.code || '';
    const key = String(ev.key || '').toUpperCase();
    const isLocal = ctx.localSide === null;

    if (isLocal) {
      if (code === 'Space') {
        if (!state.flipLocked) {
          ev.preventDefault();
          this._dispatchAction({ type: 'flip', side: state.turn });
        }
        return;
      }
      const keys = getLocalKeys(state.playerCount);
      const seat = keys.indexOf(key);
      if (seat !== -1 && state.centerPile.length > 0 && !state.resignedSides.includes(seat) && !state.slapOrder.includes(seat)) {
        ev.preventDefault();
        this._dispatchAction({ type: 'slap', side: seat, pileSeq: state.pileSeq });
      }
      return;
    }

    // P2P single-seat controls: Space = Slap, F/Enter = Flip
    if (code === 'Space') {
      if (state.centerPile.length > 0 && !state.slapOrder.includes(ctx.localSide)) {
        ev.preventDefault();
        this._dispatchAction({ type: 'slap', side: ctx.localSide, pileSeq: state.pileSeq });
      }
      return;
    }
    if ((key === 'F' || code === 'Enter') && ctx.localSide === state.turn && !state.flipLocked) {
      ev.preventDefault();
      this._dispatchAction({ type: 'flip', side: ctx.localSide });
    }
  }

  render(state, ctx) {
    const preRects = captureAnchorRects(this.tableEl);
    if ((state.actionSeq || 0) === 0 && this._lastAnimSeq > 0) {
      this._flights.cancel({ notify: true });
      this._lastAnimSeq = 0;
    }
    this.lastState = state;
    this.lastCtx = ctx;
    this._renderNow();

    if (ctx.roomPhase !== 'lobby' && (state.actionSeq || 0) > this._lastAnimSeq && state.lastAction) {
      this._lastAnimSeq = state.actionSeq;
      this._playActionFlights(state.lastAction, preRects);
    }
  }

  _playActionFlights(la, preRects) {
    const ctx = this.lastCtx || {};
    const players = ctx.players || [];
    const nameOf = (s) => (
      ctx.getPlayerName
        ? ctx.getPlayerName(s)
        : (players[s]?.nickname || `座位 ${s + 1}`)
    );
    const flights = [];

    if (la.type === 'flip' && la.card) {
      flights.push({
        from: [`player-${la.flipper}`, 'flip-deck'],
        to: ['center-pile'],
        cardHtml: renderPlayingCard(la.card, { compact: true }),
        delayMs: 0,
        durationMs: 320,
        flip: true,
        arcHeight: 24,
        label: `${nameOf(la.flipper)} 喊 ${formatRank(la.calledRank)}`,
      });
    } else if ((la.type === 'slap_resolve' || la.type === 'false_slap') && la.takenCount > 0) {
      const sample = (la.takenCards && la.takenCards.length > 0)
        ? la.takenCards.slice(-4)
        : [{ hidden: true }];
      sample.forEach((c, idx) => {
        flights.push({
          from: ['center-pile'],
          to: [`player-${la.loser}`],
          cardHtml: renderPlayingCard(c, { compact: true }),
          delayMs: idx * 55,
          durationMs: 360,
          arcHeight: 30,
          label: idx === 0
            ? `${la.type === 'false_slap' ? '💥 誤拍罰收' : '⚡ 最慢收牌'} +${la.takenCount} 張`
            : '',
        });
      });
    }

    if (flights.length > 0) {
      this._flights.play(this.tableEl, flights, {
        reduced: ctx.motionMode === 'reduced',
        preRects,
        onBusyChange: (busy) => ctx.onAnimationStateChange?.(busy),
      });
    }
  }

  _renderNow() {
    const state = this.lastState;
    const ctx = this.lastCtx;
    if (!state || !ctx) return;

    const players = ctx.players || [];
    const nameOf = (s) => (
      ctx.getPlayerName
        ? ctx.getPlayerName(s)
        : (players[s]?.nickname || state.sideLabels?.[s] || `座位 ${s + 1}`)
    );

    const isLocal = ctx.localSide === null;
    const isSpectator = ctx.localSide === -1;
    const localSide = ctx.localSide;
    const la = state.lastAction;
    const nextCallLabel = formatCallLabel(state.nextCallRank);
    const currentCallRank = state.calledRank > 0 ? formatRank(state.calledRank) : '—';
    const showHintGlow = state.winner === null && (
      state.slapOrder.length > 0
      || (state.slapActive && (state.options?.showMatchHint || state.flipLocked))
    );

    // 1. Player HUD strip
    const hudItems = [];
    for (let s = 0; s < state.playerCount; s += 1) {
      const p = players[s] || {};
      const cnt = state.handCounts[s] ?? 0;
      const resigned = state.resignedSides.includes(s);
      const isWinner = state.winner === s;
      const isTurn = state.winner === null && !state.flipLocked && state.turn === s;
      const slapRank = state.slapOrder.indexOf(s);
      const justPenalized = (la?.type === 'slap_resolve' || la?.type === 'false_slap') && la.loser === s;
      const justFastSlapped = (la?.type === 'slap_resolve' && la.winnersOrder?.includes(s))
        || (la?.type === 'slap_progress' && la.slapper === s);

      let scoreText = `${cnt} 張`;
      let scoreTone = cnt <= 3 ? 'ok' : (cnt >= 20 ? 'danger' : 'accent');
      if (isWinner) {
        scoreText = '🏆 獲勝';
        scoreTone = 'ok';
      } else if (resigned) {
        scoreText = '🏳️ 認輸';
        scoreTone = 'muted';
      }

      let statusText = '👀 盯緊牌堆…';
      if (isWinner) {
        statusText = '🏆 心臟病神手';
      } else if (resigned) {
        statusText = '已退出對局';
      } else if (slapRank !== -1) {
        statusText = `⚡ 第 #${slapRank + 1} 拍成功！`;
      } else if (state.winner === null && state.flipLocked && state.slapActive) {
        statusText = '✋ 快拍中央牌堆！';
      } else if (isTurn) {
        statusText = `▶ 翻牌喊 ${formatRank(state.nextCallRank)}`;
      }

      const slaps = state.slapStats?.[s] ?? 0;
      const statsHtml = slaps > 0
        ? `<div class="ha-hud-meta">⚡ 神拍 ${slaps} 次</div>`
        : '';

      hudItems.push({
        side: s,
        name: nameOf(s),
        avatar: p.avatar || '👤',
        active: isTurn || slapRank !== -1,
        self: !isLocal && !isSpectator && s === localSide,
        alert: state.winner === null && !resigned && (cnt <= 2 || (state.flipLocked && slapRank === -1)),
        dimmed: resigned,
        pulse: justFastSlapped,
        explode: justPenalized,
        deltaText: justPenalized && la.takenCount > 0 ? `+${la.takenCount} 張` : '',
        deltaTone: 'danger',
        scoreText,
        scoreTone,
        scoreTitle: `剩餘 ${cnt} 張牌`,
        statusText,
        extraHtml: `${renderMiniCardBackFan(cnt, { alert: cnt <= 3 && !resigned })}${statsHtml}`,
      });
    }

    // 2. Active rule badges
    const ruleTags = ['喊數 1→K'];
    if (state.options?.enableDoubleMatch) ruleTags.push('連張同點');
    if (state.options?.enableSandwich) ruleTags.push('夾心三明治');
    if (state.options?.showMatchHint) ruleTags.push('命中提示');

    // 3. Center pile visual (top up to 3 stacked cards)
    const pileCount = state.centerPile.length;
    const visibleSlice = state.centerPile.slice(-3);
    const canP2PSlapPile = !isLocal
      && !isSpectator
      && state.winner === null
      && pileCount > 0
      && !state.resignedSides.includes(localSide)
      && !state.slapOrder.includes(localSide);

    let pileCardsHtml = '';
    if (pileCount === 0) {
      pileCardsHtml = `
        <div class="ha-pile-empty">
          <span class="ha-pile-heart" aria-hidden="true">💓</span>
          <span class="ha-pile-empty-text">牌堆清空 · 從 A (1) 開喊</span>
        </div>
      `;
    } else {
      const stackHtml = visibleSlice.map((card, idx) => {
        const depthFromTop = visibleSlice.length - 1 - idx;
        const rot = depthFromTop === 0 ? 0 : (depthFromTop === 1 ? -7 : 6);
        const shiftX = depthFromTop === 0 ? 0 : (depthFromTop === 1 ? -14 : 14);
        const shiftY = depthFromTop * 4;
        return `
          <div class="ha-stack-layer ${depthFromTop === 0 ? 'is-top' : 'is-under'}" style="--stack-rot:${rot}deg;--stack-x:${shiftX}px;--stack-y:${shiftY}px;z-index:${idx + 1};">
            ${renderPlayingCard(card, {
              interactive: false,
              title: formatCardLabel(card),
            })}
          </div>
        `;
      }).join('');

      const slapBadgesHtml = state.slapOrder.length > 0
        ? `
          <div class="ha-slap-overlay" aria-live="polite">
            ${state.slapOrder.map((s, idx) => `
              <span class="ha-slap-stamp">✋ #${idx + 1} ${escapeHtml(nameOf(s))}</span>
            `).join('')}
          </div>
        `
        : '';

      pileCardsHtml = `${stackHtml}${slapBadgesHtml}`;
    }

    const pileTag = canP2PSlapPile ? 'button' : 'div';
    const pileAttrs = canP2PSlapPile
      ? `type="button" data-action="slap" data-side="${localSide}" aria-label="拍打中央牌堆"`
      : '';

    // Recent strip when Double or Sandwich is enabled and 2+ cards in pile
    let recentHtml = '';
    if (pileCount >= 2 && (state.options?.enableDoubleMatch || state.options?.enableSandwich)) {
      const trail = state.centerPile.slice(-3);
      recentHtml = `
        <div class="ha-recent-strip" aria-label="近期翻出牌序">
          <span class="ha-recent-label">近期牌序</span>
          <div class="ha-recent-cards">
            ${trail.map((c, idx) => renderPlayingCard(c, {
              mini: true,
              extraClass: idx === trail.length - 1 ? 'is-latest' : '',
              title: formatCardLabel(c),
            })).join('')}
          </div>
        </div>
      `;
    }

    // 4. Event dock text & tone
    const resolvedEvent = escapeHtml(
      String(state.lastEvent || '').replace(/玩家\s*(\d+)/g, (_, num) => nameOf(Number(num) - 1)),
    );
    let dockTone = '';
    if (la?.type === 'false_slap') dockTone = 'is-penalty';
    else if (la?.type === 'slap_resolve') dockTone = 'is-hit';
    else if (state.slapOrder.length > 0) dockTone = 'is-race';

    // 5. Bottom Control Deck (Local Hotseat vs P2P vs Spectator)
    let controlsHtml = '';
    const turnName = escapeHtml(nameOf(state.turn));

    if (state.winner !== null) {
      const winText = typeof state.winner === 'number'
        ? `🏆 ${escapeHtml(nameOf(state.winner))} 奪得心臟病冠軍！`
        : '🤝 本局平手結束！';
      controlsHtml = `
        <div class="ha-ended-banner">
          <span>${winText}</span>
        </div>
      `;
    } else if (isSpectator) {
      controlsHtml = `
        <div class="table-privacy-gate">
          <div>👁️ 觀戰模式：各玩家翻牌喊數與拍牌競速即時同步中！</div>
        </div>
      `;
    } else if (isLocal) {
      const keys = getLocalKeys(state.playerCount);
      const canFlipNow = !state.flipLocked && (state.handCounts[state.turn] ?? 0) > 0;
      const padsHtml = Array.from({ length: state.playerCount }, (_, s) => {
        const resigned = state.resignedSides.includes(s);
        const alreadySlapped = state.slapOrder.includes(s);
        const slapRank = state.slapOrder.indexOf(s);
        const disabled = resigned || alreadySlapped || pileCount === 0;
        const accent = SEAT_ACCENTS[s % SEAT_ACCENTS.length];
        const p = players[s] || {};
        return `
          <button
            type="button"
            class="ha-slap-pad tone-${accent} ${alreadySlapped ? 'is-slapped' : ''} ${showHintGlow && !disabled ? 'is-pulse' : ''}"
            data-action="slap"
            data-side="${s}"
            ${disabled ? 'disabled' : ''}
            aria-label="${escapeHtml(nameOf(s))} 拍牌（快捷鍵 ${keys[s]}）"
          >
            <span class="ha-pad-top">
              <span class="ha-pad-avatar" aria-hidden="true">${escapeHtml(p.avatar || '👤')}</span>
              <span class="ha-pad-name">${escapeHtml(nameOf(s))}</span>
              <kbd class="ha-keycap">${keys[s]}</kbd>
            </span>
            <span class="ha-pad-cta">${alreadySlapped ? `✅ 第 #${slapRank + 1} 拍` : (resigned ? '已認輸' : '✋ 拍牌!')}</span>
          </button>
        `;
      }).join('');

      controlsHtml = `
        <div class="ha-local-controls">
          <div class="ha-flip-row" data-motion-anchor="flip-deck">
            <button
              type="button"
              class="btn btn-primary ha-flip-btn"
              data-action="flip"
              ${canFlipNow ? '' : 'disabled'}
            >
              🃏 ${turnName} 翻牌並喊「${escapeHtml(nextCallLabel)}」 <kbd class="ha-keycap on-primary">Space</kbd>
            </button>
          </div>
          <div class="ha-slap-pads" role="group" aria-label="各玩家拍牌按鈕">
            ${padsHtml}
          </div>
        </div>
      `;
    } else {
      // P2P single player view
      const myCount = state.handCounts[localSide] ?? 0;
      const isMyTurn = state.turn === localSide && !state.flipLocked && myCount > 0;
      const alreadySlapped = state.slapOrder.includes(localSide);
      const canSlap = pileCount > 0 && !alreadySlapped && !state.resignedSides.includes(localSide);

      controlsHtml = `
        <div class="ha-p2p-controls">
          <button
            type="button"
            class="btn ${isMyTurn ? 'btn-primary' : ''} ha-flip-btn"
            data-action="flip"
            data-motion-anchor="flip-deck"
            ${isMyTurn ? '' : 'disabled'}
          >
            ${isMyTurn
              ? `🃏 輪到你翻牌 · 喊「${escapeHtml(nextCallLabel)}」 <kbd class="ha-keycap on-primary">F</kbd>`
              : (state.flipLocked ? '⚡ 拍牌競速中…' : `等待 ${turnName} 翻牌（你剩 ${myCount} 張）`)}
          </button>
          <button
            type="button"
            class="ha-mega-slap-btn ${alreadySlapped ? 'is-slapped' : ''} ${showHintGlow && canSlap ? 'is-pulse' : ''}"
            data-action="slap"
            data-side="${localSide}"
            ${canSlap ? '' : 'disabled'}
          >
            ${alreadySlapped
              ? `✅ 已搶拍第 #${state.slapOrder.indexOf(localSide) + 1} 名！`
              : `✋ 拍牌！ <kbd class="ha-keycap on-danger">Space</kbd>`}
          </button>
        </div>
      `;
    }

    this.tableEl.innerHTML = `
      ${renderPlayerHudStrip(hudItems)}

      <div class="pc-felt-mat ha-felt-mat ${showHintGlow ? 'is-slap-glow' : ''}">
        <div class="pc-felt-head" data-motion-anchor="felt-head">
          <span class="pc-felt-pill">💓 心臟病 · 中央牌堆 ${pileCount} 張</span>
          <span class="pc-felt-pill">${escapeHtml(ruleTags.join(' · '))}</span>
        </div>

        <div class="ha-arena">
          <div class="ha-call-dial ${showHintGlow ? 'is-hot' : ''}" aria-live="polite">
            <span class="ha-call-caption">${state.calledRank > 0 ? '目前喊牌' : '準備開喊'}</span>
            <span class="ha-call-rank">${escapeHtml(currentCallRank)}</span>
            <span class="ha-call-sub">${state.calledRank > 0 ? `第 ${state.calledRank} / 13` : '下一喊：A (1)'}</span>
          </div>

          <${pileTag}
            class="ha-slap-pile ${canP2PSlapPile ? 'is-clickable' : ''} ${showHintGlow ? 'is-hot' : ''}"
            data-motion-anchor="center-pile"
            ${pileAttrs}
          >
            ${pileCardsHtml}
          </${pileTag}>

          ${recentHtml}
        </div>
      </div>

      <div class="fixed-action-dock ha-status-dock ${dockTone}">
        <span class="dock-status-text">${resolvedEvent}</span>
      </div>

      <div class="hf-zone fixed-hand-dock ha-control-dock">
        ${controlsHtml}
      </div>
    `;
  }

  destroy() {
    this._flights.destroy();
    this.tableEl?.removeEventListener('click', this._onClickBound);
    if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
      window.removeEventListener('keydown', this._onKeyDownBound);
    }
    this.mount.innerHTML = '';
  }
}
