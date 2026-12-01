import { renderPlayerHudStrip } from '../../ui/PlayerHud.js';
import {
  formatCardLabel,
  formatCardShort,
  renderMiniCardBackFan,
  renderPlayingCard,
} from '../shared/playingCards.js';
import { CardFlightManager, captureAnchorRects } from '../shared/cardMotion.js';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export class OldMaidView {
  constructor(mount, hooks = {}) {
    this.mount = mount;
    this.hooks = hooks;
    this.lastState = null;
    this.lastCtx = null;
    this.localRevealedTurn = null;
    this._lastSeed = null;
    this._lastAnimSeq = 0;
    this._flights = new CardFlightManager();

    this.mount.innerHTML = `<div class="pc-table" id="om-table"></div>`;
    this.tableEl = this.mount.querySelector('#om-table');
    this.tableEl.addEventListener('click', (ev) => this._onClick(ev));
  }

  _onClick(ev) {
    const state = this.lastState;
    const ctx = this.lastCtx;
    if (!state || !ctx) return;

    const dispatch = ctx.dispatch || this.hooks?.onAction;
    const isLocal = ctx.localSide === null;
    const isSpectator = ctx.localSide === -1;

    const revealBtn = ev.target.closest('button[data-action="reveal-hand"]');
    if (revealBtn) {
      this.localRevealedTurn = state.turn;
      this._renderNow();
      return;
    }

    const hideBtn = ev.target.closest('button[data-action="hide-hand"]');
    if (hideBtn) {
      this.localRevealedTurn = null;
      this._renderNow();
      return;
    }

    if (isSpectator || state.winner !== null || !dispatch) return;

    const viewerSide = isLocal ? state.turn : ctx.localSide;

    const shuffleBtn = ev.target.closest('button[data-action="shuffle-hand"]');
    if (shuffleBtn && viewerSide >= 0) {
      dispatch({ type: 'shuffleHand', side: viewerSide });
      return;
    }

    const drawBtn = ev.target.closest('button[data-draw-idx]');
    if (drawBtn && !drawBtn.disabled) {
      if (!isLocal && ctx.localSide !== state.turn) return;
      const cardIndex = Number(drawBtn.dataset.drawIdx);
      if (Number.isInteger(cardIndex)) {
        dispatch({ type: 'draw', side: state.turn, cardIndex });
      }
    }
  }

  render(state, ctx) {
    const preRects = captureAnchorRects(this.tableEl);
    const prevTurn = this.lastState?.turn;
    if (
      (prevTurn !== undefined && prevTurn !== state.turn)
      || (this._lastSeed !== null && this._lastSeed !== state.seed)
    ) {
      this.localRevealedTurn = null;
    }
    if ((state.actionSeq || 0) === 0 && this._lastAnimSeq > 0) {
      this._flights.cancel({ notify: true });
      this._lastAnimSeq = 0;
    }
    this._lastSeed = state.seed;
    this.lastState = state;
    this.lastCtx = ctx;
    this._renderNow();

    if (ctx.roomPhase !== 'lobby' && (state.actionSeq || 0) > this._lastAnimSeq && state.lastDraw) {
      this._lastAnimSeq = state.actionSeq;
      this._playDrawFlights(state.lastDraw, preRects);
    }
  }

  _playDrawFlights(ld, preRects) {
    const ctx = this.lastCtx || {};
    const players = ctx.players || [];
    const nameOf = (s) => (
      ctx.getPlayerName
        ? ctx.getPlayerName(s)
        : (players[s]?.nickname || `座位 ${s + 1}`)
    );
    const isDrawerViewer = ctx.localSide === null || ctx.localSide === ld.drawer;
    const fromSpec = [`draw:${ld.cardIndex ?? 0}`, 'draw-fan', `player-${ld.target}`];
    const drawerDest = isDrawerViewer ? ['hand', `player-${ld.drawer}`] : [`player-${ld.drawer}`];
    const drawnCard = ld.paired ? (ld.pairCards?.[0] || { hidden: true }) : (ld.drawnCard || { hidden: true });

    const flights = [
      {
        from: fromSpec,
        to: drawerDest,
        cardHtml: renderPlayingCard(drawnCard, { compact: true }),
        delayMs: 0,
        durationMs: 440,
        flip: !drawnCard.hidden,
        label: `${nameOf(ld.target)} ➜ ${nameOf(ld.drawer)}`,
      },
    ];

    if (ld.paired && ld.pairCards?.length) {
      ld.pairCards.forEach((c, idx) => {
        flights.push({
          from: drawerDest,
          to: ['discard', 'felt-head'],
          cardHtml: renderPlayingCard(c, { compact: true }),
          delayMs: 360 + idx * 70,
          durationMs: 420,
          label: idx === 0 ? '✨ 配對成功 ➜ 棄牌區' : '',
        });
      });
    }

    this._flights.play(this.tableEl, flights, {
      reduced: ctx.motionMode === 'reduced',
      preRects,
      onBusyChange: (busy) => ctx.onAnimationStateChange?.(busy),
    });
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
    const viewerSide = isSpectator ? -1 : (isLocal ? state.turn : ctx.localSide);
    const needPrivacyCover = isLocal && state.winner === null && this.localRevealedTurn !== state.turn;
    const canDraw = !isSpectator
      && state.winner === null
      && state.drawTarget !== null
      && (isLocal ? !needPrivacyCover : ctx.localSide === state.turn);

    // 1. Player HUD strip
    const hudItems = [];
    for (let s = 0; s < state.playerCount; s += 1) {
      const p = players[s] || {};
      const cnt = state.handCounts[s] ?? 0;
      const escapedIdx = state.escapedOrder.indexOf(s);
      const escaped = escapedIdx !== -1;
      const resigned = state.resignedSides.includes(s);
      const isLoser = state.winner !== null && state.loser === s;
      const isWinner = state.winner === s;
      const isTurn = state.winner === null && state.turn === s;
      const isTarget = state.winner === null && state.drawTarget === s;

      let scoreText = `${cnt} 張`;
      let scoreTone = cnt === 1 ? 'warm' : 'accent';
      if (isLoser) {
        scoreText = '🤡 鬼牌';
        scoreTone = 'danger';
      } else if (resigned) {
        scoreText = '🏳️ 認輸';
        scoreTone = 'muted';
      } else if (escaped) {
        scoreText = '🎉 已脫身';
        scoreTone = 'ok';
      }

      let statusText = '等待中';
      if (isWinner) {
        statusText = '🏆 率先脫身';
      } else if (isLoser) {
        statusText = '🃏 留著鬼牌';
      } else if (resigned) {
        statusText = '已退出對局';
      } else if (escaped) {
        statusText = `第 ${escapedIdx + 1} 位脫身`;
      } else if (isTurn) {
        statusText = '▶ 抽牌回合';
      } else if (isTarget) {
        statusText = '🎯 被抽牌對象';
      }

      hudItems.push({
        name: nameOf(s),
        avatar: p.avatar || '👤',
        active: isTurn,
        self: s === viewerSide,
        alert: isLoser || (cnt === 1 && !escaped && !resigned && state.winner === null),
        dimmed: escaped || resigned,
        scoreText,
        scoreTone,
        scoreTitle: escaped ? '已清空手牌脫身' : `剩餘 ${cnt} 張牌`,
        statusText,
        extraHtml: renderMiniCardBackFan(cnt, { alert: cnt === 1 && !escaped && !resigned }),
      });
    }

    // 2. Center Target Zone / Game Over Summary
    let targetZoneHtml = '';
    if (state.winner === null && state.drawTarget !== null) {
      const targetSide = state.drawTarget;
      const targetCount = state.handCounts[targetSide] ?? 0;
      const targetName = escapeHtml(nameOf(targetSide));
      const turnName = escapeHtml(nameOf(state.turn));

      let promptText = `等待 ${turnName} 從 ${targetName} 抽牌`;
      if (canDraw) {
        promptText = `點擊任一張牌從 ${targetName} 手中抽取！`;
      } else if (isLocal && needPrivacyCover) {
        promptText = `請先在下方查看 ${turnName} 的手牌，再點擊抽牌`;
      }

      const backs = [];
      for (let i = 0; i < targetCount; i += 1) {
        backs.push(renderPlayingCard(
          { hidden: true },
          {
            interactive: canDraw,
            disabled: !canDraw,
            dataAttr: `data-draw-idx="${i}"`,
            title: `抽取第 ${i + 1} 張牌`,
          },
        ));
      }

      targetZoneHtml = `
        <div class="om-target-zone">
          <div class="pc-felt-pill">🎯 ${targetName} 的手牌（${targetCount} 張）· ${promptText}</div>
          <div class="om-draw-fan" data-motion-anchor="draw-fan" role="group" aria-label="${targetName} 的背面手牌">
            ${backs.join('') || '<span class="muted">無可抽手牌</span>'}
          </div>
        </div>
      `;
    } else if (state.winner !== null) {
      const loserCard = state.loser !== null ? state.hands[state.loser]?.[0] : null;
      const winnerLabel = typeof state.winner === 'number'
        ? `🏆 ${escapeHtml(nameOf(state.winner))} 率先脫身獲勝！`
        : '🤝 本局平手結束！';
      const loserLabel = state.loser !== null
        ? `🤡 ${escapeHtml(nameOf(state.loser))} 成為最後的鬼牌輸家`
        : '';
      const rankList = state.escapedOrder
        .map((s, idx) => `#${idx + 1} ${escapeHtml(nameOf(s))}`)
        .join(' → ');

      targetZoneHtml = `
        <div class="om-target-zone">
          <div class="pc-felt-pill">${winnerLabel}</div>
          ${loserLabel ? `<div class="pc-combo-chip invalid">${loserLabel}</div>` : ''}
          ${loserCard ? `<div class="pc-cards-row">${renderPlayingCard(loserCard, { compact: true, title: formatCardLabel(loserCard) })}</div>` : ''}
          ${rankList ? `<div class="pc-felt-pill">脫身順位：${rankList}</div>` : ''}
        </div>
      `;
    }

    // 3. Compact Last Draw Strip
    let lastDrawHtml = '';
    if (state.lastDraw) {
      const ld = state.lastDraw;
      const drawerName = escapeHtml(nameOf(ld.drawer));
      const targetName = escapeHtml(nameOf(ld.target));
      if (ld.paired && ld.pairCards?.length) {
        const pairHtml = ld.pairCards
          .map((c) => renderPlayingCard(c, { mini: true, title: formatCardLabel(c) }))
          .join('');
        lastDrawHtml = `
          <div class="pc-action-bar" data-motion-anchor="discard">
            <span class="pc-combo-chip valid">✨ 配對成功丟棄！</span>
            <span class="pc-felt-pill">${drawerName} 抽自 ${targetName}</span>
            <div class="pc-cards-row">${pairHtml}</div>
          </div>
        `;
      } else {
        const card = ld.drawnCard || { hidden: true };
        const detail = card.hidden ? '抽了 1 張牌（未配對）' : `抽到 ${escapeHtml(formatCardShort(card))}（未配對）`;
        lastDrawHtml = `
          <div class="pc-action-bar" data-motion-anchor="discard">
            <span class="pc-felt-pill">🃏 ${drawerName} ← ${targetName}：${detail}</span>
            <div class="pc-cards-row">${renderPlayingCard(card, { mini: true, title: formatCardLabel(card) })}</div>
          </div>
        `;
      }
    }

    // 4. Dock Event Text (real names)
    const resolvedEvent = escapeHtml(
      String(state.lastEvent || '').replace(/玩家\s*(\d+)/g, (_, num) => nameOf(Number(num) - 1)),
    );

    // 5. Hand Zone (with privacy gate & shuffle button)
    const myHand = viewerSide >= 0 ? (state.hands[viewerSide] || []) : [];
    const viewerEscaped = viewerSide >= 0 && state.escapedOrder.includes(viewerSide);
    const viewerResigned = viewerSide >= 0 && state.resignedSides.includes(viewerSide);
    const canShuffle = !isSpectator
      && state.winner === null
      && viewerSide >= 0
      && !needPrivacyCover
      && !viewerEscaped
      && !viewerResigned
      && myHand.length >= 2;

    let handBodyHtml = '';
    if (isSpectator) {
      handBodyHtml = `
        <div class="table-privacy-gate">
          <div>👁️ 觀戰模式：各玩家手牌保密中，抽牌動態與剩餘張數即時同步！</div>
        </div>
      `;
    } else if (needPrivacyCover) {
      const vName = escapeHtml(nameOf(viewerSide));
      handBodyHtml = `
        <div class="table-privacy-gate">
          <div>請將裝置交給 <strong>${vName}</strong></div>
          <button type="button" class="btn btn-primary btn-sm" data-action="reveal-hand">
            👁️ 查看 ${vName} 的手牌（${myHand.length} 張）
          </button>
        </div>
      `;
    } else if (myHand.length === 0) {
      handBodyHtml = `<div class="table-privacy-gate"><div>${viewerEscaped ? '🎉 你已清空手牌成功脫身！' : '目前無手牌'}</div></div>`;
    } else {
      handBodyHtml = `
        <div class="pc-hand-row">
          ${myHand.map((card) => renderPlayingCard(card, {
            interactive: false,
            title: formatCardLabel(card),
          })).join('')}
        </div>
      `;
    }

    const handTitle = isSpectator
      ? '👁️ 觀戰視角'
      : `${escapeHtml(nameOf(viewerSide))} 的手牌 · ${myHand.length} 張${myHand.some((c) => c.suit === 'joker') && !needPrivacyCover ? '（⚠️ 持有鬼牌）' : ''}`;

    const handControls = [
      canShuffle
        ? '<button type="button" class="btn btn-sm" data-action="shuffle-hand">🔀 洗亂我的手牌</button>'
        : '',
      isLocal && !needPrivacyCover && state.winner === null
        ? '<button type="button" class="btn btn-sm" data-action="hide-hand">遮蔽手牌</button>'
        : '',
    ].filter(Boolean).join('');

    this.tableEl.innerHTML = `
      ${renderPlayerHudStrip(hudItems)}

      <div class="pc-felt-mat">
        <div class="pc-felt-head" data-motion-anchor="felt-head">
          <span class="pc-felt-pill">🃏 抽鬼牌 · 已配對丟棄 ${state.discardedPairCount} / 26 對</span>
          <span class="pc-felt-pill">${state.winner === null ? `已脫身 ${state.escapedOrder.length} / ${state.playerCount - 1} 人` : '本局已結算'}</span>
        </div>
        ${targetZoneHtml}
        ${lastDrawHtml}
      </div>

      <div class="fixed-action-dock">
        <span class="dock-status-text">${resolvedEvent}</span>
      </div>

      <div class="hf-zone fixed-hand-dock" data-motion-anchor="hand">
        <div class="hf-zone-label" style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
          <span>${handTitle}</span>
          ${handControls ? `<div class="pc-action-bar" style="gap:6px;">${handControls}</div>` : ''}
        </div>
        ${handBodyHtml}
      </div>
    `;
  }

  destroy() {
    this._flights.destroy();
    this.mount.innerHTML = '';
  }
}
