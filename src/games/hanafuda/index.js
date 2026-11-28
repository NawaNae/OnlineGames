import { HanafudaModel } from './HanafudaModel.js';
import { HanafudaView } from './HanafudaView.js';

export function createGame(mount) {
  return {
    model: new HanafudaModel({ seed: Math.floor(Math.random() * 2147483647) }),
    view: new HanafudaView(mount),
  };
}
