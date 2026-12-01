import test from 'node:test';
import assert from 'node:assert/strict';
import { PortalModel } from '../../src/portal/PortalModel.js';

const SAMPLE_GAMES = [
  { id: 'xiangqi', name: '中國象棋', enName: 'Xiangqi', category: 'chinese', tags: ['經典', '雙人', '楚河漢界'], summary: '紅黑對弈' },
  { id: 'banqi', name: '台灣暗棋', enName: 'Banqi', category: 'hidden', tags: ['翻棋', '運氣', '中式'], summary: '半盤暗棋' },
  { id: 'chess', name: '西洋棋', enName: 'Chess', category: 'strategy', tags: ['國際象棋', '王車易位'], summary: '國際經典' },
];

test('PortalModel returns all games by default and lists unique categories', () => {
  const model = new PortalModel(SAMPLE_GAMES);
  assert.equal(model.getFilteredGames().length, 3);
  assert.deepEqual(model.getCategories(), ['all', 'chinese', 'hidden', 'strategy']);
});

test('PortalModel filters by category and case-insensitive search query across Chinese, English, and tags', () => {
  const model = new PortalModel(SAMPLE_GAMES);

  model.setCategory('hidden');
  assert.deepEqual(model.getFilteredGames().map((g) => g.id), ['banqi']);

  model.setCategory('all');
  model.setQuery('chess');
  assert.deepEqual(model.getFilteredGames().map((g) => g.id), ['chess']);

  model.setQuery('楚河');
  assert.deepEqual(model.getFilteredGames().map((g) => g.id), ['xiangqi']);

  model.setQuery('翻棋');
  assert.deepEqual(model.getFilteredGames().map((g) => g.id), ['banqi']);
});

test('PortalModel supports GeoMaster multi-region metadata, unified Banqi, and de-identified Last Card', async () => {
  const { GAME_REGISTRY } = await import('../../src/games/registry.js');
  const model = new PortalModel(GAME_REGISTRY);

  model.setQuery('geomaster');
  const byEn = model.getFilteredGames();
  assert.equal(byEn.length, 1);
  assert.equal(byEn[0].id, 'geomaster');
  assert.equal(byEn[0].name, '地理大師');
  assert.equal(byEn[0].externalUrl, 'https://nawanae.github.io/geoMaster/');

  for (const kw of ['日本', '中國', '世界', '台灣', '鐵道', '地標', '區塊']) {
    model.setQuery(kw);
    assert.equal(model.getFilteredGames().some((g) => g.id === 'geomaster'), true, `expected geomaster to match "${kw}"`);
  }

  // Banqi is consolidated into a single game entry
  assert.equal(GAME_REGISTRY.filter((g) => g.id.startsWith('banqi')).length, 1);

  // De-identified card game exists as last-card with original naming
  const lc = GAME_REGISTRY.find((g) => g.id === 'last-card');
  assert.ok(lc);
  assert.equal(lc.name, '彩牌快出');
  assert.equal(lc.enName, 'Last Card');
  assert.equal(GAME_REGISTRY.find((g) => g.id === 'reversi')?.enName, 'Reversi');

  model.setQuery('黑白棋');
  assert.equal(model.getFilteredGames().some((g) => g.id === 'reversi'), true);

  model.setQuery('海軍棋');
  assert.equal(model.getFilteredGames().some((g) => g.id === 'battleship'), true);

  // Poker category includes Big Two, Blackjack, Jian Hong Dian, Old Maid, Sevens, and Heart Attack
  model.setQuery('');
  model.setCategory('poker');
  const pokerIds = model.getFilteredGames().map((g) => g.id);
  for (const id of ['big-two', 'blackjack', 'jian-hong-dian', 'old-maid', 'sevens', 'heart-attack']) {
    assert.equal(pokerIds.includes(id), true, `expected poker category to include "${id}"`);
  }
});
