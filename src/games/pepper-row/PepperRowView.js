import { MAX_HP, getCardSpice, getRowSpice } from './PepperRowModel.js';
import { renderPlayerHudStrip } from '../../ui/PlayerHud.js';
import { CardFlightManager } from '../shared/cardMotion.js';

function spiceTier(spice) {
  if (spice >= 7) return 'tier-7';
  if (spice >= 5) return 'tier-5';
  if (spice >= 3) return 'tier-3';
  if (spice >= 2) return 'tier-2';
  return 'tier-1';
}

function renderChiliDots(spice) {
  const dots = [];
  for (let i = 0; i < spice; i += 1) {
    dots.push(`<svg class="pr-chili-ico" viewBox="0 0 14 14" aria-hidden="true"><path d="M9.5 2.5 C10.5 1.5 11.8 2 11.2 3.2 C10.6 4.4 10 5.5 8.6 8 C7 10.8 4.4 12.2 2.4 11.5 C1.6 11.2 1.8 10.2 2.6 9.8 C4.3 9 5.5 7.4 6.7 5.2 C7.4 3.9 8.4 3.2 9.5 2.5 Z" fill="currentColor"/><path d="M9.2 2.4 C9.6 1.2 10.8 0.8 11.8 1.2" fill="none" stroke="#16a34a" stroke-width="1.3" stroke-linecap="round"/></svg>`);
  }
  return dots.join('');
}

function renderPepperCard(num, { interactive = false, selected = false, small = false, mini = false, extraClass = '' } = {}) {
  const spice = getCardSpice(num);
  const tier = spiceTier(spice);
  const tag = interactive ? 'button' : 'div';
  const cls = ['pr-card', tier, small ? 'small' : '', mini ? 'mini' : '', selected ? 'selected' : '', extraClass].filter(Boolean).join(' ');
  const attrs = interactive ? `type="button" data-card="${num}"` : '';
  return `
    <${tag} class="${cls}" ${attrs} title="編號 ${num}（${spice} 辣度）">
      <div class="pr-card-top">
        <span>${num}</span>
        <span class="pr-spice-num">${spice}🌶</span>
      </div>
      <div class="pr-card-num">${num}</div>
      <div class="pr-chili-row">${renderChiliDots(spice)}</div>
    </${tag}>
  `;
}

export class PepperRowView {
  constructor(mount, hooks = {}) {
    this.mount = mount;
    this.hooks = hooks;
    this.lastState = null;
    this.lastCtx = null;
    this.localRevealedKey = null;

    // Step-by-step intermediate playback state
    this.lastPlayedSeq = 0;
    this._playFrames = [];
    this._playIndex = -1;
    this._playTimer = null;
    this._flights = new CardFlightManager();

    this.mount.innerHTML = `<div class="pr-table" id="pr-table"></div>`;
    this.tableEl = this.mount.querySelector('#pr-table');
    this.tableEl.addEventListener('click', (ev) => this._onClick(ev));
  }

  _clearPlayback({ notify = true } = {}) {
    if (this._playTimer) {
      clearTimeout(this._playTimer);
      this._playTimer = null;
    }
    this._flights.cancel({ notify: false });
    const wasPlaying = this._playIndex >= 0;
    this._playFrames = [];
    this._playIndex = -1;
    if (notify && wasPlaying) {
      this.lastCtx?.onAnimationStateChange?.(false);
    }
  }

  _buildPlaybackFrames(state) {
    const steps = state.resolutionSteps || [];
    if (!steps.length) return [];
    const frames = [];
    const resolvedMap = new Map(); // card -> { rowIndex, busted }

    // Beat 0: Flip & display ALL revealed cards sorted ascending with player names BEFORE placing any!
    if (state.lastRevealed?.length && steps[0]?.stepType !== 'take_row') {
      frames.push({
        kind: 'reveal',
        rows: steps[0].rowsBefore,
        scores: steps[0].scoresBefore,
        activeSide: null,
        activeCard: null,
        highlightRow: -1,
        bustRow: -1,
        bustCard: null,
        deltaSide: null,
        deltaPenalty: 0,
        placedCard: null,
        remainingQueue: state.lastRevealed,
        resolvedSnapshot: new Map(resolvedMap),
        durationFull: 1350,
        durationReduced: 700,
      });
    }

    for (const st of steps) {
      if (st.stepType === 'place') {
        resolvedMap.set(st.card, { rowIndex: st.rowIndex, busted: false });
        frames.push({
          kind: 'place',
          rows: st.rowsAfter,
          scores: st.scoresAfter,
          activeSide: st.side,
          activeCard: st.card,
          highlightRow: st.rowIndex,
          bustRow: -1,
          bustCard: null,
          deltaSide: null,
          deltaPenalty: 0,
          placedCard: st.card,
          remainingQueue: st.queueAfter,
          resolvedSnapshot: new Map(resolvedMap),
          durationFull: 920,
          durationReduced: 520,
        });
      } else if (st.stepType === 'bust') {
        frames.push({
          kind: 'bust-hit',
          rows: st.rowsBefore,
          scores: st.scoresBefore,
          activeSide: st.side,
          activeCard: st.card,
          highlightRow: st.rowIndex,
          bustRow: st.rowIndex,
          bustCard: st.card,
          deltaSide: st.side,
          deltaPenalty: st.penalty,
          placedCard: null,
          remainingQueue: st.queueAfter,
          resolvedSnapshot: new Map(resolvedMap),
          durationFull: 1120,
          durationReduced: 680,
        });
        resolvedMap.set(st.card, { rowIndex: st.rowIndex, busted: true, penalty: st.penalty });
        frames.push({
          kind: 'bust-clear',
          rows: st.rowsAfter,
          scores: st.scoresAfter,
          activeSide: st.side,
          activeCard: st.card,
          highlightRow: st.rowIndex,
          bustRow: -1,
          bustCard: null,
          deltaSide: st.side,
          deltaPenalty: st.penalty,
          placedCard: st.card,
          remainingQueue: st.queueAfter,
          resolvedSnapshot: new Map(resolvedMap),
          durationFull: 820,
          durationReduced: 480,
        });
      } else if (st.stepType === 'take_row') {
        frames.push({
          kind: 'take-hit',
          rows: st.rowsBefore,
          scores: st.scoresBefore,
          activeSide: st.side,
          activeCard: st.card,
          highlightRow: st.rowIndex,
          bustRow: st.rowIndex,
          bustCard: st.card,
          deltaSide: st.side,
          deltaPenalty: st.penalty,
          placedCard: null,
          remainingQueue: st.queueAfter,
          resolvedSnapshot: new Map(resolvedMap),
          durationFull: 920,
          durationReduced: 540,
        });
        resolvedMap.set(st.card, { rowIndex: st.rowIndex, busted: true, penalty: st.penalty });
        frames.push({
          kind: 'take-clear',
          rows: st.rowsAfter,
          scores: st.scoresAfter,
          activeSide: st.side,
          activeCard: st.card,
          highlightRow: st.rowIndex,
          bustRow: -1,
          bustCard: null,
          deltaSide: st.side,
          deltaPenalty: st.penalty,
          placedCard: st.card,
          remainingQueue: st.queueAfter,
          resolvedSnapshot: new Map(resolvedMap),
          durationFull: 740,
          durationReduced: 440,
        });
      } else if (st.stepType === 'choose_row') {
        frames.push({
          kind: 'choose_row_pause',
          rows: st.rowsBefore,
          scores: st.scoresBefore,
          activeSide: st.side,
          activeCard: st.card,
          highlightRow: -1,
          bustRow: -1,
          bustCard: null,
          deltaSide: null,
          deltaPenalty: 0,
          placedCard: null,
          remainingQueue: st.queueAfter,
          resolvedSnapshot: new Map(resolvedMap),
          durationFull: 750,
          durationReduced: 450,
        });
      }
    }
    return frames;
  }

  _startPlayback(frames) {
    this._clearPlayback({ notify: false });
    if (!frames.length) return;
    this._playFrames = frames;
    this._playIndex = 0;
    this.lastCtx?.onAnimationStateChange?.(true);
    this._scheduleNextFrame();
  }

  _playFrameFlight(frame, nameOf) {
    if (!frame || frame.activeSide === null || frame.activeSide === undefined) return;
    const ctx = this.lastCtx || {};
    const flights = [];
    if ((frame.kind === 'place' || frame.kind === 'bust-hit') && frame.activeCard !== null) {
      const targetRow = frame.kind === 'bust-hit' ? frame.bustRow : frame.highlightRow;
      if (targetRow >= 0) {
        flights.push({
          from: [`player-${frame.activeSide}`],
          to: [`row-${targetRow}`],
          cardHtml: renderPepperCard(frame.activeCard, { small: true }),
          durationMs: 420,
          label: `${nameOf(frame.activeSide)} ➜ 第 ${targetRow + 1} 列`,
        });
      }
    } else if ((frame.kind === 'bust-clear' || frame.kind === 'take-row') && frame.highlightRow >= 0 && frame.activeCard !== null) {
      flights.push({
        from: [`row-${frame.highlightRow}`],
        to: [`player-${frame.activeSide}`],
        cardHtml: renderPepperCard(frame.activeCard, { small: true }),
        durationMs: 420,
        label: `第 ${frame.highlightRow + 1} 列吃辣 ➜ ${nameOf(frame.activeSide)}`,
      });
    }
    if (flights.length > 0) {
      this._flights.play(this.tableEl, flights, {
        reduced: ctx.motionMode === 'reduced',
      });
    }
  }

  _scheduleNextFrame() {
    if (this._playIndex < 0 || this._playIndex >= this._playFrames.length) {
      this._clearPlayback();
      this._renderNow();
      return;
    }
    const frame = this._playFrames[this._playIndex];
    const reduced = this.lastCtx?.motionMode === 'reduced';
    const ms = reduced ? frame.durationReduced : frame.durationFull;
    this._playTimer = setTimeout(() => {
      this._playIndex += 1;
      if (this._playIndex >= this._playFrames.length) {
        this._clearPlayback();
        this._renderNow();
      } else {
        this._renderNow();
        this._scheduleNextFrame();
      }
    }, ms);
  }

  _onClick(ev) {
    if (!this.lastState || !this.lastCtx) return;
    const state = this.lastState;
    const { localSide, dispatch } = this.lastCtx;

    if (ev.target.closest('button[data-action="skip-playback"]')) {
      this._clearPlayback();
      this._renderNow();
      return;
    }

    if (this._playIndex >= 0) return;

    const revealBtn = ev.target.closest('button[data-action="reveal-hand"]');
    if (revealBtn) {
      this.localRevealedKey = `${state.handNumber}-${state.round}-${state.turn}`;
      this._renderNow();
      return;
    }

    if (state.winner !== null) return;

    const rowBtn = ev.target.closest('button[data-row-idx]');
    if (rowBtn && state.phase === 'choose_row') {
      if (localSide !== null && localSide !== state.turn) return;
      dispatch({ type: 'chooseRow', rowIndex: Number(rowBtn.dataset.rowIdx) });
      return;
    }

    const cardBtn = ev.target.closest('button[data-card]');
    if (cardBtn && state.phase === 'pick') {
      const actingSide = localSide !== null ? localSide : state.turn;
      if (actingSide < 0 || state.pickedReady[actingSide]) return;
      this.localRevealedKey = null;
      dispatch({ type: 'pickCard', side: actingSide, card: Number(cardBtn.dataset.card) });
    }
  }

  render(state, ctx) {
    const prevSeq = this.lastPlayedSeq;
    const isFreshReset = state.resolveSeq === 0 && prevSeq > 0;
    if (isFreshReset) {
      this._clearPlayback();
      this.lastPlayedSeq = 0;
      this.localRevealedKey = null;
    }

    this.lastState = state;
    this.lastCtx = ctx;

    if (ctx.roomPhase !== 'lobby' && state.resolveSeq > this.lastPlayedSeq && state.resolutionSteps?.length) {
      this.lastPlayedSeq = state.resolveSeq;
      const frames = this._buildPlaybackFrames(state);
      if (frames.length) {
        this._startPlayback(frames);
      }
    }

    this._renderNow();
  }

  _formatBannerText(state, frame, nameOf) {
    if (frame) {
      const actor = frame.activeSide !== null ? nameOf(frame.activeSide) : '';
      if (frame.kind === 'reveal') {
        return '🃏 全員亮牌！上方已列出每位玩家出的牌，即將由小到大依序排入四列…';
      }
      if (frame.kind === 'place') {
        return `➡️ ${actor} 的【${frame.activeCard}】排入第 ${frame.highlightRow + 1} 列`;
      }
      if (frame.kind === 'bust-hit') {
        return `💥 爆辣警報！${actor} 的【${frame.activeCard}】踩中第 ${frame.bustRow + 1} 列第 6 張！吃辣扣 -${frame.deltaPenalty} HP！`;
      }
      if (frame.kind === 'bust-clear') {
        return `🌶️ ${actor} 吃下整列辣椒（-${frame.deltaPenalty} HP），以【${frame.activeCard}】重開第 ${frame.highlightRow + 1} 列`;
      }
      if (frame.kind === 'take-hit') {
        return `🌶️ ${actor} 吃下第 ${frame.bustRow + 1} 列辣椒（-${frame.deltaPenalty} HP）！`;
      }
      if (frame.kind === 'take-clear') {
        return `➡️ 第 ${frame.highlightRow + 1} 列已由 ${actor} 的【${frame.activeCard}】重開`;
      }
      if (frame.kind === 'choose_row_pause') {
        return `⚠️ ${actor} 的【${frame.activeCard}】小於所有列尾，請點擊下方任一列收下！`;
      }
    }
    return String(state.lastEvent || '').replace(/玩家\s*(\d+)/g, (_, num) => nameOf(Number(num) - 1));
  }

  _renderStagingDock(state, frame, isPlayingAnim, players, nameOf) {
    const revealedList = state.lastRevealed || [];
    const showRevealedQueue = isPlayingAnim || state.phase === 'choose_row' || (revealedList.length > 0 && state.pickedReady.every((r) => !r));

    if (showRevealedQueue && revealedList.length > 0) {
      // Build lookup from final resolutionSteps when playback has ended
      const finalResolved = new Map();
      for (const st of (state.resolutionSteps || [])) {
        if (st.rowIndex >= 0) {
          finalResolved.set(st.card, {
            rowIndex: st.rowIndex,
            busted: st.stepType === 'bust' || st.stepType === 'take_row',
            penalty: st.penalty || 0,
          });
        }
      }

      const headerTitle = isPlayingAnim
        ? (frame.kind === 'reveal' ? '🃏 本回合亮牌佇列（由小到大準備放入）' : '🎬 依序放入佇列（由小到大）')
        : (state.phase === 'choose_row'
          ? `⚠️ 等待 ${nameOf(state.turn)} 選擇收下一列（剩餘佇列由小到大）`
          : '📋 上回合出牌佇列回顧（由小到大）');

      const itemsHtml = revealedList.map((item, idx) => {
        const p = players[item.side] || { nickname: nameOf(item.side), avatar: '👤' };
        const isNow = isPlayingAnim
          ? (frame.activeSide === item.side && frame.activeCard === item.card)
          : (state.phase === 'choose_row' && state.activeResolve?.card === item.card);
        const isPending = isPlayingAnim
          ? Boolean(frame.remainingQueue?.some((q) => q.card === item.card))
          : (state.phase === 'choose_row' && state.activeResolve && item.card > state.activeResolve.card);
        const resInfo = isPlayingAnim ? frame.resolvedSnapshot?.get(item.card) : finalResolved.get(item.card);
        const isDone = isPlayingAnim
          ? (!isNow && !isPending && frame.kind !== 'reveal')
          : (state.phase !== 'choose_row' || Boolean(resInfo && !isNow));

        let statusTag = '<span class="pr-stage-tag waiting">排隊中</span>';
        if (isPlayingAnim && frame.kind === 'reveal') {
          statusTag = '<span class="pr-stage-tag reveal">亮牌</span>';
        } else if (isNow) {
          if (state.phase === 'choose_row' && !isPlayingAnim) {
            statusTag = '<span class="pr-stage-tag danger">請選列!</span>';
          } else if (frame?.kind === 'bust-hit' || frame?.kind === 'take-hit') {
            statusTag = `<span class="pr-stage-tag danger">💥第${frame.bustRow + 1}列</span>`;
          } else if (frame?.highlightRow >= 0) {
            statusTag = `<span class="pr-stage-tag active">▶ 第${frame.highlightRow + 1}列</span>`;
          } else {
            statusTag = '<span class="pr-stage-tag active">▶ 處理中</span>';
          }
        } else if (resInfo) {
          statusTag = resInfo.busted
            ? `<span class="pr-stage-tag done-bust">💥第${resInfo.rowIndex + 1}列</span>`
            : `<span class="pr-stage-tag done">✓ 第${resInfo.rowIndex + 1}列</span>`;
        } else if (isDone) {
          statusTag = '<span class="pr-stage-tag done">✓ 已放入</span>';
        }

        const slotCls = [
          'pr-stage-slot',
          isNow ? 'is-now' : '',
          isDone && !isNow ? 'is-done' : '',
          isPlayingAnim && frame.kind === 'reveal' ? 'anim-flip-in' : '',
        ].filter(Boolean).join(' ');

        return `
          <div class="${slotCls}">
            <div class="pr-stage-player">
              <span class="pr-queue-order">#${idx + 1}</span>
              <span class="pr-stage-name">${p.avatar} ${p.nickname}</span>
            </div>
            ${renderPepperCard(item.card, { mini: true })}
            ${statusTag}
          </div>
        `;
      }).join('');

      return `
        <div class="pr-staging-dock ${isPlayingAnim || state.phase === 'choose_row' ? 'is-active' : ''}">
          <div class="pr-staging-head">
            <span class="pr-queue-title">${headerTitle}</span>
          </div>
          <div class="pr-staging-slots">${itemsHtml}</div>
        </div>
      `;
    }

    // Pick phase: show fixed-height face-down staging slots so players see who has locked in!
    const pickSlotsHtml = Array.from({ length: state.playerCount }, (_, s) => {
      if (state.resignedSides.includes(s)) return '';
      const p = players[s] || { nickname: nameOf(s), avatar: '👤' };
      const picked = Boolean(state.pickedReady[s]);
      return `
        <div class="pr-stage-slot ${picked ? 'is-picked' : 'is-waiting'}">
          <div class="pr-stage-player">
            <span class="pr-stage-name">${p.avatar} ${p.nickname}</span>
          </div>
          ${picked
            ? '<div class="pr-card mini back-locked"><span>🌶</span><small>已蓋牌</small></div>'
            : '<div class="pr-card mini back-empty"><span>?</span></div>'}
          <span class="pr-stage-tag ${picked ? 'done' : 'waiting'}">${picked ? '✓ 已出牌' : '暗選中…'}</span>
        </div>
      `;
    }).join('');

    return `
      <div class="pr-staging-dock">
        <div class="pr-staging-head">
          <span class="pr-queue-title">🃏 出牌暫存區（全員暗選完成後，統一翻牌由小到大依序排入）</span>
        </div>
        <div class="pr-staging-slots">${pickSlotsHtml}</div>
      </div>
    `;
  }

  _renderNow() {
    const state = this.lastState;
    const ctx = this.lastCtx;
    if (!state || !ctx) return;

    const players = ctx.players || [];
    const nameOf = (s) => ctx.getPlayerName ? ctx.getPlayerName(s) : (players[s]?.nickname || `座位 ${s + 1}`);
    const isPlayingAnim = this._playIndex >= 0 && this._playIndex < this._playFrames.length;
    const frame = isPlayingAnim ? this._playFrames[this._playIndex] : null;

    const displayRows = frame ? frame.rows : state.rows;
    const displayScores = frame ? frame.scores : state.scores;

    const isLocal = ctx.localSide === null;
    const viewerSide = isLocal ? state.turn : (ctx.localSide >= 0 ? ctx.localSide : -1);
    const turnKey = `${state.handNumber}-${state.round}-${state.turn}`;
    const needPrivacyCover = !isPlayingAnim && isLocal && state.winner === null && state.phase === 'pick' && this.localRevealedKey !== turnKey;
    const canChooseRow = !isPlayingAnim && state.winner === null && state.phase === 'choose_row' && (isLocal || ctx.localSide === state.turn);
    const myPicked = viewerSide >= 0 && state.phase === 'pick' && state.pickedReady[viewerSide];
    const canPick = !isPlayingAnim && state.winner === null && state.phase === 'pick' && viewerSide >= 0 && !myPicked && !needPrivacyCover;

    const hudItems = displayScores.map((sc, s) => {
      const p = players[s] || { nickname: nameOf(s), avatar: '👤', isSelf: false };
      const ready = !isPlayingAnim && state.phase === 'pick' && state.pickedReady[s];
      const isActive = isPlayingAnim
        ? frame.activeSide === s
        : (state.phase === 'choose_row' && state.turn === s) || (isLocal && state.phase === 'pick' && state.turn === s);
      const resigned = state.resignedSides.includes(s);
      const isExploding = frame && frame.deltaSide === s && frame.deltaPenalty > 0;

      let statusText = '';
      if (resigned) statusText = '已退出';
      else if (frame && frame.activeSide === s) statusText = `出牌 #${frame.activeCard}`;
      else if (state.phase === 'choose_row' && state.turn === s && !isPlayingAnim) statusText = '選擇收列中…';
      else if (ready) statusText = '✓ 已暗選';
      else if (state.winner === null && !isPlayingAnim) statusText = '選牌中…';

      return {
        name: p.nickname,
        avatar: p.avatar,
        self: p.isSelf,
        active: isActive,
        dimmed: resigned,
        explode: Boolean(isExploding),
        scoreText: `❤️ ${sc}`,
        scoreTone: sc <= 25 ? 'danger' : (sc <= 50 ? 'warm' : 'ok'),
        scoreTitle: `剩餘血量 ${sc} / ${MAX_HP} HP（吃到辣椒會扣血，剩最多 HP 者勝）`,
        hpBar: {
          value: sc,
          max: MAX_HP,
          label: `HP ${sc} / ${MAX_HP}`,
          title: `耐辣血量 ${sc} / ${MAX_HP}（吃下 1🌶 扣 1 HP）`,
        },
        deltaText: isExploding ? `-${frame.deltaPenalty} HP 🔥` : '',
        deltaTone: 'danger',
        statusText,
      };
    });

    const stagingDockHtml = this._renderStagingDock(state, frame, isPlayingAnim, players, nameOf);

    const rowsHtml = displayRows.map((row, idx) => {
      const rowSpice = getRowSpice(row);
      const isBustHit = frame && frame.bustRow === idx;
      const isHighlight = frame && frame.highlightRow === idx;
      const slots = [];
      for (let slot = 0; slot < 5; slot += 1) {
        if (row[slot] !== undefined) {
          const isNewlyPlaced = isHighlight && !isBustHit && frame.placedCard === row[slot] && slot === row.length - 1;
          slots.push(renderPepperCard(row[slot], {
            small: true,
            extraClass: isNewlyPlaced ? 'anim-card-in' : (isBustHit ? 'anim-shake-card' : ''),
          }));
        } else {
          slots.push(`<div class="pr-slot-empty">${slot + 1}</div>`);
        }
      }
      if (isBustHit && frame.bustCard !== null) {
        slots.push(`
          <div class="pr-slot-danger exploding">
            ${renderPepperCard(frame.bustCard, { small: true, extraClass: 'anim-bust-slam' })}
            <span class="pr-boom-tag">💥-${frame.deltaPenalty} HP</span>
          </div>
        `);
      } else {
        slots.push('<div class="pr-slot-danger" title="第6張將吃下前5張">🔥6</div>');
      }

      const trackCls = [
        'pr-row-track',
        isHighlight ? 'row-active' : '',
        isBustHit ? 'row-exploding' : '',
      ].filter(Boolean).join(' ');

      if (canChooseRow) {
        return `
          <button type="button" class="${trackCls} choosable" data-row-idx="${idx}" data-motion-anchor="row-${idx}">
            <div class="pr-row-meta">
              <strong>第 ${idx + 1} 列</strong>
              <span class="pr-row-spice">${rowSpice}🌶</span>
              <span class="pr-choose-pill">點擊收下</span>
            </div>
            <div class="pr-row-slots">${slots.join('')}</div>
          </button>
        `;
      }
      return `
        <div class="${trackCls}" data-motion-anchor="row-${idx}">
          <div class="pr-row-meta">
            <strong>第 ${idx + 1} 列</strong>
            <span class="pr-row-spice">${rowSpice}🌶</span>
          </div>
          <div class="pr-row-slots">${slots.join('')}</div>
        </div>
      `;
    }).join('');

    const myHand = viewerSide >= 0 ? (state.hands[viewerSide] || []) : [];
    let handSectionHtml = '';
    if (viewerSide === -1) {
      handSectionHtml = `
        <div class="table-privacy-gate">
          <div>👁️ 觀戰模式：各玩家暗選期間隱藏手牌，亮牌結算時將同步播放完整過場！</div>
        </div>
      `;
    } else if (needPrivacyCover) {
      handSectionHtml = `
        <div class="table-privacy-gate">
          <div>請將裝置交給 <strong>${nameOf(viewerSide)}</strong> 暗選本回合手牌</div>
          <button type="button" class="btn btn-primary btn-sm" data-action="reveal-hand">👁️ 查看 ${nameOf(viewerSide)} 的手牌</button>
        </div>
      `;
    } else if (myPicked && !isLocal && !isPlayingAnim) {
      handSectionHtml = `
        <div class="table-privacy-gate">
          <div>✓ 你已暗選 <strong>${state.pendingPicks[viewerSide]}</strong> 號牌，等待其他玩家選牌後同步亮牌結算…</div>
        </div>
      `;
    } else {
      handSectionHtml = `
        <div class="pr-hand-row ${isPlayingAnim ? 'is-locked' : ''}">
          ${myHand.map((num) => (
            typeof num === 'number'
              ? renderPepperCard(num, { interactive: canPick })
              : '<div class="pr-card back">🌶</div>'
          )).join('') || '<span class="muted">本輪手牌已出完</span>'}
        </div>
      `;
    }

    const bannerText = this._formatBannerText(state, frame, nameOf);

    this.tableEl.innerHTML = `
      ${renderPlayerHudStrip(hudItems)}
      ${stagingDockHtml}

      <div class="pr-board-mat">
        <div class="pr-rows-grid">${rowsHtml}</div>
      </div>

      <div class="fixed-action-dock ${frame?.kind?.includes('bust') ? 'is-alert' : (state.phase === 'choose_row' ? 'is-accent' : '')}">
        <span class="dock-status-text">${bannerText}</span>
        ${isPlayingAnim ? '<button type="button" class="btn btn-sm" data-action="skip-playback">⏩ 跳過過場</button>' : ''}
      </div>

      <div class="hf-zone fixed-hand-dock">
        <div class="hf-zone-label">
          ${viewerSide === -1 ? '觀戰視角' : `${nameOf(viewerSide)} 的手牌`} · 第 ${state.handNumber} 輪 第 ${state.round}/10 回合（${state.mode === 'classic100' ? '100 HP 標準賽' : '10回合速戰'} · 吃下辣椒扣血量，剩最多 HP 者勝）
        </div>
        ${handSectionHtml}
      </div>
    `;

    if (isPlayingAnim && frame) {
      this._playFrameFlight(frame, nameOf);
    }
  }

  destroy() {
    this._clearPlayback({ notify: false });
    this._flights.destroy();
    this.mount.innerHTML = '';
  }
}
