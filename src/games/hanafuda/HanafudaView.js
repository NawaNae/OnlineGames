import {
  HANAFUDA_DECK,
  HANAFUDA_YAKU_GUIDE,
  MONTH_NAMES,
  TYPE_LABELS,
} from './HanafudaModel.js';
import { renderPlayerHudStrip } from '../../ui/PlayerHud.js';
import { CardFlightManager } from '../shared/cardMotion.js';

const CARD_BY_ID = new Map(HANAFUDA_DECK.map((c) => [c.id, c]));

const MONTH_COLORS = [
  '', '#1f5f3b', '#be185d', '#e11d48', '#6d28d9', '#2563eb', '#db2777',
  '#b45309', '#334155', '#d97706', '#c2410c', '#0f766e', '#7e22ce',
];

function renderCardArtwork(card) {
  const accent = MONTH_COLORS[card.month] || '#991b1b';
  switch (card.art) {
    case 'crane':
      return `<circle cx="34" cy="20" r="10" fill="#dc2626"/><path d="M12 52 Q26 30 40 46 Q46 52 48 56" fill="none" stroke="#166534" stroke-width="5" stroke-linecap="round"/><path d="M18 38 Q28 24 38 35 Q30 40 18 38 Z" fill="#fff" stroke="#1e293b" stroke-width="1.4"/>`;
    case 'curtain':
      return `<circle cx="28" cy="18" r="14" fill="#fda4af" opacity="0.75"/><rect x="8" y="34" width="40" height="22" rx="2" fill="#dc2626"/><path d="M8 38 H48 M18 34 V56 M38 34 V56" stroke="#fef08a" stroke-width="2"/>`;
    case 'moon':
      return `<rect x="4" y="4" width="48" height="32" fill="#991b1b"/><circle cx="24" cy="20" r="11" fill="#fef9c3"/><path d="M4 58 Q28 26 52 58 Z" fill="#18181b"/>`;
    case 'rainman':
      return `<path d="M8 8 L14 54 M44 8 L40 54" stroke="#15803d" stroke-width="3"/><circle cx="28" cy="28" r="12" fill="#f59e0b"/><path d="M16 48 Q28 36 40 48" stroke="#1e293b" stroke-width="4" fill="none"/>`;
    case 'phoenix':
      return `<path d="M10 46 Q28 14 46 46" fill="none" stroke="#eab308" stroke-width="5"/><circle cx="28" cy="22" r="8" fill="#dc2626"/><path d="M16 54 Q28 42 40 54" stroke="#7e22ce" stroke-width="4" fill="none"/>`;
    case 'red-ribbon':
      return `<rect x="16" y="10" width="24" height="40" rx="3" fill="#dc2626" stroke="#7f1d1d" stroke-width="1.5"/><path d="M24 18 V42 M32 20 V40" stroke="#fef3c7" stroke-width="2" stroke-linecap="round"/>`;
    case 'blue-ribbon':
      return `<rect x="16" y="10" width="24" height="40" rx="3" fill="#1d4ed8" stroke="#1e3a8a" stroke-width="1.5"/><path d="M22 18 H34 M22 28 H34 M22 38 H34" stroke="#dbeafe" stroke-width="2" stroke-linecap="round"/>`;
    case 'plain-ribbon':
      return `<rect x="16" y="10" width="24" height="40" rx="3" fill="#ea580c" stroke="#7c2d12" stroke-width="1.5"/><path d="M20 22 H36 M20 34 H36" stroke="#ffedd5" stroke-width="1.6"/>`;
    case 'sake':
      return `<ellipse cx="28" cy="36" rx="15" ry="9" fill="#dc2626" stroke="#7f1d1d" stroke-width="1.5"/><text x="28" y="40" text-anchor="middle" font-size="11" font-weight="800" fill="#fef08a">壽</text><circle cx="28" cy="18" r="8" fill="#f59e0b"/>`;
    case 'butterfly':
      return `<ellipse cx="21" cy="26" rx="9" ry="11" fill="#f59e0b" stroke="#78350f"/><ellipse cx="35" cy="26" rx="9" ry="11" fill="#f59e0b" stroke="#78350f"/><circle cx="28" cy="48" r="9" fill="#db2777"/>`;
    case 'boar':
      return `<ellipse cx="28" cy="36" rx="15" ry="10" fill="#78350f"/><circle cx="38" cy="34" r="5" fill="#451a03"/><path d="M12 16 Q28 24 44 16" stroke="#15803d" stroke-width="3.5" fill="none"/>`;
    case 'deer':
      return `<ellipse cx="28" cy="38" rx="12" ry="9" fill="#b45309"/><circle cx="34" cy="24" r="5" fill="#b45309"/><path d="M14 14 L22 22 M42 14 L34 22" stroke="#dc2626" stroke-width="3.5" stroke-linecap="round"/>`;
    default:
      return `<circle cx="28" cy="24" r="11" fill="${accent}" opacity="0.82"/><path d="M12 50 Q28 32 44 50" fill="none" stroke="${accent}" stroke-width="5" stroke-linecap="round"/>`;
  }
}

function renderCardHtml(card, { interactive = false, selected = false, matchable = false, compact = false, zone = '', extraClass = '' } = {}) {
  if (card.hidden) {
    return `<div class="hf-card back ${compact ? 'compact' : ''}" aria-label="背面花牌"></div>`;
  }
  const tag = interactive ? 'button' : 'div';
  const cls = [
    'hf-card',
    `type-${card.type}`,
    compact ? 'compact' : '',
    selected ? 'selected' : '',
    matchable ? 'matchable' : '',
    extraClass,
  ].filter(Boolean).join(' ');
  const attrs = [
    `data-month="${card.month}"`,
    interactive ? `type="button" data-zone="${zone}" data-card-id="${card.id}"` : '',
  ].filter(Boolean).join(' ');
  return `
    <${tag} class="${cls}" ${attrs} title="${MONTH_NAMES[card.month]} · ${card.name} (${TYPE_LABELS[card.type]})">
      <div class="hf-card-top">
        <span class="hf-month">${card.month}月</span>
        <span class="hf-type-badge ${card.type}">${TYPE_LABELS[card.type]}</span>
      </div>
      <svg class="hf-art" viewBox="0 0 56 60" aria-hidden="true">${renderCardArtwork(card)}</svg>
      <div class="hf-card-name">${card.name}</div>
    </${tag}>
  `;
}

function renderCapturedRow(title, cards, yakuObj, koikoiCount) {
  const counts = {
    bright: cards.filter((c) => c.type === 'bright').length,
    animal: cards.filter((c) => c.type === 'animal').length,
    ribbon: cards.filter((c) => c.type === 'ribbon').length,
    chaff: cards.filter((c) => c.type === 'chaff').length,
  };
  const yakuBadges = yakuObj.yaku.length
    ? yakuObj.yaku.map((y) => `<span class="hf-yaku-pill">${y.name} +${y.points}</span>`).join('')
    : '<span class="muted">尚未成役</span>';

  return `
    <div class="hf-capture-box">
      <div class="hf-capture-head">
        <strong>${title}</strong>
        <span class="muted">光${counts.bright} 種${counts.animal} 短${counts.ribbon} 素${counts.chaff}${koikoiCount ? ` · 來來×${koikoiCount}` : ''}</span>
      </div>
      <div class="hf-yaku-row">${yakuBadges}</div>
      <div class="hf-capture-cards">
        ${cards.length ? cards.map((c) => `<span class="hf-mini-chip type-${c.type}" title="${c.name}">${c.month}月${c.plant}·${TYPE_LABELS[c.type]}</span>`).join('') : '<span class="muted">尚無收牌</span>'}
      </div>
    </div>
  `;
}

function renderYakuReferencePanel(capturedCards = []) {
  const ownedIds = new Set(capturedCards.map((c) => c.id));
  const counts = {
    bright: capturedCards.filter((c) => c.type === 'bright').length,
    animal: capturedCards.filter((c) => c.type === 'animal').length,
    ribbon: capturedCards.filter((c) => c.type === 'ribbon').length,
    chaff: capturedCards.filter((c) => c.type === 'chaff').length,
  };

  return `
    <div class="hf-yaku-guide">
      <div class="hf-yaku-guide-head">
        <strong>📖 花牌（來來 Koi-Koi）參考牌型一覽</strong>
        <span class="muted">同月份即可配對收牌｜總分 ≥7 分 ×2｜對方喊來來後反勝 ×2</span>
      </div>
      <div class="hf-yaku-guide-grid">
        ${HANAFUDA_YAKU_GUIDE.map((entry) => {
          let chipsHtml = '';
          let done = false;
          if (entry.cardIds && !entry.countType) {
            const ownedCnt = entry.cardIds.filter((id) => ownedIds.has(id)).length;
            const need = entry.countNeed || entry.cardIds.length;
            done = ownedCnt >= need;
            chipsHtml = entry.cardIds.map((id) => {
              const c = CARD_BY_ID.get(id);
              const has = ownedIds.has(id);
              return `<span class="hf-guide-chip ${has ? 'owned' : ''}">${has ? '✓ ' : ''}${c ? `${c.month}月${c.name}` : id}</span>`;
            }).join('');
          } else if (entry.countType) {
            const cur = counts[entry.countType] || 0;
            done = cur >= entry.countNeed && (!entry.cardIds || entry.cardIds.every((id) => ownedIds.has(id)));
            chipsHtml = `<span class="hf-guide-chip ${done ? 'owned' : ''}">目前 ${cur} / ${entry.countNeed} 張${entry.cardIds ? `（需含柳間道風${ownedIds.has('11-1') ? '✓' : ''}）` : ''}</span>`;
          }
          return `
            <div class="hf-guide-item ${done ? 'completed' : ''}">
              <div class="hf-guide-top">
                <strong>${entry.name}</strong>
                <span class="hf-yaku-pill">${entry.points}</span>
              </div>
              <div class="hf-guide-desc">${entry.desc}</div>
              <div class="hf-guide-chips">${chipsHtml}</div>
            </div>
          `;
        }).join('')}
      </div>
    </div>
  `;
}

export class HanafudaView {
  constructor(mount) {
    this.mount = mount;
    this.selectedHandId = null;
    this.showYakuGuide = false;
    this.lastState = null;
    this.lastCtx = null;

    this.lastPlayedSeq = 0;
    this._playSteps = [];
    this._playIndex = -1;
    this._playTimer = null;
    this._flights = new CardFlightManager();

    this.mount.innerHTML = `<div class="hf-table" id="hf-table"></div>`;
    this.tableEl = this.mount.querySelector('#hf-table');
    this.tableEl.addEventListener('click', (ev) => this._onClick(ev));
    this.tableEl.addEventListener('mouseover', (ev) => this._onHover(ev, true));
    this.tableEl.addEventListener('mouseout', (ev) => this._onHover(ev, false));
  }

  _clearPlayback({ notify = true } = {}) {
    if (this._playTimer) {
      clearTimeout(this._playTimer);
      this._playTimer = null;
    }
    this._flights.cancel({ notify: false });
    const wasPlaying = this._playIndex >= 0;
    this._playSteps = [];
    this._playIndex = -1;
    if (notify && wasPlaying) {
      this.lastCtx?.onAnimationStateChange?.(false);
    }
  }

  _startPlayback(steps) {
    this._clearPlayback({ notify: false });
    if (!steps.length) return;
    this._playSteps = steps;
    this._playIndex = 0;
    this.lastCtx?.onAnimationStateChange?.(true);
    this._scheduleNext();
  }

  _playStepFlight(step, nameOf) {
    if (!step || !step.card) return;
    const ctx = this.lastCtx || {};
    const isLocal = ctx.localSide === null;
    const viewerSide = ctx.localSide === -1 ? -1 : (isLocal ? (this.lastState?.turn ?? 0) : ctx.localSide);
    const actor = step.actor ?? 0;
    const actorAnchor = actor === viewerSide ? ['hand', `player-${actor}`] : [`player-${actor}`];
    const isDeck = step.kind.startsWith('deck_flip');
    const flights = [];

    if (step.kind === 'hand_place') {
      flights.push({
        from: actorAnchor,
        to: ['field'],
        cardHtml: renderCardHtml(step.card, { compact: true }),
        durationMs: 420,
        label: `${nameOf(actor)} ➜ 場牌區`,
      });
    } else if (step.kind === 'hand_match') {
      flights.push({
        from: actorAnchor,
        to: ['field'],
        cardHtml: renderCardHtml(step.card, { compact: true }),
        durationMs: 340,
        label: `${nameOf(actor)} 配對`,
      });
      flights.push({
        from: ['field'],
        to: [`player-${actor}`],
        cardHtml: renderCardHtml(step.card, { compact: true }),
        delayMs: 280,
        durationMs: 400,
        label: `收牌 ➜ ${nameOf(actor)}`,
      });
    } else if (isDeck && step.kind === 'deck_flip_place') {
      flights.push({
        from: ['deck'],
        to: ['field'],
        cardHtml: renderCardHtml(step.card, { compact: true }),
        durationMs: 440,
        flip: true,
        label: '牌山翻牌 ➜ 場牌區',
      });
    } else if (isDeck && step.kind === 'deck_flip_match') {
      flights.push({
        from: ['deck'],
        to: ['field'],
        cardHtml: renderCardHtml(step.card, { compact: true }),
        durationMs: 360,
        flip: true,
        label: '牌山翻牌配對',
      });
      flights.push({
        from: ['field'],
        to: [`player-${actor}`],
        cardHtml: renderCardHtml(step.card, { compact: true }),
        delayMs: 300,
        durationMs: 400,
        label: `收牌 ➜ ${nameOf(actor)}`,
      });
    }

    if (flights.length > 0) {
      this._flights.play(this.tableEl, flights, {
        reduced: ctx.motionMode === 'reduced',
      });
    }
  }

  _scheduleNext() {
    if (this._playIndex < 0 || this._playIndex >= this._playSteps.length) {
      this._clearPlayback();
      this._renderNow();
      return;
    }
    const step = this._playSteps[this._playIndex];
    const reduced = this.lastCtx?.motionMode === 'reduced';
    const isDeck = step.kind.startsWith('deck_flip');
    const ms = reduced ? (isDeck ? 620 : 520) : (isDeck ? 1050 : 880);
    this._playTimer = setTimeout(() => {
      this._playIndex += 1;
      if (this._playIndex >= this._playSteps.length) {
        this._clearPlayback();
        this._renderNow();
      } else {
        this._renderNow();
        this._scheduleNext();
      }
    }, ms);
  }

  _onHover(ev, entering) {
    const handCard = ev.target.closest('button[data-zone="hand"][data-month]');
    if (!handCard || this._playIndex >= 0 || this.selectedHandId) return;
    const month = handCard.dataset.month;
    const fieldRow = this.tableEl.querySelector('.field-row');
    if (!fieldRow) return;
    for (const fc of fieldRow.querySelectorAll('.hf-card[data-month]')) {
      fc.classList.toggle('hover-match', entering && fc.dataset.month === month);
    }
  }

  _onClick(ev) {
    if (!this.lastState || !this.lastCtx) return;

    if (ev.target.closest('button[data-action="toggle-guide"]')) {
      this.showYakuGuide = !this.showYakuGuide;
      this._renderNow();
      return;
    }

    if (ev.target.closest('button[data-action="skip-playback"]')) {
      this._clearPlayback();
      this._renderNow();
      return;
    }

    if (this._playIndex >= 0) return;

    const { localSide, dispatch } = this.lastCtx;
    const state = this.lastState;
    if (state.winner !== null) return;
    if (localSide === -1) return;
    if (localSide !== null && localSide !== state.turn) return;

    const decisionBtn = ev.target.closest('button[data-decision]');
    if (decisionBtn) {
      this.selectedHandId = null;
      dispatch({ type: 'decision', choice: decisionBtn.dataset.decision });
      return;
    }

    const cancelBtn = ev.target.closest('button[data-action="cancel-select"]');
    if (cancelBtn) {
      this.selectedHandId = null;
      this._renderNow();
      return;
    }

    const cardBtn = ev.target.closest('button[data-card-id]');
    if (!cardBtn) return;
    const zone = cardBtn.dataset.zone;
    const cardId = cardBtn.dataset.cardId;

    if (state.phase === 'choose_hand_match' || state.phase === 'choose_deck_match') {
      if (zone === 'field') {
        this.selectedHandId = null;
        dispatch({ type: 'chooseMatch', targetFieldId: cardId });
      }
      return;
    }

    if (state.phase === 'play_hand') {
      if (zone === 'hand') {
        const myHand = state.hands[state.turn];
        const card = myHand.find((c) => c.id === cardId);
        if (!card) return;
        const matches = state.field.filter((c) => c.month === card.month);
        if (matches.length === 2) {
          this.selectedHandId = this.selectedHandId === cardId ? null : cardId;
          this._renderNow();
          return;
        }
        this.selectedHandId = null;
        dispatch({ type: 'playHand', cardId });
      } else if (zone === 'field' && this.selectedHandId) {
        const handId = this.selectedHandId;
        this.selectedHandId = null;
        dispatch({ type: 'playHand', cardId: handId, targetFieldId: cardId });
      }
    }
  }

  render(state, ctx) {
    if (state.actionSeq === 0 && this.lastPlayedSeq > 0) {
      this._clearPlayback();
      this.lastPlayedSeq = 0;
      this.selectedHandId = null;
    }
    this.lastState = state;
    this.lastCtx = ctx;

    if (ctx.roomPhase !== 'lobby' && state.actionSeq > this.lastPlayedSeq && state.turnSteps?.length) {
      this.lastPlayedSeq = state.actionSeq;
      // Only animate meaningful visual steps (skip pure hand_choose which already shows pendingCard prompt)
      const animSteps = state.turnSteps.filter((s) => s.kind !== 'hand_choose');
      if (animSteps.length > 0) {
        this._startPlayback(animSteps);
      }
    }

    this._renderNow();
  }

  _renderSpotlightHtml(step, nameOf) {
    if (!step) return '';
    const actor = nameOf(step.side);
    let badge = '';
    let title = '';
    let cardsHtml = '';

    if (step.kind === 'hand_place') {
      badge = '步驟 1 · 手牌出牌';
      title = `${actor} 打出「${step.card.name}」，場上無同月牌 → 置於場牌區`;
      cardsHtml = renderCardHtml(step.card, { extraClass: 'anim-card-in' });
    } else if (step.kind === 'hand_capture') {
      badge = '步驟 1 · 手牌配對收牌';
      title = `${actor} 打出「${step.card.name}」成功配對 ${step.matched.map((c) => c.name).join('、')}！`;
      cardsHtml = `
        ${renderCardHtml(step.card, { extraClass: 'anim-card-in' })}
        <span class="hf-pair-plus">⚡ 配對</span>
        ${step.matched.map((c) => renderCardHtml(c, { matchable: true })).join('')}
      `;
    } else if (step.kind === 'deck_flip_place') {
      badge = '步驟 2 · 翻開牌山';
      title = `${actor} 從牌山翻出「${step.card.name}」，無配對 → 置於場上`;
      cardsHtml = renderCardHtml(step.card, { extraClass: 'anim-flip-in' });
    } else if (step.kind === 'deck_flip_capture') {
      badge = '步驟 2 · 牌山配對收牌';
      title = `${actor} 翻出山牌「${step.card.name}」成功收得 ${step.matched.map((c) => c.name).join('、')}！`;
      cardsHtml = `
        ${renderCardHtml(step.card, { extraClass: 'anim-flip-in' })}
        <span class="hf-pair-plus">⚡ 配對</span>
        ${step.matched.map((c) => renderCardHtml(c, { matchable: true })).join('')}
      `;
    } else if (step.kind === 'deck_flip_choose') {
      badge = '步驟 2 · 翻開牌山';
      title = `${actor} 翻出山牌「${step.card.name}」，可配對場上 2 張牌！`;
      cardsHtml = renderCardHtml(step.card, { extraClass: 'anim-flip-in' });
    } else if (step.kind === 'yaku') {
      badge = '🎉 達成役種！';
      title = `${actor} 達成「${step.yaku.map((y) => y.name).join(' + ')}」（${step.points} 分）！`;
    } else if (step.kind === 'koikoi') {
      badge = '🔥 來來 (Koi-Koi)';
      title = `${actor} 選擇加碼繼續對局！`;
    } else if (step.kind === 'shobu') {
      badge = '🏆 勝負結算';
      title = `${actor} 喊出勝負，獲得 ${step.points} 分！`;
    }

    return `
      <div class="hf-spotlight-stage">
        <div class="hf-spotlight-top">
          <span class="tag">${badge}</span>
          <strong>${title}</strong>
          <button type="button" class="btn btn-sm" data-action="skip-playback">⏩ 跳過</button>
        </div>
        ${cardsHtml ? `<div class="hf-spotlight-cards">${cardsHtml}</div>` : ''}
      </div>
    `;
  }

  _renderNow() {
    const state = this.lastState;
    const ctx = this.lastCtx;
    if (!state || !ctx) return;

    const players = ctx.players || [];
    const nameOf = (s) => ctx.getPlayerName ? ctx.getPlayerName(s) : (players[s]?.nickname || `座位 ${s + 1}`);
    const isPlayingAnim = this._playIndex >= 0 && this._playIndex < this._playSteps.length;
    const activeStep = isPlayingAnim ? this._playSteps[this._playIndex] : null;

    const isSpectator = ctx.localSide === -1;
    const viewerSide = isSpectator ? 0 : (ctx.localSide !== null ? ctx.localSide : state.turn);
    const oppSide = 1 - viewerSide;
    const canAct = !isPlayingAnim && !isSpectator && state.winner === null && (ctx.localSide === null || ctx.localSide === state.turn);

    if (!state.hands[viewerSide]?.some((c) => c.id === this.selectedHandId)) {
      this.selectedHandId = null;
    }

    const selectedHandCard = this.selectedHandId
      ? state.hands[viewerSide].find((c) => c.id === this.selectedHandId)
      : null;

    const displayField = activeStep?.fieldAfter?.length || activeStep?.fieldBefore
      ? (activeStep.kind === 'hand_capture' || activeStep.kind === 'deck_flip_capture'
        ? activeStep.fieldBefore
        : activeStep.fieldAfter)
      : state.field;

    const activeMatchedIds = new Set((activeStep?.matched || []).map((c) => c.id));
    const matchMonth = !isPlayingAnim
      ? (state.pendingCard ? state.pendingCard.month : (selectedHandCard ? selectedHandCard.month : null))
      : null;

    const oppHand = state.winner === null && ctx.localSide === null
      ? state.hands[oppSide].map(() => ({ hidden: true }))
      : state.hands[oppSide];
    const myHand = state.hands[viewerSide] || [];

    const fieldInteractive = canAct && (
      state.phase === 'choose_hand_match' ||
      state.phase === 'choose_deck_match' ||
      (state.phase === 'play_hand' && Boolean(selectedHandCard))
    );

    // Unified Player HUD with real names + top-right corner Yaku points!
    const hudItems = [0, 1].map((s) => {
      const p = players[s] || { nickname: nameOf(s), avatar: '👤', isSelf: false };
      const pts = state.finalScore && state.winner === s
        ? state.finalScore.points
        : state.yaku[s].totalPoints;
      const yakuStr = state.yaku[s].yaku.length
        ? state.yaku[s].yaku.map((y) => y.name).join('・')
        : `已收 ${state.captured[s].length} 張`;
      const isTurn = isPlayingAnim ? activeStep.side === s : (state.winner === null && state.turn === s);
      const showDelta = activeStep && activeStep.side === s && (activeStep.kind === 'yaku' || activeStep.kind === 'shobu');
      return {
        name: p.nickname,
        avatar: p.avatar,
        self: p.isSelf,
        active: isTurn,
        scoreText: `${pts} 分`,
        scoreTone: pts >= 7 ? 'danger' : (pts > 0 ? 'accent' : 'muted'),
        scoreTitle: `目前役種總分 ${pts} 分`,
        deltaText: showDelta ? `+${activeStep.points}分 🎉` : (activeStep?.side === s && activeStep.kind === 'koikoi' ? '🔥 來來!' : ''),
        deltaTone: 'ok',
        statusText: `${yakuStr}${state.koikoiCount[s] ? ` · 來來×${state.koikoiCount[s]}` : ''}`,
      };
    });

    const promptHtml = !isPlayingAnim && state.phase === 'koikoi_choice' && canAct
      ? `
        <div class="table-center-modal anim-cutscene-in" role="dialog" aria-label="來來抉擇">
          <div class="table-modal-title">🎉 達成新役種！要直接勝負結算，還是喊「來來 (Koi-Koi)」拚更高分？</div>
          <div class="row-inline">
            <button type="button" class="btn btn-primary" data-decision="shobu">🏆 勝負結算</button>
            <button type="button" class="btn" data-decision="koikoi">🔥 來來 (Koi-Koi)</button>
          </div>
        </div>
      `
      : '';

    const resolvedLog = String(state.lastEvent || '').replace(/玩家\s*(\d+)/g, (_, num) => nameOf(Number(num) - 1));
    let dockTone = '';
    let dockContent = `<span class="dock-status-text">${resolvedLog}</span>`;
    if (!isPlayingAnim && (state.pendingCard || selectedHandCard)) {
      const targetC = state.pendingCard || selectedHandCard;
      dockTone = 'is-accent';
      dockContent = `
        <span class="dock-status-text">⚡ 場上有 2 張「${MONTH_NAMES[targetC.month]}」花牌，請直接點擊上方發光的場牌配對收牌！</span>
        ${selectedHandCard && !state.pendingCard ? '<button type="button" class="btn btn-sm" data-action="cancel-select">取消選取</button>' : ''}
      `;
    }

    this.tableEl.innerHTML = `
      ${renderPlayerHudStrip(hudItems)}

      <div class="hf-zone hf-opp-zone">
        <div class="hf-zone-label" style="display:flex;justify-content:space-between;align-items:center;">
          <span>${nameOf(oppSide)} 的手牌（${oppHand.length} 張）</span>
          <button type="button" class="btn btn-sm ${this.showYakuGuide ? 'btn-primary' : ''}" data-action="toggle-guide">
            📖 ${this.showYakuGuide ? '收起役種表' : '參考牌型'}
          </button>
        </div>
        <div class="hf-row">${oppHand.map((c) => renderCardHtml(c, { compact: true })).join('') || '<span class="muted">已無手牌</span>'}</div>
      </div>

      <div class="hf-field-mat">
        <div class="hf-field-head">
          <div class="hf-zone-label" style="color:rgba(255,248,232,0.9);margin:0;">場牌區（${displayField.length} 張 · 同月份配對收牌）</div>
          <div class="hf-deck-badge ${activeStep?.kind?.startsWith('deck_flip') ? 'is-flipping' : ''}" data-motion-anchor="deck">
            <span class="hf-deck-mini-back">🎴</span>
            <span>牌山 ${state.deckCount} 張</span>
          </div>
        </div>
        <div class="hf-row field-row" data-motion-anchor="field">
          ${displayField.map((c) => {
            const isMatch = (matchMonth !== null && c.month === matchMonth) || activeMatchedIds.has(c.id);
            const isNewlyAdded = activeStep && (activeStep.kind === 'hand_place' || activeStep.kind === 'deck_flip_place') && activeStep.card?.id === c.id;
            return renderCardHtml(c, {
              interactive: fieldInteractive && isMatch,
              matchable: isMatch,
              zone: 'field',
              extraClass: isNewlyAdded ? 'anim-card-in' : (activeMatchedIds.has(c.id) ? 'anim-match-glow' : ''),
            });
          }).join('') || '<span class="muted">場上目前無牌</span>'}
        </div>
        ${isPlayingAnim ? `<div class="table-center-modal anim-cutscene-in">${this._renderSpotlightHtml(activeStep, nameOf)}</div>` : ''}
        ${promptHtml}
      </div>

      <div class="fixed-action-dock ${dockTone}">
        ${dockContent}
      </div>

      <div class="hf-zone fixed-hand-dock" data-motion-anchor="hand">
        <div class="hf-zone-label">${nameOf(viewerSide)} 的手牌（${myHand.length} 張）${canAct && state.phase === 'play_hand' ? ' — 滑鼠移上可預覽同月場牌，點擊出牌' : ''}</div>
        <div class="hf-row">
          ${myHand.map((c) => {
            const hasFieldMatch = !c.hidden && state.field.some((fc) => fc.month === c.month);
            return renderCardHtml(c, {
              interactive: canAct && state.phase === 'play_hand' && !c.hidden,
              selected: this.selectedHandId === c.id,
              matchable: canAct && state.phase === 'play_hand' && hasFieldMatch,
              zone: 'hand',
            });
          }).join('') || '<span class="muted">已無手牌</span>'}
        </div>
      </div>

      <div class="hf-captures-grid">
        ${renderCapturedRow(`${nameOf(viewerSide)} 收牌區`, state.captured[viewerSide], state.yaku[viewerSide], state.koikoiCount[viewerSide])}
        ${renderCapturedRow(`${nameOf(oppSide)} 收牌區`, state.captured[oppSide], state.yaku[oppSide], state.koikoiCount[oppSide])}
      </div>

      ${this.showYakuGuide ? renderYakuReferencePanel(state.captured[viewerSide] || []) : ''}
    `;

    if (isPlayingAnim && activeStep) {
      this._playStepFlight(activeStep, nameOf);
    }
  }

  destroy() {
    this._clearPlayback({ notify: false });
    this._flights.destroy();
    this.mount.innerHTML = '';
  }
}
