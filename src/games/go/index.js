import { GoModel } from './GoModel.js';
import { GoView } from './GoView.js';

export function createGame(mount, hooks) {
  return {
    model: new GoModel({ size: 19 }),
    view: new GoView(mount, hooks),
  };
}
