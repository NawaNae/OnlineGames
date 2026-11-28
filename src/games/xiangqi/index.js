import { XiangqiModel } from './XiangqiModel.js';
import { XiangqiView } from './XiangqiView.js';

export function createGame(mount) {
  return {
    model: new XiangqiModel(),
    view: new XiangqiView(mount),
  };
}
