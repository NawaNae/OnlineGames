import { CATEGORY_LABELS } from '../games/registry.js';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export class PortalView {
  constructor(root, handlers) {
    this.root = root;
    this.handlers = handlers;
    this._renderLayout();
  }

  _renderLayout() {
    this.root.innerHTML = `
      <section class="portal-hero">
        <div>
          <h1>免註冊 P2P 桌上遊戲大廳</h1>
          <p>純靜態網頁 × WebRTC 點對點連線，開房傳連結就能與好友立即對弈。</p>
        </div>
      </section>

      <div class="portal-toolbar">
        <div class="search-box">
          <span class="search-icon" aria-hidden="true">🔍</span>
          <input type="search" id="portal-search" placeholder="搜尋遊戲名稱、英文或標籤…" autocomplete="off" />
          <button type="button" class="search-clear" id="portal-search-clear" aria-label="清除搜尋" hidden>✕</button>
        </div>
        <div class="category-pills" id="portal-categories" role="tablist" aria-label="遊戲分類"></div>
      </div>

      <section class="game-grid" id="portal-grid" aria-label="遊戲清單"></section>
    `;

    this.searchInput = this.root.querySelector('#portal-search');
    this.clearBtn = this.root.querySelector('#portal-search-clear');
    this.categoriesEl = this.root.querySelector('#portal-categories');
    this.gridEl = this.root.querySelector('#portal-grid');

    this.searchInput.addEventListener('input', () => {
      this.clearBtn.hidden = !this.searchInput.value;
      this.handlers.onSearch(this.searchInput.value);
    });

    this.clearBtn.addEventListener('click', () => {
      this.searchInput.value = '';
      this.clearBtn.hidden = true;
      this.handlers.onSearch('');
      this.searchInput.focus();
    });

    this.categoriesEl.addEventListener('click', (ev) => {
      const btn = ev.target.closest('button[data-cat]');
      if (btn) this.handlers.onCategory(btn.dataset.cat);
    });

    this.gridEl.addEventListener('click', (ev) => {
      const card = ev.target.closest('button[data-game-id]');
      if (card) this.handlers.onOpenGame(card.dataset.gameId);
    });
  }

  render({ categories, activeCategory, games, allGames, query }) {
    if (this.searchInput.value !== query) {
      this.searchInput.value = query;
      this.clearBtn.hidden = !query;
    }

    const counts = { all: allGames.length };
    for (const g of allGames) {
      counts[g.category] = (counts[g.category] || 0) + 1;
    }

    this.categoriesEl.innerHTML = categories.map((cat) => `
      <button
        type="button"
        role="tab"
        aria-selected="${cat === activeCategory}"
        class="cat-pill ${cat === activeCategory ? 'active' : ''}"
        data-cat="${escapeHtml(cat)}"
      >
        ${escapeHtml(CATEGORY_LABELS[cat] || cat)} <span style="opacity:0.7;font-weight:500;">${counts[cat] || 0}</span>
      </button>
    `).join('');

    if (games.length === 0) {
      this.gridEl.innerHTML = `
        <div class="empty-state" style="grid-column:1 / -1;">
          <div style="font-size:1.8rem;margin-bottom:8px;">🎲</div>
          <div style="font-weight:700;margin-bottom:4px;">找不到符合「${escapeHtml(query)}」的遊戲</div>
          <div class="muted">試試其他關鍵字，或切換回「全部」分類。</div>
        </div>
      `;
      return;
    }

    const externalIconSvg = `<svg class="ext-link-icon" viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" d="M6.5 3.5H3.5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1v-3M9.5 2.5h4v4M13.5 2.5L7.5 8.5"/></svg>`;

    this.gridEl.innerHTML = games.map((g) => {
      const innerHtml = `
        <div class="card-preview" aria-hidden="true">
          ${g.previewSvg}
          ${g.externalUrl ? `<span class="card-ext-badge" title="另開新分頁前往">${externalIconSvg}</span>` : ''}
        </div>
        <div class="card-header">
          <h2 class="card-title">${escapeHtml(g.name)}${g.externalUrl ? ` ${externalIconSvg}` : ''}</h2>
          <span class="card-en">${escapeHtml(g.enName)}</span>
        </div>
        <p class="card-summary">${escapeHtml(g.summary)}</p>
        <div class="card-meta">
          <div class="tag-list">
            <span class="tag">${escapeHtml(g.players)}</span>
            ${(g.tags || []).slice(0, 2).map((t) => `<span class="tag">${escapeHtml(t)}</span>`).join('')}
          </div>
          <span class="play-cta">${g.externalUrl ? `另頁開啟 ${externalIconSvg}` : '進入房間 →'}</span>
        </div>
      `;
      if (g.externalUrl) {
        return `<a class="game-card game-card-external" href="${escapeHtml(g.externalUrl)}" target="_blank" rel="noopener noreferrer" data-external-id="${escapeHtml(g.id)}" aria-label="${escapeHtml(g.name)}（另開新分頁）">${innerHtml}</a>`;
      }
      return `<button type="button" class="game-card" data-game-id="${escapeHtml(g.id)}">${innerHtml}</button>`;
    }).join('');
  }

  destroy() {
    this.root.innerHTML = '';
  }
}
