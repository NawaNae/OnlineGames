export class PortalModel {
  constructor(games = []) {
    this._games = [...games];
    this._query = '';
    this._category = 'all';
  }

  getQuery() {
    return this._query;
  }

  getCategory() {
    return this._category;
  }

  setQuery(q) {
    this._query = String(q ?? '').trim();
  }

  setCategory(cat) {
    this._category = cat || 'all';
  }

  getCategories() {
    const seen = new Set(['all']);
    for (const g of this._games) {
      if (g.category) seen.add(g.category);
    }
    return [...seen];
  }

  getAllGames() {
    return [...this._games];
  }

  getFilteredGames() {
    const q = this._query.toLowerCase();
    return this._games.filter((g) => {
      if (this._category !== 'all' && g.category !== this._category) return false;
      if (!q) return true;
      const haystack = [g.name, g.enName, g.summary, ...(g.tags || [])]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }
}
