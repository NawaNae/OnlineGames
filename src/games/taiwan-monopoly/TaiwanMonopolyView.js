import {
  TM_ZONES,
  TM_SVG_PATHS,
  TM_START_PASS_BONUS,
  TM_HOSPITAL_DISCHARGE_FEE,
  TM_TRANSIT_FEE,
  TM_TEMPLE_FEE,
  getLivePrice,
  getUpgradeCost,
  getBuildingName,
  getOrderedTransitGroups,
} from './TaiwanMonopolyData.js';
import { renderCgSceneSvg, getCgSceneMeta } from './TaiwanMonopolyCG.js';

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function fmtNum(n) {
  return Number(n || 0).toLocaleString('en-US');
}

function fmtPct(pct) {
  const num = Number(pct || 0);
  const sign = num > 0 ? '+' : '';
  return `${sign}${num.toFixed(1)}%`;
}

function fmtPnl(val) {
  const num = Math.round(Number(val || 0));
  if (num > 0) return `+${fmtNum(num)}萬`;
  if (num < 0) return `-${fmtNum(Math.abs(num))}萬`;
  return '0萬';
}

function pnlToneClass(val) {
  const num = Number(val || 0);
  if (num > 0) return 'tm-up';
  if (num < 0) return 'tm-down';
  return 'tm-muted-txt';
}

let _sharedAudioCtx = null;
function playTactileTone(kind = 'step', stepIdx = 0) {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!_sharedAudioCtx) _sharedAudioCtx = new AudioCtx();
    if (_sharedAudioCtx.state === 'suspended') return;
    const now = _sharedAudioCtx.currentTime;
    const osc = _sharedAudioCtx.createOscillator();
    const gain = _sharedAudioCtx.createGain();
    osc.connect(gain);
    gain.connect(_sharedAudioCtx.destination);
    if (kind === 'dice') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(220 + (stepIdx % 5) * 45, now);
      gain.gain.setValueAtTime(0.045, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
      osc.start(now);
      osc.stop(now + 0.05);
    } else if (kind === 'step') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(360 + Math.min(stepIdx, 8) * 38, now);
      osc.frequency.exponentialRampToValueAtTime(520 + Math.min(stepIdx, 8) * 42, now + 0.055);
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
      osc.start(now);
      osc.stop(now + 0.08);
    } else if (kind === 'start') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(587, now);
      osc.frequency.setValueAtTime(880, now + 0.06);
      gain.gain.setValueAtTime(0.07, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.start(now);
      osc.stop(now + 0.19);
    } else if (kind === 'land') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(523.25, now);
      osc.frequency.exponentialRampToValueAtTime(659.25, now + 0.09);
      gain.gain.setValueAtTime(0.07, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.start(now);
      osc.stop(now + 0.17);
    } else if (kind === 'fanfare') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(523.25, now);
      osc.frequency.setValueAtTime(659.25, now + 0.07);
      osc.frequency.setValueAtTime(783.99, now + 0.14);
      osc.frequency.setValueAtTime(1046.5, now + 0.21);
      gain.gain.setValueAtTime(0.075, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
      osc.start(now);
      osc.stop(now + 0.38);
    } else if (kind === 'chime') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(659.25, now);
      osc.frequency.setValueAtTime(880, now + 0.08);
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.start(now);
      osc.stop(now + 0.25);
    } else if (kind === 'siren' || kind === 'alarm') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(kind === 'siren' ? 740 : 420, now);
      osc.frequency.linearRampToValueAtTime(kind === 'siren' ? 520 : 280, now + 0.14);
      osc.frequency.linearRampToValueAtTime(kind === 'siren' ? 740 : 360, now + 0.28);
      gain.gain.setValueAtTime(0.045, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
      osc.start(now);
      osc.stop(now + 0.35);
    } else if (kind === 'curse' || kind === 'impact') {
      osc.type = 'square';
      osc.frequency.setValueAtTime(kind === 'impact' ? 190 : 260, now);
      osc.frequency.exponentialRampToValueAtTime(72, now + 0.24);
      gain.gain.setValueAtTime(0.055, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.start(now);
      osc.stop(now + 0.29);
    } else if (kind === 'whoosh') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(920, now + 0.18);
      gain.gain.setValueAtTime(0.05, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      osc.start(now);
      osc.stop(now + 0.26);
    }
  } catch {
    // Ignore audio context restrictions
  }
}

function unlockAudioContext() {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!_sharedAudioCtx) _sharedAudioCtx = new AudioCtx();
    if (_sharedAudioCtx.state === 'suspended') {
      _sharedAudioCtx.resume().catch(() => {});
    }
  } catch {
    // Ignore
  }
}

function renderDiceSvg(val, size = 44) {
  const pips = {
    1: [[22, 22]],
    2: [[13, 13], [31, 31]],
    3: [[13, 13], [22, 22], [31, 31]],
    4: [[13, 13], [31, 13], [13, 31], [31, 31]],
    5: [[13, 13], [31, 13], [22, 22], [13, 31], [31, 31]],
    6: [[13, 12], [31, 12], [13, 22], [31, 22], [13, 32], [31, 32]],
  }[val] || [[22, 22]];

  const pipColor = (val === 1 || val === 4) ? '#EF4444' : '#0F172A';
  const pipRadius = val === 1 ? 5.2 : 3.5;

  return `<svg width="${size}" height="${size}" viewBox="0 0 44 44" aria-hidden="true">
    <defs>
      <linearGradient id="tmDiceFace" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#FFFFFF"/>
        <stop offset="100%" stop-color="#E2E8F0"/>
      </linearGradient>
    </defs>
    <rect x="2" y="2" width="40" height="40" rx="10" fill="url(#tmDiceFace)" stroke="#CBD5E1" stroke-width="1.2"/>
    ${pips.map(([cx, cy]) => `<circle cx="${cx}" cy="${cy}" r="${pipRadius}" fill="${pipColor}"/>`).join('')}
  </svg>`;
}

function getStatusBadges(player, isTurn) {
  const badges = [];
  if (player.bankrupt) return [{ text: '破產淘汰', tone: 'danger' }];
  if (isTurn) badges.push({ text: '回合中', tone: 'primary' });
  if (player.hospitalTurns > 0) badges.push({ text: `住院(${player.hospitalTurns})`, tone: 'danger' });
  if (player.skipTurns > 0) badges.push({ text: `塞車(${player.skipTurns})`, tone: 'warn' });
  if (player.buffs?.mazuShield > 0) badges.push({ text: `媽祖×${player.buffs.mazuShield}`, tone: 'bull' });
  if (player.buffs?.wealthGod > 0) badges.push({ text: `財神(${player.buffs.wealthGod})`, tone: 'bull' });
  if (player.buffs?.survivorLuck > 0) badges.push({ text: `大難不死(${player.buffs.survivorLuck})`, tone: 'bull' });
  if (player.buffs?.buyDiscount > 0) badges.push({ text: '購地9折', tone: 'bull' });
  if (player.buffs?.freeTicket > 0) badges.push({ text: '免費機票', tone: 'info' });
  if (player.buffs?.diceBonus > 0) badges.push({ text: `東泉+${player.buffs.diceBonus}`, tone: 'bull' });
  if (player.debuffs?.cursed > 0) badges.push({ text: `衰神(${player.debuffs.cursed})`, tone: 'danger' });
  if (badges.length === 0) badges.push({ text: '備戰中', tone: 'muted' });
  return badges;
}

export class TaiwanMonopolyView {
  constructor(mount, _hooks = {}) {
    this.mount = mount;
    this.lastState = null;
    this.lastCtx = null;
    this.openModalId = null; // 'stock' | 'mortgage' | 'log' | 'trade' | 'inspect' | 'transit' | null
    this.inspectedTileId = null;
    this.mobileTab = 'board'; // 'board' | 'map'
    this.showSurgePct = false;
    this.isRollingAnim = false;
    this.selectedChartCode = 'TAIEX'; // 'TAIEX' | '0050' | '正2' | '反1' | '反2'
    this.selectedCandleIdx = null;
    this.tradeDirection = 'buy';
    this.tradeTargetTileId = null;
    this.tradeDraftPrice = 1500;

    this._lastBroadcastSeq = 0;
    this._activeToast = null;
    this._toastTimer = null;
    this._rollTimer = null;
    this._rollCycleTimer = null;
    this._diceFaceVal = 5;
    this._seenMoveSeq = null;
    this._walkAnim = null; // { phase: 'reveal'|'walking'|'landed', side, currentPos, visited: number[], stepIdx, totalSteps, baseDice, bonus, passedStartBanner }
    this._walkTimer = null;
    this._surgeTimer = null;
    this._seenCueSeq = null;
    this._cueQueue = [];
    this._activeCue = null;
    this._cueTimer = null;
    this._cueRevealTimer = null;
    this._reportedAnimBusy = false;
    this._renderedToastKey = '';
    this._renderedModalHtml = '';
    this._renderedStockBarHtml = '';
    this._renderedCgSeq = null;
    this._renderedCgPhase = null;

    this._onClick = (ev) => this._handleClick(ev);
    this._onInput = (ev) => this._handleInput(ev);
    this._onKeyDown = (ev) => {
      if ((ev.key === 'Escape' || ev.key === ' ') && this._activeCue) {
        this._dismissActiveCue(ev.key === ' ');
        return;
      }
      if (ev.key === 'Escape' && this.openModalId) {
        this.openModalId = null;
        this._renderNow();
      }
    };

    if (this.mount && typeof this.mount.addEventListener === 'function') {
      this.mount.addEventListener('click', this._onClick);
      this.mount.addEventListener('input', this._onInput);
    }
    if (typeof document !== 'undefined') {
      document.addEventListener('keydown', this._onKeyDown);
    }
    if (typeof setInterval === 'function' && typeof window !== 'undefined') {
      this._surgeTimer = setInterval(() => {
        if (!this.lastState) return;
        const hasSurge = this.lastState.tiles.some((t) => t.surge && t.surge !== 0);
        if (!hasSurge) return;
        this.showSurgePct = !this.showSurgePct;
        this._updateSurgeLabelsOnly();
      }, 2400);
    }
  }

  _updateSurgeLabelsOnly() {
    if (!this.mount || typeof this.mount.querySelectorAll !== 'function' || !this.lastState) return;
    const priceEls = this.mount.querySelectorAll('.tm-tile[data-surge="1"] .tm-tile-price');
    for (const el of priceEls) {
      const id = Number(el.dataset.tileId);
      const t = this.lastState.tiles[id];
      if (!t) continue;
      if (this.showSurgePct) {
        el.textContent = `${t.surge > 0 ? '▲+' : '▼'}${t.surge}%`;
        el.classList.add('hot-pct');
        el.classList.remove('hot-num');
      } else {
        el.textContent = `${t.livePrice}萬`;
        el.classList.add('hot-num');
        el.classList.remove('hot-pct');
      }
    }
  }

  _getViewerSide(state, ctx) {
    if (ctx.localSide === null || ctx.localSide === undefined) return state.turn;
    return ctx.localSide; // 0..3 or -1 for spectator
  }

  _nameOf(side) {
    if (this.lastCtx?.getPlayerName) return this.lastCtx.getPlayerName(side);
    return `${side + 1} 號玩家`;
  }

  _canActLocally(state, ctx) {
    if (state.winner !== null) return false;
    if (ctx.localSide === -1) return false;
    if (ctx.localSide === null || ctx.localSide === undefined) return true;
    return ctx.localSide === state.turn;
  }

  _formatBroadcastText(text) {
    if (!text || !this.lastState) return text || '';
    let out = String(text);
    for (let i = 0; i < this.lastState.playerCount; i += 1) {
      const realName = this._nameOf(i);
      out = out.replaceAll(`${i + 1} 號玩家`, realName);
    }
    return out;
  }

  _syncBroadcastToast(state) {
    const seq = Number(state.broadcastSeq) || 0;
    if (!state.lastBroadcast || seq < this._lastBroadcastSeq) {
      if (this._toastTimer) {
        clearTimeout(this._toastTimer);
        this._toastTimer = null;
      }
      this._activeToast = null;
      this._lastBroadcastSeq = seq;
      return;
    }
    if (seq === this._lastBroadcastSeq) return;
    this._lastBroadcastSeq = seq;
    this._activeToast = {
      ...state.lastBroadcast,
      text: this._formatBroadcastText(state.lastBroadcast.text),
    };
    if (this._toastTimer) clearTimeout(this._toastTimer);
    if (typeof setTimeout === 'function' && typeof window !== 'undefined') {
      this._toastTimer = setTimeout(() => {
        this._activeToast = null;
        this._renderedToastKey = 'hidden';
        const el = this.mount?.querySelector?.('.tm-broadcast-toast');
        if (el) el.classList.add('is-hidden');
      }, 2500);
    }
  }

  _isAnimationBusy() {
    const hasActiveWindow = typeof window !== 'undefined' && typeof setTimeout === 'function';
    const hasTimedCue = hasActiveWindow && (Boolean(this._activeCue) || this._cueQueue.length > 0);
    return Boolean(this.isRollingAnim || this._walkAnim || hasTimedCue);
  }

  _syncAnimationBusy() {
    const nextBusy = this._isAnimationBusy();
    if (nextBusy === this._reportedAnimBusy) return;
    this._reportedAnimBusy = nextBusy;
    this.lastCtx?.onAnimationStateChange?.(nextBusy);
  }

  _clearRollAnim() {
    if (this._rollTimer) {
      clearTimeout(this._rollTimer);
      this._rollTimer = null;
    }
    if (this._rollCycleTimer) {
      clearInterval(this._rollCycleTimer);
      this._rollCycleTimer = null;
    }
    this.isRollingAnim = false;
  }

  _clearCueAnim() {
    if (this._cueRevealTimer) {
      clearTimeout(this._cueRevealTimer);
      this._cueRevealTimer = null;
    }
    if (this._cueTimer) {
      clearTimeout(this._cueTimer);
      this._cueTimer = null;
    }
    this._cueQueue = [];
    this._activeCue = null;
  }

  _clearWalkAnim(syncBusy = false) {
    if (this._walkTimer) {
      clearTimeout(this._walkTimer);
      this._walkTimer = null;
    }
    this._walkAnim = null;
    if (syncBusy) {
      this._syncAnimationBusy();
    }
  }

  _syncEventCues(state) {
    const seq = Number(state.cueSeq) || 0;
    if (this._seenCueSeq === null) {
      this._seenCueSeq = seq;
      return;
    }
    if (seq < this._seenCueSeq) {
      this._clearCueAnim();
      this._seenCueSeq = seq;
      return;
    }
    if (seq === this._seenCueSeq) return;
    const incoming = Array.isArray(state.eventCues)
      ? state.eventCues.filter((c) => c && c.seq > this._seenCueSeq)
      : [];
    this._seenCueSeq = seq;
    if (incoming.length === 0) return;
    for (const cue of incoming) {
      this._cueQueue.push({
        ...cue,
        title: this._formatBroadcastText(cue.title),
        subtitle: this._formatBroadcastText(cue.subtitle),
      });
    }
    if (this._cueQueue.length > 3) {
      this._cueQueue.splice(0, this._cueQueue.length - 3);
    }
    if (!this._walkAnim && !this._activeCue) {
      this._pumpCueQueue(false);
    }
  }

  _pumpCueQueue(shouldRender = true) {
    if (this._walkAnim || this._activeCue) return;
    if (this._cueQueue.length === 0) return;
    const next = this._cueQueue.shift();
    const isReduced = this.lastCtx?.motionMode === 'reduced';
    const isGacha = next.revealMode === 'gacha' && !isReduced;

    if (this._cueTimer) clearTimeout(this._cueTimer);
    if (this._cueRevealTimer) clearTimeout(this._cueRevealTimer);

    if (isGacha) {
      const drawMs = 680;
      const revealMs = 1350;
      this._activeCue = { ...next, revealPhase: 'drawing', durationMs: drawMs + revealMs, revealMs };
      playTactileTone('dice', 1);
      if (typeof setTimeout === 'function' && typeof window !== 'undefined') {
        this._cueRevealTimer = setTimeout(() => {
          this._revealActiveCue();
        }, drawMs);
      }
    } else {
      const durationMs = isReduced ? 1200 : (next.tier === 'major' ? 1900 : 1450);
      this._activeCue = { ...next, revealPhase: 'revealed', durationMs };
      const meta = getCgSceneMeta(next.kind);
      playTactileTone(meta.sfx || 'chime', 0);
      if (typeof setTimeout === 'function' && typeof window !== 'undefined') {
        this._cueTimer = setTimeout(() => {
          this._dismissActiveCue();
        }, durationMs);
      }
    }

    this._syncAnimationBusy();
    if (shouldRender) this._renderNow();
  }

  _revealActiveCue() {
    if (this._cueRevealTimer) {
      clearTimeout(this._cueRevealTimer);
      this._cueRevealTimer = null;
    }
    if (!this._activeCue || this._activeCue.revealPhase === 'revealed') return;
    const revealMs = this._activeCue.revealMs || 1350;
    this._activeCue = {
      ...this._activeCue,
      revealPhase: 'revealed',
      justRevealed: true,
      durationMs: revealMs,
    };
    const meta = getCgSceneMeta(this._activeCue.kind);
    playTactileTone(meta.sfx || 'fanfare', 0);

    if (this._cueTimer) clearTimeout(this._cueTimer);
    if (typeof setTimeout === 'function' && typeof window !== 'undefined') {
      this._cueTimer = setTimeout(() => {
        this._dismissActiveCue();
      }, revealMs);
    }
    this._renderNow();
    this._syncAnimationBusy();
  }

  _dismissActiveCue(allowRevealFirst = false) {
    if (allowRevealFirst && this._activeCue?.revealPhase === 'drawing') {
      this._revealActiveCue();
      return;
    }
    if (this._cueRevealTimer) {
      clearTimeout(this._cueRevealTimer);
      this._cueRevealTimer = null;
    }
    if (this._cueTimer) {
      clearTimeout(this._cueTimer);
      this._cueTimer = null;
    }
    if (!this._activeCue) return;
    this._activeCue = null;
    if (this._cueQueue.length > 0 && !this._walkAnim) {
      this._pumpCueQueue(false);
    }
    this._renderNow();
    this._syncAnimationBusy();
  }

  _startMoveAnimation(move) {
    this._clearWalkAnim(false);
    if (!move || move.kind !== 'roll' || move.steps <= 0) return;

    const path = [];
    for (let s = 1; s <= move.steps; s += 1) {
      path.push((move.fromPos + s) % 32);
    }

    this._diceFaceVal = move.baseDice || 5;
    this._walkAnim = {
      phase: 'reveal',
      side: move.side,
      prevPos: move.fromPos,
      currentPos: move.fromPos,
      path,
      visited: [move.fromPos],
      stepIdx: 0,
      totalSteps: move.steps,
      baseDice: move.baseDice,
      bonus: move.bonus || 0,
      passedStartBanner: false,
      finalPos: move.finalPos,
    };
    this._syncAnimationBusy();
    playTactileTone('dice', move.baseDice || 3);

    const stepForward = () => {
      if (!this._walkAnim) return;
      const anim = this._walkAnim;
      if (anim.stepIdx < anim.path.length) {
        const nextTileId = anim.path[anim.stepIdx];
        anim.prevPos = anim.currentPos;
        anim.phase = 'walking';
        anim.currentPos = nextTileId;
        anim.stepIdx += 1;
        anim.visited.push(nextTileId);
        if (nextTileId === 0) {
          anim.passedStartBanner = true;
          playTactileTone('start', anim.stepIdx);
        } else {
          playTactileTone('step', anim.stepIdx);
        }
        this._updateWalkStepDom();
        this._walkTimer = setTimeout(stepForward, 105);
      } else {
        anim.prevPos = anim.currentPos;
        anim.phase = 'landed';
        anim.currentPos = anim.finalPos;
        playTactileTone('land', anim.totalSteps);
        this._updateWalkStepDom();
        this._walkTimer = setTimeout(() => {
          this._clearWalkAnim(false);
          this._pumpCueQueue(false);
          this._renderNow();
          this._syncAnimationBusy();
        }, 170);
      }
    };

    this._walkTimer = setTimeout(stepForward, 170);
  }

  _updateWalkStepDom() {
    if (!this.mount || !this.lastState || !this._walkAnim) return;
    if (typeof document === 'undefined' || typeof this.mount.querySelector !== 'function') {
      this._renderNow();
      return;
    }
    const shell = this.mount.querySelector('.tm-shell');
    const walkStage = shell?.querySelector?.('.tm-stage-panel.is-walking-stage');
    if (!shell || !walkStage) {
      this._renderNow();
      return;
    }

    const state = this.lastState;
    const anim = this._walkAnim;
    const activePlayer = state.players[state.turn] || state.players[0];
    const walker = state.players[anim.side] || activePlayer;
    const activeDisplayPos = this._getDisplayPos(activePlayer);
    const curTile = state.tiles[anim.currentPos] || state.tiles[0];
    const startBonus = state.startPassBonus ?? TM_START_PASS_BONUS;

    // 1. Surgically update tile highlight classes and tokens (zero full-board rebuild)
    const dirtyTokenTiles = new Set([anim.prevPos, anim.currentPos]);
    const tileEls = shell.querySelectorAll('.tm-tile[data-tile-id]');
    for (const el of tileEls) {
      const tid = Number(el.dataset.tileId);
      el.classList.toggle('active-tile', activeDisplayPos === tid && !activePlayer.bankrupt);
      el.classList.toggle('is-walk-step', anim.phase === 'walking' && anim.currentPos === tid);
      el.classList.toggle('is-landed-pulse', anim.phase === 'landed' && anim.currentPos === tid);
      el.classList.toggle('is-walk-trail', anim.currentPos !== tid && anim.visited.includes(tid));

      if (dirtyTokenTiles.has(tid)) {
        const here = state.players.filter((p) => !p.bankrupt && this._getDisplayPos(p) === tid);
        el.classList.toggle('has-tokens', here.length > 0);
        el.classList.toggle('many-tokens', here.length >= 3);
        const existingTokens = el.querySelector('.tm-tile-tokens');
        if (here.length === 0) {
          existingTokens?.remove?.();
        } else {
          const dotsHtml = here.map((p) => {
            const isHopping = anim.side === p.side && (anim.phase === 'walking' || anim.phase === 'landed');
            return `<span class="tm-p-dot ${p.side === state.turn ? 'is-turn' : ''} ${isHopping ? 'is-hopping' : ''}" style="background:${p.color};" title="${esc(this._nameOf(p.side))}">${p.side + 1}</span>`;
          }).join('');
          if (existingTokens) {
            existingTokens.innerHTML = dotsHtml;
          } else {
            el.insertAdjacentHTML('beforeend', `<div class="tm-tile-tokens">${dotsHtml}</div>`);
          }
        }
      }

      if (tid === 0 && anim.passedStartBanner && startBonus > 0 && !el.querySelector('.tm-pass-start-pop')) {
        el.insertAdjacentHTML('beforeend', `<span class="tm-pass-start-pop">+${fmtNum(startBonus)}萬</span>`);
      }
    }

    // 2. Surgically glide map SVG pins in place
    const alive = state.players.filter((p) => !p.bankrupt);
    for (const p of alive) {
      const dispPos = this._getDisplayPos(p);
      if (!dirtyTokenTiles.has(dispPos) && p.side !== anim.side) continue;
      const pinEl = shell.querySelector(`.tm-map-player-pin[data-tm-map-player="${p.side}"]`);
      const t = state.tiles[dispPos];
      if (!pinEl || !t || !t.xy) continue;
      const sameTile = alive.filter((other) => this._getDisplayPos(other) === dispPos);
      const idxOnTile = sameTile.findIndex((other) => other.side === p.side);
      const baseOff = t.owner !== null && t.owner !== undefined ? [-6.5, -6.5] : [0, 0];
      const spreadX = sameTile.length > 1 ? (idxOnTile - (sameTile.length - 1) / 2) * 8 : 0;
      const x = t.xy[0] + baseOff[0] + spreadX;
      const y = t.xy[1] + baseOff[1];
      pinEl.setAttribute('transform', `translate(${x}, ${y})`);
    }

    // 3. Surgically update walking stage status & GPU-composited progress bar
    const chipEl = walkStage.querySelector('.tm-dice-reveal-chip');
    if (chipEl) chipEl.classList.remove('is-pop');
    const statusEl = walkStage.querySelector('.tm-walk-status');
    if (statusEl) {
      statusEl.textContent = anim.phase === 'walking'
        ? `🚶 前進中 ${anim.stepIdx} / ${anim.totalSteps} 步 → ${curTile.name}`
        : `📍 抵達「${curTile.name}」！`;
    }
    const barFill = walkStage.querySelector('.tm-walk-bar span');
    if (barFill) {
      const ratio = Math.max(0, Math.min(1, anim.stepIdx / Math.max(1, anim.totalSteps)));
      barFill.style.transform = `scaleX(${ratio})`;
      barFill.style.background = walker.color;
    }
    const bonusTag = walkStage.querySelector('.tm-walk-bonus-tag');
    if (bonusTag && anim.passedStartBanner && startBonus > 0) {
      bonusTag.textContent = `💰 經過台北車站！政府普發 +${fmtNum(startBonus)} 萬`;
      bonusTag.classList.add('is-shown');
    }
  }

  _getDisplayPos(player) {
    if (this._walkAnim && this._walkAnim.side === player.side) {
      return this._walkAnim.currentPos;
    }
    return player.pos;
  }

  render(state, ctx = {}) {
    const prevMoveSeq = this._seenMoveSeq;
    this.lastState = state;
    this.lastCtx = ctx;

    const moveSeq = state.moveSeq || 0;
    if (prevMoveSeq === null) {
      this._seenMoveSeq = moveSeq;
    } else if (moveSeq < prevMoveSeq) {
      // Game was reset / replayed or rolled back via undo — clear stale animations & sync sequence
      this._clearRollAnim();
      this._clearWalkAnim(false);
      this._clearCueAnim();
      this._seenMoveSeq = moveSeq;
    } else if (moveSeq > prevMoveSeq) {
      this._seenMoveSeq = moveSeq;
      const allowAnim = ctx.motionMode !== 'reduced' && typeof window !== 'undefined' && typeof setTimeout === 'function';
      if (allowAnim && state.lastMove && state.lastMove.kind === 'roll' && state.lastMove.steps > 0) {
        this._startMoveAnimation(state.lastMove);
      } else {
        this._clearWalkAnim(false);
      }
    } else if (state.phase === 'pre_roll' && this._walkAnim && state.turn !== this._walkAnim.side) {
      this._clearWalkAnim(false);
    }

    this._syncBroadcastToast(state);
    this._syncEventCues(state);
    this._renderNow();
    this._syncAnimationBusy();
  }

  _renderStockBarInnerHtml(state) {
    const taiexUp = state.taiexPct >= 0;
    const taiexArrow = state.taiexPct > 0 ? '▲' : (state.taiexPct < 0 ? '▼' : '▬');
    return `
      <div class="tm-stock-bar-left">
        <div class="tm-taiex-label tm-num">
          <span>台股 ${fmtNum(state.taiex)}</span>
          <span class="${taiexUp ? 'tm-up' : 'tm-down'}">${taiexArrow}${fmtPct(state.taiexPct)}</span>
        </div>
        ${state.etfs.map((e, idx) => {
          const up = e.pct >= 0;
          return `<span class="tm-etf-chip ${up ? 'up' : 'down'} ${idx >= 2 ? 'hide-sm' : ''} tm-num">${esc(e.code)} ${fmtPct(e.pct)}</span>`;
        }).join('')}
        <span class="tm-expand-pill">展開看盤 ▾</span>
      </div>
      <div class="tm-round-meta tm-num">${state.maxRounds === 0 ? `第 ${state.round} 回合（無限破產戰）` : `第 ${state.round} / ${state.maxRounds} 回合`} ｜ 房價 ${state.housingMult.toFixed(2)}×${(state.startPassBonus ?? TM_START_PASS_BONUS) > 0 ? ` ｜ 繞圈 +${fmtNum(state.startPassBonus ?? TM_START_PASS_BONUS)}萬` : ''}${state.roundIncome > 0 ? ` ｜ 每輪 +${fmtNum(state.roundIncome)}萬` : ''}</div>
    `;
  }

  _renderNow() {
    if (!this.mount || !this.lastState) return;
    const state = this.lastState;
    const ctx = this.lastCtx || {};
    const viewerSide = this._getViewerSide(state, ctx);
    const isSpectator = viewerSide === -1;
    const mySide = isSpectator ? state.turn : viewerSide;
    const myPlayer = state.players[mySide] || state.players[0];
    const activePlayer = state.players[state.turn] || state.players[0];
    const canAct = this._canActLocally(state, ctx);

    // Broadcast Toast HTML (hide during temple gacha drawing phase so grade is never spoiled early)
    const isGachaDrawing = this._activeCue?.revealPhase === 'drawing';
    const toast = isGachaDrawing ? null : this._activeToast;
    const toastPlayer = toast && Number.isInteger(toast.side) ? state.players[toast.side] : null;
    const toastKey = toast ? `${toast.seq}|${toast.text}` : '';
    const toastHtml = toast
      ? `<div class="tm-broadcast-toast tone-${esc(toast.tone || 'info')}" role="status" aria-live="polite">
          ${toastPlayer ? `<span class="tm-toast-dot" style="background:${toastPlayer.color};">${toastPlayer.side + 1}</span>` : '<span class="tm-toast-dot is-sys">🌐</span>'}
          <span class="tm-toast-text">${esc(toast.text)}</span>
          <button type="button" class="tm-toast-close" data-tm-act="dismiss-toast" aria-label="關閉快訊">✕</button>
        </div>`
      : '';

    const stockBarInnerHtml = this._renderStockBarInnerHtml(state);
    const boardGridInnerHtml = `
      ${this._renderTilesHtml(state, activePlayer)}
      <div class="tm-board-center">
        ${this._renderMapPanelHtml(state, activePlayer)}
        ${this._renderStagePanelHtml(state, ctx, activePlayer, myPlayer, canAct)}
      </div>
    `;
    const sidebarInnerHtml = this._renderSidebarHtml(state, ctx, myPlayer, isSpectator, canAct);
    const modalHtml = this._renderModalHtml(state, ctx, myPlayer, isSpectator, canAct);

    const existingShell = (typeof document !== 'undefined' && typeof this.mount.querySelector === 'function')
      ? this.mount.querySelector('.tm-shell')
      : null;

    if (existingShell) {
      existingShell.dataset.mobileTab = this.mobileTab;

      const stockBar = existingShell.querySelector('.tm-stock-bar');
      if (stockBar && stockBarInnerHtml !== this._renderedStockBarHtml) {
        stockBar.innerHTML = stockBarInnerHtml;
        this._renderedStockBarHtml = stockBarInnerHtml;
      }

      const toastSlot = existingShell.querySelector('.tm-slot-toast');
      if (toastSlot) {
        if (toastKey) {
          if (toastKey !== this._renderedToastKey) {
            toastSlot.innerHTML = toastHtml;
            this._renderedToastKey = toastKey;
          }
        } else if (this._renderedToastKey !== '' && this._renderedToastKey !== 'hidden') {
          toastSlot.innerHTML = '';
          this._renderedToastKey = '';
        }
      }

      const boardWrap = existingShell.querySelector('.tm-board-wrap');
      if (boardWrap) {
        boardWrap.classList.toggle('show-map', this.mobileTab === 'map');
      }
      const boardGrid = existingShell.querySelector('.tm-board-grid');
      if (boardGrid) {
        boardGrid.innerHTML = boardGridInnerHtml;
      }
      const sidebar = existingShell.querySelector('.tm-sidebar');
      if (sidebar) {
        sidebar.innerHTML = sidebarInnerHtml;
      }

      const navBtns = existingShell.querySelectorAll?.('.tm-mobile-nav button[data-tm-tab]') || [];
      for (const btn of navBtns) {
        btn.classList.toggle('active', btn.dataset.tmTab === this.mobileTab);
      }

      const modalSlot = existingShell.querySelector('.tm-slot-modal');
      if (modalSlot && modalHtml !== this._renderedModalHtml) {
        modalSlot.innerHTML = modalHtml;
        this._renderedModalHtml = modalHtml;
      }

      const cgSlot = existingShell.querySelector('.tm-slot-cg');
      if (cgSlot) {
        this._syncCgDom(state, cgSlot);
      }
      return;
    }

    const cgHtml = this._renderCgOverlayHtml(state);
    this.mount.innerHTML = `
      <div class="tm-shell" data-mobile-tab="${esc(this.mobileTab)}">
        <div class="tm-stock-bar" role="button" tabindex="0" data-tm-open="stock" aria-label="展開台股看盤與下單">
          ${stockBarInnerHtml}
        </div>

        <div class="tm-slot-toast">${toastHtml}</div>

        <div class="tm-main-grid">
          <div class="tm-board-wrap ${this.mobileTab === 'map' ? 'show-map' : ''}">
            <div class="tm-board-grid">
              ${boardGridInnerHtml}
            </div>
          </div>

          <aside class="tm-sidebar">
            ${sidebarInnerHtml}
          </aside>
        </div>

        <nav class="tm-mobile-nav" aria-label="行動版快速切換">
          <button type="button" class="${this.mobileTab === 'board' ? 'active' : ''}" data-tm-tab="board">棋盤與操作</button>
          <button type="button" class="${this.mobileTab === 'map' ? 'active' : ''}" data-tm-tab="map">台灣實景地圖</button>
          <button type="button" data-tm-open="stock">台股下單</button>
          <button type="button" data-tm-open="trade">玩家交易</button>
        </nav>

        <div class="tm-slot-modal">${modalHtml}</div>
        <div class="tm-slot-cg">${cgHtml}</div>
      </div>
    `;
    this._renderedStockBarHtml = stockBarInnerHtml;
    this._renderedToastKey = toastKey;
    this._renderedModalHtml = modalHtml;
    this._renderedCgSeq = this._activeCue ? this._activeCue.seq : null;
    this._renderedCgPhase = this._activeCue ? this._activeCue.revealPhase : null;
  }

  _buildCgOverlayParts(state, cue) {
    const meta = getCgSceneMeta(cue.kind);
    const isDrawing = cue.revealPhase === 'drawing';
    const isRevealed = Boolean(cue.justRevealed);
    const actor = Number.isInteger(cue.side) ? state.players[cue.side] : null;
    const actorName = actor ? this._nameOf(actor.side) : '';
    const tierCls = cue.tier === 'major' ? 'is-major' : 'is-minor';
    const gachaCls = isDrawing ? 'is-gacha-drawing' : (isRevealed ? 'is-gacha-revealed' : '');
    const queueHint = this._cueQueue.length > 0 ? ` · 尚有 ${this._cueQueue.length} 則快訊` : '';

    const bgKey = isDrawing ? 'temple' : meta.bg;
    const accent = isDrawing ? '#f59e0b' : meta.accent;
    const toneKey = isDrawing ? 'info' : (cue.tone || 'info');
    const pillIcon = isDrawing ? '⛩️' : meta.icon;
    const pillBadge = isDrawing ? '搖籤祈福中' : meta.badge;
    const titleText = isDrawing ? '誠心搖籤祈福中…' : cue.title;
    const subText = isDrawing ? '竹籤晃動，靈籤即將躍出揭曉等級！' : cue.subtitle;
    const footText = isDrawing ? '點擊立即開籤' : `點擊任意處跳過${queueHint}`;

    const overlayClass = `tm-cg-overlay ${tierCls} ${gachaCls} bg-${esc(bgKey)} tone-${esc(toneKey)}`.replace(/\s+/g, ' ').trim();
    const durationMs = cue.durationMs || 1800;

    const artWrapInnerHtml = `
      ${renderCgSceneSvg(cue.kind, cue)}
      ${isRevealed ? '<div class="tm-cg-reveal-flash" aria-hidden="true"></div>' : ''}
      <div class="tm-cg-top-pills">
        <span class="tm-cg-kind-pill">${esc(pillIcon)} ${esc(pillBadge)}</span>
        ${cue.stationName ? `<span class="tm-cg-station-pill">${esc(cue.stationName)}</span>` : ''}
      </div>
      ${actor ? `
        <div class="tm-cg-actor-chip">
          <span class="tm-actor-dot" style="background:${actor.color};">${actor.side + 1}</span>
          <span>${esc(actorName)}</span>
        </div>
      ` : ''}
      ${!isDrawing && cue.stat ? `<div class="tm-cg-stat-badge tm-num">${esc(cue.stat)}</div>` : ''}
    `;

    const bodyInnerHtml = `
      <div class="tm-cg-title">${esc(titleText)}</div>
      ${subText ? `<div class="tm-cg-sub">${esc(subText)}</div>` : ''}
      <div class="tm-cg-foot">${esc(footText)}</div>
    `;

    const timerFillHtml = isDrawing
      ? '<span class="tm-cg-timer-fill is-gacha-charge"></span>'
      : '<span class="tm-cg-timer-fill"></span>';

    return { overlayClass, accent, durationMs, artWrapInnerHtml, bodyInnerHtml, timerFillHtml };
  }

  _syncCgDom(state, cgSlot) {
    const cue = this._activeCue;
    if (!cue) {
      if (this._renderedCgSeq !== null || cgSlot.innerHTML) {
        cgSlot.innerHTML = '';
      }
      this._renderedCgSeq = null;
      this._renderedCgPhase = null;
      return;
    }

    // Same cue & same phase already mounted — do NOT touch DOM so animations & progress bar never flicker or reset!
    if (this._renderedCgSeq === cue.seq && this._renderedCgPhase === cue.revealPhase) {
      return;
    }

    // Temple gacha drawing -> revealed: update the existing overlay & card IN PLACE (no backdrop/card entrance flash!)
    if (this._renderedCgSeq === cue.seq && this._renderedCgPhase === 'drawing' && cue.revealPhase === 'revealed') {
      const existingOverlay = cgSlot.querySelector?.('.tm-cg-overlay');
      if (existingOverlay) {
        const parts = this._buildCgOverlayParts(state, cue);
        existingOverlay.className = parts.overlayClass;
        existingOverlay.style?.setProperty?.('--tm-cg-accent', parts.accent);
        existingOverlay.style?.setProperty?.('--tm-cg-dur', `${parts.durationMs}ms`);
        const artWrap = existingOverlay.querySelector?.('.tm-cg-art-wrap');
        if (artWrap) artWrap.innerHTML = parts.artWrapInnerHtml;
        const body = existingOverlay.querySelector?.('.tm-cg-body');
        if (body) body.innerHTML = parts.bodyInnerHtml;
        const timerTrack = existingOverlay.querySelector?.('.tm-cg-timer-track');
        if (timerTrack) timerTrack.innerHTML = parts.timerFillHtml;
        this._renderedCgPhase = cue.revealPhase;
        return;
      }
    }

    // Fresh CG cue
    cgSlot.innerHTML = this._renderCgOverlayHtml(state);
    this._renderedCgSeq = cue.seq;
    this._renderedCgPhase = cue.revealPhase;
  }

  _renderCgOverlayHtml(state) {
    const cue = this._activeCue;
    if (!cue) return '';
    const parts = this._buildCgOverlayParts(state, cue);
    return `
      <div
        class="${parts.overlayClass}"
        data-tm-dismiss-cg="1"
        role="status"
        aria-live="assertive"
        style="--tm-cg-accent:${esc(parts.accent)};--tm-cg-dur:${parts.durationMs}ms;"
      >
        <div class="tm-cg-card">
          <div class="tm-cg-art-wrap">${parts.artWrapInnerHtml}</div>
          <div class="tm-cg-body">${parts.bodyInnerHtml}</div>
          <div class="tm-cg-timer-track">${parts.timerFillHtml}</div>
        </div>
      </div>
    `;
  }

  _renderTilesHtml(state, activePlayer) {
    const anim = this._walkAnim;
    const activeDisplayPos = this._getDisplayPos(activePlayer);
    return state.tiles.map((t) => {
      const classes = ['tm-tile', t.edge];
      if (t.type === 'corner') classes.push(`corner-${t.corner}`);
      if (t.surge > 0) classes.push('surge-hot');
      if (activeDisplayPos === t.id && !activePlayer.bankrupt) classes.push('active-tile');
      if (t.mortgaged) classes.push('is-mortgaged');

      if (anim) {
        if (anim.phase === 'walking' && anim.currentPos === t.id) {
          classes.push('is-walk-step');
        } else if (anim.phase === 'landed' && anim.currentPos === t.id) {
          classes.push('is-landed-pulse');
        } else if (anim.visited?.includes(t.id) && anim.currentPos !== t.id) {
          classes.push('is-walk-trail');
        }
      }

      const ownerObj = t.owner !== null && t.owner !== undefined ? state.players[t.owner] : null;
      if (ownerObj) classes.push('is-owned');
      const tileStyle = `grid-row:${t.row};grid-column:${t.col};${ownerObj ? `--tm-owner-color:${ownerObj.color};` : ''}`;

      const startBonus = state.startPassBonus ?? TM_START_PASS_BONUS;
      let priceText = '';
      let priceCls = 'tm-tile-price tm-num';
      if (t.type === 'corner') {
        priceText = t.corner === 'start' ? (startBonus > 0 ? `起點+${fmtNum(startBonus)}` : '起點') : t.sub;
      } else if (t.surge && t.surge !== 0) {
        if (this.showSurgePct) {
          priceText = `${t.surge > 0 ? '▲+' : '▼'}${t.surge}%`;
          priceCls += ' hot-pct';
        } else {
          priceText = `${t.livePrice}萬`;
          priceCls += ' hot-num';
        }
      } else {
        priceText = `${t.livePrice}萬`;
      }

      const pipsHtml = ownerObj && t.lv > 0
        ? `<div class="tm-lv-pips">${Array.from({ length: t.lv }, () => `<span class="tm-lv-pip" style="background:${ownerObj.color};"></span>`).join('')}</div>`
        : '';

      const here = state.players.filter((p) => !p.bankrupt && this._getDisplayPos(p) === t.id);
      if (here.length > 0) classes.push('has-tokens');
      if (here.length >= 3) classes.push('many-tokens');
      const tokensHtml = here.length > 0
        ? `<div class="tm-tile-tokens">${here.map((p) => {
          const isHopping = anim && anim.side === p.side && (anim.phase === 'walking' || anim.phase === 'landed');
          return `<span class="tm-p-dot ${p.side === state.turn ? 'is-turn' : ''} ${isHopping ? 'is-hopping' : ''}" style="background:${p.color};" title="${esc(this._nameOf(p.side))}">${p.side + 1}</span>`;
        }).join('')}</div>`
        : '';

      const badgesHtml = `${t.temple ? '<span class="tm-tile-temple" title="宮廟求籤站">⛩</span>' : ''}${t.mortgaged ? '<span class="tm-tile-lock" title="抵押中">抵</span>' : ''}`;
      const startBonusPop = (t.id === 0 && anim?.passedStartBanner && startBonus > 0)
        ? `<span class="tm-pass-start-pop">+${fmtNum(startBonus)}萬</span>`
        : '';

      return `
        <button
          type="button"
          class="${classes.join(' ')}"
          style="${tileStyle}"
          data-tile-id="${t.id}"
          data-tm-inspect="${t.id}"
          data-surge="${t.surge ? '1' : '0'}"
          aria-label="${esc(t.name)} ${esc(priceText)}"
        >
          ${ownerObj ? `<span class="tm-edge-bar" style="background:${ownerObj.color};" title="地主：${esc(this._nameOf(ownerObj.side))}"></span>` : ''}
          ${badgesHtml}
          ${startBonusPop}
          <span class="tm-tile-name">${esc(t.name)}</span>
          <span class="${priceCls}" data-tile-id="${t.id}">${esc(priceText)}</span>
          ${pipsHtml}
          ${tokensHtml}
        </button>
      `;
    }).join('');
  }

  _renderMapPanelHtml(state, activePlayer) {
    // Layer 2: Building POI pins
    const buildingsSvg = state.tiles
      .filter((t) => t.owner !== null && t.owner !== undefined && t.xy)
      .map((t) => {
        const owner = state.players[t.owner];
        if (!owner) return '';
        const [x, y] = t.xy;
        const icon = TM_ZONES[t.zone]?.icon || '🏠';
        return `
          <g transform="translate(${x}, ${y})" filter="url(#tmPinShadow)">
            <circle cx="0" cy="0" r="9.2" fill="${owner.color}" stroke="#FFFFFF" stroke-width="1.4" opacity="${t.mortgaged ? '0.6' : '1'}"/>
            <text x="0" y="3.4" font-size="9" text-anchor="middle">${icon}</text>
            <circle cx="7.4" cy="6.2" r="4.6" fill="#0B111E" stroke="${owner.color}" stroke-width="1"/>
            <text x="7.4" y="8.8" fill="#FFF" font-size="6.5" font-weight="700" text-anchor="middle">${t.lv}</text>
          </g>
        `;
      })
      .join('');

    // Surge hotspots
    const surgeSvg = state.tiles
      .filter((t) => t.surge > 0 && t.xy)
      .map((t) => `
        <g>
          <circle cx="${t.xy[0]}" cy="${t.xy[1]}" r="7.5" fill="rgba(255,69,58,0.28)"/>
          <circle cx="${t.xy[0]}" cy="${t.xy[1]}" r="3" fill="#FF453A"/>
        </g>
      `)
      .join('');

    // Layer 3 (TOPMOST): Player tokens (using animated display position during step-by-step walk)
    const alive = state.players.filter((p) => !p.bankrupt);
    const anim = this._walkAnim;
    const playersSvg = alive.map((p) => {
      const dispPos = this._getDisplayPos(p);
      const tile = state.tiles[dispPos];
      if (!tile || !tile.xy) return '';
      const sameTile = alive.filter((other) => this._getDisplayPos(other) === dispPos);
      const idxOnTile = sameTile.findIndex((other) => other.side === p.side);
      const baseOff = tile.owner !== null && tile.owner !== undefined ? [-6.5, -6.5] : [0, 0];
      const spreadX = sameTile.length > 1 ? (idxOnTile - (sameTile.length - 1) / 2) * 8 : 0;
      const x = tile.xy[0] + baseOff[0] + spreadX;
      const y = tile.xy[1] + baseOff[1];
      const isTurn = p.side === activePlayer.side;
      const isMoving = anim && anim.side === p.side;
      const r = isTurn ? 8.2 : 6.6;
      return `
        <g class="tm-map-player-pin ${isMoving ? 'is-moving' : ''}" data-tm-map-player="${p.side}" transform="translate(${x}, ${y})" filter="${isTurn ? 'url(#tmActiveGlow)' : 'url(#tmPinShadow)'}">
          ${isTurn ? `<circle cx="0" cy="0" r="${isMoving ? 15.5 : 13}" fill="${isMoving ? 'rgba(250,204,21,0.34)' : 'rgba(10,132,255,0.28)'}"/>` : ''}
          <circle cx="0" cy="0" r="${r}" fill="${p.color}" stroke="#FFFFFF" stroke-width="${isTurn ? 2.1 : 1.6}"/>
          <text x="0" y="3.1" fill="#FFF" font-size="${isTurn ? 8.8 : 7.4}" font-weight="700" text-anchor="middle">${p.side + 1}</text>
        </g>
      `;
    }).join('');

    return `
      <div class="tm-map-panel">
        <div class="tm-map-legend">
          <strong>環島實況路網</strong>
          <span>— 台鐵　- - 高鐵</span>
        </div>
        <button type="button" class="tm-map-back-btn" data-tm-tab="board">← 返回操作</button>
        <svg class="tm-taiwan-svg" viewBox="0 0 210 360" xmlns="http://www.w3.org/2000/svg" aria-label="台灣環島實況地圖">
          <defs>
            <linearGradient id="tmTwLand" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" style="stop-color:var(--tm-land-start);stop-opacity:0.95;"/>
              <stop offset="100%" style="stop-color:var(--tm-land-end);stop-opacity:0.98;"/>
            </linearGradient>
            <filter id="tmPinShadow" x="-40%" y="-40%" width="180%" height="180%">
              <feDropShadow dx="0" dy="1.5" stdDeviation="1.8" flood-color="#000" flood-opacity="0.38"/>
            </filter>
            <filter id="tmActiveGlow" x="-50%" y="-50%" width="200%" height="200%">
              <feDropShadow dx="0" dy="0" stdDeviation="3.8" flood-color="#0A84FF" flood-opacity="0.85"/>
            </filter>
          </defs>
          <path class="tm-svg-island" d="${TM_SVG_PATHS.island}" fill="url(#tmTwLand)" stroke-width="1.35"/>
          <path class="tm-svg-tra" d="${TM_SVG_PATHS.tra}" fill="none" stroke-width="1.25"/>
          <path class="tm-svg-thsr" d="${TM_SVG_PATHS.thsr}" fill="none" stroke-width="1.35" stroke-dasharray="3,2"/>
          <g>${buildingsSvg}${surgeSvg}</g>
          <g>${playersSvg}</g>
        </svg>
      </div>
    `;
  }

  _renderStagePanelHtml(state, ctx, activePlayer, myPlayer, canAct) {
    const tile = state.tiles[activePlayer.pos];
    const activeName = this._nameOf(activePlayer.side);
    const geTone = state.globalEvent?.tone || 'calm';
    const globalStripHtml = `<div class="tm-global-event-strip tone-${esc(geTone)}">${esc(state.globalEvent?.text || '')}</div>`;

    // Pending trade banner (visible to everyone; actionable by recipient or proposer)
    let tradeBannerHtml = '';
    if (state.pendingTrade) {
      const tr = state.pendingTrade;
      const trTile = state.tiles[tr.tileId];
      const fromName = this._nameOf(tr.fromSide);
      const toName = this._nameOf(tr.toSide);
      const verb = tr.direction === 'buy' ? '收購' : '出售';
      const canReply = ctx.localSide === null || ctx.localSide === undefined || ctx.localSide === tr.toSide;
      const canCancel = ctx.localSide === null || ctx.localSide === undefined || ctx.localSide === tr.fromSide;
      tradeBannerHtml = `
        <div class="tm-trade-banner">
          <div class="tm-trade-banner-text">
            🤝 <strong>${esc(fromName)}</strong> 提議以 <strong class="tm-num">${fmtNum(tr.price)} 萬</strong>向 <strong>${esc(toName)}</strong> ${verb}「${esc(trTile.name)} (Lv.${trTile.lv})」
          </div>
          <div class="tm-trade-banner-actions">
            ${canReply ? `<button type="button" class="tm-btn tm-btn-primary tm-btn-sm" data-tm-act="trade-accept">同意成交</button>
            <button type="button" class="tm-btn tm-btn-ghost tm-btn-sm" data-tm-act="trade-reject">婉拒</button>` : ''}
            ${!canReply && canCancel ? '<button type="button" class="tm-btn tm-btn-ghost tm-btn-sm" data-tm-act="trade-cancel">取消提案</button>' : ''}
          </div>
        </div>
      `;
    }

    const stageRightBtns = `
      <div class="tm-stage-head-btns">
        <button type="button" class="tm-log-btn tm-map-toggle-btn" data-tm-tab="map">🗺️ 地圖</button>
        <button type="button" class="tm-log-btn" data-tm-open="log">📜 紀錄</button>
      </div>
    `;

    // Game over summary inside stage
    if (state.winner !== null) {
      const winText = state.winner === 'draw'
        ? '🏁 環島商戰平手落幕！'
        : `🏆 恭喜 ${esc(this._nameOf(state.winner))} 奪得台灣股房霸主！`;
      return `
        <div class="tm-stage-panel">
          <div class="tm-stage-header">
            <div class="tm-stage-title">${winText}</div>
            ${stageRightBtns}
          </div>
          ${globalStripHtml}
          <div class="tm-local-event-box tone-bull">
            <div class="tm-event-headline">${winText}</div>
            <div class="tm-event-desc">全體持股明細已解鎖公開！可點擊右上方「📜 紀錄」回顧整局歷史事件，或使用結算畫面再來一局。</div>
          </div>
        </div>
      `;
    }

    // Live Dice Reveal & Step-by-Step Walking Feedback Stage (both local & P2P)
    if (this._walkAnim) {
      const anim = this._walkAnim;
      const walker = state.players[anim.side] || activePlayer;
      const walkerName = this._nameOf(walker.side);
      const curTile = state.tiles[anim.currentPos] || tile;
      const totalPts = anim.baseDice + (anim.bonus || 0);
      const diceLabel = anim.bonus > 0
        ? `擲出 ${anim.baseDice} + ${anim.bonus}（東泉）= ${totalPts} 點`
        : `擲出 ${anim.baseDice} 點`;
      const ratio = Math.max(0, Math.min(1, anim.stepIdx / Math.max(1, anim.totalSteps)));
      const startBonus = state.startPassBonus ?? TM_START_PASS_BONUS;
      const showStartBonus = Boolean(anim.passedStartBanner && startBonus > 0);
      const statusLine = anim.phase === 'reveal'
        ? `🎲 ${diceLabel}！準備出發…`
        : (anim.phase === 'walking'
          ? `🚶 前進中 ${anim.stepIdx} / ${anim.totalSteps} 步 → ${curTile.name}`
          : `📍 抵達「${curTile.name}」！`);
      return `
        <div class="tm-stage-panel is-walking-stage">
          <div class="tm-stage-header">
            <div class="tm-stage-title">
              <span class="tm-actor-dot" style="background:${walker.color};">${walker.side + 1}</span>
              ${esc(walkerName)} · ${esc(diceLabel)}
            </div>
            ${stageRightBtns}
          </div>
          ${globalStripHtml}
          <div class="tm-walk-feedback">
            <div class="tm-dice-reveal-chip ${anim.phase === 'reveal' ? 'is-pop' : ''}">
              ${renderDiceSvg(anim.baseDice, 46)}
              <div class="tm-dice-reveal-meta">
                <div class="tm-walk-status">${esc(statusLine)}</div>
                <div class="tm-walk-bar"><span style="transform:scaleX(${ratio});background:${walker.color};"></span></div>
                <div class="tm-walk-bonus-tag ${showStartBonus ? 'is-shown' : ''}">${showStartBonus ? `💰 經過台北車站！政府普發 +${fmtNum(startBonus)} 萬` : '&nbsp;'}</div>
              </div>
            </div>
          </div>
        </div>
      `;
    }

    // Spec 5.1 Correction #1: Opponent Turn Live POV (when in P2P and it's opponent's turn)
    if (!canAct) {
      const ev = state.lastLocalEvent;
      const evDesc = ev ? this._formatBroadcastText(ev.desc) : `等待 ${activeName} 擲骰前進…`;
      const evTitle = ev ? this._formatBroadcastText(ev.title) : `目前停留於「${tile.name}」`;
      return `
        <div class="tm-stage-panel is-opponent-pov">
          <div class="tm-stage-header">
            <div class="tm-stage-title">
              <span class="tm-actor-dot" style="background:${activePlayer.color};">${activePlayer.side + 1}</span>
              對手實況 · ${esc(activeName)}
            </div>
            ${stageRightBtns}
          </div>
          ${globalStripHtml}
          ${tradeBannerHtml}
          <div class="tm-local-event-box tone-${esc(ev?.tone || 'info')}">
            <div class="tm-event-meta-row">
              <span class="tm-event-badge">👀 對手行動實況</span>
              <span class="tm-event-ref">${state.phase === 'pre_roll' ? '準備擲骰' : `擲出 ${state.lastDice}${state.lastDiceBonus ? `+${state.lastDiceBonus}` : ''} 點 · ${esc(tile.name)}`}</span>
            </div>
            <div class="tm-event-headline">${esc(evTitle)}</div>
            <div class="tm-event-desc">${esc(evDesc)}</div>
          </div>
          <div class="tm-pov-footer">
            目前為 ${esc(activeName)} 的回合，你可以先查看台股行情或歷史紀錄。
          </div>
        </div>
      `;
    }

    // Active Player PRE-ROLL stage
    if (state.phase === 'pre_roll') {
      let bodyHtml = '';
      if (state.mustResolveDebt || activePlayer.cash < 0) {
        bodyHtml = `
          <div class="tm-local-event-box tone-danger">
            <div class="tm-event-headline">⚠️ 現金流負債（${fmtNum(activePlayer.cash)} 萬）</div>
            <div class="tm-event-desc">現金為負無法繼續擲骰，請先賣出台股、抵押房產或急售變現，使現金回正！</div>
          </div>
          <div class="tm-action-row">
            <button type="button" class="tm-btn tm-btn-primary" data-tm-open="stock">賣股變現</button>
            <button type="button" class="tm-btn tm-btn-amber" data-tm-open="mortgage">抵押 / 急售</button>
            <button type="button" class="tm-btn tm-btn-danger tm-btn-full" data-tm-act="declare-bankrupt">宣告破產退場</button>
          </div>
        `;
      } else if (activePlayer.hospitalTurns > 0) {
        const canAfford = activePlayer.cash >= TM_HOSPITAL_DISCHARGE_FEE;
        bodyHtml = `
          <div class="tm-local-event-box tone-danger">
            <div class="tm-event-meta-row">
              <span class="tm-event-badge">🏥 急診室休養</span>
              <span class="tm-event-ref">剩餘 ${activePlayer.hospitalTurns} 回合</span>
            </div>
            <div class="tm-event-headline">住院休養中</div>
            <div class="tm-event-desc">可付自費單人病房費 ${TM_HOSPITAL_DISCHARGE_FEE} 萬立刻出院擲骰，或選擇乖乖休養跳過本回合。</div>
          </div>
          <div class="tm-action-row">
            <button type="button" class="tm-btn tm-btn-primary" data-tm-act="hospital-discharge" ${canAfford ? '' : 'disabled'}>自費出院 · ${TM_HOSPITAL_DISCHARGE_FEE}萬</button>
            <button type="button" class="tm-btn tm-btn-ghost" data-tm-act="hospital-skip">休養跳過</button>
          </div>
        `;
      } else if (activePlayer.skipTurns > 0) {
        bodyHtml = `
          <div class="tm-local-event-box tone-warn">
            <div class="tm-event-meta-row">
              <span class="tm-event-badge">🚗 交通壅塞</span>
              <span class="tm-event-ref">剩餘 ${activePlayer.skipTurns} 回合</span>
            </div>
            <div class="tm-event-headline">受困車陣動彈不得</div>
            <div class="tm-event-desc">本回合必須暫停前進 1 次，點擊下方按鈕交棒給下一位玩家。</div>
          </div>
          <div class="tm-action-row">
            <button type="button" class="tm-btn tm-btn-amber tm-btn-full" data-tm-act="skip-turn">確認停走 · 換下一位</button>
          </div>
        `;
      } else {
        const bonusNote = activePlayer.buffs?.diceBonus > 0 ? `（東泉辣椒醬加成 +${activePlayer.buffs.diceBonus}）` : '';
        const shownFace = this.isRollingAnim ? this._diceFaceVal : state.lastDice;
        bodyHtml = `
          <div class="tm-dice-stage">
            <button type="button" class="tm-dice-btn ${this.isRollingAnim ? 'rolling' : ''}" data-tm-act="roll" aria-label="擲骰子" ${this.isRollingAnim || state.pendingTrade ? 'disabled' : ''}>
              <span class="tm-dice-cube">${renderDiceSvg(shownFace, 46)}</span>
            </button>
            <div class="tm-dice-hint">${this.isRollingAnim ? '🎲 骰子滾動中…' : `點擊骰子前進${esc(bonusNote)} · 隨時可點上方展開看盤`}</div>
          </div>
        `;
      }

      return `
        <div class="tm-stage-panel">
          <div class="tm-stage-header">
            <div class="tm-stage-title">
              <span class="tm-actor-dot" style="background:${activePlayer.color};">${activePlayer.side + 1}</span>
              輪到 ${esc(activeName)}（目前：${esc(tile.name)}）
            </div>
            ${stageRightBtns}
          </div>
          ${globalStripHtml}
          ${tradeBannerHtml}
          ${bodyHtml}
        </div>
      `;
    }

    // Active Player POST-ROLL stage
    const isGachaDrawing = this._activeCue?.revealPhase === 'drawing';
    const ev = state.lastLocalEvent;
    const evBadge = isGachaDrawing ? '⛩️ 搖籤祈福中' : (ev?.badge || (tile.temple ? `⛩️ ${tile.templeName}` : '在地站點'));
    const evTitle = isGachaDrawing ? '誠心搖籤祈福中…' : (ev ? this._formatBroadcastText(ev.title) : `📍 抵達 ${tile.name}`);
    const evDesc = isGachaDrawing ? '竹籤晃動，靈籤即將揭曉運勢！' : (ev ? this._formatBroadcastText(ev.desc) : `即時市值 ${fmtNum(tile.livePrice)} 萬。`);
    const evTone = isGachaDrawing ? 'info' : (ev?.tone || 'calm');

    const actionBtns = [];
    const lockedByTrade = Boolean(state.pendingTrade);

    if (state.pendingToll) {
      const landlordName = this._nameOf(state.pendingToll.toSide);
      actionBtns.push(
        `<button type="button" class="tm-btn tm-btn-amber tm-btn-full" data-tm-act="pay-toll" ${lockedByTrade ? 'disabled' : ''}>💸 付過路費給 ${esc(landlordName)} · ${fmtNum(state.pendingToll.amount)}萬</button>`,
      );
    } else if (state.mustResolveDebt || activePlayer.cash < 0) {
      actionBtns.push(
        `<button type="button" class="tm-btn tm-btn-primary" data-tm-open="stock">賣股變現</button>`,
        `<button type="button" class="tm-btn tm-btn-amber" data-tm-open="mortgage">抵押 / 急售</button>`,
        `<button type="button" class="tm-btn tm-btn-danger tm-btn-full" data-tm-act="declare-bankrupt">宣告破產退場</button>`,
      );
    } else {
      // Station / Corner primary action
      if (tile.type === 'corner') {
        if (tile.corner === 'rest' && !state.restLotteryUsed) {
          actionBtns.push(`<button type="button" class="tm-btn tm-btn-primary" data-tm-act="rest-lottery" ${lockedByTrade ? 'disabled' : ''}>🧾 雲端發票對獎</button>`);
        } else if (tile.corner === 'transit' && !state.transitUsed) {
          const feeLabel = activePlayer.buffs?.freeTicket > 0 ? '免費票' : `${TM_TRANSIT_FEE}萬`;
          const canFly = activePlayer.buffs?.freeTicket > 0 || activePlayer.cash >= TM_TRANSIT_FEE;
          actionBtns.push(`<button type="button" class="tm-btn tm-btn-primary" data-tm-open="transit" ${!canFly || lockedByTrade ? 'disabled' : ''}>✈️ 選站直飛 (${feeLabel})</button>`);
        }
      } else if (tile.owner === null) {
        const hasDisc = activePlayer.buffs?.buyDiscount > 0;
        const cost = hasDisc ? Math.round(tile.livePrice * 0.9) : tile.livePrice;
        const canBuy = activePlayer.cash >= cost;
        actionBtns.push(
          `<button type="button" class="tm-btn tm-btn-primary" data-tm-act="buy" ${!canBuy || lockedByTrade ? 'disabled' : ''}>買地 Lv.0${hasDisc ? '(9折)' : ''} · ${fmtNum(cost)}萬</button>`,
        );
      } else if (tile.owner === activePlayer.side) {
        if (tile.mortgaged) {
          actionBtns.push(`<button type="button" class="tm-btn tm-btn-ghost" data-tm-open="mortgage">抵押中（點擊贖回）</button>`);
        } else if (tile.lv >= 4) {
          actionBtns.push(`<button type="button" class="tm-btn tm-btn-ghost" disabled>已達頂規 Lv.4</button>`);
        } else if (!state.allowMultiUpgrade && state.builtThisTurn) {
          actionBtns.push(`<button type="button" class="tm-btn tm-btn-ghost" disabled title="標準規則每次踩到限建設／升級 1 次">本回合已建設 (Lv.${tile.lv})</button>`);
        } else {
          const nextLv = tile.lv + 1;
          const upCost = getUpgradeCost(tile, nextLv);
          const canUp = activePlayer.cash >= upCost;
          actionBtns.push(
            `<button type="button" class="tm-btn tm-btn-primary" data-tm-act="upgrade" ${!canUp || lockedByTrade ? 'disabled' : ''}>升級 Lv.${nextLv} · ${fmtNum(upCost)}萬</button>`,
          );
        }
      }

      // Temple action (all 8 temple stations including 台北車站!)
      if (tile.temple) {
        const canPray = !state.templeUsed && activePlayer.cash >= TM_TEMPLE_FEE;
        actionBtns.push(
          `<button type="button" class="tm-btn tm-btn-amber" data-tm-act="draw-temple" ${!canPray || lockedByTrade ? 'disabled' : ''}>⛩️ ${state.templeUsed ? '已求籤' : `求籤 · ${TM_TEMPLE_FEE}萬`}</button>`,
        );
      }

      // End turn / extra roll
      const endFull = actionBtns.length === 0 || actionBtns.length === 2;
      const endLabel = state.extraRollThisTurn ? '🎲 額外擲骰（繼續回合）' : '結束回合（換下一位）';
      actionBtns.push(
        `<button type="button" class="tm-btn ${actionBtns.length === 0 ? 'tm-btn-primary' : 'tm-btn-ghost'} ${endFull ? 'tm-btn-full' : ''}" data-tm-act="end-turn" ${lockedByTrade ? 'disabled' : ''}>${endLabel}</button>`,
      );
    }

    const diceNote = state.lastTurnSummary?.dice
      ? `擲出 ${state.lastTurnSummary.dice} 點`
      : '轉運抵達';

    const evMiniCgHtml = !isGachaDrawing && ev?.cgKind
      ? `<div class="tm-event-mini-cg bg-${esc(getCgSceneMeta(ev.cgKind).bg)}" aria-hidden="true">${renderCgSceneSvg(ev.cgKind, ev)}</div>`
      : '';

    return `
      <div class="tm-stage-panel">
        <div class="tm-stage-header">
          <div class="tm-stage-title">
            <span class="tm-actor-dot" style="background:${activePlayer.color};">${activePlayer.side + 1}</span>
            ${esc(tile.name)} · ${esc(diceNote)}
          </div>
          ${stageRightBtns}
        </div>
        ${globalStripHtml}
        ${tradeBannerHtml}
        <div class="tm-local-event-box tone-${esc(evTone)} ${ev?.cgKind ? 'has-cg-thumb' : ''}">
          ${evMiniCgHtml}
          <div class="tm-event-content">
            <div class="tm-event-meta-row">
              <span class="tm-event-badge">${esc(evBadge)}</span>
              <span class="tm-event-ref">${esc(tile.ref || (tile.type === 'corner' ? '特殊機能格' : ''))}</span>
            </div>
            <div class="tm-event-headline">${esc(evTitle)}</div>
            <div class="tm-event-desc">${esc(evDesc)}</div>
          </div>
        </div>
        <div class="tm-action-row">
          ${actionBtns.join('')}
        </div>
      </div>
    `;
  }

  _renderSidebarHtml(state, ctx, myPlayer, isSpectator, canAct) {
    const others = state.players.filter((p) => p.side !== myPlayer.side);
    const othersHtml = others.map((p) => {
      const badges = getStatusBadges(p, p.side === state.turn);
      const topBadge = badges[0];
      return `
        <div class="tm-player-card ${p.side === state.turn ? 'is-turn' : ''} ${p.bankrupt ? 'is-bankrupt' : ''}">
          <div class="tm-p-avatar" style="background:${p.color};">${p.side + 1}</div>
          <div class="tm-p-info">
            <div class="tm-p-top">
              <span class="tm-p-name">${esc(this._nameOf(p.side))}</span>
              <span class="tm-status-tag tone-${esc(topBadge.tone)}">${esc(topBadge.text)}</span>
            </div>
            <div class="tm-p-sub tm-num">淨值 ${fmtNum(p.netWorth)}萬 · 現金 ${fmtNum(p.cash)}萬 · <span class="tm-nowrap">${p.propertyCount}房</span></div>
          </div>
        </div>
      `;
    }).join('');

    const myName = this._nameOf(myPlayer.side);
    const myProps = state.tiles.filter((t) => t.owner === myPlayer.side);
    const holdings = myPlayer.etfHoldings;
    const heldEtfs = holdings
      ? state.etfs.filter((e) => (holdings[e.code] || 0) > 0)
      : [];
    const myBadges = getStatusBadges(myPlayer, myPlayer.side === state.turn);

    const cardLabel = isSpectator
      ? `觀戰視角（目前回合：${myName} · 持股保密）`
      : (ctx.localSide === null || ctx.localSide === undefined
        ? `目前回合資產（${myName} · 同機視角）`
        : `我的資產明細（${myName} · 僅自己可見）`);

    const unrealizedMap = myPlayer.etfUnrealizedPnl || {};
    const costBasisMap = myPlayer.etfCostBasis || {};
    const realizedTotal = myPlayer.totalRealizedPnl ?? null;
    const unrealizedTotal = myPlayer.totalUnrealizedPnl ?? null;

    const holdingsHtml = holdings === null
      ? '<div class="tm-muted-note">持股明細保密中（對局結束後公開）</div>'
      : `
        ${heldEtfs.length > 0
          ? heldEtfs.map((e) => {
            const shares = holdings[e.code] || 0;
            const unPnl = unrealizedMap[e.code] || 0;
            const basis = costBasisMap[e.code] || 0;
            const unPct = basis > 0 ? (unPnl / basis) * 100 : 0;
            return `
              <div class="tm-mini-row tm-num">
                <span>${esc(e.code)} · ${shares} 張</span>
                <span class="${pnlToneClass(unPnl)} tm-fw600">未實現 ${fmtPnl(unPnl)} (${fmtPct(unPct)})</span>
              </div>
            `;
          }).join('')
          : '<div class="tm-muted-note">目前空手（可隨時點擊展開買賣）</div>'}
        ${realizedTotal !== null && (realizedTotal !== 0 || myPlayer.lastStockSale)
          ? `<div class="tm-mini-row tm-num tm-realized-summary">
              <span>已實現損益</span>
              <span class="${pnlToneClass(realizedTotal)} tm-fw600">${fmtPnl(realizedTotal)}</span>
            </div>`
          : ''}
      `;

    const propsHtml = myProps.length > 0
      ? myProps.map((t) => `
        <div class="tm-mini-row tm-num">
          <span>${esc(t.name)} · ${TM_ZONES[t.zone]?.icon || '🏠'} Lv.${t.lv}</span>
          <span class="${t.mortgaged ? 'tm-warn-txt' : 'tm-muted-txt'}">${t.mortgaged ? '已抵押' : `${fmtNum(t.livePrice)}萬`}</span>
        </div>
      `).join('')
      : '<div class="tm-muted-note">尚無持有房產</div>';

    return `
      <div class="tm-sidebar-block">
        <div class="tm-section-label">對手總覽（持股明細保密）</div>
        <div class="tm-others-list">${othersHtml}</div>
      </div>

      <div class="tm-sidebar-block">
        <div class="tm-section-label is-accent">${esc(cardLabel)}</div>
        <div class="tm-my-card">
          <div class="tm-my-metrics">
            <div>
              <div class="tm-metric-lbl">可用現金</div>
              <div class="tm-metric-val tm-num ${myPlayer.cash < 0 ? 'tm-danger-txt' : ''}">${fmtNum(myPlayer.cash)}萬</div>
            </div>
            <div class="tm-metric-right">
              <div class="tm-metric-lbl">總淨值（負債 ${fmtNum(myPlayer.debt)}萬）</div>
              <div class="tm-metric-val tm-num">${fmtNum(myPlayer.netWorth)}萬</div>
            </div>
          </div>
          <div class="tm-badge-strip">
            ${myBadges.map((b) => `<span class="tm-status-tag tone-${esc(b.tone)}">${esc(b.text)}</span>`).join('')}
          </div>
          <div class="tm-divider"></div>
          <div class="tm-mini-list">
            <div class="tm-mini-head">
              <span>台股持股${myPlayer.stockValue !== null ? `（市值 ${fmtNum(myPlayer.stockValue)}萬）` : ''}</span>
              ${unrealizedTotal !== null && heldEtfs.length > 0 ? `<span class="tm-num ${pnlToneClass(unrealizedTotal)}">未實現 ${fmtPnl(unrealizedTotal)}</span>` : ''}
            </div>
            ${holdingsHtml}
          </div>
          <div class="tm-divider"></div>
          <div class="tm-mini-list tm-props-scroll">
            <div class="tm-mini-head">持有房產（${myProps.length} 處）</div>
            ${propsHtml}
          </div>
          <div class="tm-action-row tm-card-actions">
            <button type="button" class="tm-btn tm-btn-primary" data-tm-open="stock" ${isSpectator ? 'disabled' : ''}>展開買賣股票</button>
            <button type="button" class="tm-btn tm-btn-ghost" data-tm-open="mortgage" ${isSpectator ? 'disabled' : ''}>抵押 / 急售</button>
            <button type="button" class="tm-btn tm-btn-ghost tm-btn-full" data-tm-open="trade" ${!canAct || state.tradeUsedThisTurn || Boolean(state.pendingTrade) ? 'disabled' : ''}>${state.tradeUsedThisTurn ? '本回合已發起交易' : '向其他玩家發起交易'}</button>
          </div>
        </div>
      </div>
    `;
  }

  _renderCandlestickChartHtml(state, myPlayer) {
    const isTaiex = this.selectedChartCode === 'TAIEX';
    const selectedEtf = isTaiex ? null : (state.etfs.find((e) => e.code === this.selectedChartCode) || state.etfs[0]);
    const candles = isTaiex
      ? (state.taiexHistory || [])
      : (selectedEtf?.history || []);
    const livePrice = isTaiex ? state.taiex : (selectedEtf?.price || 200);
    const livePct = isTaiex ? state.taiexPct : (selectedEtf?.pct || 0);
    const symbolLabel = isTaiex ? '加權指數 TAIEX' : `${selectedEtf.code} (${selectedEtf.multLabel})`;
    const avgCost = (!isTaiex && myPlayer.etfHoldings?.[selectedEtf.code] > 0)
      ? (myPlayer.etfAvgCost?.[selectedEtf.code] || 0)
      : 0;

    const tabs = [
      { code: 'TAIEX', label: '加權指數', pct: state.taiexPct },
      ...state.etfs.map((e) => ({ code: e.code, label: e.code, pct: e.pct })),
    ];

    const safeCandles = candles.length > 0
      ? candles
      : [{ round: 1, label: 'R1', open: livePrice, high: livePrice, low: livePrice, close: livePrice, pct: livePct }];

    const activeIdx = (this.selectedCandleIdx !== null && this.selectedCandleIdx >= 0 && this.selectedCandleIdx < safeCandles.length)
      ? this.selectedCandleIdx
      : safeCandles.length - 1;
    const focusCandle = safeCandles[activeIdx];

    // Compute Y scale including avgCost if held
    let minY = Infinity;
    let maxY = -Infinity;
    for (const c of safeCandles) {
      if (c.low < minY) minY = c.low;
      if (c.high > maxY) maxY = c.high;
    }
    if (avgCost > 0) {
      minY = Math.min(minY, avgCost);
      maxY = Math.max(maxY, avgCost);
    }
    const rawSpan = Math.max(maxY - minY, isTaiex ? 400 : 12);
    const pad = rawSpan * 0.14;
    const loVal = Math.max(0, minY - pad);
    const hiVal = maxY + pad;
    const span = Math.max(1, hiVal - loVal);

    const W = 460;
    const H = 166;
    const plotL = 10;
    const plotR = 398;
    const plotT = 12;
    const plotB = 140;
    const plotW = plotR - plotL;
    const plotH = plotB - plotT;

    const yOf = (val) => plotT + ((hiVal - val) / span) * plotH;
    const count = safeCandles.length;
    const slotW = plotW / Math.max(count, 8);
    const barW = Math.max(5, Math.min(18, slotW * 0.6));
    const startX = plotL + (plotW - count * slotW);

    // 4 horizontal grid ticks
    const gridTicks = [0, 0.333, 0.666, 1].map((t) => {
      const val = hiVal - span * t;
      const y = plotT + plotH * t;
      return { val: Math.round(val), y: y.toFixed(1) };
    });

    // MA5 polyline
    const ma5Points = safeCandles.map((_, idx) => {
      const from = Math.max(0, idx - 4);
      let sum = 0;
      for (let j = from; j <= idx; j += 1) sum += safeCandles[j].close;
      const ma = sum / (idx - from + 1);
      const cx = startX + idx * slotW + slotW / 2;
      return `${cx.toFixed(1)},${yOf(ma).toFixed(1)}`;
    }).join(' ');

    // Candles SVG
    const candlesSvg = safeCandles.map((c, idx) => {
      const cx = startX + idx * slotW + slotW / 2;
      const isUp = c.close >= c.open;
      const color = isUp ? '#ff453a' : '#22c55e';
      const yHigh = yOf(c.high);
      const yLow = yOf(c.low);
      const yOpen = yOf(c.open);
      const yClose = yOf(c.close);
      const bodyTop = Math.min(yOpen, yClose);
      const bodyH = Math.max(2.5, Math.abs(yClose - yOpen));
      const isSelected = idx === activeIdx;
      const showLabel = idx === 0 || idx === count - 1 || idx % Math.max(1, Math.ceil(count / 6)) === 0;
      return `
        <g class="tm-candle-hit ${isSelected ? 'is-selected' : ''}" data-tm-candle-idx="${idx}">
          <rect x="${(cx - slotW / 2).toFixed(1)}" y="${plotT}" width="${slotW.toFixed(1)}" height="${plotH}" fill="${isSelected ? 'rgba(148,163,184,0.12)' : 'transparent'}"/>
          <line x1="${cx.toFixed(1)}" y1="${yHigh.toFixed(1)}" x2="${cx.toFixed(1)}" y2="${yLow.toFixed(1)}" stroke="${color}" stroke-width="1.4"/>
          <rect x="${(cx - barW / 2).toFixed(1)}" y="${bodyTop.toFixed(1)}" width="${barW.toFixed(1)}" height="${bodyH.toFixed(1)}" rx="1.2" fill="${color}" stroke="${isSelected ? '#ffffff' : color}" stroke-width="${isSelected ? '1.1' : '0.6'}"/>
          ${showLabel ? `<text x="${cx.toFixed(1)}" y="156" text-anchor="middle" font-size="9" fill="var(--tm-text-muted)">${esc(c.label || `R${c.round}`)}</text>` : ''}
        </g>
      `;
    }).join('');

    const liveY = yOf(livePrice);
    const liveColor = livePct >= 0 ? '#ff453a' : '#22c55e';
    const avgCostY = avgCost > 0 ? yOf(avgCost) : null;

    return `
      <div class="tm-kline-card">
        <div class="tm-kline-tabs" role="tablist" aria-label="切換台股 K 線標的">
          ${tabs.map((tab) => {
            const active = tab.code === this.selectedChartCode;
            const up = tab.pct >= 0;
            return `
              <button type="button" role="tab" aria-selected="${active ? 'true' : 'false'}" class="tm-kline-tab ${active ? 'active' : ''}" data-tm-chart="${esc(tab.code)}">
                <span>${esc(tab.label)}</span>
                <span class="tm-num ${up ? 'tm-up' : 'tm-down'}">${fmtPct(tab.pct)}</span>
              </button>
            `;
          }).join('')}
        </div>

        <div class="tm-kline-ohlc tm-num">
          <div class="tm-kline-ohlc-left">
            <strong>${esc(symbolLabel)}</strong>
            <span class="tm-kline-badge">${esc(focusCandle.label || `R${focusCandle.round}`)}</span>
            <span>開 ${fmtNum(focusCandle.open)}</span>
            <span class="tm-up">高 ${fmtNum(focusCandle.high)}</span>
            <span class="tm-down">低 ${fmtNum(focusCandle.low)}</span>
            <span class="${focusCandle.close >= focusCandle.open ? 'tm-up' : 'tm-down'}">收 ${fmtNum(focusCandle.close)}</span>
          </div>
          <div class="tm-kline-legend">
            <span class="tm-up">■紅漲</span>
            <span class="tm-down">■綠跌</span>
            <span class="tm-ma5-lbl">─MA5</span>
            ${avgCost > 0 ? `<span class="tm-cost-lbl">┄均價 ${fmtNum(avgCost)}</span>` : ''}
          </div>
        </div>

        <svg class="tm-kline-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(symbolLabel)} 蠟燭線走勢圖">
          ${gridTicks.map((g) => `
            <line x1="${plotL}" y1="${g.y}" x2="${plotR}" y2="${g.y}" stroke="var(--tm-border)" stroke-width="0.8" stroke-dasharray="3 3"/>
            <text x="${plotR + 5}" y="${Number(g.y) + 3}" font-size="9" fill="var(--tm-text-muted)" class="tm-num">${fmtNum(g.val)}</text>
          `).join('')}
          ${avgCostY !== null ? `
            <line x1="${plotL}" y1="${avgCostY.toFixed(1)}" x2="${plotR}" y2="${avgCostY.toFixed(1)}" stroke="#38bdf8" stroke-width="1.2" stroke-dasharray="4 3"/>
          ` : ''}
          <line x1="${plotL}" y1="${liveY.toFixed(1)}" x2="${plotR}" y2="${liveY.toFixed(1)}" stroke="${liveColor}" stroke-opacity="0.45" stroke-width="1" stroke-dasharray="2 2"/>
          <polyline points="${ma5Points}" fill="none" stroke="#f59e0b" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" opacity="0.88"/>
          ${candlesSvg}
          <g transform="translate(${plotR + 2}, ${Math.max(8, Math.min(plotB - 8, liveY))})">
            <rect x="0" y="-8" width="56" height="16" rx="4" fill="${liveColor}"/>
            <text x="28" y="3.2" text-anchor="middle" font-size="9" font-weight="800" fill="#ffffff" class="tm-num">${fmtNum(livePrice)}</text>
          </g>
        </svg>
      </div>
    `;
  }

  _renderModalHtml(state, ctx, myPlayer, isSpectator, canAct) {
    if (!this.openModalId) return '';

    let title = '';
    let subtitle = '';
    let bodyHtml = '';
    let sheetClass = '';

    if (this.openModalId === 'stock') {
      sheetClass = 'is-stock-modal';
      title = '📈 台股 K 線看盤與下單';
      subtitle = `加權指數 ${fmtNum(state.taiex)} (${fmtPct(state.taiexPct)}) · 點擊標的或 K 棒查看走勢`;
      const canTradeNow = canAct && !isSpectator && !state.pendingTrade && state.winner === null;
      const holdings = myPlayer.etfHoldings || {};
      const costBasis = myPlayer.etfCostBasis || {};
      const unrealizedMap = myPlayer.etfUnrealizedPnl || {};
      const realizedMap = myPlayer.etfRealizedPnl || {};
      const avgCostMap = myPlayer.etfAvgCost || {};
      const totalUnrealized = myPlayer.totalUnrealizedPnl || 0;
      const totalRealized = myPlayer.totalRealizedPnl || 0;
      const lastSale = myPlayer.lastStockSale;

      const lastSaleBanner = lastSale
        ? `
          <div class="tm-sale-banner ${lastSale.realizedPnl >= 0 ? 'is-gain' : 'is-loss'} tm-num">
            <span>🧾 最近賣出 <strong>${esc(lastSale.code)} ×${lastSale.qty}張</strong>（賣價 ${fmtNum(lastSale.price)}萬 / 均價 ${fmtNum(lastSale.avgCost)}萬）</span>
            <strong class="${pnlToneClass(lastSale.realizedPnl)}">已實現損益 ${fmtPnl(lastSale.realizedPnl)}</strong>
          </div>
        `
        : '';

      bodyHtml = `
        ${this._renderCandlestickChartHtml(state, myPlayer)}
        <div class="tm-modal-stat-grid tm-num">
          <div class="tm-stat-cell">
            <span>可用現金</span>
            <strong>${fmtNum(myPlayer.cash)} 萬</strong>
          </div>
          <div class="tm-stat-cell">
            <span>未實現損益</span>
            <strong class="${pnlToneClass(totalUnrealized)}">${fmtPnl(totalUnrealized)}</strong>
          </div>
          <div class="tm-stat-cell">
            <span>累計已實現損益</span>
            <strong class="${pnlToneClass(totalRealized)}">${fmtPnl(totalRealized)}</strong>
          </div>
        </div>
        ${lastSaleBanner}
        ${!canTradeNow ? '<div class="tm-modal-note">僅限輪到自己的回合才能買賣下單（可隨時切換上方 K 線閱覽行情）。</div>' : ''}
        ${state.etfs.map((e) => {
          const shares = holdings[e.code] || 0;
          const basis = costBasis[e.code] || 0;
          const avgCost = avgCostMap[e.code] || 0;
          const unrealized = unrealizedMap[e.code] || 0;
          const unrealizedPct = basis > 0 ? (unrealized / basis) * 100 : 0;
          const realized = realizedMap[e.code] || 0;
          const up = e.pct >= 0;
          const isChartSelected = this.selectedChartCode === e.code;
          return `
            <div class="tm-etf-row ${isChartSelected ? 'is-chart-active' : ''}">
              <div class="tm-etf-info" data-tm-chart="${esc(e.code)}" role="button" tabindex="0" title="點擊切換 ${esc(e.code)} K線圖">
                <div class="tm-etf-title">
                  ${esc(e.code)} <span class="tm-etf-mult">(${esc(e.multLabel)})</span>
                  <span class="tm-num tm-etf-price-inline ${up ? 'tm-up' : 'tm-down'}">${fmtNum(e.price)}萬 ${fmtPct(e.pct)}</span>
                </div>
                <div class="tm-etf-desc">${esc(e.desc)}</div>
                <div class="tm-etf-pnl-strip tm-num">
                  ${shares > 0
                    ? `<span class="tm-pnl-chip">持有 ${shares}張 · 均價 ${fmtNum(avgCost)}萬</span>
                       <span class="tm-pnl-chip ${pnlToneClass(unrealized)}">未實現 ${fmtPnl(unrealized)} (${fmtPct(unrealizedPct)})</span>`
                    : '<span class="tm-pnl-chip is-muted">尚未持有</span>'}
                  ${realized !== 0
                    ? `<span class="tm-pnl-chip ${pnlToneClass(realized)}">已實現 ${fmtPnl(realized)}</span>`
                    : ''}
                </div>
              </div>
              <div class="tm-qty-ctrl">
                <button type="button" class="tm-qty-btn" data-tm-stock="${esc(e.code)}" data-tm-delta="-5" ${!canTradeNow || shares < 5 ? 'disabled' : ''}>-5</button>
                <button type="button" class="tm-qty-btn" data-tm-stock="${esc(e.code)}" data-tm-delta="-1" ${!canTradeNow || shares < 1 ? 'disabled' : ''}>-1</button>
                <button type="button" class="tm-qty-btn buy" data-tm-stock="${esc(e.code)}" data-tm-delta="1" ${!canTradeNow || myPlayer.cash < e.price ? 'disabled' : ''}>+1</button>
                <button type="button" class="tm-qty-btn buy" data-tm-stock="${esc(e.code)}" data-tm-delta="5" ${!canTradeNow || myPlayer.cash < e.price * 5 ? 'disabled' : ''}>+5</button>
              </div>
            </div>
          `;
        }).join('')}
      `;
    } else if (this.openModalId === 'mortgage') {
      title = '🏦 房產抵押與急售';
      subtitle = '抵押貸出 70%（每輪息 3%）｜急售銀行 80% 變現';
      const props = state.tiles.filter((t) => t.owner === myPlayer.side);
      const canManage = canAct && !isSpectator && !state.pendingTrade && state.winner === null;
      bodyHtml = props.length > 0
        ? props.map((t) => {
          const val = t.livePrice;
          const loan = Math.round(val * 0.7);
          const sellNet = Math.max(0, Math.round(val * 0.8) - (t.mortgaged ? t.mortgageLoan : 0));
          return `
            <div class="tm-etf-row">
              <div>
                <div class="tm-etf-title">${esc(t.name)} ${TM_ZONES[t.zone]?.icon || ''} Lv.${t.lv}</div>
                <div class="tm-num tm-etf-desc">即時市值 ${fmtNum(val)}萬 · ${t.mortgaged ? `已抵押（欠 ${fmtNum(t.mortgageLoan)}萬）` : '未抵押'}</div>
              </div>
              <div class="tm-qty-ctrl">
                ${t.mortgaged
                  ? `<button type="button" class="tm-qty-btn" data-tm-redeem="${t.id}" ${!canManage || myPlayer.cash < t.mortgageLoan ? 'disabled' : ''}>贖回 -${fmtNum(t.mortgageLoan)}萬</button>`
                  : `<button type="button" class="tm-qty-btn buy" data-tm-mortgage="${t.id}" ${!canManage ? 'disabled' : ''}>抵押 +${fmtNum(loan)}萬</button>`}
                <button type="button" class="tm-qty-btn danger" data-tm-sell="${t.id}" ${!canManage ? 'disabled' : ''}>急售 +${fmtNum(sellNet)}萬</button>
              </div>
            </div>
          `;
        }).join('')
        : '<div class="tm-modal-note">目前名下無房產。</div>';
    } else if (this.openModalId === 'log') {
      title = '📜 歷史事件與交易紀錄';
      subtitle = `共 ${state.logs.length} 筆最新實況紀錄`;
      bodyHtml = state.logs.length > 0
        ? state.logs.map((line) => `<div class="tm-log-item">${esc(this._formatBroadcastText(line))}</div>`).join('')
        : '<div class="tm-modal-note">尚無紀錄。</div>';
    } else if (this.openModalId === 'trade') {
      title = '🤝 發起玩家交易提案';
      subtitle = '每回合限提 1 次買賣車站提案，對手同意後即時過戶';
      const buyTargets = state.tiles.filter((t) => t.type !== 'corner' && t.owner !== null && t.owner !== myPlayer.side && !state.players[t.owner]?.bankrupt);
      const sellTargets = state.tiles.filter((t) => t.type !== 'corner' && t.owner === myPlayer.side);
      const opponents = state.players.filter((p) => p.side !== myPlayer.side && !p.bankrupt);

      const list = this.tradeDirection === 'buy' ? buyTargets : sellTargets;
      if (!list.some((t) => t.id === this.tradeTargetTileId)) {
        this.tradeTargetTileId = list[0]?.id ?? null;
        if (list[0]) this.tradeDraftPrice = Math.round(list[0].livePrice * 1.15);
      }
      const chosenTile = list.find((t) => t.id === this.tradeTargetTileId) || null;
      const defaultSellTo = opponents[0]?.side ?? null;

      bodyHtml = `
        <div class="tm-seg-tabs">
          <button type="button" class="${this.tradeDirection === 'buy' ? 'active' : ''}" data-tm-trade-dir="buy">收購對手車站 (${buyTargets.length})</button>
          <button type="button" class="${this.tradeDirection === 'sell' ? 'active' : ''}" data-tm-trade-dir="sell">出售己方車站 (${sellTargets.length})</button>
        </div>
        ${list.length === 0
          ? `<div class="tm-modal-note">${this.tradeDirection === 'buy' ? '目前對手名下皆無可收購的車站。' : '你目前名下無可出售的車站。'}</div>`
          : `
            <div class="tm-trade-pick-list">
              ${list.map((t) => `
                <button type="button" class="tm-trade-pick-item ${t.id === chosenTile?.id ? 'active' : ''}" data-tm-trade-tile="${t.id}">
                  <span><strong>${esc(t.name)}</strong> (Lv.${t.lv}) · ${esc(this._nameOf(t.owner))}</span>
                  <span class="tm-num">市值 ${fmtNum(t.livePrice)}萬</span>
                </button>
              `).join('')}
            </div>
            ${chosenTile ? `
              <div class="tm-trade-offer-box">
                <label class="tm-trade-label">
                  開價金額（萬）
                  <input type="number" class="tm-trade-input tm-num" id="tm-trade-price-input" min="100" max="100000" step="50" value="${this.tradeDraftPrice}" />
                </label>
                <div class="tm-preset-row">
                  ${[0.85, 1.0, 1.15, 1.3].map((r) => {
                    const p = Math.max(100, Math.round((chosenTile.livePrice * r) / 10) * 10);
                    return `<button type="button" class="tm-qty-btn" data-tm-trade-preset="${p}">${Math.round(r * 100)}% (${p}萬)</button>`;
                  }).join('')}
                </div>
                ${this.tradeDirection === 'sell' && opponents.length > 0 ? `
                  <div class="tm-trade-to-row">
                    ${opponents.map((op) => `
                      <button type="button" class="tm-btn tm-btn-primary tm-btn-sm" data-tm-submit-trade="${op.side}">
                        開價賣給 ${esc(this._nameOf(op.side))}（${fmtNum(this.tradeDraftPrice)}萬）
                      </button>
                    `).join('')}
                  </div>
                ` : `
                  <button type="button" class="tm-btn tm-btn-primary tm-btn-full" data-tm-submit-trade="${chosenTile.owner}" ${myPlayer.cash < this.tradeDraftPrice ? 'disabled' : ''}>
                    向 ${esc(this._nameOf(chosenTile.owner))} 送出收購提案（${fmtNum(this.tradeDraftPrice)}萬）
                  </button>
                `}
              </div>
            ` : ''}
          `}
        ${defaultSellTo === null && this.tradeDirection === 'sell' ? '<div class="tm-modal-note">無可交易對象。</div>' : ''}
      `;
    } else if (this.openModalId === 'inspect' && this.inspectedTileId !== null) {
      const t = state.tiles[this.inspectedTileId];
      if (t) {
        title = `${t.temple ? '⛩️ ' : ''}${t.name}`;
        if (t.type === 'corner') {
          const startBonus = state.startPassBonus ?? TM_START_PASS_BONUS;
          const cornerSub = t.corner === 'start' ? (startBonus > 0 ? `起點+${fmtNum(startBonus)}` : '起點') : t.sub;
          subtitle = `特殊機能轉角格 · ${cornerSub}`;
          bodyHtml = `<div class="tm-log-item">${t.corner === 'start' ? `經過或停留領取繞圈政府普發現金 +${fmtNum(startBonus)} 萬，同步可於龍山寺求籤！` : (t.corner === 'hosp' ? '意外住院休養處，隨時可付 150 萬自費單人病房提早出院。' : (t.corner === 'rest' ? '清水休息站：免事喘口氣，免費進行「雲端發票對獎」。' : '高鐵／國內線轉運樞紐：付 150 萬（或用免費機票）任意飛往地圖上任一車站。'))}</div>`;
        } else {
          const z = TM_ZONES[t.zone];
          const ownerText = t.owner !== null ? `${this._nameOf(t.owner)}（Lv.${t.lv} ${getBuildingName(t.zone, t.lv)}）` : '空地（尚無地主）';
          const riskMap = { flood: '🌊淹水區', quake: '🌋地震區', typhoon: '🌀強風區' };
          const riskText = t.risks.length > 0 ? t.risks.map((r) => riskMap[r] || r).join('、') : '地質平穩';
          subtitle = `${z.tier} ${z.label} · 實登參考 ${t.ref}`;
          bodyHtml = `
            <div class="tm-inspect-grid tm-num">
              <div class="tm-inspect-kv"><span>即時房價</span><strong>${fmtNum(t.livePrice)} 萬</strong></div>
              <div class="tm-inspect-kv"><span>基準地價</span><strong>${fmtNum(t.price)} 萬</strong></div>
              <div class="tm-inspect-kv"><span>目前持有</span><strong>${esc(ownerText)}</strong></div>
              <div class="tm-inspect-kv"><span>天災地形</span><strong>${esc(riskText)}</strong></div>
              ${t.temple ? `<div class="tm-inspect-kv"><span>在地宮廟</span><strong>⛩️ ${esc(t.templeName)}</strong></div>` : ''}
              ${t.surge ? `<div class="tm-inspect-kv"><span>題材漲幅</span><strong class="tm-up">+${t.surge}%</strong></div>` : ''}
            </div>
            <div class="tm-inspect-table">
              <div class="tm-mini-head" style="margin-bottom:6px;">建築升級造價與過路費收益率（${z.tier}）</div>
              ${[0, 1, 2, 3, 4].map((lv) => {
                const upCost = lv === 0 ? t.livePrice : getUpgradeCost(t, lv);
                const toll = Math.round(t.livePrice * z.tollRates[lv]);
                return `
                  <div class="tm-mini-row tm-num ${t.owner !== null && t.lv === lv ? 'is-current-lv' : ''}">
                    <span>Lv.${lv} ${esc(z.levelNames[lv])}</span>
                    <span>${lv === 0 ? '買地' : `造價 ${fmtNum(upCost)}萬`} ｜ 過路費 ${fmtNum(toll)}萬 (${Math.round(z.tollRates[lv] * 100)}%)</span>
                  </div>
                `;
              }).join('')}
            </div>
          `;
        }
      }
    } else if (this.openModalId === 'transit') {
      title = '✈️ 高鐵／國內線航點選擇';
      subtitle = myPlayer.buffs?.freeTicket > 0 ? '使用免費國內線機票（本次 0 萬）· 由北到南選擇車站' : `票價 ${TM_TRANSIT_FEE} 萬 · 由北到南選擇要直飛的車站`;
      const startBonus = state.startPassBonus ?? TM_START_PASS_BONUS;
      const groups = getOrderedTransitGroups(state.tiles);
      bodyHtml = `
        <div class="tm-transit-groups">
          ${groups.map((group) => `
            <div class="tm-transit-group">
              <div class="tm-transit-group-head">${esc(group.label)}</div>
              <div class="tm-transit-grid">
                ${group.tiles.map((t) => {
                  const ownerName = t.owner !== null ? this._nameOf(t.owner) : '空地';
                  const badge = t.type === 'corner'
                    ? (t.corner === 'start' ? (startBonus > 0 ? `起點+${fmtNum(startBonus)}` : '起點') : t.sub)
                    : `${t.livePrice}萬 · ${ownerName}`;
                  return `
                    <button type="button" class="tm-transit-item" data-tm-fly="${t.id}">
                      <span class="tm-transit-name">${t.temple ? '⛩️' : ''}${esc(t.name)}</span>
                      <span class="tm-transit-sub tm-num">${esc(badge)}</span>
                    </button>
                  `;
                }).join('')}
              </div>
            </div>
          `).join('')}
        </div>
      `;
    }

    return `
      <div class="tm-modal-backdrop open" data-tm-backdrop="1" role="dialog" aria-modal="true" aria-label="${esc(title)}">
        <div class="tm-modal-sheet ${sheetClass}">
          <div class="tm-modal-head">
            <div>
              <div class="tm-modal-title">${esc(title)}</div>
              ${subtitle ? `<div class="tm-modal-sub">${esc(subtitle)}</div>` : ''}
            </div>
            <button type="button" class="tm-close-x" data-tm-close="1" aria-label="關閉">✕</button>
          </div>
          <div class="tm-modal-body">${bodyHtml}</div>
        </div>
      </div>
    `;
  }

  _handleInput(ev) {
    if (ev.target?.id === 'tm-trade-price-input') {
      const val = Math.round(Number(ev.target.value));
      if (Number.isFinite(val) && val > 0) {
        this.tradeDraftPrice = val;
      }
    }
  }

  _handleClick(ev) {
    const target = ev.target;
    if (!target || !this.lastState || !this.lastCtx) return;

    if (target.closest?.('[data-tm-dismiss-cg]')) {
      this._dismissActiveCue(true);
      return;
    }

    if (target.dataset?.tmBackdrop === '1' || target.closest?.('[data-tm-close]')) {
      this.openModalId = null;
      this._renderNow();
      return;
    }

    const dismissBtn = target.closest?.('[data-tm-act="dismiss-toast"]');
    if (dismissBtn) {
      this._activeToast = null;
      this._renderNow();
      return;
    }

    const tabBtn = target.closest?.('[data-tm-tab]');
    if (tabBtn) {
      this.mobileTab = tabBtn.dataset.tmTab;
      this._renderNow();
      return;
    }

    const openBtn = target.closest?.('[data-tm-open]');
    if (openBtn) {
      this.openModalId = openBtn.dataset.tmOpen;
      this._renderNow();
      return;
    }

    const inspectBtn = target.closest?.('[data-tm-inspect]');
    if (inspectBtn) {
      this.inspectedTileId = Number(inspectBtn.dataset.tmInspect);
      this.openModalId = 'inspect';
      this._renderNow();
      return;
    }

    const chartBtn = target.closest?.('[data-tm-chart]');
    if (chartBtn) {
      this.selectedChartCode = chartBtn.dataset.tmChart;
      this.selectedCandleIdx = null;
      this._renderNow();
      return;
    }

    const candleHit = target.closest?.('[data-tm-candle-idx]');
    if (candleHit) {
      this.selectedCandleIdx = Number(candleHit.dataset.tmCandleIdx);
      this._renderNow();
      return;
    }

    const stockBtn = target.closest?.('[data-tm-stock]');
    if (stockBtn) {
      this.selectedChartCode = stockBtn.dataset.tmStock;
      this.selectedCandleIdx = null;
      this.lastCtx.dispatch?.({
        type: 'tradeStock',
        code: stockBtn.dataset.tmStock,
        delta: Number(stockBtn.dataset.tmDelta),
      });
      return;
    }

    const mortBtn = target.closest?.('[data-tm-mortgage]');
    if (mortBtn) {
      this.lastCtx.dispatch?.({ type: 'mortgage', tileId: Number(mortBtn.dataset.tmMortgage) });
      return;
    }

    const redeemBtn = target.closest?.('[data-tm-redeem]');
    if (redeemBtn) {
      this.lastCtx.dispatch?.({ type: 'redeem', tileId: Number(redeemBtn.dataset.tmRedeem) });
      return;
    }

    const sellBtn = target.closest?.('[data-tm-sell]');
    if (sellBtn) {
      this.lastCtx.dispatch?.({ type: 'quickSell', tileId: Number(sellBtn.dataset.tmSell) });
      return;
    }

    const flyBtn = target.closest?.('[data-tm-fly]');
    if (flyBtn) {
      this.openModalId = null;
      this.lastCtx.dispatch?.({ type: 'transitFly', targetTileId: Number(flyBtn.dataset.tmFly) });
      return;
    }

    const tradeDirBtn = target.closest?.('[data-tm-trade-dir]');
    if (tradeDirBtn) {
      this.tradeDirection = tradeDirBtn.dataset.tmTradeDir;
      this.tradeTargetTileId = null;
      this._renderNow();
      return;
    }

    const tradeTileBtn = target.closest?.('[data-tm-trade-tile]');
    if (tradeTileBtn) {
      this.tradeTargetTileId = Number(tradeTileBtn.dataset.tmTradeTile);
      const t = this.lastState.tiles[this.tradeTargetTileId];
      if (t) this.tradeDraftPrice = Math.round(t.livePrice * 1.15);
      this._renderNow();
      return;
    }

    const presetBtn = target.closest?.('[data-tm-trade-preset]');
    if (presetBtn) {
      this.tradeDraftPrice = Number(presetBtn.dataset.tmTradePreset);
      this._renderNow();
      return;
    }

    const submitTradeBtn = target.closest?.('[data-tm-submit-trade]');
    if (submitTradeBtn && this.tradeTargetTileId !== null) {
      const toSide = Number(submitTradeBtn.dataset.tmSubmitTrade);
      const inputEl = this.mount.querySelector('#tm-trade-price-input');
      const price = Math.round(Number(inputEl?.value || this.tradeDraftPrice));
      const res = this.lastCtx.dispatch?.({
        type: 'proposeTrade',
        toSide,
        tileId: this.tradeTargetTileId,
        direction: this.tradeDirection,
        price,
      });
      if (res?.ok) {
        this.openModalId = null;
        this._renderNow();
      }
      return;
    }

    const actBtn = target.closest?.('[data-tm-act]');
    if (!actBtn) return;
    const act = actBtn.dataset.tmAct;

    if (act === 'roll') {
      if (this.isRollingAnim || this._walkAnim) return;
      unlockAudioContext();
      if (this.lastCtx.motionMode === 'reduced' || typeof window === 'undefined') {
        this.lastCtx.dispatch?.({ type: 'roll' });
        return;
      }
      this.isRollingAnim = true;
      this._syncAnimationBusy();
      let tick = 0;
      const faces = [1, 4, 2, 6, 3, 5];
      this._diceFaceVal = faces[0];
      playTactileTone('dice', 0);
      this._renderNow();
      if (this._rollCycleTimer) clearInterval(this._rollCycleTimer);
      this._rollCycleTimer = setInterval(() => {
        tick += 1;
        this._diceFaceVal = faces[(tick + Math.floor(Math.random() * 5)) % faces.length];
        playTactileTone('dice', tick);
        const cubeEl = this.mount?.querySelector?.('.tm-dice-cube');
        if (cubeEl) cubeEl.innerHTML = renderDiceSvg(this._diceFaceVal, 46);
      }, 54);
      this._rollTimer = setTimeout(() => {
        if (this._rollCycleTimer) {
          clearInterval(this._rollCycleTimer);
          this._rollCycleTimer = null;
        }
        this.isRollingAnim = false;
        this.lastCtx.dispatch?.({ type: 'roll' });
        this._syncAnimationBusy();
      }, 270);
    } else if (act === 'buy') {
      this.lastCtx.dispatch?.({ type: 'buy' });
    } else if (act === 'upgrade') {
      this.lastCtx.dispatch?.({ type: 'upgrade' });
    } else if (act === 'pay-toll') {
      this.lastCtx.dispatch?.({ type: 'payToll' });
    } else if (act === 'draw-temple') {
      this.lastCtx.dispatch?.({ type: 'drawTemple' });
    } else if (act === 'rest-lottery') {
      this.lastCtx.dispatch?.({ type: 'restLottery' });
    } else if (act === 'hospital-discharge') {
      this.lastCtx.dispatch?.({ type: 'hospitalDischarge' });
    } else if (act === 'hospital-skip') {
      this.lastCtx.dispatch?.({ type: 'hospitalSkip' });
    } else if (act === 'skip-turn') {
      this.lastCtx.dispatch?.({ type: 'skipTurn' });
    } else if (act === 'declare-bankrupt') {
      this.lastCtx.dispatch?.({ type: 'declareBankrupt' });
    } else if (act === 'end-turn') {
      this.lastCtx.dispatch?.({ type: 'endTurn' });
    } else if (act === 'trade-accept') {
      this.lastCtx.dispatch?.({ type: 'respondTrade', accept: true });
    } else if (act === 'trade-reject') {
      this.lastCtx.dispatch?.({ type: 'respondTrade', accept: false });
    } else if (act === 'trade-cancel') {
      this.lastCtx.dispatch?.({ type: 'cancelTrade' });
    }
  }

  destroy() {
    if (this._surgeTimer) clearInterval(this._surgeTimer);
    if (this._toastTimer) clearTimeout(this._toastTimer);
    if (this._rollTimer) clearTimeout(this._rollTimer);
    if (this._rollCycleTimer) clearInterval(this._rollCycleTimer);
    if (this._walkTimer) clearTimeout(this._walkTimer);
    if (this._cueTimer) clearTimeout(this._cueTimer);
    if (this._cueRevealTimer) clearTimeout(this._cueRevealTimer);
    this._reportedAnimBusy = false;
    if (this.mount && typeof this.mount.removeEventListener === 'function') {
      this.mount.removeEventListener('click', this._onClick);
      this.mount.removeEventListener('input', this._onInput);
    }
    if (typeof document !== 'undefined') {
      document.removeEventListener('keydown', this._onKeyDown);
    }
  }
}
