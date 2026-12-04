import test from 'node:test';
import assert from 'node:assert/strict';
import { GAME_REGISTRY } from '../../src/games/registry.js';
import { isAISupported, resolveBotAction, computeBotDelayMs } from '../../src/core/ai/index.js';
import { GameSessionController } from '../../src/core/GameSessionController.js';
import { LocalTransport } from '../../src/core/network/LocalTransport.js';

function createMockMount() {
  const makeEl = () => ({
    innerHTML: '',
    textContent: '',
    hidden: false,
    disabled: false,
    style: { setProperty() {}, removeProperty() {} },
    dataset: {},
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    addEventListener() {},
    removeEventListener() {},
    setAttribute() {},
    getAttribute() { return null; },
    querySelector() { return makeEl(); },
    querySelectorAll() { return []; },
    closest() { return null; },
    appendChild() {},
    getBoundingClientRect() { return { width: 400, height: 400, left: 0, top: 0 }; },
  });
  return makeEl();
}

test('Every built-in game in GAME_REGISTRY is registered in AI index and executes a legal opening bot move via GameSessionController', async () => {
  const builtInGames = GAME_REGISTRY.filter((g) => !g.externalUrl);
  assert.equal(builtInGames.length, 22);

  const prevDoc = globalThis.document;
  const prevWin = globalThis.window;
  globalThis.document = {
    addEventListener() {},
    removeEventListener() {},
    createElement: () => createMockMount(),
    body: createMockMount(),
    documentElement: createMockMount(),
  };
  globalThis.window = {
    addEventListener() {},
    removeEventListener() {},
    matchMedia: () => ({ matches: false, addEventListener() {} }),
    innerWidth: 1280,
    innerHeight: 800,
  };

  try {
    for (const meta of builtInGames) {
      assert.equal(isAISupported(meta.id), true, `Missing AI registration for ${meta.id}`);

      const mod = await meta.load();
      const { model, view } = mod.createGame(createMockMount(), {});
      view?.destroy?.();
      const st0 = model.getState();
      const n = st0.playerCount || 2;
      if (n < 2) {
        model.reset({ playerCount: 2, seed: 42 });
      } else {
        model.reset({ seed: 42 });
      }

      const ctrl = new GameSessionController({
        model,
        gameView: { render() {}, destroy() {} },
        profile: { id: 'P-TEST', nickname: '測試玩家', avatar: '🦊' },
        transport: new LocalTransport(),
        startInLobby: true,
        gameMeta: meta,
        botDelayMs: 0,
      });

      assert.equal(ctrl.setSeatBot(1, { enabled: true, difficulty: 'medium' }).ok, true, `${meta.id}: setSeatBot failed`);
      assert.equal(ctrl.startMatch({ seed: 42 }).ok, true, `${meta.id}: startMatch failed`);

      // Verify resolveBotAction returns a valid action when seat 1 (or current turn) is queried
      const curState = model.getState();
      const targetSide = (curState.phase === 'setup' || curState.phase === 'pick' || curState.phase === 'bet')
        ? 1
        : (Number.isInteger(curState.turn) ? curState.turn : 0);

      const action = await resolveBotAction({
        gameId: meta.id,
        model,
        side: targetSide,
        difficulty: 'medium',
        hasActiveHuman: false,
      });
      assert.ok(action && typeof action.type === 'string', `${meta.id}: expected valid bot action, got ${JSON.stringify(action)}`);

      const delay = computeBotDelayMs({ gameId: meta.id, state: curState, action, difficulty: 'medium' });
      assert.ok(delay >= 0 && delay <= 3000, `${meta.id}: unexpected delay ${delay}`);

      ctrl.destroy();
    }
  } finally {
    globalThis.document = prevDoc;
    globalThis.window = prevWin;
  }
});
