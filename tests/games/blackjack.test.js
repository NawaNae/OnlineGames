import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BlackjackModel,
  BJ_VALID_PLAYER_COUNTS,
  INITIAL_CHIPS,
  evaluateBlackjackHand,
} from '../../src/games/blackjack/BlackjackModel.js';
import { createGame } from '../../src/games/blackjack/index.js';

function card(suit, rank, copy = 0) {
  return { id: `d${copy}-${suit}-${rank}`, suit, rank };
}

test('evaluateBlackjackHand accurately scores numbers, faces, soft/hard aces, blackjack, bust, and 5-card charlie', () => {
  // Natural Blackjack (A + K)
  const bj = evaluateBlackjackHand([card('spades', 1), card('hearts', 13)]);
  assert.deepEqual(bj, {
    total: 21,
    isSoft: true,
    isBust: false,
    isBlackjack: true,
    isFiveCard: false,
  });

  // 3-card 21 is NOT natural blackjack
  const threeCard21 = evaluateBlackjackHand([card('spades', 7), card('hearts', 7), card('clubs', 7)]);
  assert.equal(threeCard21.total, 21);
  assert.equal(threeCard21.isBlackjack, false);
  assert.equal(threeCard21.isSoft, false);
  assert.equal(threeCard21.isBust, false);

  // Soft 17 (A + 6)
  const soft17 = evaluateBlackjackHand([card('spades', 1), card('diamonds', 6)]);
  assert.equal(soft17.total, 17);
  assert.equal(soft17.isSoft, true);

  // Hard 16 after ace reduction (A + 6 + 9)
  const hard16 = evaluateBlackjackHand([card('spades', 1), card('diamonds', 6), card('clubs', 9)]);
  assert.equal(hard16.total, 16);
  assert.equal(hard16.isSoft, false);
  assert.equal(hard16.isBust, false);

  // Multiple aces (A + A = 12 soft; A + A + 9 = 21 soft; A + A + Q = 12 hard)
  const twoAces = evaluateBlackjackHand([card('spades', 1), card('hearts', 1)]);
  assert.equal(twoAces.total, 12);
  assert.equal(twoAces.isSoft, true);

  const twoAcesQueen = evaluateBlackjackHand([card('spades', 1), card('hearts', 1), card('clubs', 12)]);
  assert.equal(twoAcesQueen.total, 12);
  assert.equal(twoAcesQueen.isSoft, false);

  // Bust
  const bust = evaluateBlackjackHand([card('spades', 10), card('hearts', 11), card('clubs', 5)]);
  assert.equal(bust.total, 25);
  assert.equal(bust.isBust, true);
  assert.equal(bust.isFiveCard, false);

  // Five-card Charlie (5 cards <= 21)
  const fiveCard = evaluateBlackjackHand([
    card('spades', 2),
    card('hearts', 3),
    card('clubs', 4),
    card('diamonds', 5),
    card('spades', 6),
  ]);
  assert.equal(fiveCard.total, 20);
  assert.equal(fiveCard.isBust, false);
  assert.equal(fiveCard.isFiveCard, true);

  // 5 cards > 21 is bust, not five-card
  const fiveBust = evaluateBlackjackHand([
    card('spades', 5),
    card('hearts', 5),
    card('clubs', 5),
    card('diamonds', 5),
    card('spades', 5),
  ]);
  assert.equal(fiveBust.total, 25);
  assert.equal(fiveBust.isBust, true);
  assert.equal(fiveBust.isFiveCard, false);
});

test('BlackjackModel initializes 4-deck shoe (208 cards), deterministic seed, options, and required BaseGameModel state fields', () => {
  assert.deepEqual(BJ_VALID_PLAYER_COUNTS, [1, 2, 3, 4]);
  assert.equal(INITIAL_CHIPS, 1000);

  const g1 = new BlackjackModel({ seed: 12345, playerCount: 3, totalRounds: 10, enableFiveCardCharlie: false });
  const g2 = new BlackjackModel({ seed: 12345, playerCount: 3, totalRounds: 10, enableFiveCardCharlie: false });

  const st1 = g1.getState();
  assert.equal(st1.playerCount, 3);
  assert.deepEqual(st1.chips, [1000, 1000, 1000]);
  assert.equal(st1.round, 1);
  assert.equal(st1.totalRounds, 10);
  assert.deepEqual(st1.options, { totalRounds: 10, enableFiveCardCharlie: false });
  assert.equal(st1.phase, 'bet');
  assert.equal(st1.winner, null);
  assert.equal(st1.shoeRemaining, 208);
  assert.equal(st1.sideLabels.length, 3);
  assert.ok(st1.turnBannerText);
  assert.ok(st1.turnBannerSub);
  assert.equal(st1.seed, 12345);

  // Deterministic shoe check
  assert.deepEqual(g1.serialize().shoe, g2.serialize().shoe);
  assert.equal(g1.serialize().shoe.length, 208);
});

test('Blackjack betting validates amounts, allows simultaneous betting, deals cards, and masks dealer hole card in getPublicStateFor', () => {
  const game = new BlackjackModel({ seed: 77, playerCount: 2 });

  // Both sides can act simultaneously during bet phase
  assert.equal(game.canSideAct(0), true);
  assert.equal(game.canSideAct(1), true);

  // Invalid bets rejected
  assert.equal(game.applyAction({ type: 'bet', side: 0, amount: 5 }).ok, false);
  assert.equal(game.applyAction({ type: 'bet', side: 0, amount: 1500 }).ok, false);
  assert.equal(game.applyAction({ type: 'bet', side: 0, amount: 50.5 }).ok, false);

  // Player 1 bets first (out of order allowed!)
  assert.equal(game.applyAction({ type: 'bet', side: 1, amount: 200 }).ok, true);
  assert.equal(game.canSideAct(1), false);
  assert.equal(game.canSideAct(0), true);
  assert.equal(game.getState().chips[1], 800);
  assert.equal(game.getState().bets[1], 200);
  assert.equal(game.getState().phase, 'bet');

  // Force deterministic non-blackjack hands on next deal
  const snap = game.serialize();
  snap.shoe = [
    card('clubs', 5),   // P0 c1
    card('clubs', 6),   // P1 c1
    card('spades', 9),  // Dealer upcard (9)
    card('hearts', 8),  // P0 c2 (total 13)
    card('hearts', 7),  // P1 c2 (total 13)
    card('spades', 10), // Dealer hole card (10 -> total 19)
    ...snap.shoe.slice(6),
  ];
  game.deserialize(snap);

  // Player 0 bets -> triggers deal and enters play phase
  assert.equal(game.applyAction({ type: 'bet', side: 0, amount: 100 }).ok, true);
  const st = game.getState();
  assert.equal(st.phase, 'play');
  assert.equal(st.turn, 0);
  assert.equal(st.hands[0].length, 2);
  assert.equal(st.hands[1].length, 2);
  assert.equal(st.dealerHand.length, 2);
  assert.equal(st.dealerEval.total, 19);

  // Public state masks dealer hole card for ALL viewers (including local null)
  for (const viewer of [null, 0, 1, -1]) {
    const pub = game.getPublicStateFor(viewer);
    assert.equal(pub.dealerHand[0].rank, 9);
    assert.equal(pub.dealerHand[1].hidden, true);
    assert.equal(pub.dealerEval.total, 9);
    assert.equal(pub.dealerHoleHidden, true);
  }

  // Only turn player can act in play phase
  assert.equal(game.canSideAct(0), true);
  assert.equal(game.canSideAct(1), false);
});

test('Blackjack allows exact all-in bet when player has fewer than 10 chips', () => {
  const game = new BlackjackModel({ seed: 10, playerCount: 1 });
  const s = game.serialize();
  s.chips = [7];
  game.deserialize(s);

  assert.equal(game.applyAction({ type: 'bet', side: 0, amount: 5 }).ok, false);
  assert.equal(game.applyAction({ type: 'bet', side: 0, amount: 7 }).ok, true);
  assert.equal(game.getState().chips[0], 0);
  assert.equal(game.getState().bets[0], 7);
});

test('Blackjack hit, stand, double, auto-21, bust, and dealer draw-to-17 settlement work accurately', () => {
  const game = new BlackjackModel({ seed: 1, playerCount: 2, totalRounds: 5 });
  const s = game.serialize();
  // Remaining shoe top -> popped from front (index 0)
  s.shoe = [
    card('clubs', 5),     // P0 c1
    card('clubs', 6),     // P1 c1
    card('spades', 10),   // Dealer upcard (10)
    card('hearts', 6),    // P0 c2 -> 11 (will double!)
    card('hearts', 10),   // P1 c2 -> 16 (will hit and bust!)
    card('spades', 6),    // Dealer hole -> 16 (must hit since P0 alive!)
    card('diamonds', 10), // P0 double draw -> 21 stood!
    card('diamonds', 9),  // P1 hit -> 25 bust!
    card('hearts', 2),    // Dealer hit -> 18 (>= 17 stops)
    ...s.shoe.slice(9),
  ];
  game.deserialize(s);

  assert.equal(game.applyAction({ type: 'bet', side: 0, amount: 100 }).ok, true);
  assert.equal(game.applyAction({ type: 'bet', side: 1, amount: 150 }).ok, true);

  // P0 doubles: bet 100 -> 200, chips 900 -> 800, draws 10 -> total 21, advances to P1
  assert.equal(game.applyAction({ type: 'double', side: 0 }).ok, true);
  let st = game.getState();
  assert.equal(st.bets[0], 200);
  assert.equal(st.chips[0], 800);
  assert.equal(st.statuses[0], 'stood');
  assert.equal(st.turn, 1);

  // P1 hits -> 25 bust -> triggers dealer resolution (dealer 16 + 2 = 18)
  assert.equal(game.applyAction({ type: 'hit', side: 1 }).ok, true);
  st = game.getState();
  assert.equal(st.phase, 'round_end');
  assert.equal(st.dealerHand.length, 3);
  assert.equal(st.dealerEval.total, 18);

  // P0 (21 vs 18): win, +200 net -> chips 800 + 400 = 1200
  assert.equal(st.outcomes[0], 'win');
  assert.equal(st.deltas[0], 200);
  assert.equal(st.chips[0], 1200);

  // P1 (bust): bust, -150 net -> chips 850
  assert.equal(st.outcomes[1], 'bust');
  assert.equal(st.deltas[1], -150);
  assert.equal(st.chips[1], 850);

  // Dealer hole card is now revealed in getPublicStateFor
  const pub = game.getPublicStateFor(0);
  assert.equal(pub.dealerHoleHidden, false);
  assert.equal(pub.dealerHand[1].hidden, undefined);
  assert.equal(pub.dealerEval.total, 18);

  // Next round transitions cleanly
  assert.equal(game.canSideAct(1), true);
  assert.equal(game.applyAction({ type: 'nextRound' }).ok, true);
  const next = game.getState();
  assert.equal(next.round, 2);
  assert.equal(next.phase, 'bet');
  assert.deepEqual(next.bets, [0, 0]);
  assert.deepEqual(next.dealerHand, []);
});

test('Blackjack double is rejected after hitting or with insufficient chips', () => {
  const game = new BlackjackModel({ seed: 2, playerCount: 1 });
  const s = game.serialize();
  s.shoe = [
    card('clubs', 4),
    card('spades', 8),
    card('hearts', 5),
    card('spades', 9),
    card('diamonds', 2),
    ...s.shoe.slice(5),
  ];
  game.deserialize(s);

  assert.equal(game.applyAction({ type: 'bet', side: 0, amount: 600 }).ok, true);
  // Chips left = 400 < bet 600 -> cannot double
  assert.equal(game.applyAction({ type: 'double', side: 0 }).ok, false);

  // Hit once -> 3 cards -> even with enough chips, cannot double
  assert.equal(game.applyAction({ type: 'hit', side: 0 }).ok, true);
  const s2 = game.serialize();
  s2.chips = [1000];
  game.deserialize(s2);
  assert.equal(game.applyAction({ type: 'double', side: 0 }).ok, false);
});

test('Natural Blackjack pays 3:2, pushes against dealer natural blackjack, and beats non-natural 21', () => {
  // Case 1: All players get natural blackjack -> immediately resolves to round_end
  const g1 = new BlackjackModel({ seed: 3, playerCount: 1, totalRounds: 5 });
  const s1 = g1.serialize();
  s1.shoe = [
    card('spades', 1),  // P0 A
    card('clubs', 10),  // Dealer 10
    card('hearts', 13), // P0 K -> Natural Blackjack!
    card('diamonds', 9), // Dealer 9 -> 19
    ...s1.shoe.slice(4),
  ];
  g1.deserialize(s1);
  assert.equal(g1.applyAction({ type: 'bet', side: 0, amount: 100 }).ok, true);
  let st = g1.getState();
  assert.equal(st.phase, 'round_end');
  assert.equal(st.outcomes[0], 'blackjack');
  assert.equal(st.deltas[0], 150);
  assert.equal(st.chips[0], 1150);

  // Case 2: Both player and dealer have natural blackjack -> push
  const g2 = new BlackjackModel({ seed: 4, playerCount: 1, totalRounds: 5 });
  const s2 = g2.serialize();
  s2.shoe = [
    card('spades', 1),
    card('clubs', 1),
    card('hearts', 12),
    card('diamonds', 13),
    ...s2.shoe.slice(4),
  ];
  g2.deserialize(s2);
  assert.equal(g2.applyAction({ type: 'bet', side: 0, amount: 100 }).ok, true);
  st = g2.getState();
  assert.equal(st.outcomes[0], 'push');
  assert.equal(st.deltas[0], 0);
  assert.equal(st.chips[0], 1000);

  // Case 3: Player hits to non-natural 21 vs Dealer natural Blackjack -> player loses
  const g3 = new BlackjackModel({ seed: 5, playerCount: 1, totalRounds: 5 });
  const s3 = g3.serialize();
  s3.shoe = [
    card('spades', 7),   // P0 7
    card('clubs', 1),    // Dealer A
    card('hearts', 7),   // P0 7 -> 14
    card('diamonds', 10), // Dealer 10 -> Natural Blackjack!
    card('clubs', 7),    // P0 hit -> 21 (non-natural) -> auto-stand -> lose to dealer BJ
    ...s3.shoe.slice(5),
  ];
  g3.deserialize(s3);
  assert.equal(g3.applyAction({ type: 'bet', side: 0, amount: 100 }).ok, true);
  assert.equal(g3.applyAction({ type: 'hit', side: 0 }).ok, true);
  st = g3.getState();
  assert.equal(st.phase, 'round_end');
  assert.equal(st.outcomes[0], 'lose');
  assert.equal(st.deltas[0], -100);
  assert.equal(st.chips[0], 900);
});

test('Five-Card Charlie wins automatically when enabled, and falls back to normal score when disabled', () => {
  // Enabled (default)
  const gOn = new BlackjackModel({ seed: 6, playerCount: 1, enableFiveCardCharlie: true });
  const sOn = gOn.serialize();
  sOn.shoe = [
    card('clubs', 2),    // P0 c1
    card('spades', 10),  // Dealer c1
    card('hearts', 3),   // P0 c2 (5)
    card('spades', 10),  // Dealer c2 (20!)
    card('diamonds', 2), // P0 hit 3 (7)
    card('clubs', 4),    // P0 hit 4 (11)
    card('hearts', 5),   // P0 hit 5 (16 -> 5-card Charlie beats dealer's 20!)
    ...sOn.shoe.slice(7),
  ];
  gOn.deserialize(sOn);
  assert.equal(gOn.applyAction({ type: 'bet', side: 0, amount: 100 }).ok, true);
  assert.equal(gOn.applyAction({ type: 'hit', side: 0 }).ok, true);
  assert.equal(gOn.applyAction({ type: 'hit', side: 0 }).ok, true);
  assert.equal(gOn.applyAction({ type: 'hit', side: 0 }).ok, true);
  const stOn = gOn.getState();
  assert.equal(stOn.phase, 'round_end');
  assert.equal(stOn.outcomes[0], 'five_card');
  assert.equal(stOn.deltas[0], 100);
  assert.equal(stOn.chips[0], 1100);

  // Disabled
  const gOff = new BlackjackModel({ seed: 6, playerCount: 1, enableFiveCardCharlie: false });
  const sOff = gOff.serialize();
  sOff.shoe = [
    card('clubs', 2),
    card('spades', 10),
    card('hearts', 3),
    card('spades', 10),
    card('diamonds', 2),
    card('clubs', 4),
    card('hearts', 5),
    ...sOff.shoe.slice(7),
  ];
  gOff.deserialize(sOff);
  assert.equal(gOff.applyAction({ type: 'bet', side: 0, amount: 100 }).ok, true);
  assert.equal(gOff.applyAction({ type: 'hit', side: 0 }).ok, true);
  assert.equal(gOff.applyAction({ type: 'hit', side: 0 }).ok, true);
  assert.equal(gOff.applyAction({ type: 'hit', side: 0 }).ok, true);
  // Still playing (16 < 21, five-card disabled)
  assert.equal(gOff.getState().phase, 'play');
  assert.equal(gOff.applyAction({ type: 'stand', side: 0 }).ok, true);
  const stOff = gOff.getState();
  assert.equal(stOff.outcomes[0], 'lose');
  assert.equal(stOff.chips[0], 900);
});

test('Dealer does not draw extra cards when all players bust, and shoe auto-reshuffles when < 32 cards remain', () => {
  const game = new BlackjackModel({ seed: 99, playerCount: 1 });
  const s = game.serialize();
  s.shoe = [
    card('clubs', 10),
    card('spades', 6),
    card('hearts', 9),
    card('spades', 6), // Dealer has 12, should NOT hit if player busts
    card('diamonds', 5), // Player busts to 24
    ...s.shoe.slice(5, 35), // Total 35 cards (> 32)
  ];
  game.deserialize(s);
  assert.equal(game.applyAction({ type: 'bet', side: 0, amount: 100 }).ok, true);
  assert.equal(game.applyAction({ type: 'hit', side: 0 }).ok, true);
  const st1 = game.getState();
  assert.equal(st1.dealerHand.length, 2); // Dealer didn't hit!
  assert.equal(st1.shoeRemaining, 30); // Now < 32!

  assert.equal(game.applyAction({ type: 'nextRound' }).ok, true);
  assert.equal(game.applyAction({ type: 'bet', side: 0, amount: 50 }).ok, true);
  const st2 = game.getState();
  assert.equal(st2.shoeSeq, 1);
  // Reshuffled to 208 cards, then dealt 4 cards (or more if instant BJ/dealer hit)
  assert.ok(st2.shoeRemaining >= 195 && st2.shoeRemaining <= 204);
});

test('Match finalizes after totalRounds or all broke: 1-player profit/loss and multi-player highest chips / draw', () => {
  // 1-player loss at final round -> winner = 'draw'
  const g1 = new BlackjackModel({ seed: 11, playerCount: 1, totalRounds: 5 });
  const s1 = g1.serialize();
  s1.round = 5;
  s1.shoe = [
    card('clubs', 10),
    card('spades', 10),
    card('hearts', 7),   // P0 17
    card('spades', 10),  // Dealer 20
    ...s1.shoe.slice(4),
  ];
  g1.deserialize(s1);
  assert.equal(g1.applyAction({ type: 'bet', side: 0, amount: 100 }).ok, true);
  assert.equal(g1.applyAction({ type: 'stand', side: 0 }).ok, true);
  let st = g1.getState();
  assert.equal(st.chips[0], 900);
  assert.equal(st.winner, 'draw');

  // 1-player profit at final round -> winner = 0
  const g1Win = new BlackjackModel({ seed: 12, playerCount: 1, totalRounds: 5 });
  const s1Win = g1Win.serialize();
  s1Win.round = 5;
  s1Win.shoe = [
    card('clubs', 10),
    card('spades', 10),
    card('hearts', 10), // P0 20
    card('spades', 7),  // Dealer 17
    ...s1Win.shoe.slice(4),
  ];
  g1Win.deserialize(s1Win);
  assert.equal(g1Win.applyAction({ type: 'bet', side: 0, amount: 100 }).ok, true);
  assert.equal(g1Win.applyAction({ type: 'stand', side: 0 }).ok, true);
  assert.equal(g1Win.getState().winner, 0);

  // 2-player: broke player skipped, match ends when all broke or round === totalRounds
  const g2 = new BlackjackModel({ seed: 13, playerCount: 2, totalRounds: 5 });
  const s2 = g2.serialize();
  s2.round = 5;
  s2.chips = [1200, 1000];
  s2.shoe = [
    card('clubs', 10),
    card('clubs', 10),
    card('spades', 10),
    card('hearts', 8), // P0 18
    card('hearts', 8), // P1 18
    card('spades', 8), // Dealer 18 -> both push
    ...s2.shoe.slice(6),
  ];
  g2.deserialize(s2);
  assert.equal(g2.applyAction({ type: 'bet', side: 0, amount: 100 }).ok, true);
  assert.equal(g2.applyAction({ type: 'bet', side: 1, amount: 100 }).ok, true);
  assert.equal(g2.applyAction({ type: 'stand', side: 0 }).ok, true);
  assert.equal(g2.applyAction({ type: 'stand', side: 1 }).ok, true);
  assert.equal(g2.getState().winner, 0);

  // 2-player tie -> 'draw'
  const gTie = new BlackjackModel({ seed: 14, playerCount: 2, totalRounds: 5 });
  const sTie = gTie.serialize();
  sTie.round = 5;
  sTie.chips = [1000, 1000];
  sTie.shoe = [
    card('clubs', 10),
    card('clubs', 10),
    card('spades', 10),
    card('hearts', 9),
    card('hearts', 9),
    card('spades', 9),
    ...sTie.shoe.slice(6),
  ];
  gTie.deserialize(sTie);
  assert.equal(gTie.applyAction({ type: 'bet', side: 0, amount: 100 }).ok, true);
  assert.equal(gTie.applyAction({ type: 'bet', side: 1, amount: 100 }).ok, true);
  assert.equal(gTie.applyAction({ type: 'stand', side: 0 }).ok, true);
  assert.equal(gTie.applyAction({ type: 'stand', side: 1 }).ok, true);
  assert.equal(gTie.getState().winner, 'draw');
});

test('Broke player is skipped in subsequent rounds and all-broke ends match immediately', () => {
  const game = new BlackjackModel({ seed: 15, playerCount: 2, totalRounds: 5 });
  const s = game.serialize();
  s.shoe = [
    card('clubs', 10),   // P0
    card('clubs', 10),   // P1
    card('spades', 10),  // Dealer
    card('hearts', 7),   // P0 -> 17 (will lose All-in 1000!)
    card('hearts', 10),  // P1 -> 20 (wins)
    card('spades', 9),   // Dealer -> 19
    ...s.shoe.slice(6),
  ];
  game.deserialize(s);
  assert.equal(game.applyAction({ type: 'bet', side: 0, amount: 1000 }).ok, true);
  assert.equal(game.applyAction({ type: 'bet', side: 1, amount: 100 }).ok, true);
  assert.equal(game.applyAction({ type: 'stand', side: 0 }).ok, true);
  assert.equal(game.applyAction({ type: 'stand', side: 1 }).ok, true);

  let st = game.getState();
  assert.equal(st.chips[0], 0);
  assert.equal(st.chips[1], 1100);
  assert.equal(st.winner, null); // P1 still has chips!

  // Round 2: P0 is marked broke and skipped automatically
  assert.equal(game.applyAction({ type: 'nextRound' }).ok, true);
  st = game.getState();
  assert.equal(st.statuses[0], 'broke');
  assert.equal(game.canSideAct(0), false);
  assert.equal(game.canSideAct(1), true);
  assert.equal(st.turn, 1);
});

test('Resign handles 1-player, 2-player, and 3-player modes cleanly', () => {
  const g1 = new BlackjackModel({ seed: 20, playerCount: 1 });
  assert.equal(g1.resign(0).ok, true);
  assert.equal(g1.getState().winner, 'draw');
  assert.equal(g1.resign(0).ok, false);

  const g2 = new BlackjackModel({ seed: 21, playerCount: 2 });
  assert.equal(g2.resign(0).ok, true);
  assert.equal(g2.getState().winner, 1);

  const g3 = new BlackjackModel({ seed: 22, playerCount: 3 });
  assert.equal(g3.applyAction({ type: 'bet', side: 0, amount: 100 }).ok, true);
  assert.equal(g3.applyAction({ type: 'bet', side: 1, amount: 100 }).ok, true);
  // P2 resigns while unbet -> triggers deal for P0 and P1!
  assert.equal(g3.resign(2).ok, true);
  const st3 = g3.getState();
  assert.equal(st3.winner, null);
  assert.ok(st3.phase === 'play' || st3.phase === 'round_end');
  assert.deepEqual(st3.resignedSides, [2]);
});

test('serialize and deserialize preserve complete Blackjack state', () => {
  const g1 = new BlackjackModel({ seed: 30, playerCount: 2, totalRounds: 10, enableFiveCardCharlie: false });
  assert.equal(g1.applyAction({ type: 'bet', side: 0, amount: 100 }).ok, true);
  const snapshot = g1.serialize();

  const g2 = new BlackjackModel({ seed: 999, playerCount: 1 });
  g2.deserialize(snapshot);
  assert.deepEqual(g2.getState(), g1.getState());
  assert.deepEqual(g2.serialize(), snapshot);
});

test('createGame wires BlackjackModel (2P default) and BlackjackView rendering real player names', () => {
  const tableEl = {
    innerHTML: '',
    addEventListener() {},
  };
  const mount = {
    innerHTML: '',
    querySelector(sel) {
      return sel === '#bj-table' ? tableEl : null;
    },
  };

  const { model, view } = createGame(mount, {});
  assert.equal(model.getState().playerCount, 2);

  const ctx = {
    localSide: 0,
    players: [
      { nickname: '艾莉絲', avatar: '🦊', isSelf: true },
      { nickname: '鮑伯', avatar: '🐼', isSelf: false },
    ],
    getPlayerName: (s) => (s === 0 ? '艾莉絲' : '鮑伯'),
    dispatch() {},
  };

  // Bet phase render
  view.render(model.getPublicStateFor(0), ctx);
  assert.match(tableEl.innerHTML, /艾莉絲/);
  assert.match(tableEl.innerHTML, /鮑伯/);
  assert.match(tableEl.innerHTML, /data-bet="50"/);
  assert.match(tableEl.innerHTML, /data-bet="100"/);
  assert.match(tableEl.innerHTML, /data-bet="200"/);
  assert.match(tableEl.innerHTML, /All-in/);

  // Force play phase render -> checks masked hole card and Hit/Stand/Double buttons
  const s = model.serialize();
  s.shoe = [
    card('clubs', 5),
    card('clubs', 6),
    card('spades', 9),
    card('hearts', 8),
    card('hearts', 7),
    card('spades', 10),
    ...s.shoe.slice(6),
  ];
  model.deserialize(s);
  model.applyAction({ type: 'bet', side: 0, amount: 100 });
  model.applyAction({ type: 'bet', side: 1, amount: 100 });

  view.render(model.getPublicStateFor(0), ctx);
  assert.match(tableEl.innerHTML, /data-action="hit"/);
  assert.match(tableEl.innerHTML, /data-action="stand"/);
  assert.match(tableEl.innerHTML, /data-action="double"/);
  assert.match(tableEl.innerHTML, /is-back/);

  // Stand both -> round_end render shows next-round button
  model.applyAction({ type: 'stand', side: 0 });
  model.applyAction({ type: 'stand', side: 1 });
  view.render(model.getPublicStateFor(0), ctx);
  assert.match(tableEl.innerHTML, /data-action="next-round"/);

  view.destroy();
  assert.equal(mount.innerHTML, '');
});

test('Blackjack records actionSeq and lastMoves while masking dealer hole card in getPublicStateFor', () => {
  const g = new BlackjackModel({ seed: 55, playerCount: 2 });
  assert.equal(g.getState().actionSeq, 0);
  g.applyAction({ type: 'bet', side: 0, amount: 100 });
  g.applyAction({ type: 'bet', side: 1, amount: 100 });

  const pub = g.getPublicStateFor(0);
  assert.ok(pub.actionSeq >= 1);
  assert.ok(Array.isArray(pub.lastMoves) && pub.lastMoves.length >= 6);
  if (pub.dealerHoleHidden) {
    const holeMove = pub.lastMoves.find((m) => m.hiddenForHole);
    assert.ok(holeMove);
    assert.equal(holeMove.card.hidden, true);
  }
});

test('Blackjack endless bankruptcy mode (totalRounds=0): 1-player plays past 10 rounds until broke and tracks peakChips', () => {
  const game = new BlackjackModel({ seed: 700, playerCount: 1, totalRounds: 0 });
  assert.equal(game.getState().totalRounds, 0);
  assert.equal(game.getState().options.totalRounds, 0);
  assert.deepEqual(game.getState().peakChips, [1000]);
  assert.equal(game.getState().lastEvent.includes('/0'), false);
  assert.equal(game.getState().turnBannerText.includes('/0'), false);

  // Advance to round 11 and win a hand -> should NOT finalize, peakChips updates!
  const s = game.serialize();
  s.round = 11;
  s.shoe = [
    card('clubs', 10),   // P0 c1
    card('spades', 10),  // Dealer c1
    card('hearts', 10),  // P0 c2 -> 20
    card('spades', 8),   // Dealer c2 -> 18
    ...s.shoe.slice(4),
  ];
  game.deserialize(s);
  assert.equal(game.getState().totalRounds, 0);

  assert.equal(game.applyAction({ type: 'bet', side: 0, amount: 200 }).ok, true);
  assert.equal(game.applyAction({ type: 'stand', side: 0 }).ok, true);
  let st = game.getState();
  assert.equal(st.winner, null);
  assert.equal(st.chips[0], 1200);
  assert.deepEqual(st.peakChips, [1200]);
  assert.equal(st.lastEvent.includes('/0'), false);

  // Next round -> round 12, go all-in and lose -> immediately ends with bankruptcy!
  assert.equal(game.applyAction({ type: 'nextRound' }).ok, true);
  const s2 = game.serialize();
  s2.shoe = [
    card('clubs', 10),   // P0 c1
    card('spades', 10),  // Dealer c1
    card('hearts', 7),   // P0 c2 -> 17
    card('spades', 10),  // Dealer c2 -> 20
    ...s2.shoe.slice(4),
  ];
  game.deserialize(s2);
  assert.equal(game.applyAction({ type: 'bet', side: 0, amount: 1200 }).ok, true);
  assert.equal(game.applyAction({ type: 'stand', side: 0 }).ok, true);
  st = game.getState();
  assert.equal(st.chips[0], 0);
  assert.deepEqual(st.peakChips, [1200]);
  assert.equal(st.winner, 'draw');
  assert.match(st.lastEvent, /破產|歸零/);
});

test('Blackjack endless bankruptcy mode (totalRounds=0): multiplayer crowns last survivor or draw on simultaneous bust-out', () => {
  // 3 players: P0 goes broke in round 1 -> game continues (2 left) -> P1 goes broke in round 2 -> P2 wins!
  const g3 = new BlackjackModel({ seed: 701, playerCount: 3, totalRounds: 0 });
  const s1 = g3.serialize();
  s1.shoe = [
    card('clubs', 10),   // P0
    card('clubs', 10),   // P1
    card('clubs', 10),   // P2
    card('spades', 10),  // Dealer
    card('hearts', 7),   // P0 -> 17 (all-in loses)
    card('hearts', 10),  // P1 -> 20 (wins)
    card('hearts', 10),  // P2 -> 20 (wins)
    card('spades', 9),   // Dealer -> 19
    ...s1.shoe.slice(8),
  ];
  g3.deserialize(s1);
  assert.equal(g3.applyAction({ type: 'bet', side: 0, amount: 1000 }).ok, true);
  assert.equal(g3.applyAction({ type: 'bet', side: 1, amount: 100 }).ok, true);
  assert.equal(g3.applyAction({ type: 'bet', side: 2, amount: 100 }).ok, true);
  assert.equal(g3.applyAction({ type: 'stand', side: 0 }).ok, true);
  assert.equal(g3.applyAction({ type: 'stand', side: 1 }).ok, true);
  assert.equal(g3.applyAction({ type: 'stand', side: 2 }).ok, true);

  let st = g3.getState();
  assert.equal(st.chips[0], 0);
  assert.equal(st.winner, null); // 2 survivors remain!

  assert.equal(g3.applyAction({ type: 'nextRound' }).ok, true);
  const s2 = g3.serialize();
  s2.shoe = [
    card('clubs', 10),   // P1
    card('clubs', 10),   // P2
    card('spades', 10),  // Dealer
    card('hearts', 7),   // P1 -> 17 (all-in loses)
    card('hearts', 10),  // P2 -> 20 (wins)
    card('spades', 9),   // Dealer -> 19
    ...s2.shoe.slice(6),
  ];
  g3.deserialize(s2);
  assert.equal(g3.applyAction({ type: 'bet', side: 1, amount: 1100 }).ok, true);
  assert.equal(g3.applyAction({ type: 'bet', side: 2, amount: 100 }).ok, true);
  assert.equal(g3.applyAction({ type: 'stand', side: 1 }).ok, true);
  assert.equal(g3.applyAction({ type: 'stand', side: 2 }).ok, true);

  st = g3.getState();
  assert.equal(st.chips[1], 0);
  assert.equal(st.chips[2], 1200);
  assert.equal(st.winner, 2); // Last survivor crowned immediately!

  // 2 players both go broke on the same round -> draw
  const g2 = new BlackjackModel({ seed: 702, playerCount: 2, totalRounds: 0 });
  const sd = g2.serialize();
  sd.shoe = [
    card('clubs', 10),
    card('clubs', 10),
    card('spades', 10),
    card('hearts', 7),
    card('hearts', 7),
    card('spades', 10), // Dealer 20 beats both 17s
    ...sd.shoe.slice(6),
  ];
  g2.deserialize(sd);
  assert.equal(g2.applyAction({ type: 'bet', side: 0, amount: 1000 }).ok, true);
  assert.equal(g2.applyAction({ type: 'bet', side: 1, amount: 1000 }).ok, true);
  assert.equal(g2.applyAction({ type: 'stand', side: 0 }).ok, true);
  assert.equal(g2.applyAction({ type: 'stand', side: 1 }).ok, true);
  assert.equal(g2.getState().winner, 'draw');
});

test('BlackjackView renders endless bankruptcy mode without /0 artifacts', () => {
  const tableEl = { innerHTML: '', addEventListener() {} };
  const mount = {
    innerHTML: '',
    querySelector(sel) {
      return sel === '#bj-table' ? tableEl : null;
    },
  };
  const { model, view } = createGame(mount, {});
  model.reset({ seed: 703, playerCount: 1, totalRounds: 0 });
  view.render(model.getPublicStateFor(0), {
    localSide: 0,
    players: [{ nickname: '獨行俠', avatar: '🦊', isSelf: true }],
    getPlayerName: () => '獨行俠',
    dispatch() {},
  });
  assert.equal(tableEl.innerHTML.includes('/0'), false);
  assert.match(tableEl.innerHTML, /無限破產戰/);
  view.destroy();
});
