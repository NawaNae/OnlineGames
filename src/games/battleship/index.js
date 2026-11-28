import { BattleshipModel } from './BattleshipModel.js';
import { BattleshipView } from './BattleshipView.js';

export function createGame(mount) {
  const model = new BattleshipModel();
  const view = new BattleshipView(mount);
  return { model, view };
}
