export class BaseGameModel {
  constructor(gameId) {
    this.gameId = gameId;
  }

  reset(_options = {}) {
    throw new Error(`${this.gameId}: reset() must be implemented`);
  }

  getState() {
    throw new Error(`${this.gameId}: getState() must be implemented`);
  }

  /**
   * Override in imperfect-information games (e.g. Junqi fog-of-war)
   * so opponent hidden pieces are masked for a given viewerSide (0 | 1 | null).
   */
  getPublicStateFor(_viewerSide) {
    return this.getState();
  }

  /**
   * Optional helper for games where both players act simultaneously (e.g. setup phase).
   */
  canSideAct(side, action = null) {
    const state = this.getState();
    if (state.winner !== null && state.winner !== undefined) return false;
    if (side === null || side === undefined) return true;
    return state.turn === side;
  }

  getLegalMoves(_from) {
    return [];
  }

  applyAction(_action) {
    throw new Error(`${this.gameId}: applyAction() must be implemented`);
  }

  resign(side) {
    const state = this.getState();
    if (state.winner !== null && state.winner !== undefined) {
      return { ok: false, error: '對局已結束' };
    }
    this.winner = 1 - side;
    return { ok: true };
  }

  serialize() {
    throw new Error(`${this.gameId}: serialize() must be implemented`);
  }

  deserialize(_data) {
    throw new Error(`${this.gameId}: deserialize() must be implemented`);
  }
}
