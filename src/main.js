import { EventBus } from './core/EventBus.js';
import { UserProfileModel } from './core/UserProfileModel.js';
import { ThemeModel } from './core/ThemeModel.js';
import { audioManager } from './core/AudioManager.js';
import { Router } from './core/Router.js';
import { GameSessionController } from './core/GameSessionController.js';
import { LocalTransport } from './core/network/LocalTransport.js';
import { BroadcastTransport } from './core/network/BroadcastTransport.js';
import { WebRTCManualTransport } from './core/network/WebRTCManualTransport.js';
import { PeerRoomTransport } from './core/network/PeerRoomTransport.js';
import { PortalController } from './portal/PortalController.js';
import { RoomView } from './ui/RoomView.js';
import { showToast } from './ui/Toast.js';
import { GAME_REGISTRY, getGameMeta } from './games/registry.js';
import { isStandaloneAppMode } from './core/DisplayMode.js';

const bus = new EventBus();
const profileModel = new UserProfileModel();
const themeModel = new ThemeModel();
const router = new Router();

if (typeof document !== 'undefined') {
  document.documentElement.dataset.appMode = isStandaloneAppMode() ? 'standalone' : 'browser';
}

const appRoot = document.getElementById('app-root');
let activeController = null;
let activeSession = null;
let activeRoomView = null;

// ---------------- Theme & Motion Wiring (Inside Dedicated Settings Dialog) ----------------
function syncThemeUI() {
  themeModel.applyToDocument();
  const { styleTheme, colorMode } = themeModel.getTheme();
  const motionMode = themeModel.getMotionMode();
  for (const btn of document.querySelectorAll('#style-theme-group button')) {
    btn.classList.toggle('active', btn.dataset.style === styleTheme);
  }
  for (const btn of document.querySelectorAll('#color-mode-group button')) {
    btn.classList.toggle('active', btn.dataset.mode === colorMode);
  }
  for (const btn of document.querySelectorAll('#motion-mode-group button')) {
    btn.classList.toggle('active', btn.dataset.motion === motionMode);
  }
}

document.getElementById('style-theme-group')?.addEventListener('click', (ev) => {
  const btn = ev.target.closest('button[data-style]');
  if (!btn) return;
  themeModel.setStyleTheme(btn.dataset.style);
  syncThemeUI();
});

document.getElementById('color-mode-group')?.addEventListener('click', (ev) => {
  const btn = ev.target.closest('button[data-mode]');
  if (!btn) return;
  themeModel.setColorMode(btn.dataset.mode);
  syncThemeUI();
});

document.getElementById('motion-mode-group')?.addEventListener('click', (ev) => {
  const btn = ev.target.closest('button[data-motion]');
  if (!btn) return;
  const mode = themeModel.setMotionMode(btn.dataset.motion);
  syncThemeUI();
  activeSession?.setMotionMode(mode);
  showToast(mode === 'reduced' ? '已切換為「精簡過場」' : '已切換為「完整動畫」', 'info');
});

window.matchMedia?.('(prefers-color-scheme: dark)').addEventListener('change', () => {
  if (themeModel.getTheme().colorMode === 'auto') syncThemeUI();
});

syncThemeUI();

// ---------------- Audio Settings Wiring (Turn Alert + Separate Game SFX) ----------------
if (typeof document !== 'undefined') {
  const unlockAudio = () => audioManager.unlock();
  document.addEventListener('pointerdown', unlockAudio, { capture: true, passive: true });
  document.addEventListener('keydown', unlockAudio, { capture: true, passive: true });
}

function syncAudioUI() {
  const cfg = audioManager.getSettings();
  const turnPct = Math.round(cfg.turnAlertVolume * 100);
  const sfxPct = Math.round(cfg.gameSfxVolume * 100);

  for (const btn of document.querySelectorAll('#turn-alert-group button')) {
    btn.classList.toggle('active', (btn.dataset.turnAlert === 'on') === cfg.turnAlertEnabled);
  }
  const turnRange = document.getElementById('turn-alert-volume');
  const turnVal = document.getElementById('turn-alert-volume-val');
  const turnRow = document.getElementById('turn-alert-volume-row');
  if (turnRange) {
    turnRange.value = String(Math.max(10, turnPct));
    turnRange.disabled = !cfg.turnAlertEnabled;
  }
  if (turnVal) turnVal.textContent = `${turnPct}%`;
  if (turnRow) turnRow.classList.toggle('is-disabled', !cfg.turnAlertEnabled);

  for (const btn of document.querySelectorAll('#game-sfx-group button')) {
    btn.classList.toggle('active', (btn.dataset.gameSfx === 'on') === cfg.gameSfxEnabled);
  }
  const sfxRange = document.getElementById('game-sfx-volume');
  const sfxVal = document.getElementById('game-sfx-volume-val');
  const sfxRow = document.getElementById('game-sfx-volume-row');
  if (sfxRange) {
    sfxRange.value = String(Math.max(10, sfxPct));
    sfxRange.disabled = !cfg.gameSfxEnabled;
  }
  if (sfxVal) sfxVal.textContent = `${sfxPct}%`;
  if (sfxRow) sfxRow.classList.toggle('is-disabled', !cfg.gameSfxEnabled);
}

document.getElementById('turn-alert-group')?.addEventListener('click', (ev) => {
  const btn = ev.target.closest('button[data-turn-alert]');
  if (!btn) return;
  const enabled = btn.dataset.turnAlert === 'on';
  audioManager.setTurnAlertEnabled(enabled);
  syncAudioUI();
  if (enabled) audioManager.playTurnAlert({ force: true });
  showToast(enabled ? '已開啟回合提示音' : '已關閉回合提示音', 'info');
});

document.getElementById('turn-alert-volume')?.addEventListener('input', (ev) => {
  audioManager.setTurnAlertVolume(Number(ev.target.value) / 100);
  syncAudioUI();
});

document.getElementById('turn-alert-volume')?.addEventListener('change', () => {
  if (audioManager.isTurnAlertEnabled()) {
    audioManager.playTurnAlert({ force: true });
  }
});

document.getElementById('turn-alert-test-btn')?.addEventListener('click', () => {
  audioManager.playTurnAlert({ force: true });
});

document.getElementById('game-sfx-group')?.addEventListener('click', (ev) => {
  const btn = ev.target.closest('button[data-game-sfx]');
  if (!btn) return;
  const enabled = btn.dataset.gameSfx === 'on';
  audioManager.setGameSfxEnabled(enabled);
  syncAudioUI();
  if (enabled) audioManager.playGameSfx('chime', 0, { force: true });
  showToast(enabled ? '已開啟遊戲音效' : '已關閉遊戲音效', 'info');
});

document.getElementById('game-sfx-volume')?.addEventListener('input', (ev) => {
  audioManager.setGameSfxVolume(Number(ev.target.value) / 100);
  syncAudioUI();
});

document.getElementById('game-sfx-volume')?.addEventListener('change', () => {
  if (audioManager.isGameSfxEnabled()) {
    audioManager.playGameSfx('chime', 0, { force: true });
  }
});

document.getElementById('game-sfx-test-btn')?.addEventListener('click', () => {
  audioManager.playGameSfx('chime', 0, { force: true });
});

syncAudioUI();

// ---------------- Shared User Profile & Dedicated Settings Dialog ----------------
const settingsDialog = document.getElementById('settings-dialog');
const quickNicknameInput = document.getElementById('quick-nickname-input');
const nicknameInput = document.getElementById('profile-nickname-input');
const avatarPicker = document.getElementById('avatar-picker');
let draftAvatar = profileModel.getProfile().avatar;

function syncProfileUI() {
  const p = profileModel.getProfile();
  const avatarEl = document.getElementById('profile-avatar');
  if (avatarEl) avatarEl.textContent = p.avatar;
  if (quickNicknameInput && document.activeElement !== quickNicknameInput) {
    quickNicknameInput.value = p.nickname;
  }
  bus.emit('profile:changed', p);
}

function commitQuickNickname() {
  if (!quickNicknameInput) return;
  const next = quickNicknameInput.value.trim();
  const cur = profileModel.getProfile().nickname;
  if (!next) {
    quickNicknameInput.value = cur;
    return;
  }
  if (next !== cur) {
    profileModel.update({ nickname: next });
    syncProfileUI();
    showToast(`暱稱已更新為「${profileModel.getProfile().nickname}」`, 'ok');
  }
}

quickNicknameInput?.addEventListener('blur', commitQuickNickname);
quickNicknameInput?.addEventListener('keydown', (ev) => {
  if (ev.key === 'Enter') {
    ev.preventDefault();
    quickNicknameInput.blur();
  }
});

function syncFullscreenSettingRow() {
  const row = document.getElementById('settings-fullscreen-row');
  const btn = document.getElementById('settings-fs-toggle-btn');
  if (!row || !btn) return;
  const inMatch = Boolean(activeRoomView && activeRoomView.lastRenderData?.roomPhase !== 'lobby');
  row.hidden = !inMatch;
  if (inMatch) {
    btn.textContent = activeRoomView.isFullscreen?.() ? '✕ 退出全螢幕' : '⛶ 進入全螢幕';
  }
}

function openSettingsDialog() {
  const p = profileModel.getProfile();
  draftAvatar = p.avatar;
  if (nicknameInput) nicknameInput.value = p.nickname;
  const idEl = document.getElementById('profile-dialog-id');
  if (idEl) idEl.textContent = p.id;
  if (avatarPicker) {
    avatarPicker.innerHTML = UserProfileModel.AVATARS.map((av) => `
      <button type="button" class="avatar-opt ${av === draftAvatar ? 'selected' : ''}" data-avatar="${av}">${av}</button>
    `).join('');
  }
  syncThemeUI();
  syncAudioUI();
  syncFullscreenSettingRow();
  settingsDialog?.showModal();
}

document.getElementById('settings-fs-toggle-btn')?.addEventListener('click', async () => {
  if (!activeRoomView) return;
  await activeRoomView.toggleFullscreen();
  syncFullscreenSettingRow();
});

avatarPicker?.addEventListener('click', (ev) => {
  const btn = ev.target.closest('button[data-avatar]');
  if (!btn) return;
  draftAvatar = btn.dataset.avatar;
  for (const b of avatarPicker.querySelectorAll('button')) {
    b.classList.toggle('selected', b.dataset.avatar === draftAvatar);
  }
});

document.getElementById('profile-btn')?.addEventListener('click', openSettingsDialog);
document.getElementById('settings-btn')?.addEventListener('click', openSettingsDialog);
document.getElementById('settings-close-btn')?.addEventListener('click', () => settingsDialog?.close());
document.getElementById('profile-cancel-btn')?.addEventListener('click', () => settingsDialog?.close());
document.getElementById('profile-form')?.addEventListener('submit', () => {
  profileModel.update({ nickname: nicknameInput.value, avatar: draftAvatar });
  syncProfileUI();
  showToast('已更新訪客身分', 'ok');
});

bus.on('profile:changed', (p) => activeSession?.setProfile(p));
syncProfileUI();

// ---------------- Navigation & Dynamic Game Loader ----------------
document.getElementById('brand-home-btn')?.addEventListener('click', () => router.navigate('#/'));

function cleanupActive() {
  activeSession?.destroy?.();
  activeSession = null;
  activeController?.destroy?.();
  activeController = null;
  activeRoomView = null;
}

async function mountRoute(route) {
  cleanupActive();

  if (route.name === 'portal') {
    activeController = new PortalController({
      root: appRoot,
      games: GAME_REGISTRY,
      onOpenGame: (id) => {
        const meta = getGameMeta(id);
        if (meta?.externalUrl) {
          window.open(meta.externalUrl, '_blank', 'noopener,noreferrer');
          return;
        }
        router.navigate(`#/game/${id}`);
      },
    });
    return;
  }

  const meta = getGameMeta(route.gameId);
  if (!meta) {
    showToast('找不到指定的遊戲，已返回導覽頁', 'warn');
    router.navigate('#/');
    return;
  }

  if (meta.externalUrl) {
    window.open(meta.externalUrl, '_blank', 'noopener,noreferrer');
    showToast(`已於新分頁開啟「${meta.name}」`, 'info');
    router.navigate('#/');
    return;
  }

  appRoot.innerHTML = `<div class="empty-state">正在動態載入「${meta.name}」模組…</div>`;

  try {
    const mod = await meta.load();
    let manualTransport = null;
    const initialSpectate = route.params?.spectate === '1';
    const allowLocalTest = route.params?.localtest === '1';
    const initialRoomCode = route.params?.room || '';
    const initialPassword = route.params?.pwd || '';

    const roomView = new RoomView(appRoot, meta, {
      onBack: () => router.navigate('#/'),
      onOpenSettings: () => openSettingsDialog(),
      onUndo: () => activeSession?.requestUndo(),
      onResign: () => activeSession?.resign(),
      onRespondProposal: (accepted) => activeSession?.respondToProposal(accepted),
      onReset: () => activeSession?.resetGame(),
      onSendChat: (text) => activeSession?.sendChat(text),
      onUpdateRoomOptions: (opts) => activeSession?.setRoomOptions(opts),
      onSetLocalName: (side, name) => activeSession?.setLocalPlayerName(side, name),
      onSetSeatBot: (side, cfg) => activeSession?.setSeatBot(side, cfg),
      onFillBots: (diff) => activeSession?.fillBots(diff),
      onClearBots: () => activeSession?.clearBots(),
      onToggleReady: (ready) => activeSession?.setReady(ready),
      onSwitchRole: (role) => activeSession?.switchRole(role),
      onStartMatch: () => activeSession?.startMatch(),
      onReturnLobby: () => activeSession?.returnToLobby(),
      onSetPreferredRole: (role) => activeSession?.setPreferredJoinRole(role),
      onSwitchLocal: () => {
        activeSession?.transport?.disconnect?.();
        activeSession?.setRoomPassword?.('');
        activeSession?.setJoinPassword?.('');
        activeSession?.setTransport(new LocalTransport());
        showToast('已離開連線房間', 'info');
      },
      onHostRoom: async (password = '') => {
        activeSession?.transport?.disconnect?.();
        activeSession?.setRoomPassword?.(password);
        const maxPeers = Math.max(8, (meta.maxPlayers || 2) + 8);
        const t = new PeerRoomTransport({ role: 'host', maxPeers });
        activeSession?.setTransport(t);
        try {
          const code = await t.hostRoom();
          showToast(`房間 ${code} 已建立${password ? '（已設密碼）' : ''}，快分享給好友！`, 'ok');
        } catch {
          // Error already surfaced via transport state
        }
      },
      onJoinRoom: async (code, password = '', asSpectator = false) => {
        activeSession?.setPreferredJoinRole(asSpectator ? 'spectator' : 'player');
        activeSession?.setJoinPassword?.(password);
        activeSession?.transport?.disconnect?.();
        const t = new PeerRoomTransport({ role: 'guest', roomCode: code });
        activeSession?.setTransport(t);
        try {
          await t.joinRoom(code);
          showToast(`已連線至房間 ${code.toUpperCase()}${asSpectator ? '（觀戰模式）' : ''}！`, 'ok');
        } catch {
          // Error already surfaced via transport state
        }
      },
      onCreateManualOffer: async () => {
        const keepHost = manualTransport && manualTransport.role === 'host' && activeSession?.transport === manualTransport;
        if (!keepHost) {
          activeSession?.transport?.disconnect?.();
          manualTransport = new WebRTCManualTransport({ role: 'host' });
          activeSession?.setTransport(manualTransport);
        }
        return manualTransport.createOfferCode();
      },
      onAcceptManualOffer: async (offerCode) => {
        activeSession?.transport?.disconnect?.();
        manualTransport = new WebRTCManualTransport({ role: 'guest' });
        activeSession?.setTransport(manualTransport);
        return manualTransport.acceptOfferAndCreateAnswerCode(offerCode);
      },
      onAcceptManualAnswer: async (answerCode) => {
        if (!manualTransport) throw new Error('請先以房主身分產生邀請碼');
        await manualTransport.acceptAnswerCode(answerCode);
      },
      onConnectBroadcast: (code, role) => {
        activeSession?.transport?.disconnect?.();
        const t = new BroadcastTransport({ roomCode: code, role });
        activeSession?.setTransport(t);
        t.connect();
        showToast(`已在同機分頁頻道「${t.roomCode}」等待同步`, 'info');
      },
    }, {
      allowLocalTest,
      initialRoomCode,
      initialPassword,
    });
    activeRoomView = roomView;

    const { model, view } = mod.createGame(roomView.getBoardMount(), {
      onResetWithOptions: (opts) => activeSession?.resetGame(opts),
    });

    activeSession = new GameSessionController({
      model,
      gameView: view,
      roomView,
      profile: profileModel.getProfile(),
      transport: new LocalTransport(),
      startInLobby: true,
      preferredJoinRole: initialSpectate ? 'spectator' : 'player',
      gameMeta: meta,
      motionMode: themeModel.getMotionMode(),
      defaultLocalBots: Boolean(meta.hiddenInfoLocalTest && !allowLocalTest),
      audioManager,
    });

    // Direct invite link: #/game/<id>?room=XXXXXX[&pwd=YYY][&spectate=1]
    if (initialRoomCode) {
      activeSession.setJoinPassword(initialPassword);
      const t = new PeerRoomTransport({ role: 'guest', roomCode: initialRoomCode });
      activeSession.setTransport(t);
      t.joinRoom(initialRoomCode).catch(() => {});
    }
  } catch (err) {
    console.error(err);
    appRoot.innerHTML = `<div class="empty-state">載入遊戲失敗：${err.message}</div>`;
  }
}

router.onChange((route) => mountRoute(route));
mountRoute(router.parseHash());
