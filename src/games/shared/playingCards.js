export const SUITS = Object.freeze(['clubs', 'diamonds', 'hearts', 'spades']);

export const SUIT_META = Object.freeze({
  clubs: Object.freeze({ symbol: '♣', zh: '梅花', color: 'black', order: 0 }),
  diamonds: Object.freeze({ symbol: '♦', zh: '方塊', color: 'red', order: 1 }),
  hearts: Object.freeze({ symbol: '♥', zh: '紅心', color: 'red', order: 2 }),
  spades: Object.freeze({ symbol: '♠', zh: '黑桃', color: 'black', order: 3 }),
  joker: Object.freeze({ symbol: '🃏', zh: '鬼牌', color: 'joker', order: 4 }),
});

export const RANK_LABELS = Object.freeze({
  0: 'JOKER',
  1: 'A',
  2: '2',
  3: '3',
  4: '4',
  5: '5',
  6: '6',
  7: '7',
  8: '8',
  9: '9',
  10: '10',
  11: 'J',
  12: 'Q',
  13: 'K',
});

export function createStandardDeck({ includeJokers = 0 } = {}) {
  const deck = [];
  for (const suit of SUITS) {
    for (let rank = 1; rank <= 13; rank += 1) {
      deck.push({ id: `${suit}-${rank}`, suit, rank });
    }
  }
  for (let i = 0; i < includeJokers; i += 1) {
    deck.push({ id: `joker-${i}`, suit: 'joker', rank: 0 });
  }
  return deck;
}

export function isRedCard(card) {
  return card?.suit === 'hearts' || card?.suit === 'diamonds';
}

export function formatRank(rank) {
  return RANK_LABELS[rank] ?? String(rank ?? '');
}

export function formatCardShort(card) {
  if (!card || card.hidden) return '背面牌';
  if (card.suit === 'joker') return '🃏鬼牌';
  const meta = SUIT_META[card.suit];
  return `${meta?.symbol || ''}${formatRank(card.rank)}`;
}

export function formatCardLabel(card) {
  if (!card || card.hidden) return '背面牌';
  if (card.suit === 'joker') return '鬼牌';
  const meta = SUIT_META[card.suit];
  return `${meta?.zh || ''}${formatRank(card.rank)}`;
}

function escapeAttr(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function renderPlayingCard(card, {
  interactive = false,
  selected = false,
  playable = false,
  dimmed = false,
  disabled = false,
  compact = false,
  mini = false,
  badge = '',
  dataAttr = '',
  extraClass = '',
  title = '',
} = {}) {
  const isHidden = !card || card.hidden;
  const tag = interactive ? 'button' : 'div';
  const cls = [
    'pc-card',
    isHidden ? 'is-back' : `suit-${card.suit}`,
    !isHidden && isRedCard(card) ? 'is-red' : (!isHidden && card.suit === 'joker' ? 'is-joker' : 'is-black'),
    compact ? 'compact' : '',
    mini ? 'mini' : '',
    selected ? 'selected' : '',
    playable ? 'playable' : '',
    dimmed ? 'dimmed' : '',
    extraClass,
  ].filter(Boolean).join(' ');

  const label = title || formatCardLabel(card);
  const attrs = [
    interactive ? 'type="button"' : '',
    interactive && card?.id ? `data-card-id="${escapeAttr(card.id)}"` : '',
    dataAttr,
    interactive && disabled ? 'disabled' : '',
    `aria-label="${escapeAttr(label)}"`,
    `title="${escapeAttr(label)}"`,
  ].filter(Boolean).join(' ');

  if (isHidden) {
    return `
      <${tag} class="${cls}" ${attrs}>
        <span class="pc-back-pattern" aria-hidden="true">✦</span>
      </${tag}>
    `;
  }

  const isJoker = card.suit === 'joker';
  const rankText = isJoker ? '★' : formatRank(card.rank);
  const suitSym = SUIT_META[card.suit]?.symbol || '';
  const centerArt = isJoker
    ? '<span class="pc-joker-face">🃏</span><span class="pc-joker-word">JOKER</span>'
    : (card.rank >= 11
      ? `<span class="pc-court-rank">${rankText}</span><span class="pc-court-suit">${suitSym}</span>`
      : `<span class="pc-center-suit">${suitSym}</span>`);

  return `
    <${tag} class="${cls}" ${attrs}>
      ${badge ? `<span class="pc-card-badge">${escapeAttr(badge)}</span>` : ''}
      <span class="pc-corner tl">
        <span class="pc-corner-rank">${rankText}</span>
        <span class="pc-corner-suit">${isJoker ? '★' : suitSym}</span>
      </span>
      <span class="pc-center">${centerArt}</span>
      <span class="pc-corner br" aria-hidden="true">
        <span class="pc-corner-rank">${rankText}</span>
        <span class="pc-corner-suit">${isJoker ? '★' : suitSym}</span>
      </span>
    </${tag}>
  `;
}

export function renderMiniCardBackFan(count, { maxVisible = 9, alert = false } = {}) {
  const safeCount = Math.max(0, Number(count) || 0);
  if (safeCount === 0) {
    return '<div class="pc-mini-fan empty"><span class="muted">0 張</span></div>';
  }
  const visible = Math.min(safeCount, maxVisible);
  const overflow = safeCount - visible;
  const mid = (visible - 1) / 2;
  const backs = [];
  for (let i = 0; i < visible; i += 1) {
    const offset = i - mid;
    const rot = (offset * 5.5).toFixed(1);
    const ty = (Math.abs(offset) * 1.2).toFixed(1);
    backs.push(`<span class="pc-mini-back ${alert ? 'is-alert' : ''}" style="--fan-rot:${rot}deg;--fan-y:${ty}px;"></span>`);
  }
  return `
    <div class="pc-mini-fan" aria-label="剩餘 ${safeCount} 張牌">
      <div class="pc-mini-fan-cards">${backs.join('')}</div>
      ${overflow > 0 ? `<span class="pc-mini-overflow">+${overflow}</span>` : ''}
    </div>
  `;
}
