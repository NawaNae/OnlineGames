import { LiarsDiceModel } from './LiarsDiceModel.js';
import { LiarsDiceView } from './LiarsDiceView.js';

export function createGame(mount, hooks) {
  return {
    model: new LiarsDiceModel({ playerCount: 2 }),
    view: new LiarsDiceView(mount, hooks),
  };
}
