import { BlackjackModel } from './BlackjackModel.js';
import { BlackjackView } from './BlackjackView.js';

export function createGame(mount, hooks) {
  return {
    model: new BlackjackModel({ playerCount: 2 }),
    view: new BlackjackView(mount, hooks),
  };
}
