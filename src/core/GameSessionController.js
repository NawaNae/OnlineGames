import { MESSAGE_TYPES, createMessage, parseMessage } from './network/Protocol.js';
import { LocalTransport } from './network/LocalTransport.js';

const MAX_HISTORY = 100;
const DEFAULT_LOCAL_NAMES = ['玩家', '阿明', '小美', '阿凱', '小芳', '阿豪'];
const DEFAULT_LOCAL_AVATARS = ['🦊', '🐼', '🦁', '🐸', '🦉', '🐙'];

export class GameSessionController {
  constructor({
    model,
    gameView,
    roomView = null,
    profile,
    transport = new LocalTransport(),
    startInLobby = false,
    preferredJoinRole = 'player',
    gameMeta = null,
    motionMode = 'full',
  }) {
    this.model = model;
    this.gameView = gameView;
    this.roomView = roomView;
    this.profile = profile;
    this.gameMeta = gameMeta;
    this.motionMode = motionMode;
    this.peerProfile = null;
    this.seats = []; // Array of { id, nickname, avatar, peerId?, ready } | null
    this.spectators = []; // Array of { id, nickname, avatar, peerId? }
    this._assignedSide = null; // Assigned by Host via ROOM_ROSTER for guests (-1 = spectator)
    this._preferredJoinRole = preferredJoinRole === 'spectator' ? 'spectator' : 'player';
    this.roomPhase = startInLobby ? 'lobby' : 'playing';
    this.roomOptions = this._extractInitialOptions();
    this.roomPassword = '';
    this._joinPassword = '';
    this.localPlayerNames = [...DEFAULT_LOCAL_NAMES];
    this.localPlayerNames[0] = profile?.nickname || '我';
    this.settingsNotice = null;
    this.chatLog = [];
    this.transport = null;
    this._unsubs = [];
    this._history = [];
    this._pendingProposal = null;

    this._initSeats();
    this.setTransport(transport);
    this.renderAll();
  }

  _extractInitialOptions() {
    const st = this.model.getState();
    const opts = {};
    if (st.playerCount !== undefined) opts.playerCount = st.playerCount;
    if (st.mode !== undefined) opts.mode = st.mode;
    if (st.size !== undefined) opts.size = st.size;
    if (st.options && typeof st.options === 'object') {
      Object.assign(opts, st.options);
    }
    return opts;
  }

  getPlayerCount() {
    return this.model.getState().playerCount || this.roomOptions.playerCount || 2;
  }

  setMotionMode(mode) {
    this.motionMode = mode === 'reduced' ? 'reduced' : 'full';
    this.renderAll();
  }

  setPreferredJoinRole(role) {
    this._preferredJoinRole = role === 'spectator' ? 'spectator' : 'player';
  }

  setRoomPassword(pwd) {
    this.roomPassword = String(pwd ?? '').trim().slice(0, 24);
    if (this.transport?.role === 'host') {
      this._broadcastRoster();
    }
    this.renderRoom();
  }

  setJoinPassword(pwd) {
    this._joinPassword = String(pwd ?? '').trim().slice(0, 24);
  }

  setLocalPlayerName(side, rawName) {
    const idx = Number(side);
    if (!Number.isInteger(idx) || idx < 0 || idx >= 6) return;
    const cleaned = String(rawName || '').trim().slice(0, 16);
    if (!cleaned) return;
    this.localPlayerNames[idx] = cleaned;
    this.renderAll();
  }

  _initSeats() {
    const n = this.getPlayerCount();
    const prev = this.seats || [];
    const next = Array(n).fill(null);
    if (this.transport?.role === 'host') {
      next[0] = { ...this.profile, ready: true };
      for (let i = 1; i < n; i += 1) {
        if (prev[i]) next[i] = { ...prev[i] };
      }
      // Move any overflow seated guests into spectators so nobody gets lost on playerCount shrink
      for (let i = n; i < prev.length; i += 1) {
        if (prev[i] && !this.spectators.some((sp) => sp.id === prev[i].id)) {
          this.spectators.push({
            id: prev[i].id,
            nickname: prev[i].nickname,
            avatar: prev[i].avatar,
            peerId: prev[i].peerId || null,
          });
        }
      }
    } else if (this.transport?.role === 'guest') {
      for (let i = 0; i < n; i += 1) {
        if (prev[i]) next[i] = { ...prev[i] };
      }
    }
    this.seats = next;
    this._syncLegacyPeerProfile();
  }

  _syncLegacyPeerProfile() {
    const localSide = this.getLocalSide();
    if (localSide === null) {
      this.peerProfile = null;
      return;
    }
    const other = this.seats.find((s, idx) => s && idx !== localSide) || null;
    this.peerProfile = other ? { id: other.id, nickname: other.nickname, avatar: other.avatar } : null;
  }

  _broadcastRoster({ settingsUpdated = false } = {}) {
    if (this.transport?.role !== 'host') return;
    const payload = {
      playerCount: this.getPlayerCount(),
      roomPhase: this.roomPhase,
      roomOptions: { ...this.roomOptions },
      roomHasPassword: Boolean(this.roomPassword),
      settingsUpdated,
      seats: this.seats.map((s) => (s
        ? { id: s.id, nickname: s.nickname, avatar: s.avatar, ready: Boolean(s.ready) }
        : null)),
      spectators: this.spectators.map((sp) => ({
        id: sp.id,
        nickname: sp.nickname,
        avatar: sp.avatar,
      })),
    };
    this._send(MESSAGE_TYPES.ROOM_ROSTER, payload);
  }

  getLocalSide() {
    if (!this.transport || this.transport.role === 'local') return null;
    if (this.transport.role === 'host') return 0;
    return this._assignedSide !== null ? this._assignedSide : 1;
  }

  getPlayerRoster() {
    const n = this.getPlayerCount();
    const localSide = this.getLocalSide();
    const roster = [];
    for (let side = 0; side < n; side += 1) {
      if (localSide === null) {
        const isHostSelf = side === 0;
        const nickname = isHostSelf
          ? (this.profile?.nickname || '我')
          : (this.localPlayerNames[side] || DEFAULT_LOCAL_NAMES[side] || `夥伴 ${side + 1}`);
        const avatar = isHostSelf
          ? (this.profile?.avatar || '🦊')
          : DEFAULT_LOCAL_AVATARS[side % DEFAULT_LOCAL_AVATARS.length];
        roster.push({
          side,
          id: isHostSelf ? (this.profile?.id || 'LOCAL') : `LOCAL-${side + 1}`,
          nickname,
          avatar,
          isSelf: isHostSelf,
          isConnected: true,
          ready: true,
        });
      } else if (this.seats[side]) {
        const s = this.seats[side];
        roster.push({
          side,
          id: s.id,
          nickname: s.nickname,
          avatar: s.avatar,
          isSelf: s.id === this.profile?.id,
          isConnected: true,
          ready: side === 0 ? true : Boolean(s.ready),
        });
      } else if (localSide === side) {
        roster.push({
          side,
          id: this.profile?.id || '',
          nickname: this.profile?.nickname || '我',
          avatar: this.profile?.avatar || '🦊',
          isSelf: true,
          isConnected: true,
          ready: side === 0,
        });
      } else if (n === 2 && this.peerProfile && side !== localSide) {
        roster.push({
          side,
          id: this.peerProfile.id || '',
          nickname: this.peerProfile.nickname || '對手',
          avatar: this.peerProfile.avatar || '👤',
          isSelf: false,
          isConnected: true,
          ready: false,
        });
      } else {
        roster.push({
          side,
          id: '',
          nickname: side === 0 ? '等待房主…' : `空位 #${side + 1}`,
          avatar: '⏳',
          isSelf: false,
          isConnected: false,
          ready: false,
        });
      }
    }
    return roster;
  }

  getPlayerName(side) {
    const roster = this.getPlayerRoster();
    return roster[side]?.nickname || `座位 ${side + 1}`;
  }

  canUndo() {
    return this.roomPhase === 'playing' && this._history.length > 0;
  }

  getPendingProposal() {
    return this._pendingProposal ? { ...this._pendingProposal } : null;
  }

  _pushHistory(snapshot) {
    this._history.push(snapshot);
    if (this._history.length > MAX_HISTORY) this._history.shift();
  }

  setProfile(profile) {
    this.profile = profile;
    this.localPlayerNames[0] = profile?.nickname || '我';
    if (this.transport?.role === 'host' && this.seats.length > 0) {
      this.seats[0] = { ...this.seats[0], ...this.profile, ready: true };
      this._broadcastRoster();
    } else if (this.transport && this.transport.role !== 'local') {
      this._send(MESSAGE_TYPES.PROFILE_UPDATE, this.profile);
    }
    this.renderAll();
  }

  setTransport(transport) {
    this._detachTransport();
    this.transport = transport;
    this.peerProfile = null;
    this._assignedSide = null;
    this._pendingProposal = null;
    this.settingsNotice = null;
    this.spectators = [];
    this.seats = Array(this.getPlayerCount()).fill(null);
    if (transport?.role === 'host') {
      this.seats[0] = { ...this.profile, ready: true };
    }

    if (!transport) return;
    this._unsubs.push(
      transport.onMessage((raw, fromPeerId) => this._handleIncoming(raw, fromPeerId)),
      transport.onStateChange((state, info) => this._handleTransportState(state, info)),
    );

    if (transport.role !== 'local' && transport.state === 'connected') {
      this._onPeerConnected();
    }
    this.renderAll();
  }

  _detachTransport() {
    for (const off of this._unsubs) {
      if (typeof off === 'function') off();
    }
    this._unsubs = [];
  }

  _handleTransportState(state, info = {}) {
    if (this.transport?.role === 'host' && info.leftPeerId) {
      let changed = false;
      const idx = this.seats.findIndex((s, i) => i > 0 && s?.peerId === info.leftPeerId);
      if (idx !== -1) {
        this.seats[idx] = null;
        changed = true;
      }
      const spIdx = this.spectators.findIndex((sp) => sp.peerId === info.leftPeerId);
      if (spIdx !== -1) {
        this.spectators.splice(spIdx, 1);
        changed = true;
      }
      if (changed) {
        this._syncLegacyPeerProfile();
        this._broadcastRoster();
      }
    }
    if (state === 'connected') {
      this._onPeerConnected();
    }
    this.roomView?.updateConnectionState?.(state, {
      mode: this.transport?.mode,
      role: this.transport?.role,
      ...info,
    });
    this.renderAll();
  }

  _onPeerConnected() {
    this._send(MESSAGE_TYPES.HELLO, {
      profile: this.profile,
      preferredRole: this._preferredJoinRole,
      password: this._joinPassword || '',
    });
    if (this.transport?.role === 'host') {
      this._broadcastRoster();
      this._send(MESSAGE_TYPES.STATE_SYNC, this.model.serialize());
    }
  }

  _send(type, payload) {
    if (!this.transport || this.transport.role === 'local') return;
    this.transport.send(createMessage(type, payload, this.profile.id));
  }

  _relayRaw(raw, fromPeerId) {
    if (this.transport?.role !== 'host') return;
    if (typeof this.transport.relay === 'function') {
      this.transport.relay(raw, fromPeerId);
    }
  }

  // ---------------- Lobby: Settings, Ready, Spectator, Start ----------------

  setRoomOptions(partialOptions = {}) {
    if (this.transport?.role === 'guest') {
      return { ok: false, error: '僅房主可變更房間設定' };
    }
    this.roomOptions = { ...this.roomOptions, ...partialOptions };
    const seed = Math.floor(Math.random() * 2147483647);
    this._history = [];
    this._pendingProposal = null;
    this.roomView?.setTurnAnimationBusy?.(false);
    this.model.reset({ ...this.roomOptions, seed });
    this._initSeats();

    // Reset all non-host ready flags when settings change in lobby
    for (let i = 1; i < this.seats.length; i += 1) {
      if (this.seats[i]) this.seats[i].ready = false;
    }

    if (this.transport?.role === 'host') {
      this._broadcastRoster({ settingsUpdated: true });
      this._send(MESSAGE_TYPES.STATE_SYNC, this.model.serialize());
    }
    this.renderAll();
    return { ok: true };
  }

  setReady(ready) {
    if (this.roomPhase !== 'lobby') return { ok: false, error: '對局已開始' };
    const localSide = this.getLocalSide();
    if (localSide === null || localSide === 0) return { ok: true };
    if (localSide === -1) return { ok: false, error: '觀戰者無需準備' };

    const nextReady = Boolean(ready);
    if (this.seats[localSide]) {
      this.seats[localSide].ready = nextReady;
    }
    if (nextReady) this.settingsNotice = null;
    this._send(MESSAGE_TYPES.READY_STATE, { ready: nextReady });
    this.renderAll();
    return { ok: true };
  }

  switchRole(targetRole) {
    if (targetRole !== 'player' && targetRole !== 'spectator') {
      return { ok: false, error: '無效身分' };
    }
    if (!this.transport || this.transport.role === 'local') {
      return { ok: false, error: '同機模式不支援切換觀戰' };
    }
    if (this.transport.role === 'host') {
      return { ok: false, error: '房主為 1 號座位，無法切換為觀戰' };
    }
    this._preferredJoinRole = targetRole;
    this._send(MESSAGE_TYPES.ROLE_SWITCH, { role: targetRole, profile: this.profile });
    return { ok: true };
  }

  canStartMatch() {
    if (!this.transport || this.transport.role === 'local') {
      return { ok: true, reason: '' };
    }
    if (this.transport.role !== 'host') {
      return { ok: false, reason: '等待房主開始遊戲…' };
    }
    const targetPlayers = this.getPlayerCount();
    const seated = this.seats.filter(Boolean);
    if (seated.length < targetPlayers) {
      return {
        ok: false,
        reason: `尚缺 ${targetPlayers - seated.length} 位參賽玩家加入（${seated.length}/${targetPlayers}）`,
      };
    }
    const unready = this.seats
      .slice(1)
      .filter((s) => s && !s.ready)
      .map((s) => s.nickname);
    if (unready.length > 0) {
      return {
        ok: false,
        reason: `等待準備：${unready.join('、')}`,
      };
    }
    return { ok: true, reason: '' };
  }

  startMatch(extraOptions = {}) {
    if (this.transport?.role === 'guest') {
      return { ok: false, error: '僅房主可開始遊戲' };
    }
    const check = this.canStartMatch();
    if (!check.ok) {
      this.roomView?.notify?.(check.reason, 'warn');
      return { ok: false, error: check.reason };
    }
    const mergedOptions = { ...this.roomOptions, ...extraOptions };
    this.roomOptions = mergedOptions;
    const seed = mergedOptions.seed ?? Math.floor(Math.random() * 2147483647);
    this._history = [];
    this._pendingProposal = null;
    this.settingsNotice = null;
    this.roomView?.setTurnAnimationBusy?.(false);
    this.model.reset({ ...mergedOptions, seed });
    this.roomPhase = 'playing';
    this._initSeats();

    if (this.transport?.role === 'host') {
      this._broadcastRoster();
      this._send(MESSAGE_TYPES.START_GAME, {
        options: mergedOptions,
        seed,
        snapshot: this.model.serialize(),
      });
    }
    this.renderAll();
    return { ok: true };
  }

  returnToLobby() {
    if (this.transport?.role === 'guest') {
      return { ok: false, error: '僅房主可返回房間設定' };
    }
    this.roomPhase = 'lobby';
    this._pendingProposal = null;
    this.settingsNotice = null;
    this.roomView?.setTurnAnimationBusy?.(false);
    for (let i = 1; i < this.seats.length; i += 1) {
      if (this.seats[i]) this.seats[i].ready = false;
    }
    if (this.transport?.role === 'host') {
      this._send(MESSAGE_TYPES.RETURN_LOBBY, {});
      this._broadcastRoster();
    }
    this.renderAll();
    return { ok: true };
  }

  // ---------------- Active Game Actions ----------------

  dispatchAction(action) {
    if (this.roomPhase === 'lobby') {
      this.roomView?.notify?.('對局尚未開始，請先在大廳準備並點擊開始遊戲', 'warn');
      return { ok: false, error: '對局尚未開始' };
    }
    const localSide = this.getLocalSide();
    if (localSide === -1) {
      this.roomView?.notify?.('目前為觀戰模式，無法操作對局', 'warn');
      return { ok: false, error: '目前為觀戰模式' };
    }
    if (localSide !== null && !this.model.canSideAct(localSide, action)) {
      return { ok: false, error: '目前還沒輪到你行動' };
    }

    const enriched = localSide !== null && action.side === undefined
      ? { ...action, side: localSide }
      : action;

    const beforeSnapshot = this.model.serialize();
    const result = this.model.applyAction(enriched);
    if (!result.ok) {
      this.roomView?.notify?.(result.error || '無效操作', 'warn');
      return result;
    }

    this._pushHistory(beforeSnapshot);
    this._pendingProposal = null;

    if (localSide !== null) {
      this._send(MESSAGE_TYPES.ACTION, enriched);
    }
    this.renderAll();
    return result;
  }

  requestUndo() {
    if (!this.canUndo()) {
      this.roomView?.notify?.('目前沒有可悔棋的步數', 'warn');
      return { ok: false, error: '目前沒有可悔棋的步數' };
    }
    if (!this.transport || this.transport.role === 'local') {
      const prev = this._history.pop();
      this.model.deserialize(prev);
      this._pendingProposal = null;
      this.roomView?.notify?.('已悔棋回上一步', 'info');
      this.renderAll();
      return { ok: true };
    }
    if (this._pendingProposal) {
      this.roomView?.notify?.('已有等待對手回覆的請求', 'warn');
      return { ok: false, error: '已有待處理的請求' };
    }
    this._pendingProposal = { direction: 'outgoing', kind: 'undo' };
    this._send(MESSAGE_TYPES.PROPOSAL_REQUEST, { kind: 'undo' });
    this.roomView?.notify?.('已送出悔棋請求，等待對手同意…', 'info');
    this.renderRoom();
    return { ok: true };
  }

  requestFinishScore() {
    const state = this.model.getState();
    if (state.winner !== null && state.winner !== undefined) {
      return { ok: false, error: '對局已結束' };
    }
    if (!this.transport || this.transport.role === 'local') {
      return this.dispatchAction({ type: 'finish' });
    }
    if (this._pendingProposal) {
      this.roomView?.notify?.('已有等待對手回覆的請求', 'warn');
      return { ok: false, error: '已有待處理的請求' };
    }
    this._pendingProposal = { direction: 'outgoing', kind: 'finish_score' };
    this._send(MESSAGE_TYPES.PROPOSAL_REQUEST, { kind: 'finish_score' });
    this.roomView?.notify?.('已送出提前數子結算請求，等待對手同意…', 'info');
    this.renderRoom();
    return { ok: true };
  }

  respondToProposal(accepted) {
    if (!this._pendingProposal || this._pendingProposal.direction !== 'incoming') {
      return { ok: false, error: '目前沒有收到的請求' };
    }
    const { kind } = this._pendingProposal;
    this._pendingProposal = null;

    if (!accepted) {
      this._send(MESSAGE_TYPES.PROPOSAL_RESPONSE, { kind, accepted: false });
      this.renderRoom();
      return { ok: true };
    }

    if (kind === 'undo') {
      const prev = this._history.pop();
      if (prev) this.model.deserialize(prev);
      this._send(MESSAGE_TYPES.PROPOSAL_RESPONSE, {
        kind,
        accepted: true,
        snapshot: this.model.serialize(),
      });
      this.roomView?.notify?.('雙方同意悔棋，已回到上一步', 'ok');
      this.renderAll();
      return { ok: true };
    }

    if (kind === 'finish_score') {
      this.model.applyAction({ type: 'finish' });
      this._send(MESSAGE_TYPES.PROPOSAL_RESPONSE, {
        kind,
        accepted: true,
        snapshot: this.model.serialize(),
      });
      this.roomView?.notify?.('雙方同意提前數子結算', 'ok');
      this.renderAll();
      return { ok: true };
    }

    return { ok: false, error: '未知提案類型' };
  }

  resign() {
    if (this.roomPhase !== 'playing') return { ok: false, error: '對局尚未開始' };
    const state = this.model.getState();
    if (state.winner !== null && state.winner !== undefined) {
      return { ok: false, error: '對局已結束' };
    }
    const localSide = this.getLocalSide();
    if (localSide === -1) return { ok: false, error: '觀戰者無法認輸' };
    const resigningSide = localSide !== null ? localSide : (state.turn ?? 0);
    const res = this.model.resign(resigningSide);
    if (!res.ok) return res;

    this._pendingProposal = null;
    if (localSide !== null) {
      this._send(MESSAGE_TYPES.RESIGN, { side: resigningSide });
    }
    this.roomView?.notify?.('已認輸結束對局', 'info');
    this.renderAll();
    return { ok: true };
  }

  resetGame(options = {}) {
    const merged = { ...this.roomOptions, ...options };
    this.roomOptions = merged;
    const seed = merged.seed ?? Math.floor(Math.random() * 2147483647);
    const nextOptions = { ...merged, seed };
    this._history = [];
    this._pendingProposal = null;
    this.roomView?.setTurnAnimationBusy?.(false);
    this.model.reset(nextOptions);
    this._initSeats();
    if (this.transport && this.transport.role !== 'local') {
      this._send(MESSAGE_TYPES.RESET, nextOptions);
      if (this.transport.role === 'host') {
        this._broadcastRoster();
      }
    }
    this.renderAll();
  }

  sendChat(text) {
    const cleaned = String(text || '').trim().slice(0, 200);
    if (!cleaned) return;
    const entry = {
      senderId: this.profile.id,
      nickname: this.profile.nickname,
      avatar: this.profile.avatar,
      text: cleaned,
      ts: Date.now(),
      self: true,
    };
    this.chatLog.push(entry);
    this._send(MESSAGE_TYPES.CHAT, {
      nickname: this.profile.nickname,
      avatar: this.profile.avatar,
      text: cleaned,
    });
    this.roomView?.renderChat?.(this.chatLog);
  }

  _removeFromSpectators(memberId) {
    this.spectators = this.spectators.filter((sp) => sp.id !== memberId);
  }

  _addSpectator(guestProfile, fromPeerId) {
    if (!guestProfile?.id) return;
    const existing = this.spectators.find((sp) => sp.id === guestProfile.id);
    if (existing) {
      existing.nickname = guestProfile.nickname;
      existing.avatar = guestProfile.avatar;
      existing.peerId = fromPeerId || existing.peerId || null;
      return;
    }
    this.spectators.push({
      id: guestProfile.id,
      nickname: guestProfile.nickname,
      avatar: guestProfile.avatar,
      peerId: fromPeerId || null,
    });
  }

  _assignSeatForGuest(guestProfile, fromPeerId, preferredRole = 'player') {
    if (!guestProfile?.id) return -1;
    const n = this.getPlayerCount();
    if (this.seats.length !== n) this._initSeats();

    // If explicitly joining as spectator (or mid-game joining a fresh player), place in spectators
    if (preferredRole === 'spectator') {
      const seatIdx = this.seats.findIndex((s, i) => i > 0 && s?.id === guestProfile.id);
      if (seatIdx !== -1) this.seats[seatIdx] = null;
      this._addSpectator(guestProfile, fromPeerId);
      this._syncLegacyPeerProfile();
      return -1;
    }

    // Reuse existing seat if same player ID reconnects
    let idx = this.seats.findIndex((s) => s?.id === guestProfile.id);
    if (idx === -1) {
      idx = this.seats.findIndex((s, i) => i > 0 && s === null);
    }
    if (idx !== -1) {
      this._removeFromSpectators(guestProfile.id);
      this.seats[idx] = {
        id: guestProfile.id,
        nickname: guestProfile.nickname,
        avatar: guestProfile.avatar,
        peerId: fromPeerId || null,
        ready: Boolean(this.seats[idx]?.ready),
      };
      this._syncLegacyPeerProfile();
      return idx;
    }
    // Seats full -> spectator
    this._addSpectator(guestProfile, fromPeerId);
    this._syncLegacyPeerProfile();
    return -1;
  }

  _handleIncoming(raw, fromPeerId = null) {
    const msg = parseMessage(raw);
    if (!msg || msg.senderId === this.profile.id) return;

    switch (msg.type) {
      case MESSAGE_TYPES.HELLO: {
        const guestProfile = msg.payload?.profile || null;
        const preferredRole = msg.payload?.preferredRole || 'player';
        const suppliedPassword = String(msg.payload?.password ?? '').trim();
        if (this.transport?.role === 'host') {
          if (this.roomPassword && suppliedPassword !== this.roomPassword) {
            const rejectRaw = createMessage(
              MESSAGE_TYPES.AUTH_REJECTED,
              {
                targetId: guestProfile?.id || msg.senderId,
                reason: '房間密碼錯誤，請確認密碼後再試',
              },
              this.profile.id,
            );
            if (fromPeerId && typeof this.transport.sendTo === 'function') {
              this.transport.sendTo(fromPeerId, rejectRaw);
              this.transport.closePeer?.(fromPeerId);
            } else {
              this.transport.send(rejectRaw);
            }
            break;
          }
          if (guestProfile) {
            this._assignSeatForGuest(guestProfile, fromPeerId, preferredRole);
          }
          this._broadcastRoster();
          this._send(MESSAGE_TYPES.STATE_SYNC, this.model.serialize());
        } else if (guestProfile) {
          this.peerProfile = guestProfile;
        }
        this.renderAll();
        break;
      }
      case MESSAGE_TYPES.AUTH_REJECTED: {
        if (this.transport?.role === 'guest') {
          const targetId = msg.payload?.targetId;
          if (targetId && targetId !== this.profile.id) break;
          const reason = msg.payload?.reason || '房間密碼錯誤';
          this.roomView?.notify?.(reason, 'warn');
          this.transport?.disconnect?.();
          this.setTransport(new LocalTransport());
          this.roomView?.onAuthRejected?.(reason);
        }
        break;
      }
      case MESSAGE_TYPES.ROOM_ROSTER: {
        if (this.transport?.role === 'guest') {
          const incomingSeats = msg.payload?.seats || [];
          const incomingSpecs = msg.payload?.spectators || [];
          this.seats = incomingSeats.map((s) => (s ? { ...s } : null));
          this.spectators = incomingSpecs.map((sp) => ({ ...sp }));
          if (msg.payload?.roomPhase) {
            this.roomPhase = msg.payload.roomPhase;
          }
          if (msg.payload?.roomOptions) {
            this.roomOptions = { ...msg.payload.roomOptions };
          }
          const mySeat = this.seats.findIndex((s) => s?.id === this.profile.id);
          this._assignedSide = mySeat !== -1 ? mySeat : -1;
          if (msg.payload?.settingsUpdated && mySeat > 0) {
            this.settingsNotice = '房間設定已更新，請確認設定並重新點擊準備！';
          }
          this._syncLegacyPeerProfile();
          this.renderAll();
        }
        break;
      }
      case MESSAGE_TYPES.READY_STATE: {
        if (this.transport?.role === 'host') {
          const idx = this.seats.findIndex((s, i) => i > 0 && s?.id === msg.senderId);
          if (idx !== -1) {
            this.seats[idx].ready = Boolean(msg.payload?.ready);
            this._broadcastRoster();
            this.renderAll();
          }
        }
        break;
      }
      case MESSAGE_TYPES.ROLE_SWITCH: {
        if (this.transport?.role === 'host') {
          const targetRole = msg.payload?.role;
          const memberProfile = msg.payload?.profile || null;
          const seatIdx = this.seats.findIndex((s, i) => i > 0 && s?.id === msg.senderId);
          const specObj = this.spectators.find((sp) => sp.id === msg.senderId);
          const resolved = memberProfile || (seatIdx !== -1 ? this.seats[seatIdx] : specObj);
          if (!resolved) break;

          if (targetRole === 'spectator') {
            if (seatIdx !== -1) this.seats[seatIdx] = null;
            this._addSpectator(resolved, fromPeerId);
          } else if (targetRole === 'player' && this.roomPhase === 'lobby') {
            this._assignSeatForGuest(resolved, fromPeerId, 'player');
          }
          this._syncLegacyPeerProfile();
          this._broadcastRoster();
          this.renderAll();
        }
        break;
      }
      case MESSAGE_TYPES.START_GAME: {
        if (this.transport?.role === 'guest') {
          this._history = [];
          this._pendingProposal = null;
          this.settingsNotice = null;
          if (msg.payload?.options) this.roomOptions = { ...msg.payload.options };
          if (msg.payload?.snapshot) {
            this.model.deserialize(msg.payload.snapshot);
          }
          this.roomPhase = 'playing';
          this.roomView?.notify?.('對局正式開始！', 'ok');
          this.renderAll();
        }
        break;
      }
      case MESSAGE_TYPES.RETURN_LOBBY: {
        if (this.transport?.role === 'guest') {
          this.roomPhase = 'lobby';
          this._pendingProposal = null;
          this.settingsNotice = null;
          this.roomView?.notify?.('房主已返回房間設定大廳', 'info');
          this.renderAll();
        }
        break;
      }
      case MESSAGE_TYPES.PROFILE_UPDATE: {
        const updated = msg.payload;
        if (updated?.id) {
          const idx = this.seats.findIndex((s) => s?.id === updated.id);
          if (idx !== -1) {
            this.seats[idx] = { ...this.seats[idx], ...updated };
          }
          const sp = this.spectators.find((s) => s.id === updated.id);
          if (sp) {
            sp.nickname = updated.nickname;
            sp.avatar = updated.avatar;
          }
          if (this.transport?.role === 'host') {
            this._broadcastRoster();
          }
          this._syncLegacyPeerProfile();
        } else {
          this.peerProfile = updated || this.peerProfile;
        }
        this.renderAll();
        break;
      }
      case MESSAGE_TYPES.STATE_SYNC: {
        if (this.transport?.role === 'guest') {
          this._history = [];
          this._pendingProposal = null;
          this.model.deserialize(msg.payload);
          this.renderAll();
        }
        break;
      }
      case MESSAGE_TYPES.ACTION: {
        const action = msg.payload;
        if (this.transport?.role === 'host') {
          if (this.spectators.some((sp) => sp.id === msg.senderId)) break;
          const senderSeat = this.seats.findIndex((s) => s?.id === msg.senderId);
          if (senderSeat !== -1 && !this.model.canSideAct(senderSeat, action)) {
            const syncRaw = createMessage(MESSAGE_TYPES.STATE_SYNC, this.model.serialize(), this.profile.id);
            if (fromPeerId && typeof this.transport.sendTo === 'function') {
              this.transport.sendTo(fromPeerId, syncRaw);
            } else {
              this.transport.send(syncRaw);
            }
            break;
          }
        }
        const beforeSnapshot = this.model.serialize();
        const res = this.model.applyAction(action);
        if (res.ok) {
          this._pushHistory(beforeSnapshot);
          this._pendingProposal = null;
          this._relayRaw(raw, fromPeerId);
          this.renderAll();
        } else if (this.transport?.role === 'host') {
          const syncRaw = createMessage(MESSAGE_TYPES.STATE_SYNC, this.model.serialize(), this.profile.id);
          if (fromPeerId && typeof this.transport.sendTo === 'function') {
            this.transport.sendTo(fromPeerId, syncRaw);
          } else {
            this.transport.send(syncRaw);
          }
        }
        break;
      }
      case MESSAGE_TYPES.RESIGN: {
        const side = msg.payload?.side;
        const n = this.getPlayerCount();
        if (Number.isInteger(side) && side >= 0 && side < n) {
          this.model.resign(side);
          this._pendingProposal = null;
          this._relayRaw(raw, fromPeerId);
          this.roomView?.notify?.(`${this.getPlayerName(side)} 已認輸！`, 'ok');
          this.renderAll();
        }
        break;
      }
      case MESSAGE_TYPES.PROPOSAL_REQUEST: {
        const kind = msg.payload?.kind;
        if (kind === 'undo' || kind === 'finish_score') {
          this._pendingProposal = { direction: 'incoming', kind };
          this._relayRaw(raw, fromPeerId);
          this.renderRoom();
        }
        break;
      }
      case MESSAGE_TYPES.PROPOSAL_RESPONSE: {
        const { kind, accepted, snapshot } = msg.payload || {};
        this._pendingProposal = null;
        this._relayRaw(raw, fromPeerId);
        if (accepted && snapshot) {
          if (kind === 'undo' && this._history.length > 0) this._history.pop();
          this.model.deserialize(snapshot);
          this.roomView?.notify?.(
            kind === 'undo' ? '已同意悔棋！' : '已同意提前數子結算！',
            'ok',
          );
          this.renderAll();
        } else {
          this.roomView?.notify?.(
            kind === 'undo' ? '對手拒絕了悔棋請求' : '對手拒絕提前數子結算',
            'warn',
          );
          this.renderRoom();
        }
        break;
      }
      case MESSAGE_TYPES.RESET: {
        this._history = [];
        this._pendingProposal = null;
        if (msg.payload) this.roomOptions = { ...this.roomOptions, ...msg.payload };
        this.model.reset(msg.payload || {});
        this._initSeats();
        this._relayRaw(raw, fromPeerId);
        if (this.transport?.role === 'host') {
          this._broadcastRoster();
        }
        this.roomView?.notify?.('對局已重新開始', 'info');
        this.renderAll();
        break;
      }
      case MESSAGE_TYPES.CHAT: {
        this.chatLog.push({
          senderId: msg.senderId,
          nickname: msg.payload?.nickname || '玩家',
          avatar: msg.payload?.avatar || '👤',
          text: String(msg.payload?.text || ''),
          ts: msg.ts,
          self: false,
        });
        this._relayRaw(raw, fromPeerId);
        this.roomView?.renderChat?.(this.chatLog);
        break;
      }
      default:
        break;
    }
  }

  renderRoom() {
    const localSide = this.getLocalSide();
    const state = this.model.getPublicStateFor(localSide);
    const players = this.getPlayerRoster();
    const startCheck = this.canStartMatch();
    const myReady = localSide !== null && localSide > 0 ? Boolean(this.seats[localSide]?.ready) : true;
    const openSeatsCount = this.seats.filter((s) => s === null).length;

    this.roomView?.renderState?.({
      state,
      localSide,
      profile: this.profile,
      peerProfile: this.peerProfile,
      players,
      seats: this.seats.map((s) => (s ? { id: s.id, nickname: s.nickname, avatar: s.avatar, ready: Boolean(s.ready) } : null)),
      spectators: this.spectators.map((sp) => ({ id: sp.id, nickname: sp.nickname, avatar: sp.avatar })),
      roomPhase: this.roomPhase,
      roomOptions: { ...this.roomOptions },
      roomHasPassword: Boolean(this.roomPassword),
      canStart: startCheck.ok,
      startBlockReason: startCheck.reason,
      myReady,
      openSeatsCount,
      preferredJoinRole: this._preferredJoinRole,
      settingsNotice: this.settingsNotice,
      transportMode: this.transport?.mode || 'local',
      transportRole: this.transport?.role || 'local',
      transportState: this.transport?.state || 'idle',
      canUndo: this.canUndo(),
      pendingProposal: this.getPendingProposal(),
    });
  }

  renderAll() {
    const localSide = this.getLocalSide();
    const publicState = this.model.getPublicStateFor(localSide);
    const players = this.getPlayerRoster();
    this.gameView?.render(publicState, {
      localSide,
      players,
      spectators: this.spectators.map((sp) => ({ id: sp.id, nickname: sp.nickname, avatar: sp.avatar })),
      getPlayerName: (side) => players[side]?.nickname || `座位 ${side + 1}`,
      motionMode: this.motionMode,
      roomPhase: this.roomPhase,
      dispatch: (action) => this.dispatchAction(action),
      getLegalMoves: (from) => this.model.getLegalMoves(from, localSide),
      requestFinishScore: () => this.requestFinishScore(),
      onAnimationStateChange: (busy) => this.roomView?.setTurnAnimationBusy?.(Boolean(busy)),
    });
    this.renderRoom();
  }

  destroy() {
    this._detachTransport();
    this.transport?.disconnect?.();
    this.gameView?.destroy?.();
    this.roomView?.destroy?.();
  }
}
