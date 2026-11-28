import { LastCardModel } from './LastCardModel.js';
import { LastCardView } from './LastCardView.js';

export function createGame(mount, hooks) {
  return {
    model: new LastCardModel({ playerCount: 2 }),
    view: new LastCardView(mount, hooks),
  };
}
