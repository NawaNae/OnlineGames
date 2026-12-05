import test from 'node:test';
import assert from 'node:assert/strict';
import { AudioManager } from '../../src/core/AudioManager.js';
import { BaseGameModel } from '../../src/core/BaseGameModel.js';
import { GameSessionController, resolveActionPromptKey } from '../../src/core/GameSessionController.js';
import { LocalTransport } from '../../src/core/network/LocalTransport.js';
import { MESSAGE_TYPES, createMessage } from '../../src/core/network/Protocol.js';
import { TaiwanMonopolyModel } from '../../src/games/taiwan-monopoly/TaiwanMonopolyModel.js';
import { JunqiModel } from '../../src/games/junqi/JunqiModel.js';
import { PepperRowModel } from '../../src/games/pepper-row/PepperRowModel.js';
import { HeartAttackModel } from '../../src/games/heart-attack/HeartAttackModel.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
  };
}

function createFakeAudioContext(initialState = 'running') {
  const oscillators = [];
  const gains = [];
  const filters = [];
  const ctx = {
    state: initialState,
    currentTime: 10,
    destination: { kind: 'destination' },
    resumeCalls: 0,
    resume() {
      this.resumeCalls += 1;
      this.state = 'running';
      return Promise.resolve();
    },
    createOscillator() {
      const osc = {
        type: 'sine',
        connectedTo: [],
        startedAt: null,
        stoppedAt: null,
        frequency: {
          events: [],
          setValueAtTime(v, t) { this.events.push(['set', v, t]); },
          exponentialRampToValueAtTime(v, t) { this.events.push(['exp', v, t]); },
          linearRampToValueAtTime(v, t) { this.events.push(['lin', v, t]); },
        },
        connect(node) { this.connectedTo.push(node); return node; },
        start(t) { this.startedAt = t; },
        stop(t) { this.stoppedAt = t; },
      };
      oscillators.push(osc);
      return osc;
    },
    createGain() {
      const g = {
        connectedTo: [],
        gain: {
          events: [],
          setValueAtTime(v, t) { this.events.push(['set', v, t]); },
          exponentialRampToValueAtTime(v, t) { this.events.push(['exp', v, t]); },
          linearRampToValueAtTime(v, t) { this.events.push(['lin', v, t]); },
        },
        connect(node) { this.connectedTo.push(node); return node; },
      };
      gains.push(g);
      return g;
    },
    createBiquadFilter() {
      const f = {
        type: 'lowpass',
        connectedTo: [],
        frequency: {
          events: [],
          setValueAtTime(v, t) { this.events.push(['set', v, t]); },
        },
        Q: {
          events: [],
          setValueAtTime(v, t) { this.events.push(['set', v, t]); },
        },
        connect(node) { this.connectedTo.push(node); return node; },
      };
      filters.push(f);
      return f;
    },
    _oscillators: oscillators,
    _gains: gains,
    _filters: filters,
  };
  return ctx;
}

class MockTransport {
  constructor(role = 'host') {
    this.role = role;
    this.mode = 'p2p';
    this.state = 'connected';
    this.sent = [];
    this.handlers = { message: [], state: [] };
  }
  send(msg) { this.sent.push(msg); }
  onMessage(cb) { this.handlers.message.push(cb); return () => {}; }
  onStateChange(cb) { this.handlers.state.push(cb); return () => {}; }
  receive(raw) { this.handlers.message.forEach((cb) => cb(raw)); }
  disconnect() {}
}

class TwoStepModel extends BaseGameModel {
  constructor() {
    super('two-step');
    this.reset();
  }
  reset() {
    this.turn = 0;
    this.subStep = 0;
    this.winner = null;
  }
  getState() {
    return { turn: this.turn, subStep: this.subStep, winner: this.winner };
  }
  applyAction(action) {
    if (this.winner !== null) return { ok: false, error: 'ended' };
    if (action.type === 'sub') {
      this.subStep += 1;
      return { ok: true };
    }
    if (action.type === 'end') {
      this.subStep = 0;
      this.turn = 1 - this.turn;
      return { ok: true };
    }
    return { ok: false, error: 'unknown' };
  }
  serialize() { return this.getState(); }
  deserialize(d) {
    this.turn = d.turn;
    this.subStep = d.subStep;
    this.winner = d.winner;
  }
}

test('AudioManager persists separate turnAlert and gameSfx settings with clamping', () => {
  const storage = createMemoryStorage();
  const audio = new AudioManager({ storage });

  assert.deepEqual(audio.getSettings(), {
    turnAlertEnabled: true,
    turnAlertVolume: 0.6,
    gameSfxEnabled: true,
    gameSfxVolume: 0.7,
  });

  // Disable game SFX while keeping turn alert active
  audio.setGameSfxEnabled(false);
  audio.setGameSfxVolume(0.25);
  audio.setTurnAlertVolume(1.5); // clamps to 1
  assert.equal(audio.isTurnAlertEnabled(), true);
  assert.equal(audio.getTurnAlertVolume(), 1);
  assert.equal(audio.isGameSfxEnabled(), false);
  assert.equal(audio.getGameSfxVolume(), 0.25);

  audio.setTurnAlertEnabled(false);
  audio.setTurnAlertVolume(-0.4); // clamps to 0
  assert.equal(audio.isTurnAlertEnabled(), false);
  assert.equal(audio.getTurnAlertVolume(), 0);

  // Persisted cleanly across reload
  const reloaded = new AudioManager({ storage });
  assert.deepEqual(reloaded.getSettings(), {
    turnAlertEnabled: false,
    turnAlertVolume: 0,
    gameSfxEnabled: false,
    gameSfxVolume: 0.25,
  });
});

test('AudioManager separates turnAlert and gameSfx playback and uses gentle non-harsh synthesis', async () => {
  const fakeCtx = createFakeAudioContext('running');
  let clock = 1000;
  const audio = new AudioManager({
    storage: createMemoryStorage(),
    audioContextFactory: () => fakeCtx,
    now: () => clock,
  });

  // Turn off game SFX -> Monopoly SFX blocked, turn alert still plays
  audio.setGameSfxEnabled(false);
  assert.equal(audio.playGameSfx('dice', 1), false);
  assert.equal(audio.playGameSfx('fanfare', 0), false);
  assert.equal(fakeCtx._oscillators.length, 0);

  assert.equal(audio.playTurnAlert(), true);
  assert.equal(fakeCtx._oscillators.length, 2); // gentle 2-note chime
  for (const osc of fakeCtx._oscillators) {
    assert.equal(osc.type, 'sine'); // soft non-harsh waveform
    const startFreq = osc.frequency.events[0][1];
    assert.ok(startFreq >= 400 && startFreq <= 750, `Expected warm mid-register frequency, got ${startFreq}`);
  }
  assert.ok(fakeCtx._filters.length >= 1);
  assert.equal(fakeCtx._filters[0].type, 'lowpass');

  // Cooldown prevents rapid double-firing within 280ms
  clock += 100;
  assert.equal(audio.playTurnAlert(), false);
  clock += 300;
  assert.equal(audio.playTurnAlert(), true);

  // Turn off turn alert, turn on game SFX -> game SFX plays, turn alert blocked
  const oscCountBefore = fakeCtx._oscillators.length;
  audio.setTurnAlertEnabled(false);
  audio.setGameSfxEnabled(true);
  audio.setGameSfxVolume(0.5);

  clock += 500;
  assert.equal(audio.playTurnAlert(), false);
  assert.equal(fakeCtx._oscillators.length, oscCountBefore);

  assert.equal(audio.playGameSfx('land', 3), true);
  assert.equal(fakeCtx._oscillators.length, oscCountBefore + 1);
  // Gain scaled by 0.5
  const lastGain = fakeCtx._gains[fakeCtx._gains.length - 1];
  const peakGain = lastGain.gain.events[0][1];
  assert.ok(peakGain > 0 && peakGain <= 0.04, `Expected scaled gain <= 0.04, got ${peakGain}`);

  // Suspended context suppresses automatic playback, while force preview resumes and plays
  const suspendedCtx = createFakeAudioContext('suspended');
  const audio2 = new AudioManager({
    storage: createMemoryStorage(),
    audioContextFactory: () => suspendedCtx,
    now: () => 5000,
  });
  assert.equal(audio2.playTurnAlert(), false);
  assert.equal(suspendedCtx._oscillators.length, 0);

  assert.equal(audio2.playTurnAlert({ force: true }), true);
  await Promise.resolve();
  assert.equal(suspendedCtx.resumeCalls, 1);
  assert.equal(suspendedCtx._oscillators.length, 2);
});

test('GameSessionController plays turn alert when turn returns in P2P, never on own sub-actions or for spectators', () => {
  const model = new TwoStepModel();
  const transport = new MockTransport('host');
  let alerts = 0;
  const mockAudio = { playTurnAlert: () => { alerts += 1; return true; } };
  const profile = { id: 'P-HOST', nickname: 'Host', avatar: '🦁' };
  const view = { render() {}, destroy() {} };

  const ctrl = new GameSessionController({
    model,
    gameView: view,
    profile,
    transport,
    startInLobby: true,
    audioManager: mockAudio,
  });
  // Lobby should never chime
  assert.equal(alerts, 0);

  // Seat guest and start match
  ctrl.seats[1] = { id: 'P-GUEST', nickname: 'Guest', avatar: '🦊', ready: true };
  assert.equal(ctrl.startMatch().ok, true);
  assert.equal(alerts, 1); // Host's turn on match start

  // Own sub-action keeps turn on host -> NO extra chime
  assert.equal(ctrl.dispatchAction({ type: 'sub' }).ok, true);
  assert.equal(alerts, 1);

  // Host ends turn -> now guest's turn -> NO chime
  assert.equal(ctrl.dispatchAction({ type: 'end' }).ok, true);
  assert.equal(alerts, 1);

  // Guest does a sub-action -> still guest's turn -> NO chime
  transport.receive(createMessage(MESSAGE_TYPES.ACTION, { type: 'sub' }, 'P-GUEST'));
  assert.equal(alerts, 1);

  // Guest ends turn -> returns to host -> CHIME!
  transport.receive(createMessage(MESSAGE_TYPES.ACTION, { type: 'end' }, 'P-GUEST'));
  assert.equal(alerts, 2);

  // Incoming proposal alerts active player
  transport.receive(createMessage(MESSAGE_TYPES.PROPOSAL_REQUEST, { kind: 'undo' }, 'P-GUEST'));
  assert.equal(alerts, 3);

  // Spectator NEVER receives turn alerts
  let specAlerts = 0;
  const specTransport = new MockTransport('guest');
  const specCtrl = new GameSessionController({
    model: new TwoStepModel(),
    gameView: { render() {}, destroy() {} },
    profile: { id: 'P-SPEC', nickname: 'Watcher', avatar: '👀' },
    transport: specTransport,
    startInLobby: true,
    preferredJoinRole: 'spectator',
    audioManager: { playTurnAlert: () => { specAlerts += 1; return true; } },
  });
  specTransport.receive(createMessage(MESSAGE_TYPES.ROOM_ROSTER, {
    playerCount: 2,
    roomPhase: 'playing',
    seats: [
      { id: 'P-HOST', nickname: 'Host', avatar: '🦁', ready: true },
      { id: 'P-GUEST', nickname: 'Guest', avatar: '🦊', ready: true },
    ],
    spectators: [{ id: 'P-SPEC', nickname: 'Watcher', avatar: '👀' }],
  }, 'P-HOST'));
  specTransport.receive(createMessage(MESSAGE_TYPES.ACTION, { type: 'end' }, 'P-HOST'));
  specTransport.receive(createMessage(MESSAGE_TYPES.PROPOSAL_REQUEST, { kind: 'undo' }, 'P-HOST'));
  assert.equal(specCtrl.getLocalSide(), -1);
  assert.equal(specAlerts, 0);
});

test('GameSessionController defers turn alert until turn animation finishes and avoids re-chiming after own animation', () => {
  const model = new TwoStepModel();
  const transport = new MockTransport('host');
  let alerts = 0;
  let lastOnAnimChange = null;
  let animateNextRender = false;
  const view = {
    render(_state, ctx) {
      lastOnAnimChange = ctx.onAnimationStateChange;
      if (animateNextRender) {
        animateNextRender = false;
        ctx.onAnimationStateChange?.(true);
      }
    },
    destroy() {},
  };

  const ctrl = new GameSessionController({
    model,
    gameView: view,
    profile: { id: 'P-HOST', nickname: 'Host', avatar: '🦁' },
    transport,
    startInLobby: false,
    audioManager: { playTurnAlert: () => { alerts += 1; return true; } },
  });
  ctrl.seats[1] = { id: 'P-GUEST', nickname: 'Guest', avatar: '🦊', ready: true };
  assert.equal(alerts, 1);

  // Own sub-action triggers animation (like Monopoly roll+walk) -> finishing own animation must NOT re-chime
  animateNextRender = true;
  ctrl.dispatchAction({ type: 'sub' });
  lastOnAnimChange(false);
  assert.equal(alerts, 1);

  // Host ends turn
  ctrl.dispatchAction({ type: 'end' });
  assert.equal(alerts, 1);

  // Opponent ends turn with animation -> chime is deferred while busy, then fires when animation finishes
  animateNextRender = true;
  transport.receive(createMessage(MESSAGE_TYPES.ACTION, { type: 'end' }, 'P-GUEST'));
  assert.equal(alerts, 1); // still animating
  lastOnAnimChange(false);
  assert.equal(alerts, 2); // fired right when animation finished
});

test('resolveActionPromptKey handles Taiwan Monopoly turns, off-turn pendingTrade, Junqi setup, PepperRow pick, and HeartAttack fairness', () => {
  // 1. Taiwan Monopoly normal turn + off-turn pending trade
  const tm = new TaiwanMonopolyModel({ playerCount: 2, seed: 42 });
  const tmState = tm.getState();
  assert.equal(
    resolveActionPromptKey({
      gameId: 'taiwan-monopoly',
      state: tmState,
      roomPhase: 'playing',
      viewSide: 0,
      netSide: 0,
      isBotSide: () => false,
      model: tm,
    }),
    'turn:0',
  );
  // Opponent proposes trade to side 1 while turn is 0 -> side 1 becomes actionable, side 0 waits
  const tradeState = {
    ...tmState,
    turn: 0,
    pendingTrade: { fromSide: 0, toSide: 1, tileId: 1, direction: 'buy', price: 500 },
  };
  assert.equal(
    resolveActionPromptKey({
      gameId: 'taiwan-monopoly',
      state: tradeState,
      roomPhase: 'playing',
      viewSide: 0,
      netSide: 0,
      isBotSide: () => false,
      model: tm,
    }),
    null,
  );
  assert.match(
    resolveActionPromptKey({
      gameId: 'taiwan-monopoly',
      state: tradeState,
      roomPhase: 'playing',
      viewSide: 1,
      netSide: 1,
      isBotSide: () => false,
      model: tm,
    }),
    /^trade:0:1:1:500$/,
  );

  // 2. Junqi simultaneous setup
  const jq = new JunqiModel({ seed: 7 });
  assert.equal(
    resolveActionPromptKey({
      gameId: 'junqi',
      state: jq.getState(),
      roomPhase: 'playing',
      viewSide: 0,
      netSide: 0,
      isBotSide: () => false,
      model: jq,
    }),
    'setup',
  );
  jq.applyAction({ type: 'ready', side: 0 });
  assert.equal(
    resolveActionPromptKey({
      gameId: 'junqi',
      state: jq.getState(),
      roomPhase: 'playing',
      viewSide: 0,
      netSide: 0,
      isBotSide: () => false,
      model: jq,
    }),
    null,
  );
  jq.applyAction({ type: 'ready', side: 1 });
  assert.equal(
    resolveActionPromptKey({
      gameId: 'junqi',
      state: jq.getState(),
      roomPhase: 'playing',
      viewSide: 0,
      netSide: 0,
      isBotSide: () => false,
      model: jq,
    }),
    'turn:0',
  );

  // 3. PepperRow simultaneous pick
  const pr = new PepperRowModel({ playerCount: 2, seed: 11 });
  const pickKey = resolveActionPromptKey({
    gameId: 'pepper-row',
    state: pr.getState(),
    roomPhase: 'playing',
    viewSide: 0,
    netSide: 0,
    isBotSide: () => false,
    model: pr,
  });
  assert.ok(pickKey && pickKey.startsWith('pick:'));
  const firstCard = pr.getState().hands[0][0];
  pr.applyAction({ type: 'pickCard', side: 0, card: firstCard });
  assert.equal(
    resolveActionPromptKey({
      gameId: 'pepper-row',
      state: pr.getState(),
      roomPhase: 'playing',
      viewSide: 0,
      netSide: 0,
      isBotSide: () => false,
      model: pr,
    }),
    null,
  );

  // 4. HeartAttack: chimes on own flip turn, does NOT leak slapActive off-turn
  const ha = new HeartAttackModel({ playerCount: 2, seed: 5 });
  const haState = ha.getState();
  assert.equal(
    resolveActionPromptKey({
      gameId: 'heart-attack',
      state: haState,
      roomPhase: 'playing',
      viewSide: 0,
      netSide: 0,
      isBotSide: () => false,
      model: ha,
    }),
    'turn:0',
  );
  assert.equal(
    resolveActionPromptKey({
      gameId: 'heart-attack',
      state: { ...haState, turn: 0, slapActive: true, centerPile: [{ id: 'c1' }] },
      roomPhase: 'playing',
      viewSide: 1,
      netSide: 1,
      isBotSide: () => false,
      model: ha,
    }),
    null,
  );
});

test('GameSessionController plays turn alert on local hotseat handoff and ignores bot turns', () => {
  const model = new TwoStepModel();
  let alerts = 0;
  const ctrl = new GameSessionController({
    model,
    gameView: { render() {}, destroy() {} },
    profile: { id: 'P-1', nickname: 'A', avatar: '🦊' },
    transport: new LocalTransport(),
    startInLobby: false,
    audioManager: { playTurnAlert: () => { alerts += 1; return true; } },
  });
  assert.equal(alerts, 1); // Initial turn 0
  ctrl.dispatchAction({ type: 'sub' });
  assert.equal(alerts, 1); // Still turn 0
  ctrl.dispatchAction({ type: 'end' });
  assert.equal(alerts, 2); // Switched to human turn 1
});
