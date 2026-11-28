import { Transport } from './Transport.js';

export class LocalTransport extends Transport {
  constructor() {
    super('local', 'local');
    this.state = 'connected';
  }

  send(_raw) {
    // Local pass-and-play requires no network transmission.
  }
}
