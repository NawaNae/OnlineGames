import { JunqiModel } from './JunqiModel.js';
import { JunqiView } from './JunqiView.js';

export function createGame(mount) {
  return {
    model: new JunqiModel(),
    view: new JunqiView(mount),
  };
}
