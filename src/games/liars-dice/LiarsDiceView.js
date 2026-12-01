import { renderPlayerHudStrip } from '../../ui/PlayerHud.js';
import { isValidHigherBid } from './LiarsDiceModel.js';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const PIP_POSITIONS = {
  1: [[50, 50]],
  2: [[28, 28], [72, 72]],
  3: [[28, 28], [50, 50], [72, 72]],
  4: [[28, 28], [72, 28], [28, 72], [72, 72]],
  5: [[28, 28], [72, 28], [50, 50], [28, 72], [72, 72]],
  6: [[28, 24], [72, 24], [28, 50], [72, 50], [28, 76], [72, 76]],
};

function renderDieSvg(val, { hidden = false, sizeClass = 'ld-die-svg' } = {}) {
  if (hidden || !val) {
    return `<svg class="${sizeClass}" viewBox="0 0 100 100" aria-hidden="true">
      <text x="50" y="64" text-anchor="middle" font-size="42" font-weight="900" fill="currentColor" opacity="0.45">?</text>
    </svg>`;
  }
  const pips = (PIP_POSITIONS[val] || []).map(([x, y]) => (
    `<circle cx="${x}" cy="${y}" r="${val === 1 ? 12 : 9.2}" fill="${val === 1 ? '#dc2626' : 'currentColor'}" />`
  )).join('');
  return `<svg class="${sizeClass}" viewBox="0 0 100 100" aria-hidden="true">${pips}</svg>`;
}

function getMinimumNextBid(currentBid, totalDice) {
  if (!currentBid) {
    return { quantity: Math.min(2, Math.max(1, totalDice)), face: 2 };
  }
  if (currentBid.face < 6) {
    return { quantity: currentBid.quantity, face: currentBid.face + 1 };
  }
  if (currentBid.quantity < totalDice) {
    return { quantity: currentBid.quantity + 1, face: 1 };
  }
  return null; // Already at maximum possible bid (totalDice of 6s)
}

export class LiarsDiceView {
  constructor(mount, hooks = {}) {
    this.mount = mount;
    this.hooks = hooks;
    this.lastState = null;
    this.lastCtx = null;

    this.draftQty = 2;
    this.draftFace = 2;
    this.localPeekTurn = null;
    this.lastTurnSeen = null;

    // Animation state
    this.lastRollSeq = 0;
    this.lastBidSeq = 0;
    this.lastRevealSeq = 0;
    this._shaking = false;
    this._shakeTimer = null;
    this._revealStage = 'idle'; // 'idle' | 'lifting' | 'shown'
    this._revealTimer = null;
    this._bidPulse = false;
    this._bidTimer = null;

    this.mount.innerHTML = '<div class="ld-table" id="ld-table"></div>';
    this.tableEl = this.mount.querySelector('#ld-table');
    this.tableEl.addEventListener('click', (ev) => this._onClick(ev));
  }

  _clearTimers({ notify = false } = {}) {
    if (this._shakeTimer) {
      clearTimeout(this._shakeTimer);
      this._shakeTimer = null;
    }
    if (this._revealTimer) {
      clearTimeout(this._revealTimer);
      this._revealTimer = null;
    }
    if (this._bidTimer) {
      clearTimeout(this._bidTimer);
      this._bidTimer = null;
    }
    this._shaking = false;
    this._bidPulse = false;
    if (notify) {
      this.lastCtx?.onAnimationStateChange?.(false);
    }
  }

  _startShakeAnim() {
    if (this._shakeTimer) clearTimeout(this._shakeTimer);
    const reduced = this.lastCtx?.motionMode === 'reduced';
    this._shaking = true;
    this._revealStage = 'idle';
    this._renderNow();
    this._shakeTimer = setTimeout(() => {
      this._shaking = false;
      this._shakeTimer = null;
      this._renderNow();
    }, reduced ? 200 : 680);
  }

  _startRevealAnim() {
    if (this._revealTimer) clearTimeout(this._revealTimer);
    const reduced = this.lastCtx?.motionMode === 'reduced';
    this._revealStage = 'lifting';
    this.lastCtx?.onAnimationStateChange?.(true);
    this._renderNow();
    this._revealTimer = setTimeout(() => {
      this._revealStage = 'shown';
      this._revealTimer = null;
      this.lastCtx?.onAnimationStateChange?.(false);
      this._renderNow();
    }, reduced ? 240 : 720);
  }

  _triggerBidPulse() {
    if (this._bidTimer) clearTimeout(this._bidTimer);
    this._bidPulse = true;
    this._bidTimer = setTimeout(() => {
      this._bidPulse = false;
      this._bidTimer = null;
      this._renderNow();
    }, 450);
  }

  _syncDraftToMinimum(state) {
    const minBid = getMinimumNextBid(state.currentBid, state.totalActiveDice || 1);
    if (!minBid) return;
    const check = isValidHigherBid(
      state.currentBid,
      { quantity: this.draftQty, face: this.draftFace },
      state.totalActiveDice || 1,
    );
    if (!check.ok) {
      this.draftQty = minBid.quantity;
      this.draftFace = minBid.face;
    }
  }

  _dispatch(action) {
    const fn = this.lastCtx?.dispatch || this.hooks?.onAction;
    if (typeof fn === 'function') return fn(action);
    return null;
  }

  _onClick(ev) {
    if (!this.lastState || !this.lastCtx) return;
    const state = this.lastState;
    const ctx = this.lastCtx;

    // Local hotseat privacy peek toggle
    if (ev.target.closest('button[data-action="peek-on"]')) {
      this.localPeekTurn = state.turn;
      this._renderNow();
      return;
    }
    if (ev.target.closest('button[data-action="peek-off"]')) {
      this.localPeekTurn = null;
      this._renderNow();
      return;
    }

    if (this._shaking || this._revealStage === 'lifting') return;
    if (ctx.localSide === -1) return;

    // Next round button during reveal
    if (ev.target.closest('button[data-action="next-round"]')) {
      if (state.phase === 'reveal' && state.winner === null) {
        this.localPeekTurn = null;
        this._dispatch({ type: 'nextRound' });
      }
      return;
    }

    if (state.winner !== null || state.phase !== 'bidding') return;
    if (ctx.localSide !== null && ctx.localSide !== state.turn) return;

    const qtyBtn = ev.target.closest('button[data-qty-delta]');
    if (qtyBtn) {
      const delta = Number(qtyBtn.dataset.qtyDelta);
      const maxQ = Math.max(1, state.totalActiveDice || 1);
      const minQ = state.currentBid ? state.currentBid.quantity : 1;
      const nextQ = Math.max(minQ, Math.min(maxQ, this.draftQty + delta));
      this.draftQty = nextQ;
      // Ensure face is legal if equal to prevBid.quantity
      if (state.currentBid && this.draftQty === state.currentBid.quantity && this.draftFace <= state.currentBid.face) {
        if (state.currentBid.face < 6) {
          this.draftFace = state.currentBid.face + 1;
        } else {
          this.draftQty = Math.min(maxQ, state.currentBid.quantity + 1);
        }
      }
      this._renderNow();
      return;
    }

    const faceBtn = ev.target.closest('button[data-pick-face]');
    if (faceBtn) {
      const f = Number(faceBtn.dataset.pickFace);
      if (f >= 1 && f <= 6) {
        this.draftFace = f;
        // Auto-bump quantity if same quantity isn't strictly higher
        if (state.currentBid && this.draftQty === state.currentBid.quantity && this.draftFace <= state.currentBid.face) {
          this.draftQty = Math.min(state.totalActiveDice || 1, state.currentBid.quantity + 1);
        }
        this._renderNow();
      }
      return;
    }

    if (ev.target.closest('button[data-action="bid"]')) {
      const res = this._dispatch({
        type: 'bid',
        side: state.turn,
        quantity: this.draftQty,
        face: this.draftFace,
      });
      if (res?.ok) {
        this.localPeekTurn = null;
      }
      return;
    }

    if (ev.target.closest('button[data-action="challenge"]')) {
      this._dispatch({ type: 'challenge', side: state.turn });
      return;
    }

    if (ev.target.closest('button[data-action="spot-on"]')) {
      this._dispatch({ type: 'spotOn', side: state.turn });
    }
  }

  render(state, ctx = {}) {
    if ((state.rollSeq || 0) <= 1 && this.lastRollSeq > 1) {
      this._clearTimers({ notify: true });
      this.lastRollSeq = 0;
      this.lastBidSeq = 0;
      this.lastRevealSeq = 0;
      this._revealStage = 'idle';
      this.localPeekTurn = null;
    }

    const turnChanged = this.lastTurnSeen !== state.turn;
    this.lastTurnSeen = state.turn;
    if (turnChanged) {
      this.localPeekTurn = null;
    }

    this.lastState = state;
    this.lastCtx = ctx;
    this._syncDraftToMinimum(state);

    if (ctx.roomPhase !== 'lobby') {
      if ((state.rollSeq || 0) > this.lastRollSeq) {
        this.lastRollSeq = state.rollSeq;
        this.lastBidSeq = state.bidSeq || 0;
        this.lastRevealSeq = state.revealSeq || 0;
        this._startShakeAnim();
        return;
      }
      if ((state.revealSeq || 0) > this.lastRevealSeq) {
        this.lastRevealSeq = state.revealSeq;
        this._startRevealAnim();
        return;
      }
      if ((state.bidSeq || 0) > this.lastBidSeq) {
        this.lastBidSeq = state.bidSeq;
        this._triggerBidPulse();
      }
    }

    if (state.phase === 'reveal' && this._revealStage === 'idle') {
      this._revealStage = 'shown';
    } else if (state.phase === 'bidding') {
      this._revealStage = 'idle';
    }

    this._renderNow();
  }

  _resolveEventText(text, state, nameOf) {
    if (!text) return '';
    let out = String(text);
    for (let s = 0; s < (state.playerCount || 2); s += 1) {
      out = out.replaceAll(`${s + 1} 號位`, nameOf(s));
    }
    return out;
  }

  _renderNow() {
    const state = this.lastState;
    const ctx = this.lastCtx;
    if (!state || !ctx) return;

    const n = state.playerCount || 2;
    const players = ctx.players || [];
    const localSide = ctx.localSide ?? null;
    const isLocalHotseat = localSide === null;
    const isSpectator = localSide === -1;
    const nameOf = (s) => (
      ctx.getPlayerName
        ? ctx.getPlayerName(s)
        : (players[s]?.nickname || state.sideLabels?.[s] || `座位 ${s + 1}`)
    );

    const isReveal = state.phase === 'reveal';
    const isLifting = isReveal && this._revealStage === 'lifting';
    const isRevealShown = isReveal && this._revealStage === 'shown';
    const reveal = state.lastReveal;
    const canActBidding = !this._shaking && !isLifting && !isSpectator && state.winner === null
      && state.phase === 'bidding' && (isLocalHotseat || localSide === state.turn);

    // 1. Player HUD Strip
    const hudItems = Array.from({ length: n }, (_, s) => {
      const p = players[s] || { nickname: nameOf(s), avatar: '🎲', isSelf: localSide === s };
      const count = state.diceCounts?.[s] ?? 0;
      const resigned = state.resignedSides?.includes(s);
      const elim = !resigned && count <= 0;
      const isTurn = state.winner === null && state.phase === 'bidding' && state.turn === s;

      let deltaText = '';
      let deltaTone = 'muted';
      if (isRevealShown && reveal) {
        if (reveal.loserSide === s) {
          deltaText = '-1 骰';
          deltaTone = 'danger';
        } else if (reveal.gainedSide === s) {
          deltaText = '+1 骰';
          deltaTone = 'ok';
        }
      }

      let statusText = `剩 ${count} 顆骰`;
      if (resigned) statusText = '已退出';
      else if (elim) statusText = '💀 已淘汰';
      else if (this._shaking) statusText = '🎲 搖盅中…';
      else if (isTurn) statusText = '輪到叫骰 / 開骰';
      else if (state.currentBid?.side === s && state.phase === 'bidding') {
        statusText = `目前叫價：${state.currentBid.quantity} 個 ${state.currentBid.face} 點`;
      }

      return {
        name: nameOf(s),
        avatar: p.avatar || '🎲',
        self: Boolean(p.isSelf),
        active: isTurn,
        dimmed: resigned || elim,
        pulse: isRevealShown && reveal && (reveal.loserSide === s || reveal.gainedSide === s),
        scoreText: `🎲 ×${count}`,
        scoreTone: count <= 1 ? 'danger' : (count <= 2 ? 'warm' : 'ok'),
        scoreTitle: `剩餘 ${count} 顆骰子`,
        deltaText,
        deltaTone,
        statusText,
      };
    });

    // 2. Wild status badge (so players always know whether 1 is wild!)
    let wildPillHtml = '';
    if (!state.options?.wildOnes) {
      wildPillHtml = '<span class="ld-rule-pill is-strict">齋局模式：1 點不百搭</span>';
    } else if (state.onesBroken) {
      wildPillHtml = '<span class="ld-rule-pill is-broken">⚡ 已喊 1 點（破齋！本回合 1 不再百搭）</span>';
    } else {
      wildPillHtml = '<span class="ld-rule-pill is-wild">★ 1 點百搭生效中（可當任意點數）</span>';
    }

    // 3. Center Table: Current Bid Spotlight + History OR Reveal Verdict Card!
    let centerSpotlightHtml = '';
    if (isReveal && reveal) {
      if (isLifting) {
        centerSpotlightHtml = `
          <div class="ld-spotlight ld-lifting-banner">
            <div class="ld-lifting-icon" aria-hidden="true">🥤</div>
            <div class="ld-lifting-title">全員開盅！清點場上骰子中…</div>
            <div class="muted">檢驗 ${escapeHtml(nameOf(reveal.bidderSide))} 喊出的「${reveal.bid.quantity} 個 ${reveal.bid.face} 點」</div>
          </div>
        `;
      } else {
        const verdictTone = reveal.outcome === 'bidder_loses' || reveal.outcome === 'spot_on_hit'
          ? 'is-caught'
          : 'is-safe';
        const cmpSymbol = reveal.type === 'spotOn'
          ? (reveal.actualCount === reveal.bid.quantity ? '＝' : '≠')
          : (reveal.actualCount >= reveal.bid.quantity ? '≥' : '<');
        const perSidePills = reveal.perSide
          .filter((ps) => ps.dice.length > 0)
          .map((ps) => {
            const detail = ps.matchCount > 0
              ? `符合 ${ps.matchCount} 顆`
              : '0 顆符合';
            return `<span class="ld-tally-chip ${ps.matchCount > 0 ? 'has-match' : ''}">${escapeHtml(nameOf(ps.side))}：${detail}</span>`;
          }).join('');

        const reasonDetailResolved = this._resolveEventText(reveal.reasonDetail, state, nameOf);
        const elimBanner = reveal.eliminatedSide !== null
          ? `<div class="ld-elim-alert">💀 ${escapeHtml(nameOf(reveal.eliminatedSide))} 骰子歸零，遭到淘汰！</div>`
          : '';

        centerSpotlightHtml = `
          <div class="ld-verdict-card ${verdictTone} ld-verdict-in">
            <div class="ld-verdict-head">
              <span class="ld-verdict-badge">${reveal.type === 'spotOn' ? '🎯 喊剛好開骰' : '🚨 抓吹牛開骰'}</span>
              <h3 class="ld-verdict-title">${escapeHtml(reveal.reasonTitle)}</h3>
            </div>

            <div class="ld-verdict-equation">
              <div class="ld-eq-box">
                <span class="ld-eq-label">${escapeHtml(nameOf(reveal.bidderSide))} 叫價</span>
                <strong class="ld-eq-val">${reveal.bid.quantity} 個 ${reveal.bid.face} 點</strong>
              </div>
              <div class="ld-eq-op">${cmpSymbol}</div>
              <div class="ld-eq-box is-actual">
                <span class="ld-eq-label">全場實際清點</span>
                <strong class="ld-eq-val">${reveal.actualCount} 顆</strong>
                <span class="ld-eq-sub">
                  ${reveal.wildActive
    ? `${reveal.directCount} 顆 ${reveal.bid.face} 點 ＋ ${reveal.wildCount} 顆 ★百搭 1`
    : `${reveal.directCount} 顆 ${reveal.bid.face} 點（無百搭）`}
                </span>
              </div>
            </div>

            <p class="ld-verdict-why">💡 <strong>判定原因：</strong>${escapeHtml(reasonDetailResolved)}</p>
            <div class="ld-tally-row">${perSidePills}</div>
            ${elimBanner}

            ${state.winner === null && !isSpectator ? `
              <div class="ld-verdict-actions">
                <button type="button" class="btn btn-primary" data-action="next-round">🎲 開始第 ${state.round + 1} 回合</button>
              </div>
            ` : ''}
          </div>
        `;
      }
    } else if (state.currentBid) {
      const b = state.currentBid;
      const recentHistory = (state.bidHistory || []).slice(-5).map((item, idx, arr) => {
        const isLatest = idx === arr.length - 1;
        return `<span class="ld-hist-pill ${isLatest ? 'is-latest' : ''}">${escapeHtml(nameOf(item.side))}: ${item.quantity}×${item.face}點${item.brokeWild ? '⚡' : ''}</span>`;
      }).join('<span class="ld-hist-arrow">→</span>');

      centerSpotlightHtml = `
        <div class="ld-spotlight ${this._bidPulse ? 'ld-bid-pop' : ''}">
          <div class="ld-spotlight-label">目前桌上最高叫價 · 由 <strong>${escapeHtml(nameOf(b.side))}</strong> 喊出</div>
          <div class="ld-spotlight-main">
            <span class="ld-spotlight-qty">${b.quantity} 個</span>
            <span class="ld-spotlight-die">${renderDieSvg(b.face, { sizeClass: 'ld-mini-die-svg' })}</span>
            <span class="ld-spotlight-face">${b.face} 點</span>
          </div>
          <div class="ld-spotlight-sub">
            全場共有 <strong>${state.totalActiveDice}</strong> 顆骰子 ·
            ${state.wildCurrentlyActive && b.face !== 1
    ? `開骰時 <strong>${b.face} 點與 1 點（百搭）</strong>皆計入總數`
    : `開骰時僅計算 <strong>${b.face} 點</strong>`}
          </div>
          ${recentHistory ? `<div class="ld-hist-strip">${recentHistory}</div>` : ''}
        </div>
      `;
    } else {
      centerSpotlightHtml = `
        <div class="ld-spotlight is-opening">
          <div class="ld-spotlight-label">第 ${state.round} 回合 · 全場共 <strong>${state.totalActiveDice}</strong> 顆骰子</div>
          <div class="ld-spotlight-opening">
            ${this._shaking ? '🎲 全員正在搖動骰盅…' : `輪到 <strong>${escapeHtml(nameOf(state.turn))}</strong> 率先叫骰！`}
          </div>
          <div class="ld-spotlight-sub">猜測全場所有骰盅加起來「至少有幾個幾點」，再由下家決定加注或抓吹牛！</div>
        </div>
      `;
    }

    // 4. All Player Dice Cups Grid
    const cupsHtml = Array.from({ length: n }, (_, s) => {
      const hand = state.hands?.[s] || [];
      const count = state.diceCounts?.[s] ?? 0;
      const resigned = state.resignedSides?.includes(s);
      const elim = !resigned && count <= 0 && !isReveal;
      const isTurn = state.winner === null && state.phase === 'bidding' && state.turn === s;
      const isBidder = state.currentBid?.side === s && state.phase === 'bidding';

      // Decide whether this side's dice are visible to the viewer right now
      let showDice = false;
      if (isRevealShown) {
        showDice = true;
      } else if (!isReveal && !this._shaking) {
        if (isLocalHotseat) {
          showDice = s === state.turn && this.localPeekTurn === state.turn;
        } else {
          showDice = localSide === s;
        }
      }

      const revealSideInfo = isRevealShown && reveal
        ? reveal.perSide.find((ps) => ps.side === s)
        : null;

      let diceBodyHtml = '';
      if (resigned) {
        diceBodyHtml = '<div class="ld-cup-empty">已退出</div>';
      } else if (hand.length === 0 && !isReveal) {
        diceBodyHtml = '<div class="ld-cup-empty">💀 骰子歸零</div>';
      } else if (this._shaking) {
        diceBodyHtml = `
          <div class="ld-cup-cover is-shaking">
            <span class="ld-cup-icon" aria-hidden="true">🥤</span>
            <span class="ld-cup-label">搖骰中…（${hand.length} 顆）</span>
          </div>
        `;
      } else if (isLifting) {
        diceBodyHtml = `
          <div class="ld-cup-cover is-lifting">
            <span class="ld-cup-icon" aria-hidden="true">🥤</span>
            <span class="ld-cup-label">開盅中！</span>
          </div>
        `;
      } else if (!showDice) {
        const peekAction = isLocalHotseat && isTurn && !isReveal
          ? `<button type="button" class="btn btn-sm btn-primary ld-peek-btn" data-action="peek-on">👁️ 偷看我的骰盅</button>`
          : `<span class="ld-cup-label">暗盅蓋牌中（${hand.length} 顆）</span>`;
        diceBodyHtml = `
          <div class="ld-cup-cover">
            <span class="ld-cup-icon" aria-hidden="true">🥤</span>
            ${peekAction}
          </div>
        `;
      } else {
        const diceRow = hand.map((val, idx) => {
          let matchCls = '';
          let tagHtml = '';
          if (revealSideInfo) {
            if (revealSideInfo.directIndices.includes(idx)) {
              matchCls = 'is-direct-match';
              tagHtml = '<span class="ld-match-tag is-direct">✓ 符合</span>';
            } else if (revealSideInfo.wildIndices.includes(idx)) {
              matchCls = 'is-wild-match';
              tagHtml = '<span class="ld-match-tag is-wild">★ 百搭</span>';
            } else {
              matchCls = 'is-non-match';
            }
          } else if (state.wildCurrentlyActive && val === 1) {
            tagHtml = '<span class="ld-match-tag is-wild-hint">★ 百搭</span>';
          }
          return `
            <div class="ld-die ${matchCls}">
              ${tagHtml}
              ${renderDieSvg(val)}
            </div>
          `;
        }).join('');

        // Helper hint for player peeking during bidding
        let helperNote = '';
        if (!isReveal && state.currentBid) {
          const bf = state.currentBid.face;
          const directMine = hand.filter((d) => d === bf).length;
          const wildMine = (state.wildCurrentlyActive && bf !== 1)
            ? hand.filter((d) => d === 1).length
            : 0;
          const totalMine = directMine + wildMine;
          helperNote = `<div class="ld-self-helper">你的盅裡有 <strong>${totalMine}</strong> 顆符合「${bf} 點」${wildMine > 0 ? `（含 ${wildMine} 顆百搭 1）` : ''}</div>`;
        }
        const hideBtn = isLocalHotseat && isTurn && !isReveal
          ? '<button type="button" class="btn btn-sm ld-hide-btn" data-action="peek-off">🙈 蓋回骰盅</button>'
          : '';

        diceBodyHtml = `
          <div class="ld-dice-list">${diceRow}</div>
          ${helperNote}
          ${hideBtn}
        `;
      }

      const cupBoxCls = [
        'ld-cup-card',
        isTurn ? 'is-turn' : '',
        isBidder ? 'is-bidder' : '',
        isRevealShown && reveal?.loserSide === s ? 'is-loser' : '',
        isRevealShown && reveal?.gainedSide === s ? 'is-healed' : '',
        (resigned || elim) ? 'is-out' : '',
      ].filter(Boolean).join(' ');

      return `
        <div class="${cupBoxCls}">
          <div class="ld-cup-header">
            <span class="ld-cup-owner">${escapeHtml(players[s]?.avatar || '🎲')} ${escapeHtml(nameOf(s))}${localSide === s ? ' <span class="tag">你</span>' : ''}</span>
            <span class="ld-cup-count">剩 ${count} 顆</span>
          </div>
          ${diceBodyHtml}
        </div>
      `;
    }).join('');

    // 5. Bidding Control Panel (shown during bidding phase)
    let controlsHtml = '';
    if (state.phase === 'bidding' && state.winner === null) {
      const minNext = getMinimumNextBid(state.currentBid, state.totalActiveDice || 1);
      const bidCheck = isValidHigherBid(
        state.currentBid,
        { quantity: this.draftQty, face: this.draftFace },
        state.totalActiveDice || 1,
      );
      const canSubmitBid = canActBidding && Boolean(minNext) && bidCheck.ok;
      const canChallenge = canActBidding && Boolean(state.currentBid);
      const canSpotOn = canChallenge && Boolean(state.options?.allowSpotOn);
      const willBreakWild = state.wildCurrentlyActive && this.draftFace === 1;

      const faceButtons = [1, 2, 3, 4, 5, 6].map((f) => {
        const isSelected = this.draftFace === f;
        const wildMark = state.wildCurrentlyActive && f === 1 ? '<span class="ld-face-wild">破齋</span>' : '';
        return `
          <button type="button" class="ld-face-btn ${isSelected ? 'active' : ''}" data-pick-face="${f}" ${canActBidding && minNext ? '' : 'disabled'}>
            ${renderDieSvg(f, { sizeClass: 'ld-pick-die-svg' })}
            <span class="ld-face-num">${f} 點</span>
            ${wildMark}
          </button>
        `;
      }).join('');

      controlsHtml = `
        <div class="ld-controls-panel">
          <div class="ld-controls-top">
            <div class="ld-qty-group">
              <span class="ld-ctrl-label">數量</span>
              <div class="ld-stepper">
                <button type="button" class="btn btn-sm" data-qty-delta="-1" ${canActBidding && minNext && this.draftQty > (state.currentBid?.quantity || 1) ? '' : 'disabled'}>−</button>
                <span class="ld-qty-display">${this.draftQty} 個</span>
                <button type="button" class="btn btn-sm" data-qty-delta="1" ${canActBidding && minNext && this.draftQty < (state.totalActiveDice || 1) ? '' : 'disabled'}>+</button>
              </div>
            </div>
            <div class="ld-face-group">
              <span class="ld-ctrl-label">點數</span>
              <div class="ld-face-grid">${faceButtons}</div>
            </div>
          </div>

          ${willBreakWild ? '<div class="ld-break-hint">⚡ 注意：喊「1 點」將破齋，本回合後續 1 點不再百搭！</div>' : ''}
          ${!minNext ? '<div class="ld-break-hint">🔥 已達全場最大叫價！必須選擇「抓吹牛」或「剛好」開骰！</div>' : ''}

          <div class="ld-action-row">
            <button type="button" class="btn btn-primary ld-act-btn" data-action="bid" ${canSubmitBid ? '' : 'disabled'}>
              📢 叫骰：${this.draftQty} 個 ${this.draftFace} 點
            </button>
            <button type="button" class="btn btn-danger ld-act-btn" data-action="challenge" ${canChallenge ? '' : 'disabled'}>
              🚨 抓吹牛！（全場 &lt; ${state.currentBid?.quantity ?? '?'} 顆）
            </button>
            ${state.options?.allowSpotOn ? `
              <button type="button" class="btn ld-spot-btn ld-act-btn" data-action="spot-on" ${canSpotOn ? '' : 'disabled'}>
                🎯 剛好！（正好 = ${state.currentBid?.quantity ?? '?'} 顆）
              </button>
            ` : ''}
          </div>
          ${!canActBidding && !isSpectator ? `<div class="muted ld-wait-hint">⏳ 等待 ${escapeHtml(nameOf(state.turn))} 叫骰或開骰…</div>` : ''}
        </div>
      `;
    }

    const resolvedLog = this._resolveEventText(state.lastEvent, state, nameOf);

    this.tableEl.innerHTML = `
      ${renderPlayerHudStrip(hudItems)}
      <div class="fixed-action-dock">
        <span class="tag">第 ${state.round} 回合</span>
        ${wildPillHtml}
        <span class="dock-status-text">${escapeHtml(resolvedLog)}</span>
      </div>
      <div class="ld-felt-stage">
        ${centerSpotlightHtml}
        <div class="ld-cups-grid">${cupsHtml}</div>
      </div>
      ${controlsHtml}
    `;
  }

  destroy() {
    this._clearTimers({ notify: true });
    this.mount.innerHTML = '';
  }
}
