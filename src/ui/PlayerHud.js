function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Shared Player HUD strip for card & dice games.
 * Always displays real player names (not "玩家1/2") and pins the player's
 * score/count badge cleanly to the top-right corner of each user card,
 * with optional floating delta popups above the player card.
 */
export function renderPlayerHudStrip(items = []) {
  return `
    <div class="player-hud-strip" role="list" aria-label="玩家計分列">
      ${items.map((item) => {
        const cls = [
          'player-hud-card',
          item.active ? 'is-active' : '',
          item.self ? 'is-self' : '',
          item.alert ? 'is-alert' : '',
          item.dimmed ? 'is-dimmed' : '',
          item.pulse ? 'is-pulse' : '',
          item.explode ? 'is-explode' : '',
        ].filter(Boolean).join(' ');

        const scoreTone = item.scoreTone ? `tone-${item.scoreTone}` : '';
        const deltaHtml = item.deltaText
          ? `<span class="hud-delta-pop ${item.deltaTone ? `tone-${item.deltaTone}` : ''}">${escapeHtml(item.deltaText)}</span>`
          : '';
        const statusHtml = item.statusText
          ? `<div class="hud-status-line">${escapeHtml(item.statusText)}</div>`
          : '';
        const extraHtml = item.extraHtml || '';

        return `
          <div class="${cls}" role="listitem">
            ${deltaHtml}
            ${item.scoreText !== undefined && item.scoreText !== null && item.scoreText !== ''
              ? `<span class="hud-score-corner ${scoreTone}" title="${escapeHtml(item.scoreTitle || '目前分數')}">${escapeHtml(item.scoreText)}</span>`
              : ''}
            <div class="hud-player-main">
              <span class="hud-avatar" aria-hidden="true">${escapeHtml(item.avatar || '👤')}</span>
              <div class="hud-name-col">
                <div class="hud-name-line">
                  <span class="hud-name">${escapeHtml(item.name)}</span>
                  ${item.self ? '<span class="hud-you-tag">你</span>' : ''}
                </div>
                ${statusHtml}
              </div>
            </div>
            ${extraHtml}
          </div>
        `;
      }).join('')}
    </div>
  `;
}
