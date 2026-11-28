import { ChineseCheckersModel } from './ChineseCheckersModel.js';
import { ChineseCheckersView } from './ChineseCheckersView.js';

export function createGame(mount, hooks) {
  return {
    model: new ChineseCheckersModel({ playerCount: 2 }),
    view: new ChineseCheckersView(mount, hooks),
  };
}
