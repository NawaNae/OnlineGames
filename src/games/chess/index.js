import { ChessModel } from './ChessModel.js';
import { ChessView } from './ChessView.js';

export function createGame(mount) {
  return {
    model: new ChessModel(),
    view: new ChessView(mount),
  };
}
