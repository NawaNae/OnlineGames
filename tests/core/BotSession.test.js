import test from 'node:test';
import assert from 'node:assert/strict';
import { BaseGameModel } from '../../src/core/BaseGameModel.js';
import { GameSessionController } from '../../src/core/GameSessionController.js';
import { LocalTransport } from '../../src/core/network/LocalTransport.js';
import {
  BOT_DIFFICULTIES,
  BOT_DIFFICULTY_LABELS,
  normalizeDifficulty,
  createBotSeat,
  pickWeightedByDifficulty,
} from '../../src/core/ai/aiCore.js';

class BotTestGameModel extends BaseGameModel {
  constructor({ playerCount = 2 } = {}) {
    super('bot-test');
    this.reset({ playerCount });
  }
  reset({ playerCount = 2 } = {}) {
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
  getPublicStateFor(viewerSide) {
    return {
      ...this.getState(),
      viewerSideUsed: viewerSide,
    };
  }
  applyAction(action) {
    if (this.winner !== null) return { ok: false, error: 'ended' };
    if (action.type !== 'step') return { ok: false, error: 'unknown' };
    const side = action.side ?? this.turn;
    if (side !== this.turn) return { ok: false, error: 'not your turn' };
    this.moves.push(side);
    if (this.moves.length >= 6) {
      this.winner = side;
    } else {
      this.turn = (this.turn + 1) % this.playerCount;
    }
    return { ok: true };
  }
  serialize() {
    return this.getState();
  }
  deserialize(data) {
    this.playerCount = data.playerCount ?? 2;
    this.turn = data.turn ?? 0;
    this.moves = [...(data.moves || [])];
    this.winner = data.winner ?? null;
  }
}

test('aiCore normalizes difficulties, creates bot seat metadata, and picks weighted actions', () => {
  assert.deepEqual(BOT_DIFFICULTIES, ['easy', 'medium', 'hard']);
  assert.equal(BOT_DIFFICULTY_LABELS.easy, '簡單');
  assert.equal(BOT_DIFFICULTY_LABELS.medium, '中等');
  assert.equal(BOT_DIFFICULTY_LABELS.hard, '困難');

  assert.equal(normalizeDifficulty('HARD'), 'hard');
  assert.equal(normalizeDifficulty('invalid'), 'medium');

  const bot = createBotSeat(1, 'hard');
  assert.equal(bot.isBot, true);
  assert.equal(bot.botDifficulty, 'hard');
  assert.equal(bot.ready, true);
  assert.ok(bot.id.startsWith('BOT-'));
  assert.ok(bot.nickname.includes('電腦'));

  const candidates = [
    { action: 'best', score: 100 },
    { action: 'mid', score: 50 },
    { action: 'worst', score: -20 },
  ];
  // Hard always picks top action (or tie-breaks among near-equal top)
  assert.equal(pickWeightedByDifficulty(candidates, 'hard', () => 0.5), 'best');
  // Easy can pick lower-scored candidates depending on rng
  const easyPicked = new Set();
  for (let i = 0; i < 20; i += 1) {
    easyPicked.add(pickWeightedByDifficulty(candidates, 'easy', () => i / 20));
  }
  assert.ok(easyPicked.size >= 2);
});

test('GameSessionController supports local bot seats, fog-of-war viewSide=0, auto-moves, and human-aligned undo', async () => {
  const model = new BotTestGameModel({ playerCount: 2 });
  let lastRenderState = null;
  let lastRenderCtx = null;
  const view = {
    render(st, ctx) {
      lastRenderState = st;
      lastRenderCtx = ctx;
    },
    destroy() {},
  };

  const botResolver = ({ side, difficulty }) => ({ type: 'step', side, _diff: difficulty });

  const ctrl = new GameSessionController({
    model,
    gameView: view,
    profile: { id: 'P-HUMAN', nickname: '阿明', avatar: '🦊' },
    transport: new LocalTransport(),
    startInLobby: true,
    botDelayMs: 0,
    botActionResolver: botResolver,
  });

  // Configure seat 1 as hard computer player in local mode
  assert.equal(ctrl.setSeatBot(1, { enabled: true, difficulty: 'hard' }).ok, true);
  const roster = ctrl.getPlayerRoster();
  assert.equal(roster[0].isBot, false);
  assert.equal(roster[1].isBot, true);
  assert.equal(roster[1].botDifficulty, 'hard');

  // Start match -> single human vs bot -> effective viewSide should be 0 (fog-of-war safe!)
  assert.equal(ctrl.startMatch().ok, true);
  assert.equal(ctrl.getViewSide(), 0);
  assert.equal(lastRenderState.viewerSideUsed, 0);
  assert.equal(lastRenderCtx.localSide, 0);

  // Human plays seat 0 -> bot seat 1 automatically responds!
  assert.equal(ctrl.dispatchAction({ type: 'step' }).ok, true);
  await new Promise((r) => setTimeout(r, 25));

  assert.deepEqual(model.getState().moves, [0, 1]);
  assert.equal(model.getState().turn, 0);

  // Undo in local vs bot pops back to human's previous turn (undoing both bot's reply and human's move!)
  assert.equal(ctrl.requestUndo().ok, true);
  assert.deepEqual(model.getState().moves, []);
  assert.equal(model.getState().turn, 0);

  ctrl.destroy();
});

test('GameSessionController supports bots in P2P host rooms and syncs bot actions to guests', async () => {
  const peers = new Map();
  const hostMsgHandlers = [];
  const hostT = {
    mode: 'webrtc-room',
    role: 'host',
    state: 'connected',
    attachPeer(pid, gt) { peers.set(pid, gt); },
    send(raw) { for (const gt of peers.values()) gt._deliver(raw); },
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
      send(raw) { hostT._deliverFrom(pid, raw); },
      onMessage(cb) { handlers.push(cb); return () => {}; },
      onStateChange() { return () => {}; },
      _deliver(raw) { handlers.forEach((cb) => cb(raw, 'host')); },
      disconnect() {},
    };
    hostT.attachPeer(pid, gt);
    return gt;
  };

  const g1T = makeGuestT('c1');
  const view = { render() {}, destroy() {} };
  const botResolver = ({ side }) => ({ type: 'step', side });

  const hostCtrl = new GameSessionController({
    model: new BotTestGameModel({ playerCount: 3 }),
    gameView: view,
    profile: { id: 'P-HOST', nickname: '房主', avatar: '🦁' },
    transport: hostT,
    startInLobby: true,
    botDelayMs: 0,
    botActionResolver: botResolver,
  });
  const g1Ctrl = new GameSessionController({
    model: new BotTestGameModel({ playerCount: 3 }),
    gameView: view,
    profile: { id: 'P-G1', nickname: '好友', avatar: '🐼' },
    transport: g1T,
    startInLobby: true,
    botDelayMs: 0,
    botActionResolver: botResolver,
  });

  // Seat 0 = Host, Seat 1 = Guest1, Seat 2 = empty -> cannot start yet
  assert.equal(hostCtrl.canStartMatch().ok, false);

  // Host adds a Medium bot into empty Seat 2
  assert.equal(hostCtrl.setSeatBot(2, { enabled: true, difficulty: 'medium' }).ok, true);
  assert.equal(hostCtrl.seats[2]?.isBot, true);
  assert.equal(hostCtrl.seats[2]?.ready, true);
  // Guest receives updated roster showing bot in seat 2
  assert.equal(g1Ctrl.getPlayerRoster()[2]?.isBot, true);
  assert.equal(g1Ctrl.getPlayerRoster()[2]?.botDifficulty, 'medium');

  // Guest readies up -> Host can start!
  g1Ctrl.setReady(true);
  assert.equal(hostCtrl.canStartMatch().ok, true);
  assert.equal(hostCtrl.startMatch().ok, true);

  // Seat 0 (Host) moves, Seat 1 (Guest) moves -> Seat 2 (Bot) auto-moves on Host and syncs to Guest!
  assert.equal(hostCtrl.dispatchAction({ type: 'step' }).ok, true);
  assert.equal(g1Ctrl.dispatchAction({ type: 'step' }).ok, true);
  await new Promise((r) => setTimeout(r, 25));

  assert.deepEqual(hostCtrl.model.getState().moves, [0, 1, 2]);
  assert.deepEqual(g1Ctrl.model.getState().moves, [0, 1, 2]);
  assert.equal(hostCtrl.model.getState().turn, 0);

  // Guest cannot modify bots
  assert.equal(g1Ctrl.setSeatBot(2, { enabled: false }).ok, false);

  // Host can remove bot in lobby
  hostCtrl.returnToLobby();
  assert.equal(hostCtrl.setSeatBot(2, { enabled: false }).ok, true);
  assert.equal(hostCtrl.seats[2], null);
  assert.equal(g1Ctrl.seats[2], null);

  hostCtrl.destroy();
  g1Ctrl.destroy();
});
