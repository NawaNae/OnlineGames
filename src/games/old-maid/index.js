import { OldMaidModel } from './OldMaidModel.js';
import { OldMaidView } from './OldMaidView.js';

export function createGame(mount, hooks) {
  return {
    model: new OldMaidModel({ playerCount: 2 }),
    view: new OldMaidView(mount, hooks),
  };
}
