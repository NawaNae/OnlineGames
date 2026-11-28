import { BanqiModel } from './BanqiModel.js';
import { BanqiView } from './BanqiView.js';

export function createGame(mount, hooks) {
  return {
    model: new BanqiModel(),
    view: new BanqiView(mount, hooks),
  };
}
