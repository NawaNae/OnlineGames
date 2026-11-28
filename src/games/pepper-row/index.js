import { PepperRowModel } from './PepperRowModel.js';
import { PepperRowView } from './PepperRowView.js';

export function createGame(mount, hooks) {
  return {
    model: new PepperRowModel({ playerCount: 2 }),
    view: new PepperRowView(mount, hooks),
  };
}
