import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { createPRNG } from '../../src/core/prng.js';
import { nowMs } from '../../src/core/ai/aiCore.js';
import { chooseAction } from '../../src/core/ai/cardGamesAI.js';

import { BigTwoModel, evaluateBigTwoHand, canBeatBigTwo } from '../../src/games/big-two/BigTwoModel.js';
import { SevensModel } from '../../src/games/sevens/SevensModel.js';
import { JianHongDianModel } from '../../src/games/jian-hong-dian/JianHongDianModel.js';
import { HanafudaModel, HANAFUDA_DECK } from '../../src/games/hanafuda/HanafudaModel.js';
import { OldMaidModel } from '../../src/games/old-maid/OldMaidModel.js';
import { HeartAttackModel } from '../../src/games/heart-attack/HeartAttackModel.js';

function runTurnBasedBotMatch(gameId, model, difficulties, { seed = 42, maxSteps = 500 } = {}) {
  const rng = createPRNG(seed);
  let steps = 0;
  let maxMoveMs = 0;

  while (model.winner === null && steps < maxSteps) {
    const side = model.turn;
    const diff = difficulties[side % difficulties.length];
    const pubState = model.getPublicStateFor(side);
    const t0 = nowMs();
    // Pass NO model reference to strictly enforce Fog-of-War!
    const action = chooseAction({ gameId, state: pubState, side, difficulty: diff, rng });
    const dt = nowMs() - t0;
    if (dt > maxMoveMs) maxMoveMs = dt;

    assert.ok(action, `${gameId}: expected non-null legal action for side ${side} at step ${steps}`);
    const res = model.applyAction(action);
    assert.equal(res.ok, true, `${gameId}: illegal action ${JSON.stringify(action)} -> ${res.error}`);
    steps += 1;
  }

  assert.notEqual(model.winner, null, `${gameId}: match did not finish within ${maxSteps} steps`);
  assert.ok(maxMoveMs <= 140, `${gameId}: move exceeded 140ms budget (${maxMoveMs.toFixed(1)}ms)`);
  return { steps, winner: model.winner, maxMoveMs };
}

function runHeartAttackBotMatch(model, difficulties, { seed = 77, maxSteps = 1200 } = {}) {
  const rng = createPRNG(seed);
  let steps = 0;
  let maxMoveMs = 0;

  while (model.winner === null && steps < maxSteps) {
    let acted = false;
    // Rotate side order so slap races vary realistically across players
    const offset = Math.floor(rng() * model.playerCount);

    if (model.slapActive) {
      for (let i = 0; i < model.playerCount; i += 1) {
        const side = (offset + i) % model.playerCount;
        const pubState = model.getPublicStateFor(side);
        const t0 = nowMs();
        const action = chooseAction({
          gameId: 'heart-attack',
          state: pubState,
          side,
          difficulty: difficulties[side % difficulties.length],
          rng,
        });
        const dt = nowMs() - t0;
        if (dt > maxMoveMs) maxMoveMs = dt;
        if (action) {
          const res = model.applyAction(action);
          assert.equal(res.ok, true, `heart-attack: illegal slap ${JSON.stringify(action)} -> ${res.error}`);
          acted = true;
          steps += 1;
          break;
        }
      }
    } else {
      const side = model.turn;
      const pubState = model.getPublicStateFor(side);
      const t0 = nowMs();
      const action = chooseAction({
        gameId: 'heart-attack',
        state: pubState,
        side,
        difficulty: difficulties[side % difficulties.length],
        rng,
      });
      const dt = nowMs() - t0;
      if (dt > maxMoveMs) maxMoveMs = dt;
      assert.ok(action, `heart-attack: expected flip action for turn side ${side}`);
      const res = model.applyAction(action);
      assert.equal(res.ok, true, `heart-attack: illegal flip ${JSON.stringify(action)} -> ${res.error}`);
      acted = true;
      steps += 1;
    }

    assert.equal(acted, true, `heart-attack: stalled at step ${steps}`);
  }

  assert.notEqual(model.winner, null, `heart-attack: match did not finish within ${maxSteps} steps`);
  assert.ok(maxMoveMs <= 140, `heart-attack: move exceeded 140ms budget (${maxMoveMs.toFixed(1)}ms)`);
  return { steps, winner: model.winner, maxMoveMs };
}

describe('cardGamesAI — full bot-vs-bot completion across all 6 games', () => {
  it('completes Big Two 2P & 4P matches across easy/medium/hard', () => {
    for (const [playerCount, diffs, seed] of [
      [2, ['easy', 'medium'], 101],
      [2, ['hard', 'hard'], 202],
      [4, ['easy', 'medium', 'hard', 'hard'], 303],
      [4, ['hard', 'hard', 'medium', 'easy'], 404],
    ]) {
      const model = new BigTwoModel({ playerCount, seed });
      runTurnBasedBotMatch('big-two', model, diffs, { seed: seed + 10 });
    }
  });

  it('completes Sevens 2P & 4P matches across easy/medium/hard', () => {
    for (const [playerCount, diffs, seed] of [
      [2, ['easy', 'hard'], 111],
      [2, ['hard', 'medium'], 222],
      [4, ['easy', 'medium', 'hard', 'hard'], 333],
      [4, ['hard', 'hard', 'hard', 'medium'], 444],
    ]) {
      const model = new SevensModel({ playerCount, seed });
      runTurnBasedBotMatch('sevens', model, diffs, { seed: seed + 10 });
    }
  });

  it('completes Jian Hong Dian 2P & 4P matches across easy/medium/hard', () => {
    for (const [playerCount, diffs, seed] of [
      [2, ['easy', 'hard'], 501],
      [2, ['hard', 'hard'], 502],
      [4, ['easy', 'medium', 'hard', 'hard'], 503],
      [4, ['medium', 'hard', 'hard', 'easy'], 504],
    ]) {
      const model = new JianHongDianModel({ playerCount, seed });
      runTurnBasedBotMatch('jian-hong-dian', model, diffs, { seed: seed + 10 });
    }
  });

  it('completes Hanafuda 2P matches across easy/medium/hard', () => {
    for (const [diffs, seed] of [
      [['easy', 'medium'], 601],
      [['medium', 'hard'], 602],
      [['hard', 'hard'], 603],
      [['hard', 'easy'], 604],
    ]) {
      const model = new HanafudaModel({ seed });
      runTurnBasedBotMatch('hanafuda', model, diffs, { seed: seed + 10 });
    }
  });

  it('completes Old Maid 2P & 4P matches across easy/medium/hard', () => {
    for (const [playerCount, diffs, seed] of [
      [2, ['easy', 'hard'], 701],
      [2, ['medium', 'medium'], 702],
      [4, ['easy', 'medium', 'hard', 'hard'], 703],
      [4, ['hard', 'hard', 'medium', 'easy'], 704],
    ]) {
      const model = new OldMaidModel({ playerCount, seed });
      runTurnBasedBotMatch('old-maid', model, diffs, { seed: seed + 10, maxSteps: 800 });
    }
  });

  it('completes Heart Attack 2P & 4P matches across easy/medium/hard', () => {
    for (const [playerCount, diffs, seed, extra] of [
      [2, ['easy', 'hard'], 801, {}],
      [2, ['hard', 'medium'], 802, { enableDoubleMatch: true }],
      [4, ['easy', 'medium', 'hard', 'hard'], 803, {}],
      [4, ['hard', 'hard', 'medium', 'easy'], 804, { enableDoubleMatch: true, enableSandwich: true }],
    ]) {
      const model = new HeartAttackModel({ playerCount, seed, ...extra });
      runHeartAttackBotMatch(model, diffs, { seed: seed + 10 });
    }
  });
});

describe('cardGamesAI — tactical intelligence checks', () => {
  it('Big Two: turn 1 always includes starterCardId', () => {
    for (let seed = 1; seed <= 8; seed += 1) {
      const model = new BigTwoModel({ playerCount: 4, seed });
      const side = model.turn;
      const state = model.getPublicStateFor(side);
      const action = chooseAction({
        gameId: 'big-two',
        state,
        side,
        difficulty: 'hard',
        rng: createPRNG(seed),
      });
      assert.equal(action.type, 'play');
      assert.ok(action.cardIds.includes(state.starterCardId), 'First play must include starterCardId');
      assert.equal(model.applyAction(action).ok, true);
    }
  });

  it('Big Two: beats pairs and 5-card straights/full houses accurately', () => {
    // 1. Beat a pair of 6s with pair of 9s rather than passing
    const model = new BigTwoModel({ playerCount: 2, seed: 10 });
    const data = model.serialize();
    data.mustIncludeStarter = false;
    data.turn = 0;
    data.tablePlay = {
      side: 1,
      cards: [{ id: 'clubs-6', suit: 'clubs', rank: 6 }, { id: 'hearts-6', suit: 'hearts', rank: 6 }],
      combo: evaluateBigTwoHand([
        { id: 'clubs-6', suit: 'clubs', rank: 6 },
        { id: 'hearts-6', suit: 'hearts', rank: 6 },
      ]),
    };
    data.hands = [
      [
        { id: 'clubs-9', suit: 'clubs', rank: 9 },
        { id: 'spades-9', suit: 'spades', rank: 9 },
        { id: 'diamonds-4', suit: 'diamonds', rank: 4 },
      ],
      [
        { id: 'clubs-10', suit: 'clubs', rank: 10 },
        { id: 'diamonds-10', suit: 'diamonds', rank: 10 },
      ],
    ];
    model.deserialize(data);

    const pairAction = chooseAction({
      gameId: 'big-two',
      state: model.getPublicStateFor(0),
      side: 0,
      difficulty: 'hard',
      rng: createPRNG(1),
    });
    assert.equal(pairAction.type, 'play');
    assert.equal(pairAction.cardIds.length, 2);
    assert.equal(model.applyAction(pairAction).ok, true);

    // 2. Beat a 5-card straight (3-4-5-6-7) with a higher straight (5-6-7-8-9)
    const straightLow = [
      { id: 'clubs-3', suit: 'clubs', rank: 3 },
      { id: 'diamonds-4', suit: 'diamonds', rank: 4 },
      { id: 'hearts-5', suit: 'hearts', rank: 5 },
      { id: 'spades-6', suit: 'spades', rank: 6 },
      { id: 'clubs-7', suit: 'clubs', rank: 7 },
    ];
    data.tablePlay = {
      side: 1,
      cards: straightLow,
      combo: evaluateBigTwoHand(straightLow),
    };
    data.hands = [
      [
        { id: 'clubs-5', suit: 'clubs', rank: 5 },
        { id: 'diamonds-6', suit: 'diamonds', rank: 6 },
        { id: 'hearts-7', suit: 'hearts', rank: 7 },
        { id: 'spades-8', suit: 'spades', rank: 8 },
        { id: 'hearts-9', suit: 'hearts', rank: 9 },
        { id: 'clubs-4', suit: 'clubs', rank: 4 },
      ],
      [{ id: 'spades-13', suit: 'spades', rank: 13 }, { id: 'hearts-13', suit: 'hearts', rank: 13 }],
    ];
    model.deserialize(data);

    const straightAction = chooseAction({
      gameId: 'big-two',
      state: model.getPublicStateFor(0),
      side: 0,
      difficulty: 'hard',
      rng: createPRNG(2),
    });
    assert.equal(straightAction.type, 'play');
    assert.equal(straightAction.cardIds.length, 5);
    const chosenCards = model.hands[0].filter((c) => straightAction.cardIds.includes(c.id));
    assert.equal(canBeatBigTwo(evaluateBigTwoHand(chosenCards), data.tablePlay.combo), true);
    assert.equal(model.applyAction(straightAction).ok, true);
  });

  it('Big Two: avoids leading weak single when opponent has 1 card left', () => {
    const model = new BigTwoModel({ playerCount: 2, seed: 12 });
    const data = model.serialize();
    data.mustIncludeStarter = false;
    data.tablePlay = null;
    data.turn = 0;
    data.hands = [
      [
        { id: 'clubs-3', suit: 'clubs', rank: 3 },
        { id: 'diamonds-7', suit: 'diamonds', rank: 7 },
        { id: 'hearts-7', suit: 'hearts', rank: 7 },
        { id: 'spades-2', suit: 'spades', rank: 2 },
      ],
      [{ id: 'hearts-13', suit: 'hearts', rank: 13 }],
    ];
    model.deserialize(data);

    const action = chooseAction({
      gameId: 'big-two',
      state: model.getPublicStateFor(0),
      side: 0,
      difficulty: 'hard',
      rng: createPRNG(3),
    });
    assert.equal(action.type, 'play');
    assert.notDeepEqual(action.cardIds, ['clubs-3'], 'Should not lead weak single 3 against 1-card opponent');
    assert.equal(model.applyAction(action).ok, true);
  });

  it('Big Two: strategically passes early rather than burning a 2, and uses monster to beat 2♠ when urgent', () => {
    const model = new BigTwoModel({ playerCount: 2, seed: 15 });
    const data = model.serialize();
    data.mustIncludeStarter = false;
    data.turn = 0;
    // Early game: opponent has 10 cards, leads K♠; we only have low cards + 2♠
    data.tablePlay = {
      side: 1,
      cards: [{ id: 'spades-13', suit: 'spades', rank: 13 }],
      combo: evaluateBigTwoHand([{ id: 'spades-13', suit: 'spades', rank: 13 }]),
    };
    data.hands = [
      [
        { id: 'clubs-3', suit: 'clubs', rank: 3 },
        { id: 'diamonds-4', suit: 'diamonds', rank: 4 },
        { id: 'hearts-5', suit: 'hearts', rank: 5 },
        { id: 'clubs-6', suit: 'clubs', rank: 6 },
        { id: 'diamonds-7', suit: 'diamonds', rank: 7 },
        { id: 'hearts-8', suit: 'hearts', rank: 8 },
        { id: 'spades-9', suit: 'spades', rank: 9 },
        { id: 'spades-2', suit: 'spades', rank: 2 },
      ],
      Array.from({ length: 10 }, (_, i) => ({ id: `clubs-${(i % 10) + 3}`, suit: 'clubs', rank: (i % 10) + 3 })),
    ];
    model.deserialize(data);

    const passAction = chooseAction({
      gameId: 'big-two',
      state: model.getPublicStateFor(0),
      side: 0,
      difficulty: 'hard',
      rng: createPRNG(13),
    });
    assert.deepEqual(passAction, { type: 'pass', side: 0 });

    // Urgent bomb: opponent has 1 card left and played 2♠; we hold four 5s + kicker
    data.tablePlay = {
      side: 1,
      cards: [{ id: 'spades-2', suit: 'spades', rank: 2 }],
      combo: evaluateBigTwoHand([{ id: 'spades-2', suit: 'spades', rank: 2 }]),
    };
    data.hands = [
      [
        { id: 'clubs-5', suit: 'clubs', rank: 5 },
        { id: 'diamonds-5', suit: 'diamonds', rank: 5 },
        { id: 'hearts-5', suit: 'hearts', rank: 5 },
        { id: 'spades-5', suit: 'spades', rank: 5 },
        { id: 'clubs-3', suit: 'clubs', rank: 3 },
        { id: 'hearts-1', suit: 'hearts', rank: 1 },
      ],
      [{ id: 'diamonds-10', suit: 'diamonds', rank: 10 }],
    ];
    model.deserialize(data);

    const bombAction = chooseAction({
      gameId: 'big-two',
      state: model.getPublicStateFor(0),
      side: 0,
      difficulty: 'hard',
      rng: createPRNG(14),
    });
    assert.equal(bombAction.type, 'play');
    assert.equal(bombAction.cardIds.length, 5);
    assert.equal(model.applyAction(bombAction).ok, true);
  });

  it('Sevens: plays spades-7 on turn 1 and covers lowest-rank card on hard', () => {
    const model = new SevensModel({ playerCount: 4, seed: 25 });
    const starter = model.turn;
    const firstAction = chooseAction({
      gameId: 'sevens',
      state: model.getPublicStateFor(starter),
      side: starter,
      difficulty: 'hard',
      rng: createPRNG(4),
    });
    assert.deepEqual(firstAction, { type: 'play', side: starter, cardId: 'spades-7' });
    assert.equal(model.applyAction(firstAction).ok, true);

    // Construct a cover situation (no playable cards)
    const data = model.serialize();
    data.isFirstMove = false;
    data.turn = 0;
    data.lanes = { spades: { low: 7, high: 7 }, hearts: null, diamonds: null, clubs: null };
    data.hands[0] = [
      { id: 'hearts-2', suit: 'hearts', rank: 2 },
      { id: 'diamonds-10', suit: 'diamonds', rank: 10 },
      { id: 'clubs-13', suit: 'clubs', rank: 13 },
    ];
    model.deserialize(data);

    const coverAction = chooseAction({
      gameId: 'sevens',
      state: model.getPublicStateFor(0),
      side: 0,
      difficulty: 'hard',
      rng: createPRNG(5),
    });
    assert.deepEqual(coverAction, { type: 'cover', side: 0, cardId: 'hearts-2' });
    assert.equal(model.applyAction(coverAction).ok, true);
  });

  it('Sevens: prefers unblocking own deeper cards over releasing a blocker card on hard', () => {
    const model = new SevensModel({ playerCount: 2, seed: 30 });
    const data = model.serialize();
    data.isFirstMove = false;
    data.turn = 0;
    data.lanes = {
      spades: { low: 7, high: 7 },
      hearts: { low: 7, high: 7 },
      diamonds: null,
      clubs: null,
    };
    // Can play spades-6 (holds spades-5, spades-3 -> unblocks own run!)
    // OR hearts-8 (holds NO hearts above 8 -> holding hearts-8 blocks opponent's 9..K!)
    data.hands[0] = [
      { id: 'spades-6', suit: 'spades', rank: 6 },
      { id: 'spades-5', suit: 'spades', rank: 5 },
      { id: 'spades-3', suit: 'spades', rank: 3 },
      { id: 'hearts-8', suit: 'hearts', rank: 8 },
    ];
    model.deserialize(data);

    const action = chooseAction({
      gameId: 'sevens',
      state: model.getPublicStateFor(0),
      side: 0,
      difficulty: 'hard',
      rng: createPRNG(6),
    });
    assert.deepEqual(action, { type: 'play', side: 0, cardId: 'spades-6' });
  });

  it('Jian Hong Dian: prefers capturing Red Ace (20pts) over black card', () => {
    const model = new JianHongDianModel({ playerCount: 2, seed: 40 });
    const data = model.serialize();
    data.turn = 0;
    data.phase = 'play_hand';
    data.field = [
      { id: 'hearts-1', suit: 'hearts', rank: 1 }, // Red Ace = 20 pts!
      { id: 'clubs-4', suit: 'clubs', rank: 4 },   // Black 4 = 0 pts
    ];
    data.hands[0] = [
      { id: 'spades-6', suit: 'spades', rank: 6 }, // matches clubs-4 (0 pts)
      { id: 'spades-9', suit: 'spades', rank: 9 }, // matches hearts-1 (20 pts!)
    ];
    model.deserialize(data);

    const playAction = chooseAction({
      gameId: 'jian-hong-dian',
      state: model.getPublicStateFor(0),
      side: 0,
      difficulty: 'hard',
      rng: createPRNG(7),
    });
    assert.deepEqual(playAction, { type: 'playCard', side: 0, cardId: 'spades-9' });

    // Also test choose_hand_match between Red Ace (20pts) and Black Ace (0pts)
    data.phase = 'choose_hand_match';
    data.pendingCard = { id: 'spades-9', suit: 'spades', rank: 9 };
    data.field = [
      { id: 'clubs-1', suit: 'clubs', rank: 1 },
      { id: 'diamonds-1', suit: 'diamonds', rank: 1 },
    ];
    data.matchCandidates = ['clubs-1', 'diamonds-1'];
    model.deserialize(data);

    const matchAction = chooseAction({
      gameId: 'jian-hong-dian',
      state: model.getPublicStateFor(0),
      side: 0,
      difficulty: 'hard',
      rng: createPRNG(8),
    });
    assert.deepEqual(matchAction, { type: 'chooseMatch', side: 0, fieldCardId: 'diamonds-1' });
    assert.equal(model.applyAction(matchAction).ok, true);

    // Safe discard check: avoid discarding black 9 (feeds unseen Red Aces = 40pts!) when black 3 (feeds unseen Red 7s = 14pts) is available
    data.phase = 'play_hand';
    data.pendingCard = null;
    data.matchCandidates = [];
    data.field = [{ id: 'clubs-12', suit: 'clubs', rank: 12 }];
    data.captured = [[], []];
    data.hands[0] = [
      { id: 'spades-9', suit: 'spades', rank: 9 },
      { id: 'clubs-3', suit: 'clubs', rank: 3 },
      { id: 'hearts-1', suit: 'hearts', rank: 1 },
    ];
    model.deserialize(data);

    const discardAction = chooseAction({
      gameId: 'jian-hong-dian',
      state: model.getPublicStateFor(0),
      side: 0,
      difficulty: 'hard',
      rng: createPRNG(15),
    });
    assert.deepEqual(discardAction, { type: 'playCard', side: 0, cardId: 'clubs-3' });
  });

  it('Hanafuda: completes Hanami-zake yaku and handles koi-koi decisions smartly', () => {
    const cardById = new Map(HANAFUDA_DECK.map((c) => [c.id, { ...c }]));
    const model = new HanafudaModel({ seed: 50 });
    const data = model.serialize();
    data.turn = 0;
    data.phase = 'play_hand';
    data.captured[0] = [cardById.get('3-1')]; // Cherry Curtain (櫻上幕)
    data.captured[1] = [];
    data.field = [
      cardById.get('9-1'), // Sake Cup (菊上酒盃) -> completes 5pt Hanami-zake!
      cardById.get('1-3'), // Pine chaff
    ];
    data.hands[0] = [
      cardById.get('1-4'), // matches pine chaff
      cardById.get('9-3'), // matches sake cup!
    ];
    model.deserialize(data);

    const playAction = chooseAction({
      gameId: 'hanafuda',
      state: model.getPublicStateFor(0),
      side: 0,
      difficulty: 'hard',
      rng: createPRNG(9),
    });
    assert.equal(playAction.type, 'playHand');
    assert.equal(playAction.cardId, '9-3');

    // Koi-Koi decision: with >= 5 pts (Hanami-zake), hard takes shobu immediately
    data.phase = 'koikoi_choice';
    data.captured[0] = [cardById.get('3-1'), cardById.get('9-1')];
    data.hands[0] = [cardById.get('1-4'), cardById.get('2-4'), cardById.get('4-4'), cardById.get('5-4')];
    model.deserialize(data);

    const shobuDecision = chooseAction({
      gameId: 'hanafuda',
      state: model.getPublicStateFor(0),
      side: 0,
      difficulty: 'hard',
      rng: createPRNG(10),
    });
    assert.deepEqual(shobuDecision, { type: 'decision', choice: 'shobu' });

    // Koi-Koi decision: with 1 pt (5 animals), 4 cards in hand, and 0 opponent threat -> hard calls koikoi
    data.captured[0] = [
      cardById.get('2-1'),
      cardById.get('4-1'),
      cardById.get('5-1'),
      cardById.get('8-2'),
      cardById.get('11-2'),
    ];
    data.captured[1] = [cardById.get('1-3'), cardById.get('2-3')];
    model.deserialize(data);

    const koikoiDecision = chooseAction({
      gameId: 'hanafuda',
      state: model.getPublicStateFor(0),
      side: 0,
      difficulty: 'hard',
      rng: createPRNG(11),
    });
    assert.deepEqual(koikoiDecision, { type: 'decision', choice: 'koikoi' });
    assert.equal(model.applyAction(koikoiDecision).ok, true);
  });

  it('Heart Attack: slaps when active, returns null after already slapping, flips on own turn', () => {
    const model = new HeartAttackModel({ playerCount: 3, seed: 88 });
    // Before slap: turn 0 flips, non-turn 1 returns null
    assert.deepEqual(
      chooseAction({ gameId: 'heart-attack', state: model.getPublicStateFor(0), side: 0 }),
      { type: 'flip', side: 0 },
    );
    assert.equal(
      chooseAction({ gameId: 'heart-attack', state: model.getPublicStateFor(1), side: 1 }),
      null,
    );

    // Trigger slapActive on state
    const data = model.serialize();
    data.centerPile = [{ id: 'spades-1', suit: 'spades', rank: 1 }];
    data.calledRank = 1;
    data.slapActive = true;
    data.slapReason = 'rank';
    data.slapOrder = [0];
    data.pileSeq = 5;
    model.deserialize(data);

    // Side 0 already slapped -> returns null
    assert.equal(
      chooseAction({ gameId: 'heart-attack', state: model.getPublicStateFor(0), side: 0 }),
      null,
    );
    // Side 1 has not slapped yet -> returns slap with matching pileSeq
    const slap1 = chooseAction({ gameId: 'heart-attack', state: model.getPublicStateFor(1), side: 1 });
    assert.deepEqual(slap1, { type: 'slap', side: 1, pileSeq: 5 });
    assert.equal(model.applyAction(slap1).ok, true);
  });

  it('Edge cases: returns null when game ended, wrong turn, or unknown gameId', () => {
    const model = new BigTwoModel({ playerCount: 2, seed: 99 });
    const otherSide = 1 - model.turn;
    assert.equal(
      chooseAction({ gameId: 'big-two', state: model.getPublicStateFor(otherSide), side: otherSide }),
      null,
    );
    assert.equal(
      chooseAction({ gameId: 'unknown-game', state: model.getPublicStateFor(0), side: 0 }),
      null,
    );

    const endedState = { ...model.getPublicStateFor(0), winner: 0 };
    assert.equal(
      chooseAction({ gameId: 'big-two', state: endedState, side: 0 }),
      null,
    );
  });
});
