import { RouletteModel } from './RouletteModel.js';
import { RouletteView } from './RouletteView.js';

export function createGame(mount, hooks) {
  return {
    model: new RouletteModel({ playerCount: 2 }),
    view: new RouletteView(mount, hooks),
  };
}
