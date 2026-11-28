import { PortalModel } from './PortalModel.js';
import { PortalView } from './PortalView.js';

export class PortalController {
  constructor({ root, games, onOpenGame }) {
    this.model = new PortalModel(games);
    this.view = new PortalView(root, {
      onSearch: (q) => {
        this.model.setQuery(q);
        this.render();
      },
      onCategory: (cat) => {
        this.model.setCategory(cat);
        this.render();
      },
      onOpenGame,
    });
    this.render();
  }

  render() {
    this.view.render({
      categories: this.model.getCategories(),
      activeCategory: this.model.getCategory(),
      games: this.model.getFilteredGames(),
      allGames: this.model.getAllGames(),
      query: this.model.getQuery(),
    });
  }

  destroy() {
    this.view.destroy();
  }
}
