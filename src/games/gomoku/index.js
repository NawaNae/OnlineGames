import { GomokuModel } from './GomokuModel.js';
import { GomokuView } from './GomokuView.js';

export function createGame(mount) {
  return {
    model: new GomokuModel(),
    view: new GomokuView(mount),
  };
}
