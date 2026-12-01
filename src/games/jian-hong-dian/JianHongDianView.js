import { renderPlayerHudStrip } from '../../ui/PlayerHud.js';
import {
  renderPlayingCard,
  renderMiniCardBackFan,
  formatCardShort,
} from '../shared/playingCards.js';
import { CardFlightManager, captureAnchorRects } from '../shared/cardMotion.js';
import { canCardsMatch, getCardRedPoints } from './JianHongDianModel.js';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function redBadge(card) {
  const pts = getCardRedPoints(card);
  return pts > 0 ? `+${pts}` : '';
}

export class JianHongDianView {
  constructor(mount, hooks = {}) {
    this.mount = mount;
    this.hooks = hooks;
    this.lastState = null;
    this.lastCtx = null;
    this.localRevealedTurn = null;
    this.prevTurn = null;
    this.hoveredHandId = null;
    this._lastAnimSeq = 0;
    this._flights = new CardFlightManager();

    this.tableEl = document.createElement('div');
    this.tableEl.className = 'pc-table jhd-table';
    this.mount.innerHTML = '';
    this.mount.appendChild(this.tableEl);

    this._onClick = this._onClick.bind(this);
    this._onPointerOver = this._onPointerOver.bind(this);
    this._onPointerOut = this._onPointerOut.bind(this);
    this.tableEl.addEventListener('click', this._onClick);
    this.tableEl.addEventListener('pointerover', this._onPointerOver);
    this.tableEl.addEventListener('pointerout', this._onPointerOut);
  }

  _updateFieldHoverHighlight() {
    const state = this.lastState;
    if (!state || state.phase !== 'play_hand' || state.winner !== null) return;
    const ctx = this.lastCtx;
    const isSpectator = ctx?.localSide === -1;
    const viewerSide = isSpectator ? -1 : (ctx?.localSide !== null ? ctx.localSide : state.turn);
    const hand = viewerSide >= 0 ? (state.hands[viewerSide] || []) : [];
    const hoveredCard = this.hoveredHandId ? hand.find((c) => c.id === this.hoveredHandId) : null;

    const fieldNodes = this.tableEl.querySelectorAll('[data-field-id]');
    for (const el of fieldNodes) {
      const fid = el.dataset.fieldId;
      const fieldCard = state.field.find((c) => c.id === fid);
      const isMatch = Boolean(hoveredCard && fieldCard && canCardsMatch(hoveredCard, fieldCard));
      el.classList.toggle('playable', isMatch);
    }
  }

  _onPointerOver(ev) {
    const btn = ev.target.closest('button[data-zone="hand"][data-card-id]');
    if (!btn) return;
    const id = btn.dataset.cardId;
    if (this.hoveredHandId !== id) {
      this.hoveredHandId = id;
      this._updateFieldHoverHighlight();
    }
  }

  _onPointerOut(ev) {
    const btn = ev.target.closest('button[data-zone="hand"][data-card-id]');
    if (!btn) return;
    const related = ev.relatedTarget?.closest?.('button[data-zone="hand"][data-card-id]');
    if (related === btn) return;
    if (!related) {
      this.hoveredHandId = null;
      this._updateFieldHoverHighlight();
    }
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

    const isLocal = localSide === null;
    if (isLocal && this.localRevealedTurn !== state.turn) return;

    const fieldBtn = ev.target.closest('button[data-zone="field"][data-card-id]');
    if (fieldBtn && (state.phase === 'choose_hand_match' || state.phase === 'choose_deck_match')) {
      this.hoveredHandId = null;
      dispatch({ type: 'chooseMatch', side: state.turn, fieldCardId: fieldBtn.dataset.cardId });
      return;
    }

    const handBtn = ev.target.closest('button[data-zone="hand"][data-card-id]');
    if (handBtn && state.phase === 'play_hand') {
      this.hoveredHandId = null;
      dispatch({ type: 'playCard', side: state.turn, cardId: handBtn.dataset.cardId });
    }
  }

  render(state, ctx) {
    const preRects = captureAnchorRects(this.tableEl);
    if (this.prevTurn !== null && this.prevTurn !== state.turn) {
      this.localRevealedTurn = null;
      this.hoveredHandId = null;
    }
    if ((state.actionSeq || 0) === 0 && this._lastAnimSeq > 0) {
      this._flights.cancel({ notify: true });
      this._lastAnimSeq = 0;
    }
    this.prevTurn = state.turn;
    this.lastState = state;
    this.lastCtx = ctx;
    this._renderNow();

    if (ctx.roomPhase !== 'lobby' && (state.actionSeq || 0) > this._lastAnimSeq && state.lastMoves?.length) {
      this._lastAnimSeq = state.actionSeq;
      this._playMoveFlights(state.lastMoves, preRects);
    }
  }

  _playMoveFlights(moves, preRects) {
    const ctx = this.lastCtx || {};
    const players = ctx.players || [];
    const nameOf = (s) => (ctx.getPlayerName ? ctx.getPlayerName(s) : (players[s]?.nickname || `座位 ${s + 1}`));
    const flights = [];
    let delay = 0;

    for (const m of moves) {
      if (!m?.card) continue;
      const isSelfOrigin = ctx.localSide === null || ctx.localSide === m.side;
      const handFrom = isSelfOrigin
        ? [`card:${m.card.id}`, 'hand', `player-${m.side}`]
        : [`player-${m.side}`];
      const captureTo = [`capture-${m.side}`, `player-${m.side}`];

      if (m.kind === 'hand_to_field') {
        flights.push({
          from: handFrom,
          to: [`card:${m.card.id}`, 'field'],
          cardHtml: renderPlayingCard(m.card, { compact: true, badge: redBadge(m.card) }),
          delayMs: delay,
          durationMs: 420,
          label: `${nameOf(m.side)} ➜ 桌面`,
        });
        delay += 460;
      } else if (m.kind === 'hand_pending') {
        flights.push({
          from: handFrom,
          to: ['pending', 'field'],
          cardHtml: renderPlayingCard(m.card, { compact: true, badge: redBadge(m.card) }),
          delayMs: delay,
          durationMs: 400,
          label: `${nameOf(m.side)} ➜ 選擇配對`,
        });
        delay += 420;
      } else if (m.kind === 'hand_capture') {
        const fieldSpot = m.targetCard ? [`card:${m.targetCard.id}`, 'field'] : ['field'];
        flights.push({
          from: handFrom,
          to: fieldSpot,
          cardHtml: renderPlayingCard(m.card, { compact: true, badge: redBadge(m.card) }),
          delayMs: delay,
          durationMs: 360,
          label: `${nameOf(m.side)} 配對`,
        });
        delay += 260;
        flights.push({
          from: fieldSpot,
          to: captureTo,
          cardHtml: renderPlayingCard(m.card, { compact: true, badge: redBadge(m.card) }),
          delayMs: delay,
          durationMs: 420,
          label: `吃進 ➜ ${nameOf(m.side)}`,
        });
        if (m.targetCard) {
          flights.push({
            from: fieldSpot,
            to: captureTo,
            cardHtml: renderPlayingCard(m.targetCard, { compact: true, badge: redBadge(m.targetCard) }),
            delayMs: delay + 65,
            durationMs: 420,
          });
        }
        delay += 480;
      } else if (m.kind === 'deck_to_field') {
        flights.push({
          from: ['deck'],
          to: [`card:${m.card.id}`, 'field'],
          cardHtml: renderPlayingCard(m.card, { compact: true, badge: redBadge(m.card) }),
          delayMs: delay,
          durationMs: 450,
          flip: true,
          label: '牌堆翻牌 ➜ 桌面',
        });
        delay += 460;
      } else if (m.kind === 'deck_pending') {
        flights.push({
          from: ['deck'],
          to: ['pending', 'field'],
          cardHtml: renderPlayingCard(m.card, { compact: true, badge: redBadge(m.card) }),
          delayMs: delay,
          durationMs: 440,
          flip: true,
          label: '牌堆翻牌 ➜ 選擇配對',
        });
        delay += 460;
      } else if (m.kind === 'deck_capture') {
        const fieldSpot = m.targetCard ? [`card:${m.targetCard.id}`, 'field'] : ['field'];
        flights.push({
          from: ['deck'],
          to: fieldSpot,
          cardHtml: renderPlayingCard(m.card, { compact: true, badge: redBadge(m.card) }),
          delayMs: delay,
          durationMs: 390,
          flip: true,
          label: '牌堆翻牌配對',
        });
        delay += 280;
        flights.push({
          from: fieldSpot,
          to: captureTo,
          cardHtml: renderPlayingCard(m.card, { compact: true, badge: redBadge(m.card) }),
          delayMs: delay,
          durationMs: 420,
          label: `翻牌吃進 ➜ ${nameOf(m.side)}`,
        });
        if (m.targetCard) {
          flights.push({
            from: fieldSpot,
            to: captureTo,
            cardHtml: renderPlayingCard(m.targetCard, { compact: true, badge: redBadge(m.targetCard) }),
            delayMs: delay + 65,
            durationMs: 420,
          });
        }
        delay += 480;
      }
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
      ctx.getPlayerName ? ctx.getPlayerName(s) : (players[s]?.nickname || `座位 ${s + 1}`)
    );

    const isLocal = ctx.localSide === null;
    const isSpectator = ctx.localSide === -1;
    const viewerSide = isSpectator ? -1 : (isLocal ? state.turn : ctx.localSide);
    const canAct = !isSpectator
      && state.winner === null
      && (isLocal || ctx.localSide === state.turn)
      && !state.resignedSides.includes(state.turn);

    const needPrivacyCover = isLocal && state.winner === null && this.localRevealedTurn !== state.turn;
    const isChoosePhase = state.phase === 'choose_hand_match' || state.phase === 'choose_deck_match';
    const candidateSet = new Set(state.matchCandidates || []);

    const myHand = viewerSide >= 0 ? (state.hands[viewerSide] || []) : [];
    const hoveredCard = state.phase === 'play_hand' && this.hoveredHandId
      ? myHand.find((c) => c.id === this.hoveredHandId)
      : null;

    // 1. Player HUD Strip
    const maxScore = Math.max(...state.scores, 0);
    const hudItems = [];
    for (let s = 0; s < state.playerCount; s += 1) {
      const p = players[s] || { nickname: nameOf(s), avatar: '👤', isSelf: false };
      const sc = state.scores[s] || 0;
      const capCards = state.captured[s] || [];
      const redCount = capCards.filter((c) => getCardRedPoints(c) > 0).length;
      const isResigned = state.resignedSides.includes(s);
      const isActive = state.winner === null && state.turn === s;
      const isLeading = sc > 0 && sc === maxScore;

      hudItems.push({
        name: p.nickname || nameOf(s),
        avatar: p.avatar || '👤',
        self: Boolean(p.isSelf),
        active: isActive,
        dimmed: isResigned,
        scoreText: `${sc} 分`,
        scoreTone: (sc >= 40 || isLeading) ? 'danger' : 'accent',
        scoreTitle: `目前紅點總分 ${sc} 分`,
        statusText: isResigned
          ? '已認輸'
          : `已吃 ${capCards.length} 張 · 紅牌 ${redCount} 張`,
        extraHtml: renderMiniCardBackFan(state.handCounts[s], {
          alert: state.winner === null && state.handCounts[s] === 1,
        }),
      });
    }

    // 2. Choose-match spotlight banner
    let spotlightHtml = '';
    if (state.winner === null && isChoosePhase && state.pendingCard) {
      const phaseTag = state.phase === 'choose_hand_match' ? '手牌配對' : '翻牌配對';
      const actorName = escapeHtml(nameOf(state.turn));
      const promptText = canAct && !needPrivacyCover
        ? '請點擊下方發光桌面牌進行配對吃進（紅牌得分！）'
        : `等待 ${actorName} 選擇桌面配對牌…`;
      spotlightHtml = `
        <div class="pc-action-bar" data-motion-anchor="pending" role="status" aria-live="polite" style="margin-bottom:10px;justify-content:center;gap:12px;">
          ${renderPlayingCard(state.pendingCard, { compact: true, badge: redBadge(state.pendingCard) })}
          <div style="display:flex;flex-direction:column;gap:4px;">
            <span class="pc-combo-chip valid">${phaseTag} · ${escapeHtml(formatCardShort(state.pendingCard))}</span>
            <strong>${promptText}</strong>
          </div>
        </div>
      `;
    }

    // 3. Field cards row
    const fieldCardsHtml = state.field.length
      ? state.field.map((card) => {
          const isCandidate = isChoosePhase && candidateSet.has(card.id);
          const isHoverMatch = !isChoosePhase && Boolean(hoveredCard && canCardsMatch(hoveredCard, card));
          const interactive = isChoosePhase && canAct && !needPrivacyCover && isCandidate;
          return renderPlayingCard(card, {
            interactive,
            playable: isCandidate || isHoverMatch,
            dimmed: isChoosePhase && !isCandidate,
            badge: redBadge(card),
            dataAttr: `data-field-id="${card.id}" data-card-id="${card.id}"${interactive ? ' data-zone="field"' : ''}`,
          });
        }).join('')
      : '<span class="muted">桌面目前無牌</span>';

    const lastFlippedPill = state.lastFlipped && !isChoosePhase
      ? `<span class="pc-felt-pill">翻出：${escapeHtml(formatCardShort(state.lastFlipped))}</span>`
      : '';

    // 4. Resolved event text for action dock
    const resolvedEvent = escapeHtml(
      String(state.lastEvent || '').replace(/玩家\s*(\d+)/g, (_, num) => nameOf(Number(num) - 1)),
    );
    const dockTone = state.winner !== null ? '' : (isChoosePhase && canAct ? 'is-accent' : '');

    // 5. Hand dock
    let handHtml = '';
    if (isSpectator) {
      handHtml = `
        <div class="table-privacy-gate">
          <div>👁️ 觀戰模式：各玩家手牌保密中，桌面配對與紅點分數即時同步！</div>
        </div>
      `;
    } else if (needPrivacyCover) {
      const safeName = escapeHtml(nameOf(viewerSide));
      handHtml = `
        <div class="table-privacy-gate">
          <div>請將裝置交給 <strong>${safeName}</strong></div>
          <button type="button" class="btn btn-primary btn-sm" data-action="reveal-hand">
            👁️ 查看 ${safeName} 的手牌（${myHand.length} 張）
          </button>
        </div>
      `;
    } else {
      const handInteractive = canAct && state.phase === 'play_hand';
      handHtml = `
        <div class="pc-hand-row">
          ${myHand.map((card) => {
            const hasFieldMatch = state.field.some((f) => canCardsMatch(card, f));
            return renderPlayingCard(card, {
              interactive: handInteractive,
              playable: handInteractive && hasFieldMatch,
              badge: redBadge(card),
              dataAttr: 'data-zone="hand"',
            });
          }).join('') || '<span class="muted">已無手牌</span>'}
        </div>
      `;
    }

    // 6. Captured red-cards summary grid
    const capturesHtml = Array.from({ length: state.playerCount }, (_, s) => {
      const capCards = state.captured[s] || [];
      const redCards = capCards
        .filter((c) => getCardRedPoints(c) > 0)
        .sort((a, b) => getCardRedPoints(b) - getCardRedPoints(a) || b.rank - a.rank);

      const chipsHtml = redCards.length
        ? redCards.map((c) => (
            `<span class="jhd-red-chip">${escapeHtml(formatCardShort(c))} +${getCardRedPoints(c)}</span>`
          )).join('')
        : '<span class="muted">尚未吃到紅牌</span>';

      return `
        <div class="jhd-capture-box" data-motion-anchor="capture-${s}">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
            <strong>${escapeHtml(nameOf(s))}</strong>
            <span class="muted">${state.scores[s] || 0} 分 · 共吃 ${capCards.length} 張</span>
          </div>
          <div class="jhd-capture-chips">${chipsHtml}</div>
        </div>
      `;
    }).join('');

    this.tableEl.innerHTML = `
      ${renderPlayerHudStrip(hudItems)}

      <div class="pc-felt-mat">
        <div class="pc-felt-head">
          <span class="pc-felt-pill">桌面牌區（${state.field.length} 張）</span>
          <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
            ${lastFlippedPill}
            <span class="pc-felt-pill" data-motion-anchor="deck">🂠 牌堆剩餘 ${state.deckCount} 張</span>
          </div>
        </div>
        ${spotlightHtml}
        <div class="pc-cards-row" data-motion-anchor="field" aria-label="桌面牌區">
          ${fieldCardsHtml}
        </div>
      </div>

      <div class="fixed-action-dock ${dockTone}">
        <span class="dock-status-text">${resolvedEvent}</span>
      </div>

      <div class="hf-zone fixed-hand-dock" data-motion-anchor="hand">
        <div class="hf-zone-label" style="display:flex;justify-content:space-between;align-items:center;">
          <span>${isSpectator ? '👁️ 觀戰視角' : `${escapeHtml(nameOf(viewerSide))} 的手牌 · ${myHand.length} 張`}</span>
          ${isLocal && !needPrivacyCover && state.winner === null
            ? '<button type="button" class="btn btn-sm" data-action="hide-hand">遮蔽手牌</button>'
            : ''}
        </div>
        ${handHtml}
      </div>

      <div class="jhd-captures-grid" aria-label="各玩家已吃進紅牌統計">
        ${capturesHtml}
      </div>
    `;
  }

  destroy() {
    this._flights.destroy();
    this.tableEl.removeEventListener('click', this._onClick);
    this.tableEl.removeEventListener('pointerover', this._onPointerOver);
    this.tableEl.removeEventListener('pointerout', this._onPointerOut);
    this.mount.innerHTML = '';
  }
}
