import { TaiwanMonopolyModel } from './TaiwanMonopolyModel.js';
import { TaiwanMonopolyView } from './TaiwanMonopolyView.js';

export function createGame(mount, hooks) {
  return {
    model: new TaiwanMonopolyModel({ playerCount: 2, maxRounds: 25 }),
    view: new TaiwanMonopolyView(mount, hooks),
  };
}
