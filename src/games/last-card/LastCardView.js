import {
  LC_COLORS,
  LC_COLOR_LABELS,
  LC_VALUE_LABELS,
  canCardJumpIn,
  formatLastCard,
  isCardPlayable,
} from './LastCardModel.js';
import { CardFlightManager, captureAnchorRects } from '../shared/cardMotion.js';

const LC_CARD_SUBLABELS = Object.freeze({
  skip: '跳過',
  reverse: '反轉',
  draw2: '罰抽',
  swap: '換牌',
  wild: '變色',
  wild4: '罰抽',
  wild_rotate: '旋轉',
});

const COLOR_HEX = Object.freeze({
  red: '#ef4444',
  blue: '#3b82f6',
  green: '#22c55e',
  yellow: '#facc15',
});

function renderSwapCenterSvg() {
  return `
    <svg class="lc-art-svg lc-art-swap" viewBox="0 0 48 34" aria-hidden="true">
      <g transform="rotate(-7 9 20)">
        <rect x="2.5" y="11" width="13" height="18" rx="2.6" fill="#ffffff" stroke="var(--lc-art-stroke)" stroke-width="1.3" />
        <rect x="4.5" y="13" width="9" height="14" rx="1.4" fill="var(--lc-art-face-a)" />
        <polygon points="9,16.5 11.8,20 9,23.5 6.2,20" fill="rgba(255,255,255,0.9)" />
      </g>
      <g transform="rotate(-7 39 14)">
        <rect x="32.5" y="5" width="13" height="18" rx="2.6" fill="#ffffff" stroke="var(--lc-art-stroke)" stroke-width="1.3" />
        <rect x="34.5" y="7" width="9" height="14" rx="1.4" fill="var(--lc-art-face-b)" />
        <polygon points="39,10.5 41.8,14 39,17.5 36.2,14" fill="rgba(255,255,255,0.9)" />
      </g>
      <path d="M13.5 8.2 C16.8 2.4, 22.8 2.4, 26.8 4.7" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" />
      <path d="M27.4 2.0 L30.0 6.3 L25.0 6.8 Z" fill="currentColor" />
      <path d="M34.5 25.8 C31.2 31.6, 25.2 31.6, 21.2 29.3" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" />
      <path d="M20.6 32.0 L18.0 27.7 L23.0 27.2 Z" fill="currentColor" />
    </svg>
  `;
}

function renderSwapCornerSvg() {
  return `
    <svg class="lc-corner-svg" viewBox="0 0 16 16" aria-hidden="true">
      <rect x="1.5" y="5.5" width="6" height="8.5" rx="1.3" fill="currentColor" opacity="0.62" />
      <rect x="8.5" y="2" width="6" height="8.5" rx="1.3" fill="currentColor" />
      <path d="M3.5 3.6 H6.8 M5.6 2.2 L7.1 3.6 L5.6 5" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" />
      <path d="M12.5 12.4 H9.2 M10.4 11 L8.9 12.4 L10.4 13.8" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" />
    </svg>
  `;
}

function renderRotateCenterSvg() {
  return `
    <svg class="lc-art-svg lc-art-rotate" viewBox="0 0 48 36" aria-hidden="true">
      <g>
        <rect x="19.2" y="1.0" width="9.6" height="12.6" rx="1.8" fill="#ffffff" stroke="rgba(15,23,42,0.45)" stroke-width="1" />
        <rect x="20.7" y="2.5" width="6.6" height="9.6" rx="1" fill="#ef4444" />
        <polygon points="24,5 26,7.3 24,9.6 22,7.3" fill="rgba(255,255,255,0.9)" />
      </g>
      <g transform="rotate(10 36.2 25.4)">
        <rect x="31.4" y="19.1" width="9.6" height="12.6" rx="1.8" fill="#ffffff" stroke="rgba(15,23,42,0.45)" stroke-width="1" />
        <rect x="32.9" y="20.6" width="6.6" height="9.6" rx="1" fill="#3b82f6" />
        <polygon points="36.2,23.1 38.2,25.4 36.2,27.7 34.2,25.4" fill="rgba(255,255,255,0.9)" />
      </g>
      <g transform="rotate(-10 11.8 25.4)">
        <rect x="7.0" y="19.1" width="9.6" height="12.6" rx="1.8" fill="#ffffff" stroke="rgba(15,23,42,0.45)" stroke-width="1" />
        <rect x="8.5" y="20.6" width="6.6" height="9.6" rx="1" fill="#22c55e" />
        <polygon points="11.8,23.1 13.8,25.4 11.8,27.7 9.8,25.4" fill="rgba(255,255,255,0.9)" />
      </g>
      <path d="M30.6 7.0 A13 13 0 0 1 36.1 14.0" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" />
      <path d="M38.5 12.5 L36.6 16.8 L33.4 13.7 Z" fill="currentColor" />
      <path d="M29.4 28.4 A13 13 0 0 1 20.8 28.4" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" />
      <path d="M21.5 31.0 L17.7 27.6 L22.1 25.8 Z" fill="currentColor" />
      <path d="M11.9 16.4 A13 13 0 0 1 16.4 8.7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" />
      <path d="M14.1 6.8 L18.6 6.8 L16.9 11.1 Z" fill="currentColor" />
    </svg>
  `;
}

function renderRotateCornerSvg() {
  return `
    <svg class="lc-corner-svg" viewBox="0 0 16 16" aria-hidden="true">
      <rect x="5.6" y="4.5" width="4.8" height="7" rx="1" fill="currentColor" />
      <path d="M2.5 8 A5.5 5.5 0 0 1 11.6 3.9 M13.5 8 A5.5 5.5 0 0 1 4.4 12.1" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" />
      <path d="M10.4 2.1 L12.7 4.2 L9.8 5.0 Z M5.6 13.9 L3.3 11.8 L6.2 11.0 Z" fill="currentColor" />
    </svg>
  `;
}

export function renderLastCardHtml(card, { interactive = false, playable = false, jumpIn = false, compact = false, extraClass = '' } = {}) {
  if (card.hidden) {
    return `<div class="lc-card back ${compact ? 'compact' : ''} ${extraClass}" aria-label="背面牌"><span class="lc-back-prism">✦</span><span class="lc-back-word">LAST</span></div>`;
  }
  const sym = LC_VALUE_LABELS[card.value] || card.value;
  const sub = LC_CARD_SUBLABELS[card.value] || '';
  const isSwap = card.value === 'swap';
  const isRotate = card.value === 'wild_rotate';
  const hasArt = isSwap || isRotate;
  const cornerHtml = isSwap ? renderSwapCornerSvg() : (isRotate ? renderRotateCornerSvg() : sym);
  const centerSymHtml = isSwap
    ? renderSwapCenterSvg()
    : (isRotate ? renderRotateCenterSvg() : `<span class="lc-sym">${sym}</span>`);
  const tag = interactive ? 'button' : 'div';
  const cls = [
    'lc-card',
    `color-${card.color}`,
    isSwap ? 'card-swap' : '',
    isRotate ? 'card-rotate' : '',
    hasArt ? 'has-art' : '',
    compact ? 'compact' : '',
    playable ? 'playable' : '',
    jumpIn ? 'jump-in-ready' : '',
    interactive && !playable ? 'dimmed' : '',
    extraClass,
  ].filter(Boolean).join(' ');
  const attrs = interactive
    ? `type="button" data-card-id="${card.id}" ${jumpIn ? 'data-jump-in="1"' : ''} ${playable ? '' : 'disabled'}`
    : '';
  return `
    <${tag} class="${cls}" ${attrs} aria-label="${formatLastCard(card)}${jumpIn ? '（可搶出）' : ''}" title="${formatLastCard(card)}${jumpIn ? '（點擊立即搶出！）' : ''}">
      <span class="lc-corner tl">${cornerHtml}</span>
      ${jumpIn ? '<span class="lc-jump-badge">⚡搶</span>' : ''}
      <span class="lc-center ${sub ? 'has-sub' : ''} ${hasArt ? 'has-art' : ''}">
        ${centerSymHtml}
        ${sub ? `<span class="lc-sub">${sub}</span>` : ''}
      </span>
      <span class="lc-corner br">${cornerHtml}</span>
    </${tag}>
  `;
}

function renderMiniCardFan(count, isLastAlert = false) {
  const safeCount = Math.max(0, Number(count) || 0);
  if (safeCount === 0) {
    return `<div class="lc-mini-fan empty"><span class="muted">0 張</span></div>`;
  }
  const visible = Math.min(safeCount, 9);
  const overflow = safeCount - visible;
  const cards = [];
  const mid = (visible - 1) / 2;
  for (let i = 0; i < visible; i += 1) {
    const offset = i - mid;
    const rot = offset * 6;
    const ty = Math.abs(offset) * 1.4;
    cards.push(
      `<span class="lc-mini-back ${isLastAlert ? 'is-last' : ''}" style="--fan-rot:${rot.toFixed(1)}deg;--fan-y:${ty.toFixed(1)}px;"></span>`,
    );
  }
  return `
    <div class="lc-mini-fan" aria-label="剩餘 ${safeCount} 張手牌">
      <div class="lc-mini-fan-cards">${cards.join('')}</div>
      ${overflow > 0 ? `<span class="lc-mini-overflow">+${overflow}</span>` : ''}
    </div>
  `;
}

function getNextActiveSide(state, fromSide) {
  const n = state.playerCount || 2;
  const dir = state.direction === -1 ? -1 : 1;
  const resigned = state.resignedSides || [];
  for (let i = 1; i <= n; i += 1) {
    const cand = (fromSide + dir * i + n * 4) % n;
    if (!resigned.includes(cand)) return cand;
  }
  return fromSide;
}

function buildClockwiseSeatOrder(playerCount, viewerSide) {
  const anchor = viewerSide >= 0 ? viewerSide : 0;
  const order = [];
  for (let i = 1; i <= playerCount; i += 1) {
    order.push((anchor + i) % playerCount);
  }
  return order;
}

export class LastCardView {
  constructor(mount, hooks = {}) {
    this.mount = mount;
    this.hooks = hooks;
    this.lastState = null;
    this.lastCtx = null;
    this.localRevealedTurn = null;

    this.lastPlayedSeq = 0;
    this.activeCutscene = null;
    this._cutsceneTimer = null;
    this._flights = new CardFlightManager();

    this.mount.innerHTML = `<div class="lc-table" id="lc-table"></div>`;
    this.tableEl = this.mount.querySelector('#lc-table');
    this.tableEl.addEventListener('click', (ev) => this._onClick(ev));
  }

  _clearCutscene() {
    if (this._cutsceneTimer) {
      clearTimeout(this._cutsceneTimer);
      this._cutsceneTimer = null;
    }
    this.activeCutscene = null;
  }

  _triggerCutscene(tr) {
    this._clearCutscene();
    if (!tr) return;
    this.activeCutscene = tr;
    const reduced = this.lastCtx?.motionMode === 'reduced';
    const isSpecial = ['draw2', 'draw2_stack', 'wild4', 'wild4_stack', 'draw_penalty', 'skip', 'reverse', 'swap', 'wild_rotate', 'last_call', 'catch', 'wild', 'win'].includes(tr.kind) || tr.isJumpIn;
    const ms = reduced ? (isSpecial ? 950 : 580) : (isSpecial ? 1450 : 850);
    this._cutsceneTimer = setTimeout(() => {
      this._clearCutscene();
      this._renderNow();
    }, ms);
  }

  _describeCutscene(tr, nameOf) {
    if (!tr) return null;
    const actor = tr.actor !== undefined ? nameOf(tr.actor) : '';
    const target = tr.targetSide !== undefined ? nameOf(tr.targetSide) : '';
    const jp = tr.isJumpIn ? '⚡ 搶出！' : '';
    switch (tr.kind) {
      case 'draw2':
        return { icon: `${jp}🔥 +2`, text: `${jp}${actor} 打出 +2！${target} 罰抽 ${tr.drawnCount || 2} 張並跳過！`, tone: 'danger', deltaSide: tr.targetSide, deltaText: `+${tr.drawnCount || 2} 張` };
      case 'draw2_stack':
        return { icon: `${jp}🔥 疊加 +${tr.pendingDrawCount}`, text: `${jp}${actor} 疊出 +2！累計罰抽達 +${tr.pendingDrawCount} 張，轉嫁給 ${target}！`, tone: 'danger', deltaSide: tr.targetSide, deltaText: `累計 +${tr.pendingDrawCount}` };
      case 'wild4':
        return { icon: '🌈 +4', text: `${actor} 萬用 +4 變色為【${LC_COLOR_LABELS[tr.chosenColor]}】！${target} 罰抽 ${tr.drawnCount || 4} 張！`, tone: 'danger', deltaSide: tr.targetSide, deltaText: `+${tr.drawnCount || 4} 張` };
      case 'wild4_stack':
        return { icon: `🌈 疊加 +${tr.pendingDrawCount}`, text: `${actor} 萬用 +4 變色為【${LC_COLOR_LABELS[tr.chosenColor]}】！累計罰抽 +${tr.pendingDrawCount} 張，轉嫁給 ${target}！`, tone: 'danger', deltaSide: tr.targetSide, deltaText: `累計 +${tr.pendingDrawCount}` };
      case 'draw_penalty':
        return { icon: '💥 承受罰抽', text: `${actor} 承受累計罰抽，一口氣抽了 ${tr.drawnCount || 0} 張牌！`, tone: 'danger', deltaSide: tr.actor, deltaText: `+${tr.drawnCount || 0} 張` };
      case 'skip':
        return { icon: `${jp}⊘ 跳過`, text: `${jp}${actor} 打出跳過！${target} 暫停一回合！`, tone: 'warm', deltaSide: tr.targetSide, deltaText: '⊘ 跳過' };
      case 'reverse':
        return {
          icon: `${jp}⇄ 反轉`,
          text: tr.twoPlayerSkip
            ? `${jp}${actor} 打出反轉（雙人局等同跳過），繼續出牌！`
            : `${jp}${actor} 反轉順位！改為 ${tr.direction === 1 ? '↻ 順時針' : '↺ 逆時針'}`,
          tone: 'accent',
          deltaSide: tr.actor,
          deltaText: '⇄ 反轉',
        };
      case 'wild':
        return { icon: '🎨 變色', text: `${actor} 指定顏色為【${LC_COLOR_LABELS[tr.chosenColor]}】`, tone: 'accent', deltaSide: tr.actor, deltaText: LC_COLOR_LABELS[tr.chosenColor] };
      case 'swap':
        return { icon: '⇌ 換牌', text: `${actor} ⇌ ${target} 交換整副手牌！`, tone: 'warm', deltaSide: tr.targetSide, deltaText: '⇌ 換牌' };
      case 'wild_rotate':
        return { icon: '↻ 旋轉換牌', text: `${actor} 旋轉換牌並變色為【${LC_COLOR_LABELS[tr.chosenColor] || ''}】！全員手牌${tr.direction === 1 ? '順時針' : '逆時針'}輪轉！`, tone: 'warm', deltaSide: tr.actor, deltaText: '↻ 輪轉' };
      case 'last_call':
        return { icon: '📢 LAST!', text: `${actor} 大喊「LAST！」只剩 1 張牌！`, tone: 'ok', deltaSide: tr.actor, deltaText: '📢 LAST!' };
      case 'catch':
        return { icon: '🚨 抓包!', text: `${target} 忘記喊 LAST，罰抽 ${tr.drawnCount || 2} 張！`, tone: 'danger', deltaSide: tr.targetSide, deltaText: `+${tr.drawnCount || 2} 張` };
      case 'draw':
        return { icon: '🃏 抽牌', text: `${actor} 抽了 ${tr.drawnCount || 0} 張牌`, tone: 'muted', deltaSide: tr.actor, deltaText: `+${tr.drawnCount || 0}` };
      case 'draw_playable':
        return { icon: '✨ 抽到好牌', text: `${actor} 抽到可出之牌！`, tone: 'ok', deltaSide: tr.actor, deltaText: '+1 可出' };
      case 'win':
        return { icon: '🏆 獲勝', text: `${jp}${actor} 出完所有手牌奪冠！`, tone: 'ok', deltaSide: tr.actor, deltaText: '🏆 勝出' };
      case 'play':
        return { icon: tr.isJumpIn ? '⚡ 搶出!' : '▶ 出牌', text: `${jp}${actor} 打出「${formatLastCard(tr.card)}」`, tone: tr.isJumpIn ? 'warm' : 'muted', deltaSide: tr.isJumpIn ? tr.actor : null, deltaText: tr.isJumpIn ? '⚡ 搶出' : '' };
      default:
        return null;
    }
  }

  _onClick(ev) {
    if (!this.lastState || !this.lastCtx) return;
    const state = this.lastState;
    const { localSide, dispatch } = this.lastCtx;

    if (ev.target.closest('button[data-action="dismiss-cutscene"]')) {
      this._clearCutscene();
      this._renderNow();
      return;
    }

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

    if (localSide === -1) return;

    const lastBtn = ev.target.closest('button[data-action="call-last"]');
    if (lastBtn) {
      dispatch({ type: 'callLast', side: Number(lastBtn.dataset.side) });
      return;
    }

    const catchBtn = ev.target.closest('button[data-action="catch-last"]');
    if (catchBtn) {
      dispatch({ type: 'catchLast', targetSide: Number(catchBtn.dataset.side) });
      return;
    }

    if (state.winner !== null) return;

    // Out-of-turn Jump-In click (works in P2P before next player acts!)
    const jumpCardBtn = ev.target.closest('button[data-card-id][data-jump-in="1"]');
    if (jumpCardBtn && localSide !== null && localSide !== state.turn) {
      dispatch({ type: 'jumpIn', side: localSide, cardId: jumpCardBtn.dataset.cardId });
      return;
    }

    if (localSide !== null && localSide !== state.turn) return;

    const colorBtn = ev.target.closest('button[data-choose-color]');
    if (colorBtn) {
      dispatch({ type: 'chooseColor', color: colorBtn.dataset.chooseColor });
      return;
    }

    const swapBtn = ev.target.closest('button[data-swap-target]');
    if (swapBtn) {
      dispatch({ type: 'chooseSwapTarget', targetSide: Number(swapBtn.dataset.swapTarget) });
      return;
    }

    const drawBtn = ev.target.closest('button[data-action="draw"]');
    if (drawBtn) {
      dispatch({ type: 'draw' });
      return;
    }

    const passBtn = ev.target.closest('button[data-action="pass-draw"]');
    if (passBtn) {
      dispatch({ type: 'passAfterDraw' });
      return;
    }

    const cardBtn = ev.target.closest('button[data-card-id]');
    if (cardBtn) {
      dispatch({ type: 'play', cardId: cardBtn.dataset.cardId });
    }
  }

  render(state, ctx) {
    const preRects = captureAnchorRects(this.tableEl);
    const prevTurn = this.lastState?.turn;
    if (prevTurn !== undefined && prevTurn !== state.turn) {
      this.localRevealedTurn = null;
    }
    if (state.actionSeq === 0 && this.lastPlayedSeq > 0) {
      this._clearCutscene();
      this._flights.cancel({ notify: true });
      this.lastPlayedSeq = 0;
    }

    this.lastState = state;
    this.lastCtx = ctx;

    let newTransition = null;
    if (ctx.roomPhase !== 'lobby' && state.actionSeq > this.lastPlayedSeq && state.lastTransition) {
      this.lastPlayedSeq = state.actionSeq;
      newTransition = state.lastTransition;
      this._triggerCutscene(newTransition);
    }

    this._renderNow();

    if (newTransition) {
      this._playTransitionFlights(newTransition, state, preRects);
    }
  }

  _playTransitionFlights(tr, state, preRects) {
    const ctx = this.lastCtx || {};
    const players = ctx.players || [];
    const nameOf = (s) => (ctx.getPlayerName ? ctx.getPlayerName(s) : (players[s]?.nickname || `座位 ${s + 1}`));
    const backHtml = renderLastCardHtml({ hidden: true }, { compact: true });
    const flights = [];
    const isSelf = (side) => ctx.localSide === null || ctx.localSide === side;
    const seatOf = (side, preferHand = true) => (
      preferHand && isSelf(side) ? ['hand', `player-${side}`] : [`player-${side}`]
    );

    const playKinds = new Set([
      'play', 'skip', 'reverse', 'draw2', 'draw2_stack',
      'wild', 'wild4', 'wild4_stack', 'swap_prompt', 'wild_rotate', 'win',
    ]);

    if (playKinds.has(tr.kind) && tr.card && tr.actor !== undefined) {
      const fromSpec = isSelf(tr.actor)
        ? [`card:${tr.card.id}`, 'hand', `player-${tr.actor}`]
        : [`player-${tr.actor}`];
      flights.push({
        from: fromSpec,
        to: ['discard'],
        cardHtml: renderLastCardHtml(tr.card, { compact: true }),
        delayMs: 0,
        durationMs: 430,
        label: `${tr.isJumpIn ? '⚡搶出 ' : ''}${nameOf(tr.actor)} ➜ 棄牌堆`,
      });
    }

    if ((tr.kind === 'draw' || tr.kind === 'draw_playable' || tr.kind === 'draw_penalty') && tr.actor !== undefined) {
      const count = Math.min(Math.max(1, tr.drawnCount || 1), 4);
      for (let i = 0; i < count; i += 1) {
        flights.push({
          from: ['deck'],
          to: seatOf(tr.actor, true),
          cardHtml: backHtml,
          delayMs: i * 90,
          durationMs: 420,
          label: i === 0 ? `抽牌堆 ➜ ${nameOf(tr.actor)}${(tr.drawnCount || 1) > 1 ? ` (+${tr.drawnCount})` : ''}` : '',
        });
      }
    } else if ((tr.kind === 'draw2' || tr.kind === 'wild4' || tr.kind === 'catch') && tr.targetSide !== undefined) {
      const count = Math.min(Math.max(1, tr.drawnCount || 2), 4);
      const baseDelay = tr.kind === 'catch' ? 0 : 280;
      for (let i = 0; i < count; i += 1) {
        flights.push({
          from: ['deck'],
          to: seatOf(tr.targetSide, true),
          cardHtml: backHtml,
          delayMs: baseDelay + i * 85,
          durationMs: 420,
          label: i === 0 ? `罰抽 +${tr.drawnCount || count} ➜ ${nameOf(tr.targetSide)}` : '',
        });
      }
    } else if (tr.kind === 'swap' && tr.actor !== undefined && tr.targetSide !== undefined) {
      flights.push(
        {
          from: [`player-${tr.actor}`],
          to: [`player-${tr.targetSide}`],
          cardHtml: backHtml,
          delayMs: 0,
          durationMs: 480,
          label: `${nameOf(tr.actor)} ⇌ ${nameOf(tr.targetSide)}`,
        },
        {
          from: [`player-${tr.targetSide}`],
          to: [`player-${tr.actor}`],
          cardHtml: backHtml,
          delayMs: 60,
          durationMs: 480,
        },
      );
    } else if (tr.kind === 'wild_rotate') {
      const n = state.playerCount || 2;
      const dir = tr.direction === -1 ? -1 : 1;
      for (let s = 0; s < n; s += 1) {
        const nextS = (s + dir + n) % n;
        flights.push({
          from: [`player-${s}`],
          to: [`player-${nextS}`],
          cardHtml: backHtml,
          delayMs: 260 + s * 60,
          durationMs: 440,
          label: s === 0 ? `全員${dir === 1 ? '順時針' : '逆時針'}換牌 ↻` : '',
        });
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
    const nameOf = (s) => (ctx.getPlayerName ? ctx.getPlayerName(s) : (players[s]?.nickname || `座位 ${s + 1}`));
    const isLocal = ctx.localSide === null;
    const isSpectator = ctx.localSide === -1;
    const viewerSide = isSpectator ? -1 : (isLocal ? state.turn : ctx.localSide);
    const canAct = !isSpectator && state.winner === null && (isLocal || ctx.localSide === state.turn);
    const needPrivacyCover = isLocal && state.winner === null && this.localRevealedTurn !== state.turn;
    const { enableSwapTarget, enableRotateAll, allowDrawStacking, allowJumpIn, afterDrawRule } = state.options;
    const pendingDraw = state.pendingDrawCount || 0;

    const cs = this._describeCutscene(this.activeCutscene, nameOf);
    const nextSide = state.winner === null ? getNextActiveSide(state, state.turn) : -1;
    const seatOrder = buildClockwiseSeatOrder(state.playerCount, viewerSide);
    const isClockwise = state.direction === 1;
    const flowArrow = isClockwise ? '➜' : '⬅';

    const seatsHtml = seatOrder.map((s, idx) => {
      const p = players[s] || { nickname: nameOf(s), avatar: '👤', isSelf: false };
      const isTurn = state.winner === null && state.turn === s;
      const isNext = state.winner === null && nextSide === s && nextSide !== state.turn;
      const isVuln = state.lastVulnerable[s];
      const resigned = state.resignedSides.includes(s);
      const cnt = state.handCounts[s] ?? 0;
      const isViewer = s === viewerSide;
      const showDelta = cs && cs.deltaSide === s && cs.deltaText;

      const cardCls = [
        'lc-seat-card',
        isTurn ? 'is-active' : '',
        isNext ? 'is-next' : '',
        isViewer ? 'is-viewer' : '',
        isVuln && state.winner === null ? 'is-last-alert' : '',
        resigned ? 'is-dimmed' : '',
        showDelta ? 'is-pulse' : '',
      ].filter(Boolean).join(' ');

      const badgeHtml = isTurn
        ? '<span class="lc-seat-role turn">▶ 出牌中</span>'
        : (isNext ? '<span class="lc-seat-role next">⏭ 下一位</span>' : `<span class="lc-seat-role">#${s + 1}</span>`);

      const catchBtnHtml = isVuln && state.winner === null && s !== viewerSide && !isSpectator
        ? `<button type="button" class="btn btn-danger btn-sm lc-seat-catch" data-action="catch-last" data-side="${s}">🚨 抓沒喊 LAST (+2)</button>`
        : '';

      const connectorHtml = idx < seatOrder.length - 1
        ? `<span class="lc-flow-arrow ${isClockwise ? 'cw' : 'ccw'}" aria-hidden="true">${flowArrow}</span>`
        : '';

      return `
        <div class="${cardCls}" role="listitem" data-motion-anchor="player-${s}">
          ${showDelta ? `<span class="hud-delta-pop tone-${cs.tone || 'accent'}">${cs.deltaText}</span>` : ''}
          <span class="hud-score-corner tone-${cnt <= 1 ? 'danger' : (cnt <= 3 ? 'warm' : 'accent')}" title="剩餘 ${cnt} 張">${cnt === 1 ? 'LAST! 1' : `${cnt} 張`}</span>
          <div class="lc-seat-head">
            <span class="lc-seat-avatar" aria-hidden="true">${p.avatar}</span>
            <div class="lc-seat-meta">
              <div class="lc-seat-name">${p.nickname}${isViewer ? ' <span class="hud-you-tag">你</span>' : ''}</div>
              ${badgeHtml}
            </div>
          </div>
          ${renderMiniCardFan(cnt, cnt === 1 && state.winner === null)}
          ${catchBtnHtml}
        </div>
        ${connectorHtml}
      `;
    }).join('');

    const floatingCutsceneHtml = cs
      ? `
        <div class="table-float-toast tone-${cs.tone} anim-cutscene-in">
          <span class="lc-cutscene-badge">${cs.icon}</span>
          <span class="lc-cutscene-text">${cs.text}</span>
          <button type="button" class="table-toast-close" data-action="dismiss-cutscene" aria-label="關閉">✕</button>
        </div>
      `
      : '';

    let centerModalHtml = '';
    if (state.winner === null && canAct && state.phase === 'choose_color') {
      const isRotateWild = state.pendingWildCard?.value === 'wild_rotate';
      const title = isRotateWild
        ? '↻ 旋轉換牌！請選擇變色目標（選完後全員輪轉換牌）'
        : (state.pendingWildCard?.value === 'wild4' ? '🌈 萬用 +4！請選擇變色目標' : '🎨 萬用變色！請選擇目標顏色');
      centerModalHtml = `
        <div class="table-center-modal anim-cutscene-in" role="dialog" aria-label="選擇顏色">
          <div class="table-modal-title">${title}</div>
          <div class="lc-color-picker-grid">
            ${LC_COLORS.map((c) => `
              <button type="button" class="lc-color-btn color-${c}" data-choose-color="${c}">${LC_COLOR_LABELS[c]}</button>
            `).join('')}
          </div>
        </div>
      `;
    } else if (state.winner === null && canAct && state.phase === 'choose_swap_target') {
      const targets = [];
      for (let s = 0; s < state.playerCount; s += 1) {
        if (s !== state.turn && !state.resignedSides.includes(s)) {
          const av = players[s]?.avatar || '👤';
          targets.push(`
            <button type="button" class="btn btn-primary btn-sm" data-swap-target="${s}">
              ${av} 與 ${nameOf(s)}（${state.handCounts[s]} 張）換牌
            </button>
          `);
        }
      }
      centerModalHtml = `
        <div class="table-center-modal anim-cutscene-in" role="dialog" aria-label="選擇換牌對手">
          <div class="table-modal-title">⇌ 指定換牌！請選擇要交換整副手牌的對手：</div>
          <div class="row-inline" style="flex-wrap:wrap;justify-content:center;">${targets.join('')}</div>
        </div>
      `;
    }

    const myHand = viewerSide >= 0 ? (state.hands[viewerSide] || []) : [];
    const canJumpInNow = !isSpectator
      && !isLocal
      && state.winner === null
      && allowJumpIn
      && state.phase === 'play'
      && viewerSide >= 0
      && viewerSide !== state.turn
      && !state.resignedSides.includes(viewerSide);
    const hasJumpInCard = canJumpInNow && myHand.some((card) => canCardJumpIn(card, state.topCard));

    const resolvedLog = String(state.lastEvent || '').replace(/玩家\s*(\d+)/g, (_, num) => nameOf(Number(num) - 1));
    let dockContentHtml = `<span class="dock-status-text">${resolvedLog}</span>`;
    let dockTone = '';
    if (viewerSide >= 0 && state.winner === null && state.lastVulnerable[viewerSide]) {
      dockTone = 'is-alert';
      dockContentHtml = `
        <span class="dock-status-text">⚠️ 你只剩 1 張牌！快喊 LAST 以免被對手抓包罰抽 2 張！</span>
        <button type="button" class="btn btn-danger btn-sm" data-action="call-last" data-side="${viewerSide}">📢 大喊 LAST！</button>
      `;
    } else if (hasJumpInCard) {
      dockTone = 'is-accent';
      dockContentHtml = `<span class="dock-status-text">⚡ 搶出機會！你手中有與牌面完全相同的牌，趁下家出牌前點擊即可直接搶出！</span>`;
    } else if (state.winner === null && canAct && pendingDraw > 0) {
      dockTone = 'is-alert';
      dockContentHtml = `<span class="dock-status-text">🔥 累計罰抽 +${pendingDraw} 張！可疊出 +2 或 +4 轉嫁下家，或點擊牌堆承受罰抽。</span>`;
    } else if (state.winner === null && canAct && state.phase === 'drawn_play') {
      dockTone = 'is-accent';
      dockContentHtml = `
        <span class="dock-status-text">✨ 剛抽到的牌可直接打出！點選下方亮起的牌，或保留跳過：</span>
        <button type="button" class="btn btn-sm" data-action="pass-draw">保留並跳過</button>
      `;
    }

    let handHtml = '';
    if (isSpectator) {
      handHtml = `<div class="table-privacy-gate"><div>👁️ 觀戰模式：各玩家手牌保密中，牌桌順位與剩餘張數即時同步！</div></div>`;
    } else if (needPrivacyCover) {
      handHtml = `
        <div class="table-privacy-gate">
          <div>請將裝置交給 <strong>${nameOf(viewerSide)}</strong></div>
          <button type="button" class="btn btn-primary btn-sm" data-action="reveal-hand">👁️ 查看 ${nameOf(viewerSide)} 的手牌（${myHand.length} 張）</button>
        </div>
      `;
    } else {
      handHtml = `
        <div class="lc-hand-row">
          ${myHand.map((card) => {
            if (canJumpInNow) {
              const jumpOk = canCardJumpIn(card, state.topCard);
              return renderLastCardHtml(card, { interactive: jumpOk, playable: jumpOk, jumpIn: jumpOk });
            }
            const playable = canAct
              && (state.phase === 'play' || (state.phase === 'drawn_play' && card.id === state.drawnCardId))
              && isCardPlayable(card, state.topCard, state.activeColor, pendingDraw);
            return renderLastCardHtml(card, { interactive: canAct, playable });
          }).join('') || '<span class="muted">已無手牌</span>'}
        </div>
      `;
    }

    const discardAnimClass = this.activeCutscene && ['play', 'skip', 'reverse', 'draw2', 'draw2_stack', 'wild', 'wild4', 'wild4_stack', 'swap_prompt', 'wild_rotate', 'win'].includes(this.activeCutscene.kind)
      ? 'anim-card-in'
      : '';
    const ringColor = COLOR_HEX[state.activeColor] || '#f59e0b';
    const ruleTags = [];
    ruleTags.push(afterDrawRule === 'end_turn' ? '抽牌即換人' : '抽到可出');
    if (allowDrawStacking) ruleTags.push('🔥+2/+4互疊');
    if (allowJumpIn) ruleTags.push('⚡同牌搶出');
    if (enableSwapTarget) ruleTags.push('⇌指定換牌');
    if (enableRotateAll) ruleTags.push('↻旋轉換牌');
    const rulesLabel = ruleTags.join(' · ') || '經典純牌組';

    this.tableEl.innerHTML = `
      <div class="lc-order-section">
        <div class="lc-order-caption">
          <span>順位順序（${isClockwise ? '↻ 順時針：左 → 右 → 循環' : '↺ 逆時針：右 → 左 → 循環'}）</span>
          <span class="muted">${rulesLabel}</span>
        </div>
        <div class="lc-order-strip" role="list" aria-label="玩家順位與手牌張數">
          ${seatsHtml}
        </div>
      </div>

      <div class="lc-center-mat">
        <svg class="lc-dir-ring ${isClockwise ? 'cw' : 'ccw'} ${this.activeCutscene?.kind === 'reverse' ? 'anim-spin-badge' : ''}" viewBox="0 0 280 156" aria-hidden="true">
          <defs>
            <marker id="lc-dir-arrow" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M1 1.5 L8.5 5 L1 8.5 Z" fill="${ringColor}" />
            </marker>
          </defs>
          ${isClockwise
            ? `
              <path d="M52 24 H228 A26 26 0 0 1 254 50 V106" fill="none" stroke="${ringColor}" stroke-width="2.5" stroke-dasharray="7 5" opacity="0.58" marker-end="url(#lc-dir-arrow)" />
              <path d="M228 132 H52 A26 26 0 0 1 26 106 V50" fill="none" stroke="${ringColor}" stroke-width="2.5" stroke-dasharray="7 5" opacity="0.58" marker-end="url(#lc-dir-arrow)" />
            `
            : `
              <path d="M228 24 H52 A26 26 0 0 0 26 50 V106" fill="none" stroke="${ringColor}" stroke-width="2.5" stroke-dasharray="7 5" opacity="0.58" marker-end="url(#lc-dir-arrow)" />
              <path d="M52 132 H228 A26 26 0 0 0 254 106 V50" fill="none" stroke="${ringColor}" stroke-width="2.5" stroke-dasharray="7 5" opacity="0.58" marker-end="url(#lc-dir-arrow)" />
            `}
        </svg>

        ${floatingCutsceneHtml}

        <div class="lc-pile-group">
          <button type="button" class="lc-card back draw-deck ${pendingDraw > 0 ? 'penalty-active' : ''} ${this.activeCutscene?.kind?.startsWith('draw') ? 'anim-shake-card' : ''}" data-action="draw" data-motion-anchor="deck" ${canAct && state.phase === 'play' && !needPrivacyCover ? '' : 'disabled'}>
            <span>${pendingDraw > 0 ? `罰抽 +${pendingDraw}` : '抽牌'}</span>
            <small>${state.drawPileCount} 張</small>
          </button>
          <div class="lc-discard-wrap" data-motion-anchor="discard">
            ${state.topCard ? renderLastCardHtml(state.topCard, { extraClass: discardAnimClass }) : ''}
          </div>
        </div>

        <div class="lc-meta-pills">
          <span class="lc-color-pill color-${state.activeColor}">目前顏色：${LC_COLOR_LABELS[state.activeColor]}</span>
          ${pendingDraw > 0 ? `<span class="tag lc-stack-pill">🔥 累計 +${pendingDraw}</span>` : ''}
          <span class="tag ${this.activeCutscene?.kind === 'reverse' ? 'anim-spin-badge' : ''}">${isClockwise ? '↻ 順時針' : '↺ 逆時針'}</span>
          ${state.winner === null ? `<span class="tag">輪到：${nameOf(state.turn)} → 下一位：${nameOf(nextSide)}</span>` : ''}
        </div>

        ${centerModalHtml}
      </div>

      <div class="fixed-action-dock ${dockTone}">
        ${dockContentHtml}
      </div>

      <div class="hf-zone fixed-hand-dock" data-motion-anchor="hand">
        <div class="hf-zone-label" style="display:flex;justify-content:space-between;align-items:center;">
          <span>${isSpectator ? '👁️ 觀戰視角' : `${nameOf(viewerSide)} 的手牌 · ${myHand.length} 張`}</span>
          ${isLocal && !needPrivacyCover && state.winner === null ? '<button type="button" class="btn btn-sm" data-action="hide-hand">遮蔽手牌</button>' : ''}
        </div>
        ${handHtml}
      </div>
    `;
  }

  destroy() {
    this._clearCutscene();
    this._flights.destroy();
    this.mount.innerHTML = '';
  }
}
