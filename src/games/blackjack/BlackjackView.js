import { renderPlayerHudStrip } from '../../ui/PlayerHud.js';
import { renderPlayingCard } from '../shared/playingCards.js';
import { CardFlightManager, captureAnchorRects } from '../shared/cardMotion.js';
import { INITIAL_CHIPS, evaluateBlackjackHand } from './BlackjackModel.js';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatOutcomeBadge(outcome, delta) {
  if (!outcome) return '';
  if (outcome === 'blackjack') {
    return `<span class="bj-outcome-tag win">BLACKJACK! +${delta}</span>`;
  }
  if (outcome === 'five_card') {
    return `<span class="bj-outcome-tag win">過五關! +${delta}</span>`;
  }
  if (outcome === 'win') {
    return `<span class="bj-outcome-tag win">勝 +${delta}</span>`;
  }
  if (outcome === 'push') {
    return '<span class="bj-outcome-tag push">平手</span>';
  }
  if (outcome === 'bust') {
    return '<span class="bj-outcome-tag lose">爆牌</span>';
  }
  if (outcome === 'lose') {
    return `<span class="bj-outcome-tag lose">負 ${delta}</span>`;
  }
  if (outcome === 'broke') {
    return '<span class="bj-outcome-tag lose">💀 破產</span>';
  }
  if (outcome === 'resigned') {
    return '<span class="bj-outcome-tag push">已退出</span>';
  }
  return '';
}

function formatStatusLabel(state, side) {
  const st = state.statuses?.[side];
  const bet = state.bets?.[side] || 0;
  if (st === 'resigned') return '已退出';
  if (st === 'broke') return '💀 破產淘汰';
  if (state.phase === 'bet') {
    return state.betLocked?.[side] ? `已下注 $${bet}` : '等待下注…';
  }
  if (state.phase === 'play') {
    if (st === 'blackjack') return `下注 $${bet} · Blackjack!`;
    if (st === 'five_card') return `下注 $${bet} · 過五關!`;
    if (st === 'bust') return `下注 $${bet} · 爆牌`;
    if (st === 'stood') return `下注 $${bet} · 已停牌`;
    if (state.turn === side) return `下注 $${bet} · 行動中`;
    return `下注 $${bet} · 等待中`;
  }
  const outcome = state.outcomes?.[side];
  if (outcome === 'blackjack') return 'BLACKJACK!';
  if (outcome === 'five_card') return '過五關!';
  if (outcome === 'win') return `本局勝 +${state.deltas?.[side] || 0}`;
  if (outcome === 'push') return '本局平手';
  if (outcome === 'bust') return '本局爆牌';
  if (outcome === 'lose') return `本局負 ${state.deltas?.[side] || 0}`;
  return bet > 0 ? `下注 $${bet}` : '';
}

export class BlackjackView {
  constructor(mount, hooks = {}) {
    this.mount = mount;
    this.hooks = hooks;
    this.lastState = null;
    this.lastCtx = null;
    this._lastAnimSeq = 0;
    this._flights = new CardFlightManager();

    this.mount.innerHTML = '<div class="pc-table" id="bj-table"></div>';
    this.tableEl = this.mount.querySelector('#bj-table');
    this.tableEl.addEventListener('click', (ev) => this._onClick(ev));
  }

  _dispatch(action) {
    const fn = this.lastCtx?.dispatch || this.hooks?.onAction;
    if (typeof fn === 'function') fn(action);
  }

  _onClick(ev) {
    if (!this.lastState || !this.lastCtx) return;
    const state = this.lastState;
    const { localSide } = this.lastCtx;
    if (state.winner !== null) return;
    if (localSide === -1) return;

    const betBtn = ev.target.closest('button[data-bet]');
    if (betBtn && state.phase === 'bet') {
      const amount = Number(betBtn.dataset.bet);
      const actingSide = localSide !== null ? localSide : state.turn;
      if (!Number.isInteger(actingSide) || actingSide < 0) return;
      this._dispatch({ type: 'bet', side: actingSide, amount });
      return;
    }

    const actionBtn = ev.target.closest('button[data-action]');
    if (!actionBtn) return;
    const act = actionBtn.dataset.action;

    if ((act === 'hit' || act === 'stand' || act === 'double') && state.phase === 'play') {
      if (localSide !== null && localSide !== state.turn) return;
      this._dispatch({ type: act, side: state.turn });
      return;
    }

    if (act === 'next-round' && state.phase === 'round_end') {
      this._dispatch({ type: 'nextRound' });
    }
  }

  _resolveEventText(text, state, nameOf) {
    if (!text) return '';
    let out = String(text);
    for (let s = 0; s < (state.playerCount || 2); s += 1) {
      out = out.replaceAll(`${s + 1} 號位`, nameOf(s));
    }
    return out;
  }

  render(state, ctx = {}) {
    const preRects = captureAnchorRects(this.tableEl);
    if ((state.actionSeq || 0) === 0 && this._lastAnimSeq > 0) {
      this._flights.cancel({ notify: true });
      this._lastAnimSeq = 0;
    }
    this.lastState = state;
    this.lastCtx = ctx;

    const n = state.playerCount || 2;
    const players = ctx.players || [];
    const localSide = ctx.localSide ?? null;
    const nameOf = (s) => (
      ctx.getPlayerName
        ? ctx.getPlayerName(s)
        : (players[s]?.nickname || state.sideLabels?.[s] || `座位 ${s + 1}`)
    );

    const isRoundSettled = state.phase === 'round_end';

    // 1. Player HUD Strip
    const hudItems = Array.from({ length: n }, (_, s) => {
      const p = players[s] || { nickname: nameOf(s), avatar: '🃏', isSelf: localSide === s };
      const chips = state.chips?.[s] ?? 0;
      const resigned = state.resignedSides?.includes(s);
      const broke = state.statuses?.[s] === 'broke';
      const delta = state.deltas?.[s] ?? 0;
      const bet = state.bets?.[s] ?? 0;

      const isActive = state.winner === null && !resigned && !broke && (
        (state.phase === 'play' && state.turn === s)
        || (state.phase === 'bet' && !state.betLocked?.[s] && (localSide === null ? state.turn === s : true))
      );

      let deltaText = '';
      let deltaTone = 'muted';
      if (isRoundSettled && bet > 0 && !resigned) {
        if (delta > 0) {
          deltaText = `+${delta}`;
          deltaTone = 'ok';
        } else if (delta < 0) {
          deltaText = `${delta}`;
          deltaTone = 'danger';
        } else {
          deltaText = '±0';
          deltaTone = 'muted';
        }
      }

      return {
        name: nameOf(s),
        avatar: p.avatar || '🃏',
        self: Boolean(p.isSelf),
        active: isActive,
        dimmed: resigned || broke,
        scoreText: `💰 ${chips}`,
        scoreTone: chips <= 0 ? 'danger' : (chips < 300 ? 'warm' : 'ok'),
        scoreTitle: `目前籌碼 ${chips}`,
        statusText: formatStatusLabel(state, s),
        deltaText,
        deltaTone,
      };
    });

    // 2. Dealer Zone
    const dealerHand = state.dealerHand || [];
    const dealerEval = state.dealerEval || evaluateBlackjackHand(dealerHand);
    let dealerScorePill = '莊家點數：?';
    if (dealerHand.length > 0) {
      if (state.dealerHoleHidden) {
        dealerScorePill = `莊家點數：${dealerEval.total}${dealerEval.isSoft ? ' (軟)' : ''} + ?`;
      } else {
        const suffix = dealerEval.isBlackjack
          ? ' · BLACKJACK!'
          : (dealerEval.isBust ? ' · 爆牌' : '');
        dealerScorePill = `莊家點數：${dealerEval.total}${dealerEval.isSoft ? ' (軟)' : ''}${suffix}`;
      }
    }

    const dealerCardsHtml = dealerHand.length > 0
      ? dealerHand.map((c) => renderPlayingCard(c)).join('')
      : '<span class="muted">等待所有玩家完成下注後發牌…</span>';

    // 3. Player Seat Boxes
    const seatsHtml = Array.from({ length: n }, (_, s) => {
      const hand = state.hands?.[s] || [];
      const ev = state.handEvals?.[s] || evaluateBlackjackHand(hand);
      const bet = state.bets?.[s] || 0;
      const outcome = state.outcomes?.[s] || null;
      const delta = state.deltas?.[s] || 0;
      const resigned = state.resignedSides?.includes(s);
      const broke = state.statuses?.[s] === 'broke';

      const isTurnBox = state.winner === null && !resigned && !broke && (
        (state.phase === 'play' && state.turn === s)
        || (state.phase === 'bet' && !state.betLocked?.[s] && (localSide === null ? state.turn === s : localSide === s))
      );

      const boxCls = [
        'bj-seat-box',
        isTurnBox ? 'is-active' : '',
        outcome ? `outcome-${outcome}` : '',
      ].filter(Boolean).join(' ');

      const betPill = bet > 0 ? `<span class="pc-felt-pill">下注 $${bet}</span>` : '';
      const scorePill = hand.length > 0
        ? `<span class="pc-felt-pill">${ev.total}${ev.isSoft ? ' (軟)' : ''} 點</span>`
        : '';
      const badgeHtml = formatOutcomeBadge(outcome, delta);

      let cardsHtml = '';
      if (hand.length > 0) {
        cardsHtml = hand.map((c) => renderPlayingCard(c, { compact: true })).join('');
      } else if (resigned) {
        cardsHtml = '<span class="muted">已退出</span>';
      } else if (broke) {
        cardsHtml = '<span class="muted">籌碼歸零，本局觀戰</span>';
      } else if (state.betLocked?.[s]) {
        cardsHtml = `<span class="muted">✓ 已下注 $${bet}，等待發牌…</span>`;
      } else {
        cardsHtml = '<span class="muted">等待下注…</span>';
      }

      return `
        <div class="${boxCls}" data-motion-anchor="seat-${s}">
          <div class="bj-seat-head">
            <span>${escapeHtml(nameOf(s))}${localSide === s ? '（你）' : ''}</span>
            <div style="display:flex;align-items:center;gap:4px;flex-wrap:wrap;justify-content:flex-end;">
              ${betPill}
              ${scorePill}
              ${badgeHtml}
            </div>
          </div>
          <div class="pc-cards-row">${cardsHtml}</div>
        </div>
      `;
    }).join('');

    // 4. Bottom Control Zone
    const isEndless = state.totalRounds === 0;
    const roundBadgeText = isEndless ? `第 ${state.round} 局 · ♾️ 無限破產戰` : `第 ${state.round}/${state.totalRounds} 局`;
    const nextRoundBtnText = isEndless ? `▶ 進入第 ${state.round + 1} 局` : `▶ 進入第 ${state.round + 1}/${state.totalRounds} 局`;
    let dockLabel = roundBadgeText;
    let controlsHtml = '';

    if (localSide === -1) {
      dockLabel = '👁️ 觀戰視角';
      controlsHtml = '<div class="muted" style="text-align:center;">觀戰模式：可即時觀看莊家與各玩家的下注、要牌與結算結果。</div>';
    } else if (state.winner !== null) {
      dockLabel = '🏆 對局結算總覽';
      const summaryPills = Array.from({ length: n }, (_, s) => {
        const diff = (state.chips?.[s] ?? 0) - INITIAL_CHIPS;
        const diffStr = diff > 0 ? `+${diff}` : String(diff);
        return `<span class="pc-combo-chip ${diff >= 0 ? 'valid' : 'invalid'}">${escapeHtml(nameOf(s))}：💰 ${state.chips?.[s] ?? 0}（${diffStr}）</span>`;
      }).join('');
      controlsHtml = `<div class="pc-action-bar">${summaryPills}</div>`;
    } else if (state.phase === 'bet') {
      const actingSide = localSide !== null ? localSide : state.turn;
      const myChips = state.chips?.[actingSide] ?? 0;
      const myResigned = state.resignedSides?.includes(actingSide);
      const myBroke = state.statuses?.[actingSide] === 'broke' || myChips <= 0;
      const myLocked = state.betLocked?.[actingSide];

      dockLabel = `${nameOf(actingSide)} 下注區（可用籌碼 💰 ${myChips}）`;
      if (myResigned) {
        controlsHtml = '<div class="muted" style="text-align:center;">你已退出本局對戰。</div>';
      } else if (myBroke) {
        controlsHtml = '<div class="muted" style="text-align:center;">籌碼已歸零，本局將自動跳過。</div>';
      } else if (myLocked) {
        controlsHtml = `<div class="muted" style="text-align:center;">✓ 已鎖定本局下注 $${state.bets?.[actingSide] || 0}，等待其他玩家下注…</div>`;
      } else {
        const presets = [50, 100, 200];
        const presetBtns = presets.map((amt) => `
          <button type="button" class="btn btn-sm" data-bet="${amt}" ${myChips < amt ? 'disabled' : ''}>
            $${amt}
          </button>
        `).join('');
        controlsHtml = `
          <div class="pc-action-bar">
            ${presetBtns}
            <button type="button" class="btn btn-primary btn-sm" data-bet="${myChips}" ${myChips <= 0 ? 'disabled' : ''}>
              All-in ($${myChips})
            </button>
          </div>
        `;
      }
    } else if (state.phase === 'play') {
      const turnSide = state.turn;
      const canAct = (localSide === null || localSide === turnSide) && state.statuses?.[turnSide] === 'playing';
      const hand = state.hands?.[turnSide] || [];
      const bet = state.bets?.[turnSide] || 0;
      const canDouble = canAct && hand.length === 2 && (state.chips?.[turnSide] ?? 0) >= bet;

      dockLabel = `輪到 ${nameOf(turnSide)} 行動（目前下注 $${bet} · 剩餘籌碼 💰 ${state.chips?.[turnSide] ?? 0}）`;
      controlsHtml = `
        <div class="pc-action-bar">
          <button type="button" class="btn btn-primary btn-sm" data-action="hit" ${canAct ? '' : 'disabled'}>
            🃏 要牌 (Hit)
          </button>
          <button type="button" class="btn btn-sm" data-action="stand" ${canAct ? '' : 'disabled'}>
            ✋ 停牌 (Stand)
          </button>
          <button type="button" class="btn btn-sm" data-action="double" ${canDouble ? '' : 'disabled'}>
            ⚡ 加倍 (Double)
          </button>
        </div>
      `;
    } else if (state.phase === 'round_end') {
      dockLabel = `${roundBadgeText}結算完畢`;
      controlsHtml = `
        <div class="pc-action-bar">
          <button type="button" class="btn btn-primary" data-action="next-round">
            ${nextRoundBtnText}
          </button>
        </div>
      `;
    }

    const bannerText = escapeHtml(this._resolveEventText(state.lastEvent, state, nameOf));
    const soloPeakPill = isEndless && n === 1
      ? `<span class="pc-felt-pill">🏆 歷史最高 💰 ${state.peakChips?.[0] ?? INITIAL_CHIPS}</span>`
      : '';

    this.tableEl.innerHTML = `
      ${renderPlayerHudStrip(hudItems)}

      <div class="pc-felt-mat">
        <div class="pc-felt-head">
          <span>🂡 21 點牌桌 · ${roundBadgeText}</span>
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            ${soloPeakPill}
            ${state.options?.enableFiveCardCharlie ? '<span class="pc-felt-pill">★ 過五關啟用</span>' : ''}
            <span class="pc-felt-pill" data-motion-anchor="deck">🂠 牌靴剩餘 ${state.shoeRemaining ?? 0} 張</span>
          </div>
        </div>

        <div class="bj-dealer-zone" data-motion-anchor="dealer">
          <div class="pc-felt-head" style="width:100%;">
            <span>🎩 莊家（未滿 17 點必須補牌）</span>
            <span class="pc-felt-pill">${escapeHtml(dealerScorePill)}</span>
          </div>
          <div class="pc-cards-row">${dealerCardsHtml}</div>
        </div>

        <div class="bj-seats-grid">${seatsHtml}</div>
      </div>

      <div class="fixed-action-dock ${state.phase === 'round_end' ? 'is-accent' : ''}">
        <span class="dock-status-text">${bannerText}</span>
      </div>

      <div class="hf-zone fixed-hand-dock">
        <div class="hf-zone-label">${escapeHtml(dockLabel)}</div>
        ${controlsHtml}
      </div>
    `;

    if (ctx.roomPhase !== 'lobby' && (state.actionSeq || 0) > this._lastAnimSeq && state.lastMoves?.length) {
      this._lastAnimSeq = state.actionSeq;
      this._playMoveFlights(state.lastMoves, nameOf, preRects);
    }
  }

  _playMoveFlights(moves, nameOf, preRects) {
    const ctx = this.lastCtx || {};
    const flights = [];
    let delay = 0;
    for (let i = 0; i < moves.length; i += 1) {
      const m = moves[i];
      if (!m?.card) continue;
      if (m.kind === 'deal') {
        const isDealer = m.to === 'dealer';
        flights.push({
          from: ['deck'],
          to: isDealer ? ['dealer'] : [`seat-${m.side}`, `player-${m.side}`],
          cardHtml: renderPlayingCard(m.card, { compact: true }),
          delayMs: delay,
          durationMs: 390,
          flip: !m.card.hidden,
          label: i === 0 ? '牌靴發牌 ➜ 牌桌' : '',
        });
        delay += 110;
      } else if (m.kind === 'hit' || m.kind === 'double') {
        flights.push({
          from: ['deck'],
          to: [`seat-${m.side}`, `player-${m.side}`],
          cardHtml: renderPlayingCard(m.card, { compact: true }),
          delayMs: delay,
          durationMs: 440,
          flip: true,
          label: `牌靴 ➜ ${nameOf(m.side)}${m.kind === 'double' ? '（加倍）' : '（要牌）'}`,
        });
        delay += 260;
      } else if (m.kind === 'dealer_reveal') {
        flights.push({
          from: ['dealer'],
          to: ['dealer'],
          cardHtml: renderPlayingCard(m.card, { compact: true }),
          delayMs: delay,
          durationMs: 380,
          flip: true,
          label: '莊家翻開暗牌',
        });
        delay += 280;
      } else if (m.kind === 'dealer_draw') {
        flights.push({
          from: ['deck'],
          to: ['dealer'],
          cardHtml: renderPlayingCard(m.card, { compact: true }),
          delayMs: delay,
          durationMs: 440,
          flip: true,
          label: '牌靴 ➜ 莊家補牌',
        });
        delay += 260;
      }
    }
    this._flights.play(this.tableEl, flights, {
      reduced: ctx.motionMode === 'reduced',
      preRects,
      onBusyChange: (busy) => ctx.onAnimationStateChange?.(busy),
    });
  }

  destroy() {
    this._flights.destroy();
    this.mount.innerHTML = '';
  }
}
