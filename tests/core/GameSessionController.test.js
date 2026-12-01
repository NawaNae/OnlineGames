import test from 'node:test';
import assert from 'node:assert/strict';
import { BaseGameModel } from '../../src/core/BaseGameModel.js';
import { GameSessionController } from '../../src/core/GameSessionController.js';
import { LocalTransport } from '../../src/core/network/LocalTransport.js';
import { MESSAGE_TYPES, createMessage } from '../../src/core/network/Protocol.js';
import { resolveSettlementDisplayState } from '../../src/ui/RoomView.js';

class CounterGameModel extends BaseGameModel {
  constructor() {
    super('counter');
    this.reset();
  }
  reset() {
    this.turn = 0;
    this.count = 0;
    this.winner = null;
  }
  getState() {
    return { turn: this.turn, count: this.count, winner: this.winner };
  }
  applyAction(action) {
    if (this.winner !== null) return { ok: false, error: 'Game ended' };
    if (action.type !== 'inc') return { ok: false, error: 'Unknown action' };
    this.count += 1;
    if (this.count >= 3) this.winner = this.turn;
    else this.turn = 1 - this.turn;
    return { ok: true };
  }
  serialize() {
    return this.getState();
  }
  deserialize(data) {
    this.turn = data.turn;
    this.count = data.count;
    this.winner = data.winner;
  }
}

class MockTransport {
  constructor() {
    this.sent = [];
    this.handlers = { message: [], state: [] };
    this.connected = true;
    this.role = 'host';
  }
  send(msg) { this.sent.push(msg); }
  onMessage(cb) { this.handlers.message.push(cb); }
  onStateChange(cb) { this.handlers.state.push(cb); }
  receive(raw) { this.handlers.message.forEach((cb) => cb(raw)); }
  disconnect() { this.connected = false; }
}

test('GameSessionController applies actions locally in hotseat mode', () => {
  const model = new CounterGameModel();
  const renders = [];
  const view = { render: (s) => renders.push(s), destroy() {} };
  const profile = { id: 'P-111111', nickname: 'Alice', avatar: '🦊' };

  const ctrl = new GameSessionController({
    model,
    gameView: view,
    profile,
    transport: new LocalTransport(),
  });

  assert.equal(ctrl.dispatchAction({ type: 'inc' }).ok, true);
  assert.equal(model.getState().count, 1);
  assert.equal(model.getState().turn, 1);
  assert.ok(renders.length >= 2);
});

test('GameSessionController enforces turn ownership in P2P mode and syncs actions over transport', () => {
  const model = new CounterGameModel();
  const transport = new MockTransport();
  transport.role = 'host'; // plays side 0
  const view = { render() {}, destroy() {} };
  const profile = { id: 'P-HOST01', nickname: 'Host', avatar: '🦁' };

  const ctrl = new GameSessionController({ model, gameView: view, profile, transport });

  // Host turn (0) -> allowed and transmitted
  const r1 = ctrl.dispatchAction({ type: 'inc' });
  assert.equal(r1.ok, true);
  assert.equal(transport.sent.length, 1);

  // Now turn is 1 (guest) -> host cannot move
  const r2 = ctrl.dispatchAction({ type: 'inc' });
  assert.equal(r2.ok, false);

  // Guest sends action over transport -> applied locally
  const remoteMsg = createMessage(MESSAGE_TYPES.ACTION, { type: 'inc' }, 'P-GUEST2');
  transport.receive(remoteMsg);
  assert.equal(model.getState().count, 2);
  assert.equal(model.getState().turn, 0);
});

test('GameSessionController supports instant undo and resign in local mode', () => {
  const model = new CounterGameModel();
  const view = { render() {}, destroy() {} };
  const profile = { id: 'P-111111', nickname: 'Alice', avatar: '🦊' };
  const ctrl = new GameSessionController({
    model,
    gameView: view,
    profile,
    transport: new LocalTransport(),
  });

  ctrl.dispatchAction({ type: 'inc' });
  assert.equal(model.getState().count, 1);
  assert.equal(ctrl.canUndo(), true);

  assert.equal(ctrl.requestUndo().ok, true);
  assert.equal(model.getState().count, 0);
  assert.equal(model.getState().turn, 0);
  assert.equal(ctrl.canUndo(), false);

  // Resign ends game in favor of opponent
  ctrl.resign();
  assert.equal(model.getState().winner, 1);
});

test('GameSessionController enforces mutual agreement for undo in P2P mode and syncs resign', () => {
  const hostModel = new CounterGameModel();
  const guestModel = new CounterGameModel();
  const hostT = new MockTransport();
  hostT.role = 'host';
  const guestT = new MockTransport();
  guestT.role = 'guest';

  // Wire bidirectional mock delivery
  hostT.send = (raw) => { hostT.sent.push(raw); guestT.receive(raw); };
  guestT.send = (raw) => { guestT.sent.push(raw); hostT.receive(raw); };

  const view = { render() {}, destroy() {} };
  const hostCtrl = new GameSessionController({
    model: hostModel,
    gameView: view,
    profile: { id: 'P-HOST01', nickname: 'Host', avatar: '🦁' },
    transport: hostT,
  });
  const guestCtrl = new GameSessionController({
    model: guestModel,
    gameView: view,
    profile: { id: 'P-GUEST2', nickname: 'Guest', avatar: '🐼' },
    transport: guestT,
  });

  hostCtrl.dispatchAction({ type: 'inc' });
  assert.equal(hostModel.getState().count, 1);
  assert.equal(guestModel.getState().count, 1);

  // Host requests undo -> guest receives pending proposal; count not reverted yet
  assert.equal(hostCtrl.requestUndo().ok, true);
  assert.equal(hostModel.getState().count, 1);
  assert.equal(guestCtrl.getPendingProposal()?.kind, 'undo');

  // Guest rejects -> stays at 1
  guestCtrl.respondToProposal(false);
  assert.equal(hostModel.getState().count, 1);
  assert.equal(guestCtrl.getPendingProposal(), null);

  // Host requests undo again -> guest accepts -> both revert to 0
  hostCtrl.requestUndo();
  guestCtrl.respondToProposal(true);
  assert.equal(hostModel.getState().count, 0);
  assert.equal(guestModel.getState().count, 0);

  // Host resigns -> both see winner = 1 (Guest)
  hostCtrl.resign();
  assert.equal(hostModel.getState().winner, 1);
  assert.equal(guestModel.getState().winner, 1);
});

class NPlayerCounterModel extends BaseGameModel {
  constructor({ playerCount = 3 } = {}) {
    super('n-counter');
    this.reset({ playerCount });
  }
  reset({ playerCount = 3 } = {}) {
    this.playerCount = playerCount;
    this.turn = 0;
    this.moves = [];
    this.winner = null;
  }
  getState() {
    return {
      playerCount: this.playerCount,
      turn: this.turn,
      moves: [...this.moves],
      winner: this.winner,
    };
  }
  applyAction(action) {
    if (this.winner !== null) return { ok: false, error: 'ended' };
    if (action.type !== 'step') return { ok: false, error: 'unknown' };
    this.moves.push(this.turn);
    this.turn = (this.turn + 1) % this.playerCount;
    return { ok: true };
  }
  serialize() {
    return this.getState();
  }
  deserialize(data) {
    this.playerCount = data.playerCount ?? 3;
    this.turn = data.turn ?? 0;
    this.moves = [...(data.moves || [])];
    this.winner = data.winner ?? null;
  }
}

test('GameSessionController supports 3+ player star-hub P2P rooms with seat assignment and relay', () => {
  // Build star-hub mock transports: Host <-> Guest1 and Host <-> Guest2
  const makeHubHost = () => {
    const peers = new Map();
    const msgHandlers = [];
    const stateHandlers = [];
    return {
      mode: 'webrtc-room',
      role: 'host',
      state: 'connected',
      _peers: peers,
      attachPeer(peerId, guestTransport) { peers.set(peerId, guestTransport); },
      send(raw) {
        for (const gt of peers.values()) gt._deliver(raw);
      },
      relay(raw, excludePeerId) {
        for (const [pid, gt] of peers.entries()) {
          if (pid !== excludePeerId) gt._deliver(raw);
        }
      },
      onMessage(cb) { msgHandlers.push(cb); return () => {}; },
      onStateChange(cb) { stateHandlers.push(cb); return () => {}; },
      _deliverFrom(peerId, raw) { msgHandlers.forEach((cb) => cb(raw, peerId)); },
      disconnect() {},
    };
  };

  const makeHubGuest = (peerId, hostTransport) => {
    const msgHandlers = [];
    const stateHandlers = [];
    const gt = {
      mode: 'webrtc-room',
      role: 'guest',
      state: 'connected',
      send(raw) { hostTransport._deliverFrom(peerId, raw); },
      onMessage(cb) { msgHandlers.push(cb); return () => {}; },
      onStateChange(cb) { stateHandlers.push(cb); return () => {}; },
      _deliver(raw) { msgHandlers.forEach((cb) => cb(raw, 'host')); },
      disconnect() {},
    };
    hostTransport.attachPeer(peerId, gt);
    return gt;
  };

  const hostT = makeHubHost();
  const g1T = makeHubGuest('conn-1', hostT);
  const g2T = makeHubGuest('conn-2', hostT);

  const view = { render() {}, destroy() {} };
  const hostModel = new NPlayerCounterModel({ playerCount: 3 });
  const g1Model = new NPlayerCounterModel({ playerCount: 3 });
  const g2Model = new NPlayerCounterModel({ playerCount: 3 });

  const hostCtrl = new GameSessionController({
    model: hostModel,
    gameView: view,
    profile: { id: 'P-HOST', nickname: 'Host', avatar: '🦁' },
    transport: hostT,
  });
  const g1Ctrl = new GameSessionController({
    model: g1Model,
    gameView: view,
    profile: { id: 'P-G1', nickname: 'Guest1', avatar: '🐼' },
    transport: g1T,
  });
  const g2Ctrl = new GameSessionController({
    model: g2Model,
    gameView: view,
    profile: { id: 'P-G2', nickname: 'Guest2', avatar: '🦊' },
    transport: g2T,
  });

  // Verify automatic seat assignment via ROOM_ROSTER
  assert.equal(hostCtrl.getLocalSide(), 0);
  assert.equal(g1Ctrl.getLocalSide(), 1);
  assert.equal(g2Ctrl.getLocalSide(), 2);

  // Turn 0 (Host) moves -> synced to Guest 1 and Guest 2
  assert.equal(hostCtrl.dispatchAction({ type: 'step' }).ok, true);
  assert.deepEqual(g1Model.getState().moves, [0]);
  assert.deepEqual(g2Model.getState().moves, [0]);

  // Turn 1 (Guest 1): Guest 2 cannot move out of turn
  assert.equal(g2Ctrl.dispatchAction({ type: 'step' }).ok, false);

  // Guest 1 moves -> Host applies AND relays to Guest 2!
  assert.equal(g1Ctrl.dispatchAction({ type: 'step' }).ok, true);
  assert.deepEqual(hostModel.getState().moves, [0, 1]);
  assert.deepEqual(g2Model.getState().moves, [0, 1]);
  assert.equal(g2Model.getState().turn, 2);

  // Guest 2 moves -> Host applies AND relays to Guest 1 -> turn wraps back to 0!
  assert.equal(g2Ctrl.dispatchAction({ type: 'step' }).ok, true);
  assert.deepEqual(hostModel.getState().moves, [0, 1, 2]);
  assert.deepEqual(g1Model.getState().moves, [0, 1, 2]);
  assert.equal(hostModel.getState().turn, 0);

  // Chat from Guest 1 reaches Host and Guest 2
  g1Ctrl.sendChat('大家好！');
  assert.equal(hostCtrl.chatLog.at(-1)?.text, '大家好！');
  assert.equal(g2Ctrl.chatLog.at(-1)?.text, '大家好！');
});

test('GameSessionController manages pre-game lobby, settings reset ready, spectator switching, and start flow', () => {
  const makeHubHost = () => {
    const peers = new Map();
    const msgHandlers = [];
    const stateHandlers = [];
    return {
      mode: 'webrtc-room',
      role: 'host',
      state: 'connected',
      attachPeer(peerId, gt) { peers.set(peerId, gt); },
      send(raw) { for (const gt of peers.values()) gt._deliver(raw); },
      relay(raw, excludePeerId) {
        for (const [pid, gt] of peers.entries()) {
          if (pid !== excludePeerId) gt._deliver(raw);
        }
      },
      onMessage(cb) { msgHandlers.push(cb); return () => {}; },
      onStateChange(cb) { stateHandlers.push(cb); return () => {}; },
      _deliverFrom(peerId, raw) { msgHandlers.forEach((cb) => cb(raw, peerId)); },
      disconnect() {},
    };
  };

  const makeHubGuest = (peerId, hostTransport) => {
    const msgHandlers = [];
    const stateHandlers = [];
    const gt = {
      mode: 'webrtc-room',
      role: 'guest',
      state: 'connected',
      send(raw) { hostTransport._deliverFrom(peerId, raw); },
      onMessage(cb) { msgHandlers.push(cb); return () => {}; },
      onStateChange(cb) { stateHandlers.push(cb); return () => {}; },
      _deliver(raw) { msgHandlers.forEach((cb) => cb(raw, 'host')); },
      disconnect() {},
    };
    hostTransport.attachPeer(peerId, gt);
    return gt;
  };

  const hostT = makeHubHost();
  const g1T = makeHubGuest('c1', hostT);
  const specT = makeHubGuest('c2', hostT);

  const view = { render() {}, destroy() {} };
  const hostCtrl = new GameSessionController({
    model: new NPlayerCounterModel({ playerCount: 2 }),
    gameView: view,
    profile: { id: 'P-HOST', nickname: '房主小明', avatar: '🦁' },
    transport: hostT,
    startInLobby: true,
  });
  const g1Ctrl = new GameSessionController({
    model: new NPlayerCounterModel({ playerCount: 2 }),
    gameView: view,
    profile: { id: 'P-G1', nickname: '阿華', avatar: '🐼' },
    transport: g1T,
    startInLobby: true,
  });
  const specCtrl = new GameSessionController({
    model: new NPlayerCounterModel({ playerCount: 2 }),
    gameView: view,
    profile: { id: 'P-SPEC', nickname: '圍觀小美', avatar: '🦊' },
    transport: specT,
    startInLobby: true,
    preferredJoinRole: 'spectator',
  });

  // In lobby: cannot play game actions yet
  assert.equal(hostCtrl.roomPhase, 'lobby');
  assert.equal(hostCtrl.dispatchAction({ type: 'step' }).ok, false);

  // Roster names reflect real player nicknames
  assert.equal(hostCtrl.getPlayerName(0), '房主小明');
  assert.equal(hostCtrl.getPlayerName(1), '阿華');
  assert.equal(specCtrl.getLocalSide(), -1);
  assert.equal(hostCtrl.spectators.length, 1);
  assert.equal(hostCtrl.spectators[0].nickname, '圍觀小美');

  // Cannot start until Guest 1 is ready
  assert.equal(hostCtrl.canStartMatch().ok, false);

  // Guest 1 clicks ready -> Host can start!
  g1Ctrl.setReady(true);
  assert.equal(hostCtrl.canStartMatch().ok, true);

  // Host updates room options (e.g. playerCount -> 3) -> resets guest ready!
  hostCtrl.setRoomOptions({ playerCount: 3 });
  assert.equal(hostCtrl.seats[1]?.ready, false);
  assert.equal(hostCtrl.canStartMatch().ok, false);

  // Spectator switches into open seat 2!
  specCtrl.switchRole('player');
  assert.equal(specCtrl.getLocalSide(), 2);
  assert.equal(hostCtrl.spectators.length, 0);
  assert.equal(hostCtrl.getPlayerName(2), '圍觀小美');

  // Both guests ready up -> Host starts!
  g1Ctrl.setReady(true);
  specCtrl.setReady(true);
  assert.equal(hostCtrl.canStartMatch().ok, true);

  assert.equal(hostCtrl.startMatch().ok, true);
  assert.equal(hostCtrl.roomPhase, 'playing');
  assert.equal(g1Ctrl.roomPhase, 'playing');
  assert.equal(specCtrl.roomPhase, 'playing');

  // Now playing actions work!
  assert.equal(hostCtrl.dispatchAction({ type: 'step' }).ok, true);
  assert.equal(g1Ctrl.model.getState().moves.length, 1);

  // Host returns to lobby
  assert.equal(hostCtrl.returnToLobby().ok, true);
  assert.equal(g1Ctrl.roomPhase, 'lobby');
  assert.equal(hostCtrl.seats[1]?.ready, false);
});

test('GameSessionController enforces optional room password on guest join', () => {
  const peers = new Map();
  const hostMsgHandlers = [];
  const hostT = {
    mode: 'webrtc-room',
    role: 'host',
    state: 'connected',
    attachPeer(pid, gt) { peers.set(pid, gt); },
    send(raw) { for (const gt of peers.values()) gt._deliver(raw); },
    sendTo(pid, raw) { peers.get(pid)?._deliver(raw); },
    relay(raw, exclude) {
      for (const [pid, gt] of peers.entries()) {
        if (pid !== exclude) gt._deliver(raw);
      }
    },
    onMessage(cb) { hostMsgHandlers.push(cb); return () => {}; },
    onStateChange() { return () => {}; },
    _deliverFrom(pid, raw) { hostMsgHandlers.forEach((cb) => cb(raw, pid)); },
    disconnect() {},
  };

  const makeGuestT = (pid) => {
    const handlers = [];
    const gt = {
      mode: 'webrtc-room',
      role: 'guest',
      state: 'connected',
      disconnected: false,
      send(raw) { hostT._deliverFrom(pid, raw); },
      onMessage(cb) { handlers.push(cb); return () => {}; },
      onStateChange() { return () => {}; },
      _deliver(raw) { handlers.forEach((cb) => cb(raw, 'host')); },
      disconnect() { this.disconnected = true; },
    };
    hostT.attachPeer(pid, gt);
    return gt;
  };

  const view = { render() {}, destroy() {} };
  let rejectedReason = '';
  const guestRoomView = {
    onAuthRejected(reason) { rejectedReason = reason; },
    notify() {},
    renderState() {},
  };

  const hostCtrl = new GameSessionController({
    model: new CounterGameModel(),
    gameView: view,
    profile: { id: 'P-HOST', nickname: 'Host', avatar: '🦁' },
    transport: hostT,
    startInLobby: true,
  });
  hostCtrl.setRoomPassword('secret88');

  // Guest with wrong password is rejected and not seated
  const badT = makeGuestT('bad-1');
  const badCtrl = new GameSessionController({
    model: new CounterGameModel(),
    gameView: view,
    roomView: guestRoomView,
    profile: { id: 'P-BAD', nickname: 'Intruder', avatar: '🐸' },
    transport: new LocalTransport(),
    startInLobby: true,
  });
  badCtrl.setJoinPassword('wrong');
  badCtrl.setTransport(badT);
  assert.ok(rejectedReason.includes('密碼'));
  assert.equal(badT.disconnected, true);
  assert.equal(hostCtrl.seats[1], null);

  // Guest with correct password joins cleanly and can ready up
  const okT = makeGuestT('ok-1');
  const okCtrl = new GameSessionController({
    model: new CounterGameModel(),
    gameView: view,
    profile: { id: 'P-OK', nickname: 'Friend', avatar: '🐼' },
    transport: new LocalTransport(),
    startInLobby: true,
  });
  okCtrl.setJoinPassword('secret88');
  okCtrl.setTransport(okT);
  assert.equal(hostCtrl.seats[1]?.id, 'P-OK');
  assert.equal(okCtrl.getLocalSide(), 1);
  assert.equal(okCtrl.setReady(true).ok, true);
  assert.equal(hostCtrl.canStartMatch().ok, true);
});

test('GameSessionController forwards animation state changes to roomView and resets on replay', () => {
  const busyEvents = [];
  let lastCtx = null;
  const view = {
    render(state, ctx) { lastCtx = ctx; },
    destroy() {},
  };
  const roomView = {
    renderState() {},
    setTurnAnimationBusy(busy) { busyEvents.push(Boolean(busy)); },
  };
  const ctrl = new GameSessionController({
    model: new CounterGameModel(),
    gameView: view,
    roomView,
    profile: { id: 'P1', nickname: '阿明', avatar: '🦊' },
    transport: new LocalTransport(),
  });

  assert.equal(typeof lastCtx?.onAnimationStateChange, 'function');
  lastCtx.onAnimationStateChange(true);
  lastCtx.onAnimationStateChange(false);
  ctrl.resetGame();
  assert.deepEqual(busyEvents, [true, false, false]);
});

test('resolveSettlementDisplayState waits for final turn animation and explicit player approval before showing settlement modal', () => {
  // Active game -> hidden
  assert.equal(resolveSettlementDisplayState({ isEnded: false, isLobby: false, turnAnimBusy: false, settlementApproved: false }), 'hidden');

  // Game just ended while final turn animation is still running -> wait for turn to finish
  assert.equal(resolveSettlementDisplayState({ isEnded: true, isLobby: false, turnAnimBusy: true, settlementApproved: false }), 'resolving');

  // Final turn finished, player has NOT agreed yet -> show non-blocking confirmation prompt (NOT modal!)
  assert.equal(resolveSettlementDisplayState({ isEnded: true, isLobby: false, turnAnimBusy: false, settlementApproved: false }), 'awaiting_approval');

  // Even if approved somehow while resolving, still finish turn animation first
  assert.equal(resolveSettlementDisplayState({ isEnded: true, isLobby: false, turnAnimBusy: true, settlementApproved: true }), 'resolving');

  // Final turn finished AND player clicked to agree -> open full settlement modal
  assert.equal(resolveSettlementDisplayState({ isEnded: true, isLobby: false, turnAnimBusy: false, settlementApproved: true }), 'modal');

  // Back in lobby -> hidden
  assert.equal(resolveSettlementDisplayState({ isEnded: true, isLobby: true, turnAnimBusy: false, settlementApproved: true }), 'hidden');
});
