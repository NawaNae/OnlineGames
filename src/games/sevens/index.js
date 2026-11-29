import { SevensModel } from './SevensModel.js';
import { SevensView } from './SevensView.js';

export function createGame(mount, hooks) {
  return {
    model: new SevensModel({ playerCount: 2 }),
    view: new SevensView(mount, hooks),
  };
}
