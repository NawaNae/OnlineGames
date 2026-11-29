import { BigTwoModel } from './BigTwoModel.js';
import { BigTwoView } from './BigTwoView.js';

export function createGame(mount, hooks) {
  return {
    model: new BigTwoModel({ playerCount: 2 }),
    view: new BigTwoView(mount, hooks),
  };
}
