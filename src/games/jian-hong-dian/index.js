import { JianHongDianModel } from './JianHongDianModel.js';
import { JianHongDianView } from './JianHongDianView.js';

export function createGame(mount, hooks) {
  return {
    model: new JianHongDianModel({ playerCount: 2 }),
    view: new JianHongDianView(mount, hooks),
  };
}
