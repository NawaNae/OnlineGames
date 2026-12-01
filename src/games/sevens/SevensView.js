import { renderPlayerHudStrip } from '../../ui/PlayerHud.js';
import {
  SUIT_META,
  formatCardLabel,
  formatCardShort,
  formatRank,
  renderMiniCardBackFan,
  renderPlayingCard,
} from '../shared/playingCards.js';
import { CardFlightManager, captureAnchorRects } from '../shared/cardMotion.js';
import { SEVENS_SUITS, getPlayableCards } from './SevensModel.js';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function countPlayedOnLanes(lanes) {
  let total = 0;
  for (const suit of SEVENS_SUITS) {
    const lane = lanes?.[suit];
    if (lane) {
      total += lane.high - lane.low + 1;
    }
  }
  return total;
}

export class SevensView {
  constructor(mount, hooks = {}) {
    this.mount = mount;
    this.hooks = hooks;
    this.lastState = null;
    this.lastCtx = null;
    this.localRevealedTurn = null;
    this._lastAnimSeq = 0;
    this._flights = new CardFlightManager();

    this.mount.innerHTML = '<div class="pc-table" id="sv-table"></div>';
    this.tableEl = this.mount.querySelector('#sv-table');
    this.tableEl.addEventListener('click', (ev) => this._onClick(ev));
  }

  _onClick(ev) {
    if (!this.lastState || !this.lastCtx) return;
    const state = this.lastState;
    const { localSide, dispatch } = this.lastCtx;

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

    if (localSide === -1 || state.winner !== null) return;
    if (localSide !== null && localSide !== state.turn) return;

    const cardBtn = ev.target.closest('button[data-card-id][data-action-type]');
    if (!cardBtn || cardBtn.disabled) return;

    const actionType = cardBtn.dataset.actionType;
    const cardId = cardBtn.dataset.cardId;
    if (actionType === 'play' || actionType === 'cover') {
      dispatch({ type: actionType, side: state.turn, cardId });
    }
  }

  render(state, ctx) {
    const preRects = captureAnchorRects(this.tableEl);
    const prev = this.lastState;
    if (prev && (prev.turn !== state.turn || (state.isFirstMove && !prev.isFirstMove))) {
      this.localRevealedTurn = null;
    }
    if ((state.actionSeq || 0) === 0 && this._lastAnimSeq > 0) {
      this._flights.cancel({ notify: true });
      this._lastAnimSeq = 0;
    }
    this.lastState = state;
    this.lastCtx = ctx;
    this._renderNow();

    if (ctx.roomPhase !== 'lobby' && (state.actionSeq || 0) > this._lastAnimSeq && state.lastPlayed) {
      this._lastAnimSeq = state.actionSeq;
      this._playMoveFlight(state.lastPlayed, preRects);
    }
  }

  _playMoveFlight(lp, preRects) {
    const ctx = this.lastCtx || {};
    const players = ctx.players || [];
    const nameOf = (s) => (ctx.getPlayerName ? ctx.getPlayerName(s) : (players[s]?.nickname || `座位 ${s + 1}`));
    const isSelfOrigin = ctx.localSide === null || ctx.localSide === lp.side;
    const fromSpec = isSelfOrigin
      ? [lp.card ? `card:${lp.card.id}` : null, 'hand', `player-${lp.side}`].filter(Boolean)
      : [`player-${lp.side}`];

    if (lp.action === 'play' && lp.card) {
      this._flights.play(
        this.tableEl,
        [{
          from: fromSpec,
          to: [`slot-${lp.card.suit}-${lp.card.rank}`],
          cardHtml: renderPlayingCard(lp.card, { compact: true }),
          durationMs: 440,
          label: `${nameOf(lp.side)} ➜ ${formatCardShort(lp.card)}`,
        }],
        {
          reduced: ctx.motionMode === 'reduced',
          preRects,
          onBusyChange: (busy) => ctx.onAnimationStateChange?.(busy),
        },
      );
    } else if (lp.action === 'cover') {
      this._flights.play(
        this.tableEl,
        [{
          from: fromSpec,
          to: [`player-${lp.side}`],
          cardHtml: renderPlayingCard({ hidden: true }, { compact: true }),
          durationMs: 420,
          label: `${nameOf(lp.side)} 蓋牌`,
        }],
        {
          reduced: ctx.motionMode === 'reduced',
          preRects,
          onBusyChange: (busy) => ctx.onAnimationStateChange?.(busy),
        },
      );
    }
  }

  _renderNow() {
    const state = this.lastState;
    const ctx = this.lastCtx;
    if (!state || !ctx) return;

    const players = ctx.players || [];
    const nameOf = (s) => (ctx.getPlayerName ? ctx.getPlayerName(s) : (players[s]?.nickname || `座位 ${s + 1}`));
    const isLocal = ctx.localSide === null;
    const isSpectator = ctx.localSide === -1;
    const viewerSide = isSpectator ? -1 : (isLocal ? state.turn : ctx.localSide);
    const canAct = !isSpectator && state.winner === null && (isLocal || ctx.localSide === state.turn);
    const needPrivacyCover = isLocal && state.winner === null && this.localRevealedTurn !== state.turn;

    const myHand = viewerSide >= 0 ? (state.hands[viewerSide] || []) : [];
    const myCovered = viewerSide >= 0 ? (state.covered[viewerSide] || []) : [];
    const myCoveredCount = viewerSide >= 0 ? (state.coveredCounts[viewerSide] ?? myCovered.length) : 0;
    const myPenalty = viewerSide >= 0 ? state.penalties[viewerSide] : null;

    const playableCards = canAct && !needPrivacyCover
      ? getPlayableCards(myHand, state.lanes, state.isFirstMove)
      : [];
    const playableIds = new Set(playableCards.map((c) => c.id));
    const mustCover = canAct && !needPrivacyCover && myHand.length > 0 && playableCards.length === 0;

    // 1. Player HUD strip
    const hudItems = [];
    for (let s = 0; s < state.playerCount; s += 1) {
      const p = players[s] || { nickname: nameOf(s), avatar: '👤' };
      const cnt = state.handCounts[s] ?? 0;
      const covCnt = state.coveredCounts[s] ?? 0;
      const pen = state.penalties[s];
      const resigned = state.resignedSides.includes(s);
      const isTurn = state.winner === null && state.turn === s;
      const isViewer = s === viewerSide;
      const canSeePenalty = pen !== null && pen !== undefined
        && (state.winner !== null || (isViewer && !needPrivacyCover));

      let statusText = `手牌 ${cnt} 張 · 蓋 ${covCnt} 張`;
      if (resigned) {
        statusText = '已退出本局';
      } else if (state.winner === s) {
        statusText = `🏆 最低扣分勝出（蓋 ${covCnt} 張）`;
      } else if (state.winner === 'draw') {
        statusText = `🤝 平手（蓋 ${covCnt} 張）`;
      } else if (isTurn) {
        statusText = `▶ 出牌中 · 手牌 ${cnt} 張 · 蓋 ${covCnt} 張`;
      } else if (cnt === 0) {
        statusText = `已出完 · 蓋 ${covCnt} 張`;
      }

      hudItems.push({
        name: nameOf(s),
        avatar: p.avatar || '👤',
        self: isViewer,
        active: isTurn,
        dimmed: resigned,
        alert: isTurn && isViewer && mustCover,
        scoreText: canSeePenalty ? `扣 ${pen} 點` : `蓋 ${covCnt} 張`,
        scoreTitle: canSeePenalty ? `累計蓋牌扣分 ${pen} 點` : `已蓋牌 ${covCnt} 張`,
        scoreTone: state.winner === s ? 'ok' : (covCnt > 0 ? 'warm' : 'accent'),
        statusText,
        extraHtml: renderMiniCardBackFan(cnt),
      });
    }

    // 2. 4-Suit Sevens Board
    const playedCount = countPlayedOnLanes(state.lanes);
    const openedSuitsCount = SEVENS_SUITS.filter((suit) => Boolean(state.lanes[suit])).length;
    const boardRowsHtml = SEVENS_SUITS.map((suit) => {
      const meta = SUIT_META[suit];
      const colorCls = meta.color === 'red' ? 'is-red' : 'is-black';
      const lane = state.lanes[suit];

      const slotsHtml = [];
      for (let rank = 1; rank <= 13; rank += 1) {
        const isFilled = Boolean(lane && rank >= lane.low && rank <= lane.high);
        const isNext = state.winner === null && !isFilled && (
          state.isFirstMove
            ? (suit === 'spades' && rank === 7)
            : (!lane ? rank === 7 : (rank === lane.low - 1 || rank === lane.high + 1))
        );
        const isLast = Boolean(
          state.lastPlayed?.action === 'play'
          && state.lastPlayed.card?.suit === suit
          && state.lastPlayed.card?.rank === rank,
        );

        const slotCls = [
          'sv-slot',
          isFilled ? `is-filled ${colorCls}` : '',
          isNext ? 'is-next' : '',
          isLast ? 'is-last' : '',
        ].filter(Boolean).join(' ');

        const rankLabel = formatRank(rank);
        const slotTitle = `${meta.zh}${rankLabel}${isFilled ? '（已排上）' : (isNext ? '（可接龍）' : '')}`;
        slotsHtml.push(`<div class="${slotCls}" data-motion-anchor="slot-${suit}-${rank}" title="${escapeHtml(slotTitle)}" aria-label="${escapeHtml(slotTitle)}">${rankLabel}</div>`);
      }

      return `
        <div class="sv-suit-row" role="row" aria-label="${meta.zh}花色列">
          <div class="sv-suit-badge ${colorCls}" aria-hidden="true">${meta.symbol}</div>
          <div class="sv-rank-track">${slotsHtml.join('')}</div>
        </div>
      `;
    }).join('');

    const turnPillText = state.winner === null
      ? (state.isFirstMove ? `首手：${nameOf(state.turn)}（♠7）` : `輪到：${nameOf(state.turn)}`)
      : (state.winner === 'draw' ? '🤝 平手結束' : `🏆 勝者：${nameOf(state.winner)}`);

    // 3. Action Dock
    const resolvedLog = String(state.lastEvent || '').replace(/玩家\s*(\d+)/g, (_, num) => nameOf(Number(num) - 1));
    let dockTone = '';
    let dockHtml = `<span class="dock-status-text">${escapeHtml(resolvedLog)}</span>`;

    if (state.winner === null && mustCover) {
      dockTone = 'is-alert';
      dockHtml = '<span class="dock-status-text">⚠️ 無牌可出！請點擊一張手牌進行蓋牌（點數越低扣分越少）</span>';
    } else if (state.winner === null && canAct && !needPrivacyCover && state.isFirstMove) {
      dockTone = 'is-accent';
      dockHtml = `<span class="dock-status-text">✨ 由 ${escapeHtml(nameOf(state.turn))} 先手開局！請點擊黑桃 7（♠7）出牌。</span>`;
    } else if (state.winner === null && state.lastPlayed?.action === 'play' && state.lastPlayed.card) {
      dockHtml = `
        <span class="dock-status-text">${escapeHtml(resolvedLog)}</span>
        <span class="pc-combo-chip valid">最新：${escapeHtml(formatCardShort(state.lastPlayed.card))}</span>
      `;
    }

    // 4. Hand Zone & Endgame Summary
    let handBodyHtml = '';
    if (state.winner !== null) {
      const summaryRows = [];
      for (let s = 0; s < state.playerCount; s += 1) {
        const cov = state.covered[s] || [];
        const pen = state.penalties[s] ?? 0;
        const resigned = state.resignedSides.includes(s);
        const tag = state.winner === s ? '🏆 勝出' : (resigned ? '已退出' : '');
        const cardsHtml = cov.length > 0
          ? `<div class="pc-cards-row">${cov.map((c) => renderPlayingCard(c, { mini: true })).join('')}</div>`
          : '<span class="muted">無蓋牌（0 點）</span>';
        summaryRows.push(`
          <div style="display:flex;flex-direction:column;gap:4px;padding:6px 0;border-bottom:1px solid var(--border-subtle);">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
              <strong>${escapeHtml(nameOf(s))} ${tag ? `<span class="pc-combo-chip valid">${tag}</span>` : ''}</strong>
              <span>蓋牌 ${cov.length} 張 · 扣 <strong>${pen}</strong> 點</span>
            </div>
            ${cardsHtml}
          </div>
        `);
      }
      handBodyHtml = `<div style="display:flex;flex-direction:column;gap:4px;">${summaryRows.join('')}</div>`;
    } else if (isSpectator) {
      handBodyHtml = '<div class="table-privacy-gate"><div>👁️ 觀戰模式：各玩家手牌與蓋牌點數保密中，終局時將一併公開計分！</div></div>';
    } else if (needPrivacyCover) {
      handBodyHtml = `
        <div class="table-privacy-gate">
          <div>請將裝置交給 <strong>${escapeHtml(nameOf(viewerSide))}</strong></div>
          <button type="button" class="btn btn-primary btn-sm" data-action="reveal-hand">👁️ 查看 ${escapeHtml(nameOf(viewerSide))} 的手牌（${myHand.length} 張）</button>
        </div>
      `;
    } else {
      const coverAlertHtml = mustCover
        ? '<div class="pc-action-bar" style="margin-bottom:8px;"><span class="pc-combo-chip invalid">⚠️ 無牌可出！請點擊一張手牌進行蓋牌（點數越低扣分越少）</span></div>'
        : '';

      const cardsHtml = myHand.length > 0
        ? myHand.map((card) => {
          if (mustCover) {
            return renderPlayingCard(card, {
              interactive: true,
              playable: true,
              badge: `-${card.rank}點`,
              dataAttr: 'data-action-type="cover"',
              title: `蓋牌 ${formatCardLabel(card)}（扣 ${card.rank} 點）`,
            });
          }
          const isPlayable = canAct && playableIds.has(card.id);
          return renderPlayingCard(card, {
            interactive: canAct,
            playable: isPlayable,
            dimmed: canAct && !isPlayable,
            disabled: canAct && !isPlayable,
            dataAttr: isPlayable ? 'data-action-type="play"' : '',
            title: isPlayable ? `打出 ${formatCardLabel(card)}` : formatCardLabel(card),
          });
        }).join('')
        : '<span class="muted">本局手牌已出完，等待其他玩家結束回合。</span>';

      const ownCoveredHtml = myCovered.length > 0
        ? `
          <div style="margin-top:8px;display:flex;flex-wrap:wrap;align-items:center;gap:6px;">
            <span class="muted" style="font-size:0.8rem;">已蓋牌（${myCoveredCount} 張 · 扣 ${myPenalty ?? 0} 點）：</span>
            ${myCovered.map((c) => `<span class="pc-combo-chip">${escapeHtml(formatCardShort(c))} (-${c.rank})</span>`).join('')}
          </div>
        `
        : '';

      handBodyHtml = `
        ${coverAlertHtml}
        <div class="pc-hand-row">${cardsHtml}</div>
        ${ownCoveredHtml}
      `;
    }

    const handLabelLeft = state.winner !== null
      ? '終局蓋牌與扣分結算（扣分最低獲勝）'
      : (isSpectator
        ? '👁️ 觀戰視角'
        : `${escapeHtml(nameOf(viewerSide))} 的手牌 · ${myHand.length} 張${!needPrivacyCover && myPenalty !== null ? ` · 蓋牌 ${myCoveredCount} 張（扣 ${myPenalty} 點）` : ''}`);

    this.tableEl.innerHTML = `
      ${renderPlayerHudStrip(hudItems)}

      <div class="pc-felt-mat">
        <div class="pc-felt-head">
          <span class="pc-felt-pill">已排上 ${playedCount} / 52 張</span>
          <span class="pc-felt-pill">已開花色 ${openedSuitsCount} / 4</span>
          <span class="pc-felt-pill">${escapeHtml(turnPillText)}</span>
        </div>
        <div class="sv-board" role="grid" aria-label="排七四花色接龍牌面">
          ${boardRowsHtml}
        </div>
      </div>

      <div class="fixed-action-dock ${dockTone}">
        ${dockHtml}
      </div>

      <div class="hf-zone fixed-hand-dock" data-motion-anchor="hand">
        <div class="hf-zone-label" style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
          <span>${handLabelLeft}</span>
          ${isLocal && !needPrivacyCover && state.winner === null ? '<button type="button" class="btn btn-sm" data-action="hide-hand">遮蔽手牌</button>' : ''}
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
