import { renderPlayerHudStrip } from '../../ui/PlayerHud.js';
import {
  getViewportMetrics,
  isPortraitHandheldRouletteSpotlight,
} from '../../core/DisplayMode.js';
import {
  RL_WHEEL_ORDER,
  getPocketColor,
  formatBetLabel,
} from './RouletteModel.js';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const CHIP_VALUES = [10, 50, 100, 250];
const POCKET_COUNT = RL_WHEEL_ORDER.length; // 37
const SLICE_DEG = 360 / POCKET_COUNT;

function polarToCartesian(cx, cy, r, angleDeg) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function buildSectorPath(cx, cy, rOuter, rInner, startDeg, endDeg) {
  const p1 = polarToCartesian(cx, cy, rOuter, startDeg);
  const p2 = polarToCartesian(cx, cy, rOuter, endDeg);
  const p3 = polarToCartesian(cx, cy, rInner, endDeg);
  const p4 = polarToCartesian(cx, cy, rInner, startDeg);
  return [
    `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`,
    `A ${rOuter} ${rOuter} 0 0 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`,
    `L ${p3.x.toFixed(2)} ${p3.y.toFixed(2)}`,
    `A ${rInner} ${rInner} 0 0 0 ${p4.x.toFixed(2)} ${p4.y.toFixed(2)}`,
    'Z',
  ].join(' ');
}

function buildWheelSvgMarkup({ wheelDeg = 0, ballDeg = 0, ballRadius = 152, landedIndex = -1, spinning = false, centerLabel = '0–36', centerColor = 'neutral' } = {}) {
  const cx = 180;
  const cy = 180;
  const rOuter = 144;
  const rInner = 92;
  const rText = 123;

  const slicesHtml = RL_WHEEL_ORDER.map((num, idx) => {
    const startDeg = idx * SLICE_DEG - SLICE_DEG / 2;
    const endDeg = startDeg + SLICE_DEG;
    const midDeg = idx * SLICE_DEG;
    const col = getPocketColor(num);
    const fill = col === 'green' ? '#16a34a' : (col === 'red' ? '#dc2626' : '#18181b');
    const isWin = !spinning && idx === landedIndex;
    const path = buildSectorPath(cx, cy, rOuter, rInner, startDeg, endDeg);
    const textPos = polarToCartesian(cx, cy, rText, midDeg);
    return `
      <g class="rl-pocket ${isWin ? 'is-winner' : ''} ${col === 'green' ? 'is-green' : ''}">
        <path d="${path}" fill="${fill}" stroke="${isWin ? '#facc15' : 'rgba(255,255,255,0.42)'}" stroke-width="${isWin ? 2.4 : 0.9}" />
        <text x="${textPos.x.toFixed(2)}" y="${textPos.y.toFixed(2)}"
          text-anchor="middle" dominant-baseline="central"
          transform="rotate(${midDeg.toFixed(2)} ${textPos.x.toFixed(2)} ${textPos.y.toFixed(2)})"
          font-size="${num === 0 ? 10.5 : 8.6}" font-weight="800" fill="#ffffff">${num}</text>
      </g>
    `;
  }).join('');

  // 8 diamond deflectors on outer bowl
  const deflectors = Array.from({ length: 8 }, (_, i) => {
    const pos = polarToCartesian(cx, cy, 161, i * 45);
    return `<circle cx="${pos.x.toFixed(1)}" cy="${pos.y.toFixed(1)}" r="3.2" fill="#facc15" opacity="0.88" />`;
  }).join('');

  const ballPos = polarToCartesian(cx, cy, ballRadius, ballDeg);
  const hubBg = centerColor === 'green'
    ? '#16a34a'
    : (centerColor === 'red' ? '#dc2626' : (centerColor === 'black' ? '#18181b' : '#1e293b'));

  return `
    <svg class="rl-wheel-svg" viewBox="0 0 360 360" role="img" aria-label="單零歐式輪盤（18 紅、18 黑、1 綠 0）">
      <defs>
        <radialGradient id="rl-rim-grad" cx="50%" cy="45%" r="55%">
          <stop offset="0%" stop-color="#5c3118" />
          <stop offset="82%" stop-color="#3b1d0c" />
          <stop offset="100%" stop-color="#241005" />
        </radialGradient>
        <radialGradient id="rl-ball-grad" cx="35%" cy="35%" r="65%">
          <stop offset="0%" stop-color="#ffffff" />
          <stop offset="70%" stop-color="#e2e8f0" />
          <stop offset="100%" stop-color="#94a3b8" />
        </radialGradient>
      </defs>

      <!-- Outer Wooden Bowl & Ball Track -->
      <circle cx="${cx}" cy="${cy}" r="175" fill="url(#rl-rim-grad)" stroke="#d97706" stroke-width="3.5" />
      <circle cx="${cx}" cy="${cy}" r="154" fill="rgba(15,23,42,0.42)" stroke="rgba(250,204,21,0.38)" stroke-width="1.2" />
      ${deflectors}

      <!-- Rotating Wheel Rotor -->
      <g id="rl-wheel-rotor" transform="rotate(${wheelDeg.toFixed(2)} ${cx} ${cy})">
        <circle cx="${cx}" cy="${cy}" r="${rOuter + 2}" fill="#0f172a" stroke="#f59e0b" stroke-width="2" />
        ${slicesHtml}
        <!-- Inner Brass Ring & Spokes -->
        <circle cx="${cx}" cy="${cy}" r="${rInner}" fill="#1e293b" stroke="#f59e0b" stroke-width="2.2" />
        <line x1="${cx - 64}" y1="${cy}" x2="${cx + 64}" y2="${cy}" stroke="#f59e0b" stroke-width="3" opacity="0.55" />
        <line x1="${cx}" y1="${cy - 64}" x2="${cx}" y2="${cy + 64}" stroke="#f59e0b" stroke-width="3" opacity="0.55" />
      </g>

      <!-- Orbiting Ivory Ball -->
      <g id="rl-ball-group">
        <circle id="rl-ball" cx="${ballPos.x.toFixed(2)}" cy="${ballPos.y.toFixed(2)}" r="6.4"
          fill="url(#rl-ball-grad)" stroke="#0f172a" stroke-width="1.1" />
      </g>

      <!-- Center Result Hub -->
      <circle cx="${cx}" cy="${cy}" r="42" fill="${hubBg}" stroke="#facc15" stroke-width="3" />
      <text id="rl-hub-text" x="${cx}" y="${cy + 1}" text-anchor="middle" dominant-baseline="central"
        font-size="${spinning ? 13 : 20}" font-weight="900" fill="#ffffff">${escapeHtml(centerLabel)}</text>

      <!-- Top Gold Pointer Marker -->
      <polygon points="${cx},8 ${cx - 8},23 ${cx + 8},23" fill="#facc15" stroke="#78350f" stroke-width="1.5" />
    </svg>
  `;
}

export class RouletteView {
  constructor(mount, hooks = {}) {
    this.mount = mount;
    this.hooks = hooks;
    this.lastState = null;
    this.lastCtx = null;

    this.selectedChip = 50;
    this.showNumberGrid = false;
    this.wheelPeekOpen = false;

    // Wheel animation state
    this.lastSpinSeq = 0;
    this._spinning = false;
    this._rafId = null;
    this._fallbackTimer = null;
    this._wheelDeg = 0;
    this._ballDeg = 0;
    this._ballRadius = 152;
    this._settledSpinSeq = 0;

    this.mount.innerHTML = '<div class="rl-table" id="rl-table"></div>';
    this.tableEl = this.mount.querySelector('#rl-table');
    this.tableEl.addEventListener('click', (ev) => this._onClick(ev));
    this._onLayoutChange = () => {
      if (this.lastState && this.lastCtx && !this._spinning) this._renderNow();
    };
    if (typeof window !== 'undefined') {
      window.addEventListener('tabletop:layoutchange', this._onLayoutChange);
    }
  }

  _isPortraitSpotlight() {
    const isFullscreen = typeof document !== 'undefined' && document.body?.classList?.contains('is-game-fullscreen');
    const metrics = getViewportMetrics();
    return isPortraitHandheldRouletteSpotlight({
      isFullscreen,
      orientation: metrics.orientation,
      isTallHandheldPortrait: metrics.isTallHandheldPortrait,
    });
  }

  _cancelSpinAnim({ notify = false } = {}) {
    if (this._rafId !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(this._rafId);
      this._rafId = null;
    }
    if (this._fallbackTimer) {
      clearTimeout(this._fallbackTimer);
      this._fallbackTimer = null;
    }
    this._spinning = false;
    if (notify) {
      this.lastCtx?.onAnimationStateChange?.(false);
    }
  }

  _startSpinAnim(spin) {
    this._cancelSpinAnim();
    if (!spin) return;

    const reduced = this.lastCtx?.motionMode === 'reduced';
    const hasRaf = typeof requestAnimationFrame === 'function';
    const duration = reduced ? 850 : 3200;

    // Calculate final resting angles so the winning pocket lands near the top pointer
    // and the ball drops directly into the center of that exact winning pocket!
    const pocketOffsetDeg = spin.wheelIndex * SLICE_DEG;
    const baseWheel = this._wheelDeg % 360;
    const wheelTurns = reduced ? 360 : 360 * 3;
    // Place winning pocket neatly at top (0 deg) so user's eye tracks pointer -> winning pocket!
    const targetMod = (360 - pocketOffsetDeg) % 360;
    const deltaToTarget = (targetMod - baseWheel + 360) % 360;
    const startWheel = this._wheelDeg;
    const endWheel = startWheel + wheelTurns + deltaToTarget;

    // Ball starts on outer track and spins counter-clockwise faster, dropping inward into pocket (angle 0 deg = top!)
    const startBall = this._ballDeg;
    const ballTurns = reduced ? -360 : -360 * 5;
    const endBall = startBall + ballTurns - ((startBall % 360) + 360) % 360;

    this._spinning = true;
    this.lastCtx?.onAnimationStateChange?.(true);
    this._renderNow();

    if (!hasRaf) {
      this._fallbackTimer = setTimeout(() => {
        this._wheelDeg = endWheel;
        this._ballDeg = endBall;
        this._ballRadius = 104;
        this._spinning = false;
        this._settledSpinSeq = spin.seq;
        this._fallbackTimer = null;
        this.lastCtx?.onAnimationStateChange?.(false);
        this._renderNow();
      }, 20);
      return;
    }

    const startTime = performance.now();
    const tick = (now) => {
      const t = Math.min(1, (now - startTime) / duration);
      // Smooth cubic ease-out for wheel
      const easeWheel = 1 - Math.pow(1 - t, 3);
      // Slightly sharper quartic ease-out for ball so it decelerates dramatically
      const easeBall = 1 - Math.pow(1 - t, 3.6);

      this._wheelDeg = startWheel + (endWheel - startWheel) * easeWheel;
      this._ballDeg = startBall + (endBall - startBall) * easeBall;

      // Ball stays on outer track (152) until t=0.58, then spirals inward to pocket ring (104) with slight settle bounce
      if (t < 0.58) {
        this._ballRadius = 152;
      } else {
        const dropT = Math.min(1, (t - 0.58) / 0.34);
        const dropEase = 1 - Math.pow(1 - dropT, 2.4);
        const bounce = dropT >= 1 ? Math.sin(((t - 0.92) / 0.08) * Math.PI) * 3.5 : 0;
        this._ballRadius = 152 - (152 - 104) * dropEase + bounce;
      }

      // Live lightweight DOM transform update (60fps smooth without innerHTML rebuild!)
      const rotor = this.tableEl.querySelector('#rl-wheel-rotor');
      const ball = this.tableEl.querySelector('#rl-ball');
      if (rotor) {
        rotor.setAttribute('transform', `rotate(${this._wheelDeg.toFixed(2)} 180 180)`);
      }
      if (ball) {
        const pos = polarToCartesian(180, 180, this._ballRadius, this._ballDeg);
        ball.setAttribute('cx', pos.x.toFixed(2));
        ball.setAttribute('cy', pos.y.toFixed(2));
      }

      if (t < 1) {
        this._rafId = requestAnimationFrame(tick);
      } else {
        this._rafId = null;
        this._wheelDeg = endWheel % 360;
        this._ballDeg = 0;
        this._ballRadius = 104;
        this._spinning = false;
        this._settledSpinSeq = spin.seq;
        this.lastCtx?.onAnimationStateChange?.(false);
        this._renderNow();
      }
    };

    this._rafId = requestAnimationFrame(tick);
  }

  _dispatch(action) {
    const fn = this.lastCtx?.dispatch || this.hooks?.onAction;
    if (typeof fn === 'function') return fn(action);
    return null;
  }

  _onClick(ev) {
    if (!this.lastState || !this.lastCtx) return;
    if (this._spinning) return;
    const state = this.lastState;
    const ctx = this.lastCtx;

    if (ev.target.closest('button[data-action="toggle-grid"]')) {
      this.showNumberGrid = !this.showNumberGrid;
      this._renderNow();
      return;
    }

    if (ev.target.closest('button[data-action="open-wheel-peek"]')) {
      this.wheelPeekOpen = true;
      this._renderNow();
      return;
    }

    if (ev.target.closest('button[data-action="close-wheel-peek"]')) {
      this.wheelPeekOpen = false;
      this._renderNow();
      return;
    }

    const chipBtn = ev.target.closest('button[data-chip]');
    if (chipBtn) {
      const val = chipBtn.dataset.chip;
      this.selectedChip = val === 'all' ? 'all' : Number(val);
      this._renderNow();
      return;
    }

    if (ctx.localSide === -1) return;

    if (ev.target.closest('button[data-action="next-round"]')) {
      if (state.phase === 'round_end' && state.winner === null) {
        this.wheelPeekOpen = false;
        this._dispatch({ type: 'nextRound' });
      }
      return;
    }

    if (state.winner !== null || state.phase !== 'bet') return;
    const actingSide = ctx.localSide !== null ? ctx.localSide : state.turn;
    if (!Number.isInteger(actingSide) || actingSide < 0) return;

    if (ev.target.closest('button[data-action="clear-bets"]')) {
      this._dispatch({ type: 'clearBets', side: actingSide });
      return;
    }

    if (ev.target.closest('button[data-action="rebet"]')) {
      this._dispatch({ type: 'rebet', side: actingSide });
      return;
    }

    if (ev.target.closest('button[data-action="lock-bet"]')) {
      this._dispatch({ type: 'lockBet', side: actingSide });
      return;
    }

    const betBtn = ev.target.closest('button[data-bet-type]');
    if (betBtn) {
      const betType = betBtn.dataset.betType;
      const number = betBtn.dataset.betNum !== undefined ? Number(betBtn.dataset.betNum) : undefined;
      const avail = state.chips?.[actingSide] ?? 0;
      if (avail <= 0) return;
      const amount = this.selectedChip === 'all'
        ? avail
        : Math.min(Number(this.selectedChip) || 50, avail);
      if (amount <= 0) return;
      const payload = { type: 'placeBet', side: actingSide, betType, amount };
      if (betType === 'straight') payload.number = number;
      this._dispatch(payload);
    }
  }

  render(state, ctx = {}) {
    if ((state.spinSeq || 0) === 0 && this.lastSpinSeq > 0) {
      this._cancelSpinAnim({ notify: true });
      this.lastSpinSeq = 0;
      this._settledSpinSeq = 0;
      this._wheelDeg = 0;
      this._ballDeg = 0;
      this._ballRadius = 152;
    }

    this.lastState = state;
    this.lastCtx = ctx;

    if (ctx.roomPhase !== 'lobby' && (state.spinSeq || 0) > this.lastSpinSeq) {
      this.lastSpinSeq = state.spinSeq;
      this._startSpinAnim(state.lastSpin);
      return;
    }

    if (state.lastSpin && this._settledSpinSeq < state.spinSeq && !this._spinning) {
      this._settledSpinSeq = state.spinSeq;
      const pocketOffsetDeg = state.lastSpin.wheelIndex * SLICE_DEG;
      this._wheelDeg = (360 - pocketOffsetDeg) % 360;
      this._ballDeg = 0;
      this._ballRadius = 104;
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

  _getSideBetAmount(bets, betType, number = null) {
    const found = (bets || []).find((b) => b.type === betType && (b.number ?? null) === number);
    return found ? found.amount : 0;
  }

  _renderNow() {
    const state = this.lastState;
    const ctx = this.lastCtx;
    if (!state || !ctx) return;

    const n = state.playerCount || 2;
    const players = ctx.players || [];
    const localSide = ctx.localSide ?? null;
    const isSpectator = localSide === -1;
    const nameOf = (s) => (
      ctx.getPlayerName
        ? ctx.getPlayerName(s)
        : (players[s]?.nickname || state.sideLabels?.[s] || `座位 ${s + 1}`)
    );

    const spinVisible = Boolean(state.lastSpin && !this._spinning && this._settledSpinSeq >= state.spinSeq);
    const activeSpin = spinVisible ? state.lastSpin : null;

    // 1. Player HUD Strip (hide final spin payout delta while ball is still spinning!)
    const hudItems = Array.from({ length: n }, (_, s) => {
      const p = players[s] || { nickname: nameOf(s), avatar: '🎡', isSelf: localSide === s };
      const resigned = state.resignedSides?.includes(s);
      const broke = state.statuses?.[s] === 'broke';
      const spinRes = state.lastSpin?.results?.[s];
      // While spinning, show chips before payout so win isn't spoiled early!
      const displayedChips = (this._spinning && spinRes)
        ? Math.max(0, (state.chips?.[s] ?? 0) - spinRes.totalPayout)
        : (state.chips?.[s] ?? 0);
      const sideStake = (state.bets?.[s] || []).reduce((acc, b) => acc + b.amount, 0);
      const isActive = !this._spinning && state.winner === null && state.phase === 'bet'
        && !resigned && !broke && !state.betLocked?.[s]
        && (localSide === null ? state.turn === s : true);

      let deltaText = '';
      let deltaTone = 'muted';
      if (activeSpin && spinRes && spinRes.totalStake > 0 && !resigned) {
        if (spinRes.netDelta > 0) {
          deltaText = `+$${spinRes.netDelta}`;
          deltaTone = 'ok';
        } else if (spinRes.netDelta < 0) {
          deltaText = `-$${Math.abs(spinRes.netDelta)}`;
          deltaTone = 'danger';
        } else {
          deltaText = '±$0';
        }
      }

      let statusText = '';
      if (resigned) statusText = '已退出';
      else if (broke) statusText = '籌碼歸零';
      else if (this._spinning) statusText = `已押 $${sideStake} · 轉盤中…`;
      else if (state.phase === 'bet') {
        statusText = state.betLocked?.[s]
          ? `✓ 已鎖定 $${sideStake}`
          : (sideStake > 0 ? `已擺放 $${sideStake}（未鎖定）` : '等待下注…');
      } else if (activeSpin && spinRes) {
        statusText = spinRes.netDelta > 0
          ? `贏得 +$${spinRes.netDelta}`
          : (spinRes.netDelta < 0 ? `本局 -$${Math.abs(spinRes.netDelta)}` : '本局打平');
      }

      return {
        name: nameOf(s),
        avatar: p.avatar || '🎡',
        self: Boolean(p.isSelf),
        active: isActive,
        dimmed: resigned || broke,
        pulse: Boolean(activeSpin && spinRes && spinRes.netDelta > 0),
        scoreText: `💰 $${displayedChips}`,
        scoreTone: displayedChips <= 0 ? 'danger' : (displayedChips < 300 ? 'warm' : 'ok'),
        scoreTitle: `目前籌碼 $${displayedChips}`,
        deltaText,
        deltaTone,
        statusText,
      };
    });

    // 2. Wheel Section + History Bead Road
    const wheelSvg = buildWheelSvgMarkup({
      wheelDeg: this._wheelDeg,
      ballDeg: this._ballDeg,
      ballRadius: this._ballRadius,
      landedIndex: activeSpin ? activeSpin.wheelIndex : -1,
      spinning: this._spinning,
      centerLabel: this._spinning ? '轉動中' : (activeSpin ? String(activeSpin.number) : '0–36'),
      centerColor: this._spinning ? 'neutral' : (activeSpin ? activeSpin.pocket.color : 'neutral'),
    });

    const visibleHistory = this._spinning
      ? (state.history || []).slice(0, -1)
      : (state.history || []);
    const historyHtml = visibleHistory.length > 0
      ? visibleHistory.slice(-14).map((h) => (
        `<span class="rl-bead is-${h.color}" title="第 ${h.round} 局：${h.number} 號">${h.number}</span>`
      )).join('')
      : '<span class="muted">尚無開獎紀錄（紅 18 格 · 黑 18 格 · 綠 0 僅 1 格）</span>';

    const redCnt = visibleHistory.filter((h) => h.color === 'red').length;
    const blackCnt = visibleHistory.filter((h) => h.color === 'black').length;
    const greenCnt = visibleHistory.filter((h) => h.color === 'green').length;

    // 3. Result Breakdown Card ("讓 user 看得懂為啥！")
    let resultCardHtml = '';
    if (this._spinning) {
      resultCardHtml = `
        <div class="rl-result-card is-spinning">
          <div class="rl-spin-banner">🎡 輪盤高速旋轉中… 象牙球即將落入 37 格之一！</div>
          <div class="muted">18 格紅 (1:1) · 18 格黑 (1:1) · 僅 1 格綠 0 (35:1)</div>
        </div>
      `;
    } else if (activeSpin) {
      const p = activeSpin.pocket;
      const attrPills = p.number === 0
        ? `
          <span class="rl-attr-pill is-green">🟢 唯一綠格 0 號</span>
          <span class="rl-attr-pill">押綠 / 單號 0 → 賠 35:1</span>
          <span class="rl-attr-pill is-warn">紅・黑・單雙・大小・打數 皆不中</span>
        `
        : `
          <span class="rl-attr-pill is-${p.color}">${p.colorEmoji} ${p.colorLabel}</span>
          <span class="rl-attr-pill">${p.parityLabel}</span>
          <span class="rl-attr-pill">${p.halfLabel}</span>
          <span class="rl-attr-pill">${p.dozenLabel}</span>
        `;

      const playerBreakdowns = activeSpin.results
        .filter((r) => r.items.length > 0)
        .map((r) => {
          const rows = r.items.map((it) => `
            <div class="rl-item-row ${it.won ? 'is-win' : 'is-lose'}">
              <span class="rl-item-badge">${it.won ? '✅ 命中' : '❌ 未中'}</span>
              <div class="rl-item-body">
                <div class="rl-item-top">
                  <strong>${escapeHtml(it.label)}</strong>
                  <span class="muted">押 $${it.amount}（${it.odds}:1）</span>
                </div>
                <div class="rl-item-why">${escapeHtml(it.reason)}</div>
              </div>
              <div class="rl-item-payout ${it.won ? 'is-win' : 'is-lose'}">
                ${it.won
    ? `+$${it.netProfit}<span class="rl-item-ret">領回 $${it.payout}</span>`
    : `-$${it.amount}`}
              </div>
            </div>
          `).join('');

          const netCls = r.netDelta > 0 ? 'is-win' : (r.netDelta < 0 ? 'is-lose' : 'is-push');
          const netLabel = r.netDelta > 0
            ? `淨賺 +$${r.netDelta}`
            : (r.netDelta < 0 ? `淨損 -$${Math.abs(r.netDelta)}` : '本局打平 ±$0');

          return `
            <div class="rl-player-breakdown">
              <div class="rl-pb-head">
                <span>${escapeHtml(players[r.side]?.avatar || '🎡')} <strong>${escapeHtml(nameOf(r.side))}</strong>（總押 $${r.totalStake}）</span>
                <span class="rl-pb-net ${netCls}">${netLabel}</span>
              </div>
              <div class="rl-item-list">${rows}</div>
            </div>
          `;
        }).join('');

      resultCardHtml = `
        <div class="rl-result-card is-settled rl-result-pop">
          <div class="rl-result-hero">
            <div class="rl-landed-ball is-${p.color}">${p.number}</div>
            <div class="rl-result-meta">
              <div class="rl-result-title">第 ${activeSpin.round} 局開出：${p.colorEmoji} ${p.number} 號（${p.colorLabel}）</div>
              <div class="rl-attr-row">${attrPills}</div>
            </div>
          </div>
          <div class="rl-breakdowns-wrap">${playerBreakdowns}</div>
          ${state.phase === 'round_end' && state.winner === null && !isSpectator ? `
            <div class="rl-next-row">
              <button type="button" class="btn btn-primary" data-action="next-round">🎡 進入第 ${state.round + 1}/${state.options.totalRounds} 局</button>
            </div>
          ` : ''}
        </div>
      `;
    }

    // 4. Betting Felt Panel (shown during bet phase)
    let bettingPanelHtml = '';
    if (state.phase === 'bet' && state.winner === null && !this._spinning) {
      const actingSide = localSide !== null ? localSide : state.turn;
      const canBet = !isSpectator && Number.isInteger(actingSide) && actingSide >= 0
        && !state.resignedSides?.includes(actingSide)
        && state.statuses?.[actingSide] !== 'broke'
        && !state.betLocked?.[actingSide];
      const availChips = Number.isInteger(actingSide) && actingSide >= 0 ? (state.chips?.[actingSide] ?? 0) : 0;
      const myBets = Number.isInteger(actingSide) && actingSide >= 0 ? (state.bets?.[actingSide] || []) : [];
      const myTotalStake = myBets.reduce((acc, b) => acc + b.amount, 0);
      const hasLastBets = Number.isInteger(actingSide) && actingSide >= 0
        && (state.lastRoundBets?.[actingSide]?.length || 0) > 0;

      const chipPill = (betType, num = null) => {
        const amt = this._getSideBetAmount(myBets, betType, num);
        return amt > 0 ? `<span class="rl-placed-chip">$${amt}</span>` : '';
      };

      const chipBarHtml = CHIP_VALUES.map((val) => `
        <button type="button" class="rl-chip-btn ${this.selectedChip === val ? 'active' : ''}" data-chip="${val}" ${canBet ? '' : 'disabled'}>
          $${val}
        </button>
      `).join('') + `
        <button type="button" class="rl-chip-btn is-allin ${this.selectedChip === 'all' ? 'active' : ''}" data-chip="all" ${canBet ? '' : 'disabled'}>
          ALL-IN
        </button>
      `;

      // Optional 0-36 straight number grid
      const numbersGridHtml = this.showNumberGrid ? `
        <div class="rl-num-grid">
          <button type="button" class="rl-num-cell is-green rl-num-zero ${this._getSideBetAmount(myBets, 'straight', 0) > 0 ? 'has-bet' : ''}"
            data-bet-type="straight" data-bet-num="0" ${canBet && availChips > 0 ? '' : 'disabled'}>
            <span>0</span>
            ${chipPill('straight', 0)}
          </button>
          <div class="rl-num-36">
            ${Array.from({ length: 36 }, (_, idx) => {
    const num = idx + 1;
    const col = getPocketColor(num);
    const has = this._getSideBetAmount(myBets, 'straight', num) > 0;
    return `
                <button type="button" class="rl-num-cell is-${col} ${has ? 'has-bet' : ''}"
                  data-bet-type="straight" data-bet-num="${num}" ${canBet && availChips > 0 ? '' : 'disabled'}>
                  <span>${num}</span>
                  ${chipPill('straight', num)}
                </button>
              `;
  }).join('')}
          </div>
        </div>
      ` : '';

      const betSummaryChips = myBets.length > 0
        ? myBets.map((b) => `<span class="rl-bet-summary-pill">${escapeHtml(formatBetLabel(b))} <strong>$${b.amount}</strong></span>`).join('')
        : '<span class="muted">點擊下方紅 / 黑 / 綠(0) 或外圍區下注（可同時押多區）</span>';

      bettingPanelHtml = `
        <div class="rl-bet-panel">
          <div class="rl-bet-header">
            <span class="rl-bet-actor">
              ${canBet
    ? `🎯 <strong>${escapeHtml(nameOf(actingSide))}</strong> 下注中（可用籌碼 💰 $${availChips}）`
    : (isSpectator ? '👁️ 觀戰模式' : `⏳ 等待其餘玩家鎖定下注…`)}
            </span>
            <div class="rl-chip-selector">${chipBarHtml}</div>
          </div>

          <!-- Tier 1: Primary Red / Green(0) / Black -->
          <div class="rl-rbg-grid">
            <button type="button" class="rl-bet-card is-red ${this._getSideBetAmount(myBets, 'red') > 0 ? 'has-bet' : ''}"
              data-bet-type="red" ${canBet && availChips > 0 ? '' : 'disabled'}>
              <span class="rl-bet-name">🔴 紅色 RED</span>
              <span class="rl-bet-odds">18 格 · 賠率 1:1</span>
              ${chipPill('red')}
            </button>
            <button type="button" class="rl-bet-card is-green ${this._getSideBetAmount(myBets, 'green') > 0 ? 'has-bet' : ''}"
              data-bet-type="green" ${canBet && availChips > 0 ? '' : 'disabled'}>
              <span class="rl-bet-name">🟢 綠色 0</span>
              <span class="rl-bet-odds">僅 1 格！ · 賠率 35:1</span>
              ${chipPill('green')}
            </button>
            <button type="button" class="rl-bet-card is-black ${this._getSideBetAmount(myBets, 'black') > 0 ? 'has-bet' : ''}"
              data-bet-type="black" ${canBet && availChips > 0 ? '' : 'disabled'}>
              <span class="rl-bet-name">⚫ 黑色 BLACK</span>
              <span class="rl-bet-odds">18 格 · 賠率 1:1</span>
              ${chipPill('black')}
            </button>
          </div>

          <!-- Tier 2: Classic Outside Bets -->
          <div class="rl-outside-grid">
            ${[
    { type: 'low', name: '小 1–18', odds: '1:1' },
    { type: 'odd', name: '單數 Odd', odds: '1:1' },
    { type: 'even', name: '雙數 Even', odds: '1:1' },
    { type: 'high', name: '大 19–36', odds: '1:1' },
    { type: 'dozen1', name: '第1打 1–12', odds: '2:1' },
    { type: 'dozen2', name: '第2打 13–24', odds: '2:1' },
    { type: 'dozen3', name: '第3打 25–36', odds: '2:1' },
  ].map((o) => `
              <button type="button" class="rl-out-btn ${this._getSideBetAmount(myBets, o.type) > 0 ? 'has-bet' : ''}"
                data-bet-type="${o.type}" ${canBet && availChips > 0 ? '' : 'disabled'}>
                <span>${o.name}</span>
                <span class="rl-out-odds">${o.odds}</span>
                ${chipPill(o.type)}
              </button>
            `).join('')}
          </div>

          <!-- Tier 3: Expandable 0-36 Straight Numbers -->
          <div class="rl-grid-toggle-row">
            <button type="button" class="btn btn-sm" data-action="toggle-grid">
              ${this.showNumberGrid ? '▲ 收合 0–36 單號直押盤 (35:1)' : '▼ 展開 0–36 單號直押盤 (35:1)'}
            </button>
          </div>
          ${numbersGridHtml}

          <!-- Current Bet Basket & Spin Action -->
          <div class="rl-bet-footer">
            <div class="rl-bet-basket">${betSummaryChips}</div>
            <div class="rl-bet-actions">
              <button type="button" class="btn btn-sm" data-action="clear-bets" ${canBet && myTotalStake > 0 ? '' : 'disabled'}>↩ 清空</button>
              ${hasLastBets ? `<button type="button" class="btn btn-sm" data-action="rebet" ${canBet ? '' : 'disabled'}>🔁 重複上局</button>` : ''}
              <button type="button" class="btn btn-primary" data-action="lock-bet" ${canBet && myTotalStake > 0 ? '' : 'disabled'}>
                🎡 確認下注 $${myTotalStake} 並啟動轉盤
              </button>
            </div>
          </div>
        </div>
      `;
    }

    const resolvedLog = this._spinning
      ? '🎡 輪盤旋轉中…等待象牙球落定！'
      : this._resolveEventText(state.lastEvent, state, nameOf);

    const isPortraitSpotlight = this._isPortraitSpotlight();
    this.tableEl.classList?.toggle('is-portrait-spotlight', isPortraitSpotlight);

    if (isPortraitSpotlight) {
      const showGachaModal = this._spinning || state.phase === 'round_end' || this.wheelPeekOpen;
      const gachaOverlayHtml = showGachaModal ? `
        <div class="rl-gacha-overlay ${this._spinning ? 'is-spinning' : 'is-settled'}">
          <div class="rl-gacha-card">
            <div class="rl-gacha-head">
              <span class="rl-gacha-badge">${this._spinning ? '✨ 開獎轉盤中' : (state.phase === 'round_end' ? `🏆 第 ${state.round} 局開獎結果` : '🎡 歐式單零輪盤')}</span>
              ${!this._spinning && state.phase === 'bet'
                ? '<button type="button" class="btn btn-sm" data-action="close-wheel-peek">✕ 回到下注</button>'
                : ''}
            </div>
            <div class="rl-wheel-wrap rl-gacha-wheel">${wheelSvg}</div>
            <div class="rl-gacha-body">
              ${resultCardHtml || `
                <div class="rl-history-bar">
                  <div class="rl-history-stats">
                    <span>近期開獎</span>
                    <span class="rl-stat-pill is-red"><span class="rl-dot is-red" aria-hidden="true"></span>紅 ${redCnt}</span>
                    <span class="rl-stat-pill is-black"><span class="rl-dot is-black" aria-hidden="true"></span>黑 ${blackCnt}</span>
                    <span class="rl-stat-pill is-green"><span class="rl-dot is-green" aria-hidden="true"></span>綠 ${greenCnt}</span>
                  </div>
                  <div class="rl-beads-row">${historyHtml}</div>
                </div>
              `}
            </div>
          </div>
        </div>
      ` : '';

      this.tableEl.innerHTML = `
        ${renderPlayerHudStrip(hudItems)}
        <div class="rl-mini-wheel-bar">
          <div class="rl-mini-bar-left">
            <span class="tag">第 ${state.round}/${state.options.totalRounds} 局</span>
            <div class="rl-beads-row">${historyHtml}</div>
          </div>
          <button type="button" class="btn btn-sm rl-peek-btn" data-action="open-wheel-peek">🎡 輪盤</button>
        </div>
        <div class="rl-spotlight-bet-wrap">
          ${bettingPanelHtml || '<div class="muted" style="text-align:center;padding:12px;">等待下一局…</div>'}
        </div>
        ${gachaOverlayHtml}
      `;
      return;
    }

    this.tableEl.innerHTML = `
      ${renderPlayerHudStrip(hudItems)}
      <div class="fixed-action-dock">
        <span class="tag">第 ${state.round} / ${state.options.totalRounds} 局</span>
        <span class="rl-wheel-spec-tag">單零輪盤：18 紅 · 18 黑 · 僅 1 綠 (0)</span>
        <span class="dock-status-text">${escapeHtml(resolvedLog)}</span>
      </div>

      <div class="rl-stage-grid">
        <div class="rl-wheel-column">
          <div class="rl-wheel-wrap">${wheelSvg}</div>
          <div class="rl-history-bar">
            <div class="rl-history-stats">
              <span>近期開獎</span>
              <span class="rl-stat-pill is-red"><span class="rl-dot is-red" aria-hidden="true"></span>紅 ${redCnt}</span>
              <span class="rl-stat-pill is-black"><span class="rl-dot is-black" aria-hidden="true"></span>黑 ${blackCnt}</span>
              <span class="rl-stat-pill is-green"><span class="rl-dot is-green" aria-hidden="true"></span>綠 ${greenCnt}</span>
            </div>
            <div class="rl-beads-row">${historyHtml}</div>
          </div>
        </div>

        <div class="rl-right-column">
          ${resultCardHtml}
          ${bettingPanelHtml}
        </div>
      </div>
    `;
  }

  destroy() {
    if (typeof window !== 'undefined') {
      window.removeEventListener('tabletop:layoutchange', this._onLayoutChange);
    }
    this._cancelSpinAnim({ notify: true });
    this.mount.innerHTML = '';
  }
}
