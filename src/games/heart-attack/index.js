import { HeartAttackModel } from './HeartAttackModel.js';
import { HeartAttackView } from './HeartAttackView.js';

export function createGame(mount, hooks) {
  return {
    model: new HeartAttackModel({ playerCount: 2 }),
    view: new HeartAttackView(mount, hooks),
  };
}
