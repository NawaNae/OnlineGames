import { BaseGameModel } from '../../core/BaseGameModel.js';
import { shuffleWithSeed } from '../../core/prng.js';

export const MONTH_NAMES = [
  '', '1月·松', '2月·梅', '3月·櫻', '4月·藤', '5月·菖蒲', '6月·牡丹',
  '7月·萩', '8月·芒', '9月·菊', '10月·楓', '11月·柳', '12月·桐',
];

export const TYPE_LABELS = {
  bright: '光',
  animal: '種',
  ribbon: '短',
  chaff: '素',
};

export const CAPTURE_TYPE_ORDER = Object.freeze(['bright', 'animal', 'ribbon', 'chaff']);

export function groupCapturedCards(capturedCards = []) {
  const buckets = new Map(CAPTURE_TYPE_ORDER.map((type) => [type, []]));
  for (const card of capturedCards || []) {
    const list = buckets.get(card?.type);
    if (list) list.push(card);
  }
  return CAPTURE_TYPE_ORDER.map((type) => ({
    type,
    label: TYPE_LABELS[type],
    cards: buckets.get(type).sort((a, b) => (a.month - b.month) || String(a.id).localeCompare(String(b.id))),
  }));
}

export const HANAFUDA_YAKU_GUIDE = Object.freeze([
  { id: 'goko', name: '五光', points: '10 分', cardIds: ['1-1', '3-1', '8-1', '11-1', '12-1'], desc: '全部 5 張光牌' },
  { id: 'shiko', name: '四光', points: '8 分', cardIds: ['1-1', '3-1', '8-1', '12-1'], desc: '不含柳間道風的 4 張光牌' },
  { id: 'ameshiko', name: '雨四光', points: '7 分', cardIds: ['11-1'], countType: 'bright', countNeed: 4, desc: '含柳間道風共 4 張光牌' },
  { id: 'sanko', name: '三光', points: '5 分', cardIds: ['1-1', '3-1', '8-1', '12-1'], countNeed: 3, desc: '不含柳間道風任 3 張光牌' },
  { id: 'hanami', name: '花見酒', points: '5 分', cardIds: ['3-1', '9-1'], desc: '櫻上幕 + 菊上酒盃' },
  { id: 'tsukimi', name: '月見酒', points: '5 分', cardIds: ['8-1', '9-1'], desc: '芒上明月 + 菊上酒盃' },
  { id: 'inoshikacho', name: '豬鹿蝶', points: '5 分', cardIds: ['7-1', '10-1', '6-1'], desc: '萩山豬 + 楓紅葉鹿 + 牡丹蝴蝶' },
  { id: 'akatan', name: '赤短', points: '5 分', cardIds: ['1-2', '2-2', '3-2'], desc: '1月松 + 2月梅 + 3月櫻 赤短' },
  { id: 'aotan', name: '青短', points: '5 分', cardIds: ['6-2', '9-2', '10-2'], desc: '6月牡丹 + 9月菊 + 10月楓 青短' },
  { id: 'tane', name: '種札', points: '1 分+', countType: 'animal', countNeed: 5, desc: '集滿 5 張種牌，每多 1 張 +1 分' },
  { id: 'tan', name: '短冊', points: '1 分+', countType: 'ribbon', countNeed: 5, desc: '集滿 5 張短冊，每多 1 張 +1 分' },
  { id: 'kasu', name: '素札', points: '1 分+', countType: 'chaff', countNeed: 10, desc: '集滿 10 張素札，每多 1 張 +1 分' },
]);

export const HANAFUDA_DECK = Object.freeze([
  // 1月 松 (Pine)
  { id: '1-1', month: 1, plant: '松', name: '松上鶴', type: 'bright', art: 'crane' },
  { id: '1-2', month: 1, plant: '松', name: '松赤短', type: 'ribbon', ribbonType: 'red', art: 'red-ribbon' },
  { id: '1-3', month: 1, plant: '松', name: '松素札', type: 'chaff', art: 'pine' },
  { id: '1-4', month: 1, plant: '松', name: '松素札', type: 'chaff', art: 'pine' },
  // 2月 梅 (Plum)
  { id: '2-1', month: 2, plant: '梅', name: '梅上鶯', type: 'animal', art: 'warbler' },
  { id: '2-2', month: 2, plant: '梅', name: '梅赤短', type: 'ribbon', ribbonType: 'red', art: 'red-ribbon' },
  { id: '2-3', month: 2, plant: '梅', name: '梅素札', type: 'chaff', art: 'plum' },
  { id: '2-4', month: 2, plant: '梅', name: '梅素札', type: 'chaff', art: 'plum' },
  // 3月 櫻 (Cherry)
  { id: '3-1', month: 3, plant: '櫻', name: '櫻上幕', type: 'bright', special: 'curtain', art: 'curtain' },
  { id: '3-2', month: 3, plant: '櫻', name: '櫻赤短', type: 'ribbon', ribbonType: 'red', art: 'red-ribbon' },
  { id: '3-3', month: 3, plant: '櫻', name: '櫻素札', type: 'chaff', art: 'cherry' },
  { id: '3-4', month: 3, plant: '櫻', name: '櫻素札', type: 'chaff', art: 'cherry' },
  // 4月 藤 (Wisteria)
  { id: '4-1', month: 4, plant: '藤', name: '藤上杜鵑', type: 'animal', art: 'cuckoo' },
  { id: '4-2', month: 4, plant: '藤', name: '藤短冊', type: 'ribbon', ribbonType: 'plain', art: 'plain-ribbon' },
  { id: '4-3', month: 4, plant: '藤', name: '藤素札', type: 'chaff', art: 'wisteria' },
  { id: '4-4', month: 4, plant: '藤', name: '藤素札', type: 'chaff', art: 'wisteria' },
  // 5月 菖蒲 (Iris)
  { id: '5-1', month: 5, plant: '菖蒲', name: '菖蒲八橋', type: 'animal', art: 'bridge' },
  { id: '5-2', month: 5, plant: '菖蒲', name: '菖蒲短冊', type: 'ribbon', ribbonType: 'plain', art: 'plain-ribbon' },
  { id: '5-3', month: 5, plant: '菖蒲', name: '菖蒲素札', type: 'chaff', art: 'iris' },
  { id: '5-4', month: 5, plant: '菖蒲', name: '菖蒲素札', type: 'chaff', art: 'iris' },
  // 6月 牡丹 (Peony)
  { id: '6-1', month: 6, plant: '牡丹', name: '牡丹蝴蝶', type: 'animal', special: 'butterfly', art: 'butterfly' },
  { id: '6-2', month: 6, plant: '牡丹', name: '牡丹青短', type: 'ribbon', ribbonType: 'blue', art: 'blue-ribbon' },
  { id: '6-3', month: 6, plant: '牡丹', name: '牡丹素札', type: 'chaff', art: 'peony' },
  { id: '6-4', month: 6, plant: '牡丹', name: '牡丹素札', type: 'chaff', art: 'peony' },
  // 7月 萩 (Bush Clover)
  { id: '7-1', month: 7, plant: '萩', name: '萩上山豬', type: 'animal', special: 'boar', art: 'boar' },
  { id: '7-2', month: 7, plant: '萩', name: '萩短冊', type: 'ribbon', ribbonType: 'plain', art: 'plain-ribbon' },
  { id: '7-3', month: 7, plant: '萩', name: '萩素札', type: 'chaff', art: 'clover' },
  { id: '7-4', month: 7, plant: '萩', name: '萩素札', type: 'chaff', art: 'clover' },
  // 8月 芒 (Susuki Grass)
  { id: '8-1', month: 8, plant: '芒', name: '芒上明月', type: 'bright', special: 'moon', art: 'moon' },
  { id: '8-2', month: 8, plant: '芒', name: '芒上飛雁', type: 'animal', art: 'geese' },
  { id: '8-3', month: 8, plant: '芒', name: '芒素札', type: 'chaff', art: 'susuki' },
  { id: '8-4', month: 8, plant: '芒', name: '芒素札', type: 'chaff', art: 'susuki' },
  // 9月 菊 (Chrysanthemum)
  { id: '9-1', month: 9, plant: '菊', name: '菊上酒盃', type: 'animal', special: 'sake', art: 'sake' },
  { id: '9-2', month: 9, plant: '菊', name: '菊青短', type: 'ribbon', ribbonType: 'blue', art: 'blue-ribbon' },
  { id: '9-3', month: 9, plant: '菊', name: '菊素札', type: 'chaff', art: 'mum' },
  { id: '9-4', month: 9, plant: '菊', name: '菊素札', type: 'chaff', art: 'mum' },
  // 10月 楓 (Maple)
  { id: '10-1', month: 10, plant: '楓', name: '楓上紅葉鹿', type: 'animal', special: 'deer', art: 'deer' },
  { id: '10-2', month: 10, plant: '楓', name: '楓青短', type: 'ribbon', ribbonType: 'blue', art: 'blue-ribbon' },
  { id: '10-3', month: 10, plant: '楓', name: '楓素札', type: 'chaff', art: 'maple' },
  { id: '10-4', month: 10, plant: '楓', name: '楓素札', type: 'chaff', art: 'maple' },
  // 11月 柳 (Willow / Rain)
  { id: '11-1', month: 11, plant: '柳', name: '柳間道風', type: 'bright', special: 'rain', art: 'rainman' },
  { id: '11-2', month: 11, plant: '柳', name: '柳上飛燕', type: 'animal', art: 'swallow' },
  { id: '11-3', month: 11, plant: '柳', name: '柳短冊', type: 'ribbon', ribbonType: 'plain', art: 'plain-ribbon' },
  { id: '11-4', month: 11, plant: '柳', name: '柳素札', type: 'chaff', art: 'willow' },
  // 12月 桐 (Paulownia)
  { id: '12-1', month: 12, plant: '桐', name: '桐上鳳凰', type: 'bright', art: 'phoenix' },
  { id: '12-2', month: 12, plant: '桐', name: '桐素札', type: 'chaff', art: 'paulownia' },
  { id: '12-3', month: 12, plant: '桐', name: '桐素札', type: 'chaff', art: 'paulownia' },
  { id: '12-4', month: 12, plant: '桐', name: '桐素札', type: 'chaff', art: 'paulownia' },
]);

function cloneCards(cards) {
  return cards.map((c) => ({ ...c }));
}

export function evaluateYaku(capturedCards) {
  const cards = capturedCards || [];
  const ids = new Set(cards.map((c) => c.id));
  const brights = cards.filter((c) => c.type === 'bright');
  const animals = cards.filter((c) => c.type === 'animal');
  const ribbons = cards.filter((c) => c.type === 'ribbon');
  const chaffs = cards.filter((c) => c.type === 'chaff');

  const yaku = [];

  // Bright Yaku (光牌)
  const hasRain = ids.has('11-1');
  if (brights.length === 5) {
    yaku.push({ name: '五光', points: 10 });
  } else if (brights.length === 4) {
    yaku.push(hasRain ? { name: '雨四光', points: 7 } : { name: '四光', points: 8 });
  } else if (brights.length === 3 && !hasRain) {
    yaku.push({ name: '三光', points: 5 });
  }

  // Sake combos (花見酒 / 月見酒)
  if (ids.has('3-1') && ids.has('9-1')) {
    yaku.push({ name: '花見酒', points: 5 });
  }
  if (ids.has('8-1') && ids.has('9-1')) {
    yaku.push({ name: '月見酒', points: 5 });
  }

  // Inoshikacho (豬鹿蝶)
  if (ids.has('7-1') && ids.has('10-1') && ids.has('6-1')) {
    yaku.push({ name: '豬鹿蝶', points: 5 });
  }

  // Akatan / Aotan (赤短 / 青短)
  if (ids.has('1-2') && ids.has('2-2') && ids.has('3-2')) {
    yaku.push({ name: '赤短', points: 5 });
  }
  if (ids.has('6-2') && ids.has('9-2') && ids.has('10-2')) {
    yaku.push({ name: '青短', points: 5 });
  }

  // Count-based Yaku
  if (animals.length >= 5) {
    yaku.push({ name: `種札(${animals.length}張)`, points: 1 + (animals.length - 5) });
  }
  if (ribbons.length >= 5) {
    yaku.push({ name: `短冊(${ribbons.length}張)`, points: 1 + (ribbons.length - 5) });
  }
  if (chaffs.length >= 10) {
    yaku.push({ name: `素札(${chaffs.length}張)`, points: 1 + (chaffs.length - 10) });
  }

  const totalPoints = yaku.reduce((sum, y) => sum + y.points, 0);
  return { yaku, totalPoints };
}

function hasFourOfMonth(cards) {
  const counts = new Map();
  for (const c of cards) {
    const next = (counts.get(c.month) || 0) + 1;
    if (next >= 4) return true;
    counts.set(c.month, next);
  }
  return false;
}

export class HanafudaModel extends BaseGameModel {
  constructor(options = {}) {
    super('hanafuda');
    this.reset(options);
  }

  reset(options = {}) {
    this.seed = options.seed ?? 123456;
    let attempt = 0;
    let dealt = null;
    while (attempt < 50) {
      const shuffled = shuffleWithSeed(HANAFUDA_DECK, this.seed + attempt * 7919);
      const hand0 = shuffled.slice(0, 8).map((c) => ({ ...c }));
      const hand1 = shuffled.slice(8, 16).map((c) => ({ ...c }));
      const field = shuffled.slice(16, 24).map((c) => ({ ...c }));
      const deck = shuffled.slice(24).map((c) => ({ ...c }));
      if (!hasFourOfMonth(field) && !hasFourOfMonth(hand0) && !hasFourOfMonth(hand1)) {
        dealt = { hand0, hand1, field, deck };
        break;
      }
      attempt += 1;
    }
    if (!dealt) {
      const shuffled = shuffleWithSeed(HANAFUDA_DECK, this.seed);
      dealt = {
        hand0: shuffled.slice(0, 8).map((c) => ({ ...c })),
        hand1: shuffled.slice(8, 16).map((c) => ({ ...c })),
        field: shuffled.slice(16, 24).map((c) => ({ ...c })),
        deck: shuffled.slice(24).map((c) => ({ ...c })),
      };
    }

    this.turn = 0;
    this.phase = 'play_hand'; // 'play_hand' | 'choose_hand_match' | 'choose_deck_match' | 'koikoi_choice' | 'ended'
    this.hands = [dealt.hand0, dealt.hand1];
    this.field = dealt.field;
    this.deck = dealt.deck;
    this.captured = [[], []];
    this.koikoiCount = [0, 0];
    this.lastYakuPoints = [0, 0];
    this.pendingCard = null;
    this.pendingSource = null;
    this.lastEvent = '發牌完成，請先手出牌配對同月份花牌！';
    this.winner = null;
    this.finalScore = null;
    this.actionSeq = 0;
    this.turnSteps = [];
  }

  _cloneTurnSteps() {
    return (this.turnSteps || []).map((st) => ({
      ...st,
      card: st.card ? { ...st.card } : null,
      matched: cloneCards(st.matched || []),
      fieldBefore: cloneCards(st.fieldBefore || []),
      fieldAfter: cloneCards(st.fieldAfter || []),
      yaku: (st.yaku || []).map((y) => ({ ...y })),
    }));
  }

  getState() {
    return {
      seed: this.seed,
      turn: this.turn,
      phase: this.phase,
      hands: [cloneCards(this.hands[0]), cloneCards(this.hands[1])],
      field: cloneCards(this.field),
      deckCount: this.deck.length,
      captured: [cloneCards(this.captured[0]), cloneCards(this.captured[1])],
      yaku: [evaluateYaku(this.captured[0]), evaluateYaku(this.captured[1])],
      koikoiCount: [...this.koikoiCount],
      lastYakuPoints: [...this.lastYakuPoints],
      pendingCard: this.pendingCard ? { ...this.pendingCard } : null,
      pendingSource: this.pendingSource,
      lastEvent: this.lastEvent,
      actionSeq: this.actionSeq,
      turnSteps: this._cloneTurnSteps(),
      winner: this.winner,
      finalScore: this.finalScore
        ? { ...this.finalScore, yaku: this.finalScore.yaku.map((y) => ({ ...y })) }
        : null,
    };
  }

  getPublicStateFor(viewerSide) {
    const state = this.getState();
    if (this.winner !== null) return state;
    if (viewerSide === -1) {
      state.hands[0] = state.hands[0].map(() => ({ hidden: true }));
      state.hands[1] = state.hands[1].map(() => ({ hidden: true }));
    } else if (viewerSide === 0 || viewerSide === 1) {
      const opp = 1 - viewerSide;
      state.hands[opp] = state.hands[opp].map(() => ({ hidden: true }));
    }
    return state;
  }

  serialize() {
    return {
      seed: this.seed,
      turn: this.turn,
      phase: this.phase,
      hands: [cloneCards(this.hands[0]), cloneCards(this.hands[1])],
      field: cloneCards(this.field),
      deck: cloneCards(this.deck),
      captured: [cloneCards(this.captured[0]), cloneCards(this.captured[1])],
      koikoiCount: [...this.koikoiCount],
      lastYakuPoints: [...this.lastYakuPoints],
      pendingCard: this.pendingCard ? { ...this.pendingCard } : null,
      pendingSource: this.pendingSource,
      lastEvent: this.lastEvent,
      actionSeq: this.actionSeq,
      turnSteps: this._cloneTurnSteps(),
      winner: this.winner,
      finalScore: this.finalScore
        ? { ...this.finalScore, yaku: this.finalScore.yaku.map((y) => ({ ...y })) }
        : null,
    };
  }

  deserialize(data) {
    this.seed = data.seed ?? 123456;
    this.turn = data.turn ?? 0;
    this.phase = data.phase ?? 'play_hand';
    this.hands = [cloneCards(data.hands?.[0] || []), cloneCards(data.hands?.[1] || [])];
    this.field = cloneCards(data.field || []);
    this.deck = cloneCards(data.deck || []);
    this.captured = [cloneCards(data.captured?.[0] || []), cloneCards(data.captured?.[1] || [])];
    this.koikoiCount = [...(data.koikoiCount || [0, 0])];
    this.lastYakuPoints = [...(data.lastYakuPoints || [0, 0])];
    this.pendingCard = data.pendingCard ? { ...data.pendingCard } : null;
    this.pendingSource = data.pendingSource ?? null;
    this.lastEvent = data.lastEvent ?? '';
    this.actionSeq = data.actionSeq ?? 0;
    this.turnSteps = (data.turnSteps || []).map((st) => ({
      ...st,
      card: st.card ? { ...st.card } : null,
      matched: cloneCards(st.matched || []),
      fieldBefore: cloneCards(st.fieldBefore || []),
      fieldAfter: cloneCards(st.fieldAfter || []),
      yaku: (st.yaku || []).map((y) => ({ ...y })),
    }));
    this.winner = data.winner ?? null;
    this.finalScore = data.finalScore
      ? { ...data.finalScore, yaku: (data.finalScore.yaku || []).map((y) => ({ ...y })) }
      : null;
  }

  _captureMatching(side, card, matchedCards) {
    const matchIds = new Set(matchedCards.map((c) => c.id));
    this.field = this.field.filter((c) => !matchIds.has(c.id));
    this.captured[side].push(card, ...matchedCards);
  }

  _drawFromDeck(side, prevMsg) {
    if (this.deck.length === 0) {
      this.lastEvent = prevMsg;
      this._finishTurnCheck(side);
      return;
    }
    const fieldBefore = cloneCards(this.field);
    const drawn = this.deck.shift();
    const matches = this.field.filter((c) => c.month === drawn.month);
    if (matches.length === 0) {
      this.field.push(drawn);
      this.turnSteps.push({
        kind: 'deck_flip_place',
        side,
        card: { ...drawn },
        matched: [],
        fieldBefore,
        fieldAfter: cloneCards(this.field),
      });
      this.lastEvent = `${prevMsg}；翻山牌「${drawn.name}」無配對置於場上`;
      this._finishTurnCheck(side);
    } else if (matches.length === 1 || matches.length === 3) {
      this._captureMatching(side, drawn, matches);
      this.turnSteps.push({
        kind: 'deck_flip_capture',
        side,
        card: { ...drawn },
        matched: cloneCards(matches),
        fieldBefore,
        fieldAfter: cloneCards(this.field),
      });
      this.lastEvent = `${prevMsg}；翻山牌「${drawn.name}」成功收得 ${matches.length + 1} 張`;
      this._finishTurnCheck(side);
    } else {
      this.pendingCard = drawn;
      this.pendingSource = 'deck';
      this.phase = 'choose_deck_match';
      this.turnSteps.push({
        kind: 'deck_flip_choose',
        side,
        card: { ...drawn },
        matched: cloneCards(matches),
        fieldBefore,
        fieldAfter: cloneCards(this.field),
      });
      this.lastEvent = `翻山牌「${drawn.name}」可配對場上 2 張牌，請點選其一`;
    }
  }

  _settleShobu(side, yakuRes) {
    const basePoints = yakuRes.totalPoints;
    let multiplier = 1;
    if (basePoints >= 7) multiplier *= 2;
    if (this.koikoiCount[1 - side] > 0) multiplier *= 2;
    const points = basePoints * multiplier;
    this.winner = side;
    this.phase = 'ended';
    this.finalScore = {
      winner: side,
      basePoints,
      multiplier,
      points,
      yaku: yakuRes.yaku,
    };
    this.turnSteps.push({
      kind: 'shobu',
      side,
      yaku: yakuRes.yaku.map((y) => ({ ...y })),
      points,
    });
    this.lastEvent = `玩家 ${side + 1} 喊出勝負！以 ${points} 分（${yakuRes.yaku.map((y) => y.name).join('、')}）獲勝！`;
  }

  _finishTurnCheck(side) {
    const yakuRes = evaluateYaku(this.captured[side]);
    if (yakuRes.totalPoints > this.lastYakuPoints[side]) {
      if (this.hands[side].length === 0) {
        this._settleShobu(side, yakuRes);
        return;
      }
      this.phase = 'koikoi_choice';
      this.turnSteps.push({
        kind: 'yaku',
        side,
        yaku: yakuRes.yaku.map((y) => ({ ...y })),
        points: yakuRes.totalPoints,
      });
      this.lastEvent = `達成役種「${yakuRes.yaku.map((y) => y.name).join(' + ')}」（${yakuRes.totalPoints}分）！請選擇「勝負結算」或「來來 (Koi-Koi)」繼續加碼。`;
      return;
    }

    if (this.hands[0].length === 0 && this.hands[1].length === 0) {
      this.winner = 'draw';
      this.phase = 'ended';
      this.finalScore = { winner: 'draw', basePoints: 0, multiplier: 1, points: 0, yaku: [] };
      this.lastEvent = '雙方手牌出盡且無人喊勝負，本局流局平手！';
      return;
    }

    this.turn = 1 - side;
    this.phase = 'play_hand';
  }

  applyAction(action) {
    if (this.winner !== null) return { ok: false, error: '對局已結束' };
    const side = this.turn;

    if (action?.type === 'playHand') {
      if (this.phase !== 'play_hand') return { ok: false, error: '目前階段不可出手牌' };
      const idx = this.hands[side].findIndex((c) => c.id === action.cardId);
      if (idx === -1) return { ok: false, error: '手牌中找不到指定花牌' };

      this.actionSeq += 1;
      this.turnSteps = [];
      const fieldBefore = cloneCards(this.field);
      const [card] = this.hands[side].splice(idx, 1);
      const matches = this.field.filter((c) => c.month === card.month);

      if (matches.length === 0) {
        this.field.push(card);
        this.turnSteps.push({
          kind: 'hand_place',
          side,
          card: { ...card },
          matched: [],
          fieldBefore,
          fieldAfter: cloneCards(this.field),
        });
        this._drawFromDeck(side, `打出「${card.name}」置於場上`);
        return { ok: true };
      }
      if (matches.length === 1 || matches.length === 3) {
        this._captureMatching(side, card, matches);
        this.turnSteps.push({
          kind: 'hand_capture',
          side,
          card: { ...card },
          matched: cloneCards(matches),
          fieldBefore,
          fieldAfter: cloneCards(this.field),
        });
        this._drawFromDeck(side, `打出「${card.name}」收得 ${matches.length + 1} 張`);
        return { ok: true };
      }
      // 2 matches on field
      if (action.targetFieldId) {
        const chosen = matches.find((c) => c.id === action.targetFieldId);
        if (chosen) {
          this._captureMatching(side, card, [chosen]);
          this.turnSteps.push({
            kind: 'hand_capture',
            side,
            card: { ...card },
            matched: [{ ...chosen }],
            fieldBefore,
            fieldAfter: cloneCards(this.field),
          });
          this._drawFromDeck(side, `打出「${card.name}」配對「${chosen.name}」`);
          return { ok: true };
        }
      }
      this.pendingCard = card;
      this.pendingSource = 'hand';
      this.phase = 'choose_hand_match';
      this.turnSteps.push({
        kind: 'hand_choose',
        side,
        card: { ...card },
        matched: cloneCards(matches),
        fieldBefore,
        fieldAfter: cloneCards(this.field),
      });
      this.lastEvent = `「${card.name}」可配對場上 2 張牌，請點選其中 1 張收牌`;
      return { ok: true };
    }

    if (action?.type === 'chooseMatch') {
      if (this.phase !== 'choose_hand_match' && this.phase !== 'choose_deck_match') {
        return { ok: false, error: '目前不需要選擇配對場牌' };
      }
      const chosen = this.field.find(
        (c) => c.id === action.targetFieldId && c.month === this.pendingCard?.month,
      );
      if (!chosen) return { ok: false, error: '請選擇與目前出牌同月份的場牌' };

      this.actionSeq += 1;
      this.turnSteps = [];
      const fieldBefore = cloneCards(this.field);
      const card = this.pendingCard;
      const src = this.pendingSource;
      this.pendingCard = null;
      this.pendingSource = null;
      this._captureMatching(side, card, [chosen]);

      if (src === 'hand') {
        this.turnSteps.push({
          kind: 'hand_capture',
          side,
          card: { ...card },
          matched: [{ ...chosen }],
          fieldBefore,
          fieldAfter: cloneCards(this.field),
        });
        this._drawFromDeck(side, `「${card.name}」配對「${chosen.name}」`);
      } else {
        this.turnSteps.push({
          kind: 'deck_flip_capture',
          side,
          card: { ...card },
          matched: [{ ...chosen }],
          fieldBefore,
          fieldAfter: cloneCards(this.field),
        });
        this.lastEvent = `翻山牌「${card.name}」配對「${chosen.name}」`;
        this._finishTurnCheck(side);
      }
      return { ok: true };
    }

    if (action?.type === 'decision') {
      if (this.phase !== 'koikoi_choice') return { ok: false, error: '目前尚未達成新役種' };
      this.actionSeq += 1;
      this.turnSteps = [];
      const yakuRes = evaluateYaku(this.captured[side]);
      if (action.choice === 'shobu') {
        this._settleShobu(side, yakuRes);
        return { ok: true };
      }
      if (action.choice === 'koikoi') {
        this.lastYakuPoints[side] = yakuRes.totalPoints;
        this.koikoiCount[side] += 1;
        this.turnSteps.push({
          kind: 'koikoi',
          side,
          yaku: yakuRes.yaku.map((y) => ({ ...y })),
          points: yakuRes.totalPoints,
        });
        this.lastEvent = `玩家 ${side + 1} 喊出「來來 (Koi-Koi)」，對局繼續！`;
        if (this.hands[0].length === 0 && this.hands[1].length === 0) {
          this.winner = 'draw';
          this.phase = 'ended';
          this.finalScore = { winner: 'draw', basePoints: 0, multiplier: 1, points: 0, yaku: [] };
        } else {
          this.turn = 1 - side;
          this.phase = 'play_hand';
        }
        return { ok: true };
      }
      return { ok: false, error: '無效決定選項' };
    }

    return { ok: false, error: '無效花牌指令' };
  }
}
