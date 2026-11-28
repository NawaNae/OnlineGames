import { YachtDiceModel } from './YachtDiceModel.js';
import { YachtDiceView } from './YachtDiceView.js';

export function createGame(mount, hooks) {
  return {
    model: new YachtDiceModel({ playerCount: 2 }),
    view: new YachtDiceView(mount, hooks),
  };
}
