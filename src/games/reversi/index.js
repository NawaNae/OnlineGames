import { ReversiModel } from './ReversiModel.js';
import { ReversiView } from './ReversiView.js';

export function createGame(mount) {
  const model = new ReversiModel();
  const view = new ReversiView(mount);
  return { model, view };
}
