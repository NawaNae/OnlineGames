import { showToast } from './Toast.js';
import { renderQrSvg } from '../core/qrCode.js';
import {
  isStandaloneAppMode,
  getViewportMetrics,
  computeFitScale,
  resolveFullscreenTier,
} from '../core/DisplayMode.js';

export function buildRoomInviteUrl({
  origin = '',
  pathname = '/',
  gameId = '',
  roomCode = '',
  asSpectator = false,
} = {}) {
  const code = String(roomCode || '').trim().toUpperCase();
  if (!code || !gameId) return '';
  return `${origin}${pathname}#/game/${encodeURIComponent(gameId)}?room=${encodeURIComponent(code)}${asSpectator ? '&spectate=1' : ''}`;
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const STATE_LABELS = {
  idle: '本地遊戲',
  connecting: '連線配對中…',
  connected: 'P2P 已連線',
  disconnected: '連線已中斷',
  error: '連線失敗',
};

function extractPlayerScoreBadge(gameId, state, side) {
  if (!state) return null;
  if (gameId === 'pepper-row' && Array.isArray(state.scores)) {
    const sc = state.scores[side] ?? 100;
    return { text: `❤️ ${sc} HP`, tone: sc <= 25 ? 'danger' : (sc <= 50 ? 'warm' : 'ok') };
  }
  if (gameId === 'yacht-dice' && Array.isArray(state.totals) && state.totals[side]) {
    return { text: `${state.totals[side].total} 分`, tone: 'accent' };
  }
  if (gameId === 'liars-dice' && Array.isArray(state.diceCounts)) {
    const cnt = state.diceCounts[side] ?? 0;
    return { text: cnt > 0 ? `🎲 ×${cnt}` : '已淘汰', tone: cnt <= 1 ? 'danger' : 'accent' };
  }
  if (gameId === 'roulette' && Array.isArray(state.chips)) {
    const ch = state.chips[side] ?? 0;
    return { text: `$${ch}`, tone: ch >= 1000 ? 'ok' : (ch <= 200 ? 'danger' : 'accent') };
  }
  if (gameId === 'hanafuda' && Array.isArray(state.yaku) && state.yaku[side]) {
    const pts = state.finalScore && state.winner === side
      ? state.finalScore.points
      : state.yaku[side].totalPoints;
    return { text: `${pts} 分`, tone: pts > 0 ? 'accent' : 'muted' };
  }
  if (gameId === 'last-card' && Array.isArray(state.handCounts)) {
    const cnt = state.handCounts[side] ?? 0;
    return { text: `${cnt} 張`, tone: cnt === 1 ? 'danger' : 'muted' };
  }
  if (gameId === 'chinese-checkers' && Array.isArray(state.progress)) {
    return { text: `${state.progress[side] ?? 0}/10`, tone: 'accent' };
  }
  if (gameId === 'go' && Array.isArray(state.captures)) {
    return { text: `提 ${state.captures[side] ?? 0}`, tone: 'muted' };
  }
  if (gameId === 'reversi' && Array.isArray(state.counts)) {
    return { text: `${state.counts[side] ?? 0} 子`, tone: 'accent' };
  }
  if (gameId === 'battleship' && Array.isArray(state.sunkCounts)) {
    const total = state.totalShips || 5;
    return { text: `沉 ${state.sunkCounts[side] ?? 0}/${total}`, tone: 'accent' };
  }
  if (gameId === 'big-two' && Array.isArray(state.handCounts)) {
    const cnt = state.handCounts[side] ?? 0;
    return { text: `${cnt} 張`, tone: cnt <= 2 ? 'danger' : 'muted' };
  }
  if (gameId === 'blackjack' && Array.isArray(state.chips)) {
    const ch = state.chips[side] ?? 0;
    return { text: `$${ch}`, tone: ch >= 1000 ? 'ok' : (ch <= 200 ? 'danger' : 'accent') };
  }
  if (gameId === 'jian-hong-dian' && Array.isArray(state.scores)) {
    const sc = state.scores[side] ?? 0;
    return { text: `${sc} 分`, tone: sc >= 60 ? 'danger' : 'accent' };
  }
  if (gameId === 'old-maid' && Array.isArray(state.handCounts)) {
    const cnt = state.handCounts[side] ?? 0;
    if (cnt === 0 && state.escapedOrder?.includes(side)) {
      return { text: '已脫身', tone: 'ok' };
    }
    return { text: `${cnt} 張`, tone: cnt === 1 ? 'danger' : 'muted' };
  }
  if (gameId === 'sevens' && Array.isArray(state.coveredCounts)) {
    const pen = state.penalties?.[side];
    if (pen !== null && pen !== undefined) {
      return { text: `扣 ${pen} 點`, tone: pen === 0 ? 'ok' : (pen >= 20 ? 'danger' : 'warm') };
    }
    return { text: `蓋 ${state.coveredCounts[side] ?? 0} 張`, tone: 'muted' };
  }
  if (gameId === 'heart-attack' && Array.isArray(state.handCounts)) {
    const cnt = state.handCounts[side] ?? 0;
    return { text: `${cnt} 張`, tone: cnt <= 3 ? 'ok' : (cnt >= 20 ? 'danger' : 'muted') };
  }
  if (gameId === 'taiwan-monopoly' && Array.isArray(state.players) && state.players[side]) {
    const p = state.players[side];
    if (p.bankrupt) return { text: '💀 破產', tone: 'danger' };
    const baseCash = state.initialCash || 10000;
    return { text: `淨值 ${Number(p.netWorth || 0).toLocaleString()}萬`, tone: p.netWorth >= Math.round(baseCash * 1.15) ? 'ok' : (p.cash < 300 ? 'danger' : 'accent') };
  }
  return null;
}

function buildSettlementData(gameId, state, players, sideLabels) {
  const nameOf = (side) => players[side]?.nickname || sideLabels[side] || `座位 ${side + 1}`;
  const avatarOf = (side) => players[side]?.avatar || '👤';
  const isDraw = state.winner === 'draw';
  const winnerSide = !isDraw && Number.isInteger(state.winner) ? state.winner : null;
  const rows = [];
  let subtitle = '';
  let extraHtml = '';

  if (gameId === 'last-card' && Array.isArray(state.handCounts)) {
    const winCards = winnerSide !== null ? (state.handCounts[winnerSide] ?? 0) : 0;
    subtitle = isDraw
      ? '平局結束'
      : (winCards === 0 ? '率先出完所有手牌奪冠！' : '對手全數認輸，贏得本局勝利！');
    const order = players.map((p) => ({
      side: p.side,
      count: state.handCounts[p.side] ?? 0,
      resigned: Boolean(state.resignedSides?.includes(p.side)),
    })).sort((a, b) => {
      if (a.side === winnerSide) return -1;
      if (b.side === winnerSide) return 1;
      if (a.resigned !== b.resigned) return a.resigned ? 1 : -1;
      return a.count - b.count;
    });
    order.forEach((item, idx) => {
      rows.push({
        rank: idx + 1,
        side: item.side,
        name: nameOf(item.side),
        avatar: avatarOf(item.side),
        metric: item.resigned ? '已認輸' : (item.count === 0 ? '0 張（完勝）' : `剩 ${item.count} 張`),
        highlight: item.side === winnerSide,
      });
    });
  } else if (gameId === 'pepper-row' && Array.isArray(state.scores)) {
    subtitle = isDraw
      ? '多位玩家並列最高剩餘血量，平手！'
      : `以最高剩餘 ${state.scores[winnerSide] ?? 0} HP 贏得比賽！`;
    const order = players.map((p) => ({
      side: p.side,
      score: state.scores[p.side] ?? 0,
      resigned: Boolean(state.resignedSides?.includes(p.side)),
    })).sort((a, b) => {
      if (a.resigned !== b.resigned) return a.resigned ? 1 : -1;
      return b.score - a.score;
    });
    order.forEach((item, idx) => {
      rows.push({
        rank: idx + 1,
        side: item.side,
        name: nameOf(item.side),
        avatar: avatarOf(item.side),
        metric: item.resigned ? '已認輸' : `剩餘 ${item.score} HP`,
        highlight: item.side === winnerSide,
      });
    });
  } else if (gameId === 'yacht-dice' && Array.isArray(state.totals)) {
    const winPts = winnerSide !== null ? (state.totals[winnerSide]?.total ?? 0) : 0;
    subtitle = isDraw ? '雙方總分相同，並列冠軍！' : `以 ${winPts} 分登頂快艇骰子！`;
    const order = players.map((p) => ({
      side: p.side,
      total: state.totals[p.side]?.total ?? 0,
      bonus: Boolean(state.totals[p.side]?.upperBonus),
      resigned: Boolean(state.resignedSides?.includes(p.side)),
    })).sort((a, b) => {
      if (a.resigned !== b.resigned) return a.resigned ? 1 : -1;
      return b.total - a.total;
    });
    order.forEach((item, idx) => {
      rows.push({
        rank: idx + 1,
        side: item.side,
        name: nameOf(item.side),
        avatar: avatarOf(item.side),
        metric: item.resigned ? '已認輸' : `${item.total} 分${item.bonus ? ' (+35獎)' : ''}`,
        highlight: item.side === winnerSide,
      });
    });
  } else if (gameId === 'liars-dice' && Array.isArray(state.diceCounts)) {
    const winDice = winnerSide !== null ? (state.diceCounts[winnerSide] ?? 0) : 0;
    subtitle = isDraw
      ? '吹牛骰對局平手！'
      : `留存 ${winDice} 顆骰子，成為最後的吹牛之王！`;
    const order = players.map((p) => ({
      side: p.side,
      dice: state.diceCounts[p.side] ?? 0,
      resigned: Boolean(state.resignedSides?.includes(p.side)),
    })).sort((a, b) => {
      if (a.side === winnerSide) return -1;
      if (b.side === winnerSide) return 1;
      if (a.resigned !== b.resigned) return a.resigned ? 1 : -1;
      return b.dice - a.dice;
    });
    order.forEach((item, idx) => {
      rows.push({
        rank: idx + 1,
        side: item.side,
        name: nameOf(item.side),
        avatar: avatarOf(item.side),
        metric: item.resigned ? '已認輸' : (item.dice > 0 ? `剩餘 ${item.dice} 顆骰子` : '💀 淘汰出局'),
        highlight: item.side === winnerSide,
      });
    });
  } else if (gameId === 'roulette' && Array.isArray(state.chips)) {
    const isEndless = state.options?.totalRounds === 0;
    if ((state.playerCount || players.length) === 1) {
      const chips0 = state.chips[0] ?? 0;
      const peak0 = Math.max(state.peakChips?.[0] ?? 1000, chips0);
      subtitle = chips0 <= 0
        ? `第 ${state.round || 1} 局籌碼歸零破產！（歷史最高 $${peak0}）`
        : `完成 ${state.round || 1} 局輪盤挑戰，最終籌碼 $${chips0}（歷史最高 $${peak0}）！`;
    } else if (isDraw) {
      subtitle = (state.chips.every((c) => c <= 0))
        ? `血戰 ${state.round || 1} 局全員破產歸零，平手結束！`
        : '輪盤籌碼戰平局結束！';
    } else {
      subtitle = isEndless
        ? `血戰 ${state.round || 1} 局最後存活，以 $${state.chips[winnerSide] ?? 0} 籌碼稱霸輪盤！`
        : `以 $${state.chips[winnerSide] ?? 0} 籌碼稱霸幸運輪盤！`;
    }
    const order = players.map((p) => ({
      side: p.side,
      chips: state.chips[p.side] ?? 0,
      resigned: Boolean(state.resignedSides?.includes(p.side)),
    })).sort((a, b) => {
      if (a.resigned !== b.resigned) return a.resigned ? 1 : -1;
      return b.chips - a.chips;
    });
    order.forEach((item, idx) => {
      rows.push({
        rank: idx + 1,
        side: item.side,
        name: nameOf(item.side),
        avatar: avatarOf(item.side),
        metric: item.resigned ? '已認輸' : (item.chips <= 0 ? '💀 破產淘汰' : `$${item.chips} 籌碼`),
        highlight: item.side === winnerSide,
      });
    });
  } else if (gameId === 'hanafuda') {
    const fs = state.finalScore;
    subtitle = isDraw
      ? '牌山耗盡且無成役，本局流局平手'
      : (fs ? `喊出勝負，總計 ${fs.points} 分${fs.multiplier > 1 ? `（×${fs.multiplier} 倍）` : ''}` : '獲得本局勝利！');
    if (fs?.yaku?.length) {
      extraHtml = `
        <div class="settlement-yaku-list">
          ${fs.yaku.map((y) => `<span class="hf-yaku-pill">${escapeHtml(y.name)} +${y.points}</span>`).join('')}
        </div>
      `;
    }
    players.forEach((p) => {
      const pts = p.side === winnerSide && fs ? fs.points : (state.yaku?.[p.side]?.totalPoints ?? 0);
      rows.push({
        rank: p.side === winnerSide ? 1 : 2,
        side: p.side,
        name: nameOf(p.side),
        avatar: avatarOf(p.side),
        metric: `${pts} 分 · 收 ${state.captured?.[p.side]?.length ?? 0} 張`,
        highlight: p.side === winnerSide,
      });
    });
    rows.sort((a, b) => a.rank - b.rank);
  } else if (gameId === 'big-two' && Array.isArray(state.handCounts)) {
    subtitle = isDraw ? '平局結束' : '率先出完所有手牌奪得大老二勝利！';
    const order = players.map((p) => ({
      side: p.side,
      count: state.handCounts[p.side] ?? 0,
      resigned: Boolean(state.resignedSides?.includes(p.side)),
    })).sort((a, b) => {
      if (a.side === winnerSide) return -1;
      if (b.side === winnerSide) return 1;
      if (a.resigned !== b.resigned) return a.resigned ? 1 : -1;
      return a.count - b.count;
    });
    order.forEach((item, idx) => {
      rows.push({
        rank: idx + 1,
        side: item.side,
        name: nameOf(item.side),
        avatar: avatarOf(item.side),
        metric: item.resigned ? '已認輸' : (item.count === 0 ? '0 張（完勝）' : `剩 ${item.count} 張`),
        highlight: item.side === winnerSide,
      });
    });
  } else if (gameId === 'blackjack' && Array.isArray(state.chips)) {
    const isEndless = state.options?.totalRounds === 0;
    if ((state.playerCount || players.length) === 1) {
      const chips0 = state.chips[0] ?? 0;
      const peak0 = Math.max(state.peakChips?.[0] ?? 1000, chips0);
      subtitle = chips0 <= 0
        ? `第 ${state.round || 1} 局籌碼歸零破產！（歷史最高 $${peak0}）`
        : `完成 ${state.round || 1} 局 21 點挑戰，最終籌碼 $${chips0}（歷史最高 $${peak0}）！`;
    } else if (isDraw) {
      subtitle = (state.chips.every((c) => c <= 0))
        ? `血戰 ${state.round || 1} 局全員破產歸零，平手結束！`
        : '籌碼戰平局結束！';
    } else {
      subtitle = isEndless
        ? `血戰 ${state.round || 1} 局最後存活，以 $${state.chips[winnerSide] ?? 0} 籌碼稱霸 21 點！`
        : `以 $${state.chips[winnerSide] ?? 0} 籌碼稱霸 21 點賭桌！`;
    }
    const order = players.map((p) => ({
      side: p.side,
      chips: state.chips[p.side] ?? 0,
      resigned: Boolean(state.resignedSides?.includes(p.side)),
    })).sort((a, b) => {
      if (a.resigned !== b.resigned) return a.resigned ? 1 : -1;
      return b.chips - a.chips;
    });
    order.forEach((item, idx) => {
      rows.push({
        rank: idx + 1,
        side: item.side,
        name: nameOf(item.side),
        avatar: avatarOf(item.side),
        metric: item.resigned ? '已認輸' : (item.chips <= 0 ? '💀 破產淘汰' : `$${item.chips} 籌碼`),
        highlight: item.side === winnerSide,
      });
    });
  } else if (gameId === 'jian-hong-dian' && Array.isArray(state.scores)) {
    subtitle = isDraw
      ? '多位玩家並列最高紅點，平手！'
      : `以 ${state.scores[winnerSide] ?? 0} 分紅點奪冠！`;
    const order = players.map((p) => ({
      side: p.side,
      score: state.scores[p.side] ?? 0,
      resigned: Boolean(state.resignedSides?.includes(p.side)),
    })).sort((a, b) => {
      if (a.resigned !== b.resigned) return a.resigned ? 1 : -1;
      return b.score - a.score;
    });
    order.forEach((item, idx) => {
      rows.push({
        rank: idx + 1,
        side: item.side,
        name: nameOf(item.side),
        avatar: avatarOf(item.side),
        metric: item.resigned ? '已認輸' : `${item.score} 分`,
        highlight: item.side === winnerSide,
      });
    });
  } else if (gameId === 'old-maid') {
    const loserSide = state.loser;
    subtitle = loserSide !== null && loserSide !== undefined
      ? `${nameOf(loserSide)} 留著鬼牌成為本局輸家！`
      : '抽鬼牌對局結束！';
    const esc = state.escapedOrder || [];
    const order = players.map((p) => {
      const escIdx = esc.indexOf(p.side);
      return {
        side: p.side,
        escIdx,
        isLoser: p.side === loserSide,
        resigned: Boolean(state.resignedSides?.includes(p.side)),
      };
    }).sort((a, b) => {
      if (a.isLoser !== b.isLoser) return a.isLoser ? 1 : -1;
      if (a.resigned !== b.resigned) return a.resigned ? 1 : -1;
      const ea = a.escIdx === -1 ? 99 : a.escIdx;
      const eb = b.escIdx === -1 ? 99 : b.escIdx;
      return ea - eb;
    });
    order.forEach((item, idx) => {
      rows.push({
        rank: idx + 1,
        side: item.side,
        name: nameOf(item.side),
        avatar: avatarOf(item.side),
        metric: item.resigned ? '已認輸' : (item.isLoser ? '🤡 鬼牌輸家' : `第 ${item.escIdx + 1} 位脫身`),
        highlight: item.side === winnerSide,
      });
    });
  } else if (gameId === 'sevens' && Array.isArray(state.penalties)) {
    subtitle = isDraw
      ? '多位玩家並列最低扣點，平手！'
      : `以最低蓋牌扣點 ${state.penalties[winnerSide] ?? 0} 點獲勝！`;
    const order = players.map((p) => ({
      side: p.side,
      pen: state.penalties[p.side] ?? 0,
      cov: state.coveredCounts?.[p.side] ?? 0,
      resigned: Boolean(state.resignedSides?.includes(p.side)),
    })).sort((a, b) => {
      if (a.resigned !== b.resigned) return a.resigned ? 1 : -1;
      if (a.pen !== b.pen) return a.pen - b.pen;
      return a.cov - b.cov;
    });
    order.forEach((item, idx) => {
      rows.push({
        rank: idx + 1,
        side: item.side,
        name: nameOf(item.side),
        avatar: avatarOf(item.side),
        metric: item.resigned ? '已認輸' : (item.pen === 0 ? '0 點（完美通關）' : `扣 ${item.pen} 點（蓋 ${item.cov} 張）`),
        highlight: item.side === winnerSide,
      });
    });
  } else if (gameId === 'heart-attack' && Array.isArray(state.handCounts)) {
    const winCards = winnerSide !== null ? (state.handCounts[winnerSide] ?? 0) : 0;
    subtitle = isDraw
      ? '平局結束'
      : (winCards === 0 ? '率先清空所有手牌，成為心臟病神手！' : '對手全數認輸，贏得本局勝利！');
    const order = players.map((p) => ({
      side: p.side,
      count: state.handCounts[p.side] ?? 0,
      slaps: state.slapStats?.[p.side] ?? 0,
      falseSlaps: state.falseSlaps?.[p.side] ?? 0,
      resigned: Boolean(state.resignedSides?.includes(p.side)),
    })).sort((a, b) => {
      if (a.side === winnerSide) return -1;
      if (b.side === winnerSide) return 1;
      if (a.resigned !== b.resigned) return a.resigned ? 1 : -1;
      return a.count - b.count;
    });
    order.forEach((item, idx) => {
      rows.push({
        rank: idx + 1,
        side: item.side,
        name: nameOf(item.side),
        avatar: avatarOf(item.side),
        metric: item.resigned
          ? '已認輸'
          : (item.count === 0
            ? `0 張（完勝 · 神拍 ${item.slaps} 次）`
            : `剩 ${item.count} 張（神拍 ${item.slaps}${item.falseSlaps > 0 ? ` · 誤拍 ${item.falseSlaps}` : ''}）`),
        highlight: item.side === winnerSide,
      });
    });
  } else if (gameId === 'taiwan-monopoly' && Array.isArray(state.players)) {
    const winNet = winnerSide !== null ? (state.players[winnerSide]?.netWorth ?? 0) : 0;
    subtitle = isDraw
      ? '台灣股房環島商戰平手落幕！'
      : (state.winReason === 'last_survivor'
        ? `對手全數破產淘汰，以總淨值 ${winNet.toLocaleString()} 萬稱霸全台！`
        : `以總淨值 ${winNet.toLocaleString()} 萬登頂台灣房市與股海霸主！`);
    const order = players.map((p) => {
      const mp = state.players[p.side] || {};
      return {
        side: p.side,
        netWorth: mp.netWorth ?? 0,
        cash: mp.cash ?? 0,
        props: mp.propertyCount ?? 0,
        bankrupt: Boolean(mp.bankrupt),
        resigned: Boolean(state.resignedSides?.includes(p.side)),
      };
    }).sort((a, b) => {
      if (a.side === winnerSide) return -1;
      if (b.side === winnerSide) return 1;
      if (a.bankrupt !== b.bankrupt) return a.bankrupt ? 1 : -1;
      if (b.netWorth !== a.netWorth) return b.netWorth - a.netWorth;
      return b.cash - a.cash;
    });
    order.forEach((item, idx) => {
      rows.push({
        rank: idx + 1,
        side: item.side,
        name: nameOf(item.side),
        avatar: avatarOf(item.side),
        metric: item.resigned
          ? '已認輸'
          : (item.bankrupt
            ? '💀 破產淘汰'
            : `淨值 ${item.netWorth.toLocaleString()}萬（現金 ${item.cash.toLocaleString()}萬 · ${item.props} 房）`),
        highlight: item.side === winnerSide,
      });
    });
  } else if (gameId === 'chinese-checkers' && Array.isArray(state.progress)) {
    subtitle = `共 ${state.moveCount ?? 0} 步完成星盤對決！`;
    const order = players.map((p) => ({
      side: p.side,
      done: state.progress[p.side] ?? 0,
      resigned: Boolean(state.resignedSides?.includes(p.side)),
    })).sort((a, b) => {
      if (a.side === winnerSide) return -1;
      if (b.side === winnerSide) return 1;
      return b.done - a.done;
    });
    order.forEach((item, idx) => {
      rows.push({
        rank: idx + 1,
        side: item.side,
        name: nameOf(item.side),
        avatar: avatarOf(item.side),
        metric: item.resigned ? '已認輸' : `${item.done} / 10 顆到達`,
        highlight: item.side === winnerSide,
      });
    });
  } else if (gameId === 'go' && state.score) {
    subtitle = '中國數子結算（白方貼 6.5 目）';
    rows.push(
      {
        rank: winnerSide === 0 ? 1 : 2,
        side: 0,
        name: nameOf(0),
        avatar: avatarOf(0),
        metric: `黑方 ${state.score.blackTotal} 子（提 ${state.captures?.[0] ?? 0}）`,
        highlight: winnerSide === 0,
      },
      {
        rank: winnerSide === 1 ? 1 : 2,
        side: 1,
        name: nameOf(1),
        avatar: avatarOf(1),
        metric: `白方 ${state.score.whiteTotal} 子（含貼目）`,
        highlight: winnerSide === 1,
      },
    );
    rows.sort((a, b) => a.rank - b.rank);
  } else if (gameId === 'reversi' && Array.isArray(state.counts)) {
    const [b, w] = state.counts;
    subtitle = isDraw ? `雙方各 ${b} 子平手！` : `最終比數 ⚫ ${b} ： ⚪ ${w}`;
    players.forEach((p) => {
      const cnt = state.counts[p.side] ?? 0;
      rows.push({
        rank: isDraw ? 1 : (p.side === winnerSide ? 1 : 2),
        side: p.side,
        name: nameOf(p.side),
        avatar: avatarOf(p.side),
        metric: `${p.side === 0 ? '⚫' : '⚪'} ${cnt} 子`,
        highlight: p.side === winnerSide,
      });
    });
    rows.sort((a, b) => a.rank - b.rank);
  } else if (gameId === 'battleship') {
    const total = state.totalShips || 5;
    subtitle = '成功擊沉敵方全數艦隊，制海權到手！';
    players.forEach((p) => {
      const sunk = state.sunkCounts?.[p.side] ?? 0;
      const stats = state.shotStats?.[p.side];
      const acc = stats && stats.total > 0 ? Math.round((stats.hits / stats.total) * 100) : 0;
      rows.push({
        rank: p.side === winnerSide ? 1 : 2,
        side: p.side,
        name: nameOf(p.side),
        avatar: avatarOf(p.side),
        metric: `擊沉 ${sunk}/${total} 艦 · 命中率 ${acc}%`,
        highlight: p.side === winnerSide,
      });
    });
    rows.sort((a, b) => a.rank - b.rank);
  } else {
    if (isDraw) {
      subtitle = state.status === 'stalemate' ? '逼和！雙方無子可動平局' : '和局！雙方勢均力敵';
    } else if (state.status === 'checkmate') {
      subtitle = '將死對手，精彩完勝！';
    } else if (state.resignedSides?.length) {
      subtitle = '對手認輸，贏得本局勝利！';
    } else {
      subtitle = '對局結束，恭喜獲得本局勝利！';
    }
    players.forEach((p) => {
      rows.push({
        rank: isDraw ? 1 : (p.side === winnerSide ? 1 : 2),
        side: p.side,
        name: nameOf(p.side),
        avatar: avatarOf(p.side),
        metric: isDraw ? '和局' : (p.side === winnerSide ? '🏆 勝方' : (sideLabels[p.side] || '對弈結束')),
        highlight: p.side === winnerSide,
      });
    });
    rows.sort((a, b) => a.rank - b.rank);
  }

  return {
    isDraw,
    winnerSide,
    winnerName: winnerSide !== null ? nameOf(winnerSide) : '平手和局',
    winnerAvatar: winnerSide !== null ? avatarOf(winnerSide) : '🤝',
    subtitle,
    rows,
    extraHtml,
  };
}

/**
 * Pure state resolver for end-of-match settlement presentation:
 * Even when a game ends, wait for any active final-turn animation to complete
 * ('resolving'), then keep the final board visible with a non-blocking approval
 * prompt ('awaiting_approval') until the user explicitly confirms ('modal').
 */
export function resolveSettlementDisplayState({
  isEnded = false,
  isLobby = false,
  turnAnimBusy = false,
  settlementApproved = false,
} = {}) {
  if (isLobby || !isEnded) return 'hidden';
  if (turnAnimBusy) return 'resolving';
  return settlementApproved ? 'modal' : 'awaiting_approval';
}

export class RoomView {
  constructor(root, gameMeta, handlers, options = {}) {
    this.root = root;
    this.gameMeta = gameMeta;
    this.handlers = handlers;
    this.isHiddenLocalTest = Boolean(gameMeta.hiddenInfoLocalTest);
    this.allowLocalTest = Boolean(options.allowLocalTest);
    // Default lobby mode: 'local' (supports solo vs AI & hotseat) unless joining via ?room=
    this.lobbyMode = options.initialRoomCode ? 'join' : 'local';
    this.draftJoinCode = String(options.initialRoomCode || '').toUpperCase();
    this.draftJoinPassword = String(options.initialPassword || '');
    this.draftHostPassword = '';
    this.authError = '';
    this.connectionState = 'idle';
    this.connectionInfo = {};
    this.lastRenderData = null;
    this._wasEnded = false;
    this._settlementApproved = false;
    this._turnAnimBusy = false;
    this._isFullscreen = false;
    this._isAppMode = isStandaloneAppMode();
    this._userExitedAutoFs = false;
    this._fsMenuOpen = false;
    this._fsChatOpen = false;
    this._fsPlayersOpen = false;
    this._qrExpanded = false;
    this._qrMode = 'play';
    this._lastLayoutKey = '';
    this._fitRafId = null;
    this._openHelpKey = null;
    this._onDocHelpClose = (ev) => {
      if (this._openHelpKey && !ev.target.closest('.rule-help-wrap')) {
        this._openHelpKey = null;
        if (this.lastRenderData?.roomPhase === 'lobby') this._renderLobby(this.lastRenderData);
      }
      if (this._fsMenuOpen && !ev.target.closest('#fs-menu-popover') && !ev.target.closest('#fs-menu-toggle')) {
        this._fsMenuOpen = false;
        if (this.fsMenuEl) this.fsMenuEl.hidden = true;
      }
    };
    document.addEventListener('click', this._onDocHelpClose);
    this._onFsChange = () => {
      if (!document.fullscreenElement && this._nativeFsActive) {
        this._nativeFsActive = false;
        this._userExitedAutoFs = true;
        this._setFullscreenClass(false);
      }
    };
    this._onViewportResize = () => {
      if (this._isFullscreen) this._scheduleFullscreenSync();
    };
    this._nativeFsActive = false;
    document.addEventListener('fullscreenchange', this._onFsChange);
    if (typeof window !== 'undefined') {
      window.addEventListener('resize', this._onViewportResize);
      window.addEventListener('orientationchange', this._onViewportResize);
    }
    this._renderShell();
    this._initStageObservers();
  }

  _renderShell() {
    this.root.innerHTML = `
      <div class="room-layout" id="room-layout">
        <section class="room-stage" id="room-stage">
          <div class="stage-top">
            <div class="stage-title-group">
              <button type="button" class="btn btn-sm" id="back-portal-btn">← 大廳</button>
              <h2>${escapeHtml(this.gameMeta.name)} <span class="muted stage-en">${escapeHtml(this.gameMeta.enName)}</span></h2>
            </div>
            <div class="row-inline stage-actions-wrap" id="stage-actions">
              <button type="button" class="btn btn-sm" id="fullscreen-game-btn" style="display:none;" title="沉浸式全螢幕牌桌">⛶ 全螢幕</button>
              <button type="button" class="btn btn-sm" id="lobby-settings-btn" style="display:none;">⚙️ 房間</button>
              <button type="button" class="btn btn-sm" id="undo-game-btn" disabled>悔棋</button>
              <button type="button" class="btn btn-sm btn-danger" id="resign-game-btn">認輸</button>
              <button type="button" class="btn btn-sm" id="reset-game-btn">重開</button>
            </div>
          </div>

          <div class="turn-banner" id="turn-banner">
            <span id="turn-text">房間準備中</span>
            <div class="row-inline" id="turn-right">
              <span class="muted" id="turn-sub"></span>
              <button type="button" class="btn btn-primary btn-sm" id="reopen-settlement-btn" style="display:none;">🏆 查看結算</button>
            </div>
          </div>

          <div id="proposal-slot"></div>
          <div id="spectator-banner-slot"></div>
          <div id="endgame-confirm-slot"></div>

          <!-- Floating HUD shown ONLY in Fullscreen Immersive Mode -->
          <div class="fs-floating-hud" id="fs-floating-hud" hidden>
            <div class="fs-status-pill" id="fs-status-pill">
              <span class="fs-status-dot" aria-hidden="true"></span>
              <span id="fs-status-text">對局進行中</span>
            </div>
            <div class="fs-hud-actions">
              <button type="button" class="fs-pill-btn" id="fs-players-toggle" aria-label="玩家與排名" title="玩家與排名">🏆</button>
              <button type="button" class="fs-pill-btn" id="fs-settings-btn" aria-label="外觀、動畫與音效設定" title="外觀、動畫與音效設定">⚙️</button>
              <button type="button" class="fs-pill-btn" id="fs-menu-toggle" aria-label="展開快捷操作" title="對局選單">☰</button>
              <button type="button" class="fs-pill-btn fs-exit-btn" id="fs-exit-btn" aria-label="退出全螢幕" title="退出全螢幕">✕</button>
            </div>
            <div class="fs-menu-popover" id="fs-menu-popover" hidden>
              <button type="button" class="btn btn-sm" data-fs-act="players" id="fs-players-btn">🏆 玩家與排名</button>
              <button type="button" class="btn btn-sm" data-fs-act="qr" id="fs-qr-btn" style="display:none;">📱 邀請 QR Code</button>
              <button type="button" class="btn btn-sm" data-fs-act="settings" id="fs-menu-settings-btn">⚙️ 外觀、動畫與音效</button>
              <button type="button" class="btn btn-sm" data-fs-act="undo" id="fs-undo-btn">↩️ 悔棋</button>
              <button type="button" class="btn btn-sm" data-fs-act="chat" id="fs-chat-btn">💬 聊天室</button>
              <button type="button" class="btn btn-sm" data-fs-act="reset">🔄 重新開局</button>
              <button type="button" class="btn btn-sm btn-danger" data-fs-act="resign" id="fs-resign-btn">🏳️ 認輸</button>
              <button type="button" class="btn btn-sm" data-fs-act="lobby" id="fs-lobby-btn">🚪 返回房間</button>
              <button type="button" class="btn btn-primary btn-sm" data-fs-act="exit">⛶ 退出全螢幕</button>
            </div>
          </div>

          <div id="lobby-mount" class="room-lobby-wrap"></div>
          <div class="fs-stage-viewport" id="fs-stage-viewport">
            <div class="board-mount" id="board-mount"></div>
          </div>
          <div class="settlement-overlay" id="settlement-overlay" hidden></div>
        </section>

        <aside class="room-sidebar" id="room-sidebar">
          <section class="panel" id="players-panel">
            <h3 class="panel-title">
              <span>對局玩家與排名</span>
              <span class="row-inline">
                <span class="status-badge" id="conn-badge-players">本地遊戲</span>
                <button type="button" class="btn btn-sm fs-drawer-close-btn" id="fs-players-close-btn" hidden>✕</button>
              </span>
            </h3>
            <div id="players-list"></div>
            <div id="spectators-sidebar-slot"></div>
          </section>

          <section class="panel" id="p2p-status-panel" style="display:none;">
            <h3 class="panel-title">
              <span>連線房間</span>
              <span class="status-badge" id="conn-badge">P2P</span>
            </h3>
            <div id="p2p-compact-info"></div>
            <div id="spectators-compact-slot"></div>
          </section>

          <section class="panel" id="chat-panel">
            <h3 class="panel-title">
              <span>對局聊天室</span>
              <button type="button" class="btn btn-sm fs-chat-close-btn" id="fs-chat-close-btn" hidden>✕</button>
            </h3>
            <div class="chat-log" id="chat-log">
              <div class="muted" style="text-align:center;margin:auto;">連線後即可與對手或觀戰者即時傳訊</div>
            </div>
            <form class="row-inline" id="chat-form">
              <input type="text" class="field-input" id="chat-input" placeholder="輸入訊息…" maxlength="200" />
              <button type="submit" class="btn btn-primary btn-sm">送出</button>
            </form>
          </section>
        </aside>
      </div>
      <dialog class="profile-dialog qr-dialog" id="room-qr-dialog" aria-label="房間加入 QR Code"></dialog>
    `;

    this.layoutEl = this.root.querySelector('#room-layout');
    this.stageEl = this.root.querySelector('#room-stage');
    this.sidebarEl = this.root.querySelector('#room-sidebar');
    this.stageViewportEl = this.root.querySelector('#fs-stage-viewport');
    this.boardMount = this.root.querySelector('#board-mount');
    this.lobbyMount = this.root.querySelector('#lobby-mount');
    this.settlementEl = this.root.querySelector('#settlement-overlay');
    this.endgameConfirmSlot = this.root.querySelector('#endgame-confirm-slot');
    this.fsHudEl = this.root.querySelector('#fs-floating-hud');
    this.fsMenuEl = this.root.querySelector('#fs-menu-popover');
    this.playersPanelEl = this.root.querySelector('#players-panel');
    this.chatPanelEl = this.root.querySelector('#chat-panel');
    this.qrDialogEl = this.root.querySelector('#room-qr-dialog');

    this.root.querySelector('#back-portal-btn').addEventListener('click', () => this.handlers.onBack());
    this.root.querySelector('#fullscreen-game-btn').addEventListener('click', () => this.toggleFullscreen());
    this.root.querySelector('#lobby-settings-btn').addEventListener('click', () => this.handlers.onReturnLobby?.());
    this.root.querySelector('#undo-game-btn').addEventListener('click', () => this.handlers.onUndo?.());
    this.root.querySelector('#resign-game-btn').addEventListener('click', () => this.handlers.onResign?.());
    this.root.querySelector('#reset-game-btn').addEventListener('click', () => this.handlers.onReset());
    this.root.querySelector('#reopen-settlement-btn').addEventListener('click', () => {
      if (this._turnAnimBusy) return;
      this._settlementApproved = true;
      if (this.lastRenderData) this._renderSettlement(this.lastRenderData);
    });

    this.endgameConfirmSlot.addEventListener('click', (ev) => {
      const btn = ev.target.closest('button[data-endgame-action]');
      if (!btn) return;
      if (btn.dataset.endgameAction === 'open-settlement' && !this._turnAnimBusy) {
        this._settlementApproved = true;
        if (this.lastRenderData) this._renderSettlement(this.lastRenderData);
      }
    });

    // Fullscreen floating HUD controls
    this.root.querySelector('#fs-exit-btn').addEventListener('click', () => {
      this._userExitedAutoFs = true;
      this.exitFullscreen();
    });
    this.root.querySelector('#fs-players-toggle').addEventListener('click', () => {
      this._fsPlayersOpen = !this._fsPlayersOpen;
      if (this._fsPlayersOpen) {
        this._fsChatOpen = false;
        this.chatPanelEl?.classList.remove('fs-chat-drawer-open');
      }
      this.playersPanelEl?.classList.toggle('fs-players-drawer-open', this._fsPlayersOpen);
    });
    this.root.querySelector('#fs-players-close-btn').addEventListener('click', () => {
      this._fsPlayersOpen = false;
      this.playersPanelEl?.classList.remove('fs-players-drawer-open');
    });
    this.root.querySelector('#fs-settings-btn').addEventListener('click', () => {
      this._fsMenuOpen = false;
      if (this.fsMenuEl) this.fsMenuEl.hidden = true;
      this.handlers.onOpenSettings?.();
    });
    this.root.querySelector('#fs-menu-toggle').addEventListener('click', (ev) => {
      ev.stopPropagation();
      this._fsMenuOpen = !this._fsMenuOpen;
      this.fsMenuEl.hidden = !this._fsMenuOpen;
    });
    this.root.querySelector('#fs-chat-close-btn').addEventListener('click', () => {
      this._fsChatOpen = false;
      this.chatPanelEl.classList.remove('fs-chat-drawer-open');
    });
    this.fsMenuEl.addEventListener('click', (ev) => {
      const btn = ev.target.closest('button[data-fs-act]');
      if (!btn) return;
      const act = btn.dataset.fsAct;
      this._fsMenuOpen = false;
      this.fsMenuEl.hidden = true;
      if (act === 'exit') {
        this._userExitedAutoFs = true;
        this.exitFullscreen();
      } else if (act === 'settings') {
        this.handlers.onOpenSettings?.();
      } else if (act === 'qr') {
        this._openQrDialog();
      } else if (act === 'players') {
        this._fsPlayersOpen = !this._fsPlayersOpen;
        if (this._fsPlayersOpen) {
          this._fsChatOpen = false;
          this.chatPanelEl?.classList.remove('fs-chat-drawer-open');
        }
        this.playersPanelEl?.classList.toggle('fs-players-drawer-open', this._fsPlayersOpen);
      } else if (act === 'undo') this.handlers.onUndo?.();
      else if (act === 'reset') this.handlers.onReset?.();
      else if (act === 'resign') this.handlers.onResign?.();
      else if (act === 'lobby') {
        this.exitFullscreen();
        this.handlers.onReturnLobby?.();
      } else if (act === 'chat') {
        this._fsChatOpen = !this._fsChatOpen;
        if (this._fsChatOpen) {
          this._fsPlayersOpen = false;
          this.playersPanelEl?.classList.remove('fs-players-drawer-open');
        }
        this.chatPanelEl.classList.toggle('fs-chat-drawer-open', this._fsChatOpen);
      }
    });

    this.settlementEl.addEventListener('click', (ev) => {
      const btn = ev.target.closest('button[data-settlement-action]');
      if (!btn) return;
      const act = btn.dataset.settlementAction;
      if (act === 'replay') {
        this._settlementApproved = false;
        this._turnAnimBusy = false;
        this.handlers.onReset?.();
      } else if (act === 'inspect') {
        this._settlementApproved = false;
        if (this.lastRenderData) this._renderSettlement(this.lastRenderData);
      } else if (act === 'lobby') {
        this._settlementApproved = false;
        this._turnAnimBusy = false;
        this.exitFullscreen();
        this.handlers.onReturnLobby?.();
      } else if (act === 'portal') {
        this.exitFullscreen();
        this.handlers.onBack?.();
      }
    });

    this.root.querySelector('#proposal-slot').addEventListener('click', (ev) => {
      const btn = ev.target.closest('button[data-proposal-reply]');
      if (!btn) return;
      this.handlers.onRespondProposal?.(btn.dataset.proposalReply === 'accept');
    });

    this.root.querySelector('#p2p-compact-info').addEventListener('click', (ev) => {
      const btn = ev.target.closest('button[data-p2p-act]');
      if (!btn) return;
      const act = btn.dataset.p2pAct;
      if (act === 'copy-play') this._copyInviteUrl(false);
      else if (act === 'copy-spec') this._copyInviteUrl(true);
      else if (act === 'toggle-qr') this._toggleQrExpanded();
      else if (act === 'qr-mode-play') this._setQrMode('play');
      else if (act === 'qr-mode-spectate') this._setQrMode('spectate');
      else if (act === 'qr-copy') this._copyInviteUrl(this._qrMode === 'spectate');
      else if (act === 'leave') this.handlers.onSwitchLocal?.();
    });

    this.qrDialogEl?.addEventListener('click', (ev) => {
      if (ev.target === this.qrDialogEl) {
        this.qrDialogEl.close();
        return;
      }
      const btn = ev.target.closest('button[data-qr-dialog-act]');
      if (!btn) return;
      const act = btn.dataset.qrDialogAct;
      if (act === 'close') this.qrDialogEl.close();
      else if (act === 'qr-mode-play') {
        this._qrMode = 'play';
        this._renderQrDialogContent();
      } else if (act === 'qr-mode-spectate') {
        this._qrMode = 'spectate';
        this._renderQrDialogContent();
      } else if (act === 'qr-copy') {
        this._copyInviteUrl(this._qrMode === 'spectate');
      }
    });

    this.lobbyMount.addEventListener('click', (ev) => this._onLobbyClick(ev));
    this.lobbyMount.addEventListener('submit', (ev) => this._onLobbySubmit(ev));
    this.lobbyMount.addEventListener('input', (ev) => {
      if (ev.target.id === 'join-room-input') {
        this.draftJoinCode = ev.target.value.toUpperCase();
        this.authError = '';
      } else if (ev.target.id === 'join-pwd-input') {
        this.draftJoinPassword = ev.target.value;
        this.authError = '';
      } else if (ev.target.id === 'host-pwd-input') {
        this.draftHostPassword = ev.target.value;
      }
    });
    this.lobbyMount.addEventListener('change', (ev) => {
      const nameInput = ev.target.closest('input[data-local-name-side]');
      if (nameInput) {
        this.handlers.onSetLocalName?.(Number(nameInput.dataset.localNameSide), nameInput.value);
      } else if (ev.target.id === 'chk-join-spectate') {
        this.handlers.onSetPreferredRole?.(ev.target.checked ? 'spectator' : 'player');
      }
    });

    this.root.querySelector('#chat-form').addEventListener('submit', (ev) => {
      ev.preventDefault();
      const input = this.root.querySelector('#chat-input');
      if (input.value.trim()) {
        this.handlers.onSendChat(input.value);
        input.value = '';
      }
    });
  }

  isFullscreen() {
    return Boolean(this._isFullscreen);
  }

  _initStageObservers() {
    if (typeof ResizeObserver === 'function' && this.stageEl) {
      this._resizeObserver = new ResizeObserver(() => {
        if (this._isFullscreen) this._scheduleFullscreenSync();
      });
      this._resizeObserver.observe(this.stageEl);
    }
    if (typeof MutationObserver === 'function' && this.boardMount) {
      this._mutationObserver = new MutationObserver(() => {
        if (this._isFullscreen) this._scheduleFullscreenSync();
      });
      this._mutationObserver.observe(this.boardMount, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['class', 'hidden'],
      });
    }
  }

  _scheduleFullscreenSync() {
    if (typeof requestAnimationFrame !== 'function') {
      this._syncFullscreenStageLayout();
      return;
    }
    if (this._fitRafId !== null) return;
    this._fitRafId = requestAnimationFrame(() => {
      this._fitRafId = null;
      this._syncFullscreenStageLayout();
    });
  }

  _clearBoardFitTransform() {
    if (!this.boardMount) return;
    if (this.boardMount.style.transform) this.boardMount.style.transform = '';
    if (this.boardMount.style.transformOrigin) this.boardMount.style.transformOrigin = '';
    if ('fitScale' in this.boardMount.dataset) delete this.boardMount.dataset.fitScale;
  }

  _syncFullscreenStageLayout() {
    if (!this._isFullscreen || !this.stageEl || !this.stageViewportEl || !this.boardMount) {
      this._clearBoardFitTransform();
      return;
    }

    const metrics = getViewportMetrics();
    if (document.body.dataset.fsOrient !== metrics.orientation) {
      document.body.dataset.fsOrient = metrics.orientation;
    }
    const handheldVal = metrics.isHandheld ? '1' : '0';
    if (document.body.dataset.fsHandheld !== handheldVal) {
      document.body.dataset.fsHandheld = handheldVal;
    }
    if (document.body.dataset.fsGame !== this.gameMeta.id) {
      document.body.dataset.fsGame = this.gameMeta.id;
    }

    const availW = Math.max(0, this.stageViewportEl.clientWidth);
    const availH = Math.max(0, this.stageViewportEl.clientHeight);
    const fsTier = resolveFullscreenTier(availW || metrics.width, availH || metrics.height);
    if (document.body.dataset.fsTier !== fsTier) {
      document.body.dataset.fsTier = fsTier;
    }
    if (availW > 0 && availH > 0) {
      const nextW = `${availW}px`;
      const nextH = `${availH}px`;
      if (this.stageEl.style.getPropertyValue('--fs-stage-w') !== nextW) {
        this.stageEl.style.setProperty('--fs-stage-w', nextW);
      }
      if (this.stageEl.style.getPropertyValue('--fs-stage-h') !== nextH) {
        this.stageEl.style.setProperty('--fs-stage-h', nextH);
      }
    }

    const layoutKey = `${this._isFullscreen}|${metrics.orientation}|${metrics.isHandheld}|${metrics.isTallHandheldPortrait}`;
    if (layoutKey !== this._lastLayoutKey) {
      this._lastLayoutKey = layoutKey;
      if (typeof window !== 'undefined' && typeof CustomEvent === 'function') {
        window.dispatchEvent(new CustomEvent('tabletop:layoutchange', {
          detail: { isFullscreen: this._isFullscreen, ...metrics },
        }));
      }
    }

    // Measure natural size without transform and apply fit-to-viewport safety scale only if needed
    this._clearBoardFitTransform();
    if (availW <= 0 || availH <= 0) return;

    const mount = this.boardMount;
    const rect = mount.getBoundingClientRect();
    let contentW = Math.max(rect.width, mount.scrollWidth);
    let contentH = Math.max(rect.height, mount.scrollHeight);

    for (const ch of mount.children) {
      const cr = ch.getBoundingClientRect();
      if (cr.width > contentW) contentW = cr.width;
      if (ch.scrollWidth > contentW) contentW = ch.scrollWidth;
    }

    const scale = computeFitScale(contentW, contentH, availW, availH, 0.42);
    if (scale < 0.995) {
      mount.style.transformOrigin = 'center center';
      mount.style.transform = `scale(${scale})`;
      mount.dataset.fitScale = String(scale);
    }
  }

  _setFullscreenClass(active) {
    this._isFullscreen = active;
    document.body.classList.toggle('is-game-fullscreen', active);
    if (this.fsHudEl) this.fsHudEl.hidden = !active;
    const chatClose = this.root.querySelector('#fs-chat-close-btn');
    if (chatClose) chatClose.hidden = !active;
    const playersClose = this.root.querySelector('#fs-players-close-btn');
    if (playersClose) playersClose.hidden = !active;
    if (!active) {
      this._fsMenuOpen = false;
      this._fsChatOpen = false;
      this._fsPlayersOpen = false;
      if (this.fsMenuEl) this.fsMenuEl.hidden = true;
      this.chatPanelEl?.classList.remove('fs-chat-drawer-open');
      this.playersPanelEl?.classList.remove('fs-players-drawer-open');
      delete document.body.dataset.fsOrient;
      delete document.body.dataset.fsHandheld;
      delete document.body.dataset.fsGame;
      delete document.body.dataset.fsTier;
      this.stageEl?.style.removeProperty('--fs-stage-w');
      this.stageEl?.style.removeProperty('--fs-stage-h');
      this._clearBoardFitTransform();
      this._lastLayoutKey = '';
      if (typeof window !== 'undefined' && typeof CustomEvent === 'function') {
        const metrics = getViewportMetrics();
        window.dispatchEvent(new CustomEvent('tabletop:layoutchange', {
          detail: { isFullscreen: false, ...metrics },
        }));
      }
    } else {
      this._syncFullscreenStageLayout();
      this._scheduleFullscreenSync();
    }
    const fsBtn = this.root.querySelector('#fullscreen-game-btn');
    if (fsBtn) fsBtn.textContent = active ? '✕ 退出全螢幕' : '⛶ 全螢幕';
  }

  async toggleFullscreen() {
    if (this._isFullscreen) {
      this._userExitedAutoFs = true;
      await this.exitFullscreen();
    } else {
      this._userExitedAutoFs = false;
      await this.enterFullscreen();
    }
  }

  async enterFullscreen({ auto = false } = {}) {
    if (!auto) this._userExitedAutoFs = false;
    this._setFullscreenClass(true);
    if (auto) return;
    try {
      if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        this._nativeFsActive = true;
      }
    } catch {
      // iOS Safari or blocked fullscreen falls back gracefully to CSS immersive fullscreen
    }
  }

  async exitFullscreen() {
    this._setFullscreenClass(false);
    try {
      if (document.fullscreenElement && document.exitFullscreen) {
        this._nativeFsActive = false;
        await document.exitFullscreen();
      }
    } catch {
      // Ignore fullscreen exit errors
    }
  }

  onAuthRejected(reason) {
    this.lobbyMode = 'join';
    this.authError = reason || '房間密碼錯誤，請重新輸入';
    if (this.lastRenderData) this._renderLobby(this.lastRenderData);
    const pwdInput = this.lobbyMount.querySelector('#join-pwd-input');
    if (pwdInput) {
      pwdInput.focus();
      pwdInput.select();
    }
  }

  selectLobbyMode(mode) {
    this.lobbyMode = mode;
    if (this.lastRenderData?.roomPhase === 'lobby') {
      this._renderLobby(this.lastRenderData);
    }
  }

  // Backward-compatible alias for main.js / invite links
  selectP2pTab(tab) {
    if (tab === 'room') this.selectLobbyMode('join');
    else if (tab === 'local') this.selectLobbyMode('local');
  }

  _onLobbySubmit(ev) {
    if (ev.target.id === 'join-room-form') {
      ev.preventDefault();
      const code = (this.lobbyMount.querySelector('#join-room-input')?.value || '').trim().toUpperCase();
      const pwd = (this.lobbyMount.querySelector('#join-pwd-input')?.value || '').trim();
      const asSpec = Boolean(this.lobbyMount.querySelector('#chk-join-spectate')?.checked);
      if (!code) {
        showToast('請輸入房間 ID', 'warn');
        this.lobbyMount.querySelector('#join-room-input')?.focus();
        return;
      }
      this.draftJoinCode = code;
      this.draftJoinPassword = pwd;
      this.authError = '';
      this.handlers.onSetPreferredRole?.(asSpec ? 'spectator' : 'player');
      this.handlers.onJoinRoom?.(code, pwd, asSpec);
    } else if (ev.target.id === 'host-room-form') {
      ev.preventDefault();
      const pwd = (this.lobbyMount.querySelector('#host-pwd-input')?.value || '').trim();
      this.draftHostPassword = pwd;
      this.handlers.onHostRoom?.(pwd);
    }
  }

  _onLobbyClick(ev) {
    const data = this.lastRenderData;
    if (!data) return;

    const helpBtn = ev.target.closest('button[data-rule-help-key]');
    if (helpBtn) {
      ev.stopPropagation();
      const key = helpBtn.dataset.ruleHelpKey;
      this._openHelpKey = this._openHelpKey === key ? null : key;
      this._renderLobby(data);
      return;
    }

    const modeBtn = ev.target.closest('button[data-lobby-mode]');
    if (modeBtn) {
      this.lobbyMode = modeBtn.dataset.lobbyMode;
      this.authError = '';
      this._renderLobby(data);
      if (this.lobbyMode === 'join') {
        this.lobbyMount.querySelector('#join-room-input')?.focus();
      }
      return;
    }

    const segBtn = ev.target.closest('button[data-opt-key][data-opt-val]');
    if (segBtn) {
      const key = segBtn.dataset.optKey;
      const raw = segBtn.dataset.optVal;
      const val = segBtn.dataset.optType === 'number' ? Number(raw) : raw;
      this.handlers.onUpdateRoomOptions?.({ [key]: val });
      return;
    }

    const toggleBtn = ev.target.closest('button[data-opt-toggle]');
    if (toggleBtn) {
      const key = toggleBtn.dataset.optToggle;
      const cur = Boolean(data.roomOptions?.[key]);
      this.handlers.onUpdateRoomOptions?.({ [key]: !cur });
      return;
    }

    const botToggleBtn = ev.target.closest('button[data-bot-toggle-side]');
    if (botToggleBtn) {
      const side = Number(botToggleBtn.dataset.botToggleSide);
      const enabled = botToggleBtn.dataset.botEnabled === '1';
      const curDiff = data.players?.[side]?.botDifficulty || 'medium';
      this.handlers.onSetSeatBot?.(side, { enabled, difficulty: curDiff });
      return;
    }

    const botDiffBtn = ev.target.closest('button[data-bot-diff-side][data-bot-diff]');
    if (botDiffBtn) {
      const side = Number(botDiffBtn.dataset.botDiffSide);
      const difficulty = botDiffBtn.dataset.botDiff;
      this.handlers.onSetSeatBot?.(side, { enabled: true, difficulty });
      return;
    }

    const actionBtn = ev.target.closest('button[data-lobby-action]');
    if (!actionBtn) return;
    const act = actionBtn.dataset.lobbyAction;

    if (act === 'start') {
      this.handlers.onStartMatch?.();
    } else if (act === 'fill-bots') {
      this.handlers.onFillBots?.('medium');
    } else if (act === 'clear-bots') {
      this.handlers.onClearBots?.();
    } else if (act === 'toggle-ready') {
      this.handlers.onToggleReady?.(!data.myReady);
    } else if (act === 'switch-player') {
      this.handlers.onSwitchRole?.('player');
    } else if (act === 'switch-spectator') {
      this.handlers.onSwitchRole?.('spectator');
    } else if (act === 'copy-play-url') {
      this._copyInviteUrl(false);
    } else if (act === 'copy-spectate-url') {
      this._copyInviteUrl(true);
    } else if (act === 'toggle-qr') {
      this._toggleQrExpanded();
    } else if (act === 'qr-mode-play') {
      this._setQrMode('play');
    } else if (act === 'qr-mode-spectate') {
      this._setQrMode('spectate');
    } else if (act === 'qr-copy') {
      this._copyInviteUrl(this._qrMode === 'spectate');
    } else if (act === 'leave-room') {
      this.handlers.onSwitchLocal?.();
    } else if (act === 'bc-host' || act === 'bc-guest') {
      const code = (this.lobbyMount.querySelector('#bc-code-input')?.value || 'TEST01').trim();
      const asSpec = act === 'bc-guest' && Boolean(this.lobbyMount.querySelector('#chk-bc-spectate')?.checked);
      this.handlers.onSetPreferredRole?.(asSpec ? 'spectator' : 'player');
      this.handlers.onConnectBroadcast?.(code, act === 'bc-host' ? 'host' : 'guest');
    } else if (act === 'manual-offer') {
      const out = this.lobbyMount.querySelector('#manual-local-code');
      if (out) out.value = '正在蒐集連線候選位址…';
      this.handlers.onCreateManualOffer?.()
        .then((code) => {
          if (out) out.value = code;
          showToast('邀請碼已產生，請複製傳給朋友', 'ok');
        })
        .catch((err) => {
          if (out) out.value = '';
          showToast(err.message || '產生失敗', 'warn');
        });
    } else if (act === 'manual-answer') {
      const out = this.lobbyMount.querySelector('#manual-local-code');
      const rem = (this.lobbyMount.querySelector('#manual-remote-code')?.value || '').trim();
      if (!rem) return showToast('請先貼上房主邀請碼', 'warn');
      if (out) out.value = '正在產生回應碼…';
      this.handlers.onAcceptManualOffer?.(rem)
        .then((code) => {
          if (out) out.value = code;
          showToast('回應碼已產生，請回傳給房主！', 'ok');
        })
        .catch((err) => {
          if (out) out.value = '';
          showToast(err.message || '解析失敗', 'warn');
        });
    } else if (act === 'manual-connect') {
      const rem = (this.lobbyMount.querySelector('#manual-remote-code')?.value || '').trim();
      if (!rem) return showToast('請先貼上訪客回應碼', 'warn');
      this.handlers.onAcceptManualAnswer?.(rem)
        .then(() => showToast('正在建立直連通道…', 'info'))
        .catch((err) => showToast(err.message || '套用失敗', 'warn'));
    } else if (act === 'manual-copy') {
      const out = this.lobbyMount.querySelector('#manual-local-code');
      if (out?.value) {
        navigator.clipboard?.writeText(out.value).then(() => showToast('已複製代碼', 'ok')).catch(() => out.select());
      }
    }
  }

  _getInviteUrl(asSpectator = false) {
    return buildRoomInviteUrl({
      origin: window.location.origin,
      pathname: window.location.pathname,
      gameId: this.gameMeta.id,
      roomCode: this.connectionInfo.roomCode,
      asSpectator,
    });
  }

  async _copyInviteUrl(asSpectator = false) {
    const url = this._getInviteUrl(asSpectator);
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      showToast(asSpectator ? '已複製觀戰邀請連結！' : '已複製參賽邀請連結！', 'ok');
    } catch {
      showToast(`連結：${url}`, 'info');
    }
  }

  _toggleQrExpanded() {
    this._qrExpanded = !this._qrExpanded;
    if (this.lastRenderData) {
      if (this.lastRenderData.roomPhase === 'lobby') {
        this._renderLobby(this.lastRenderData);
      } else {
        this._renderP2pCompactInfo(this.lastRenderData);
      }
    }
  }

  _setQrMode(mode) {
    this._qrMode = mode === 'spectate' ? 'spectate' : 'play';
    if (this.lastRenderData) {
      if (this.lastRenderData.roomPhase === 'lobby') {
        this._renderLobby(this.lastRenderData);
      } else {
        this._renderP2pCompactInfo(this.lastRenderData);
      }
    }
  }

  _renderQrPanelHtml({ code, roomHasPassword = false, compact = false, inDialog = false }) {
    if (!code) return '';
    const asSpectator = this._qrMode === 'spectate';
    const url = this._getInviteUrl(asSpectator);
    if (!url) return '';
    const label = `${this.gameMeta.name} ${asSpectator ? '觀戰' : '參賽'}加入 QR Code`;
    let svg = '';
    try {
      svg = renderQrSvg(url, { label });
    } catch {
      return '<div class="muted">網址過長，請改用複製連結分享。</div>';
    }
    const actionAttr = inDialog
      ? 'data-qr-dialog-act'
      : (compact ? 'data-p2p-act' : 'data-lobby-action');

    return `
      <div class="room-qr-panel ${compact ? 'is-compact' : ''} ${inDialog ? 'is-dialog' : ''}">
        <div class="room-qr-top">
          <div class="segmented room-qr-mode-switch" role="group" aria-label="QR Code 連結類型">
            <button type="button" class="${!asSpectator ? 'active' : ''}" ${actionAttr}="qr-mode-play">🎮 參賽連結</button>
            <button type="button" class="${asSpectator ? 'active' : ''}" ${actionAttr}="qr-mode-spectate">👁️ 觀戰連結</button>
          </div>
          ${!inDialog ? `<button type="button" class="btn btn-sm room-qr-close-btn" ${actionAttr}="toggle-qr" aria-label="收合 QR Code">✕ 收合</button>` : ''}
        </div>
        <div class="room-qr-body">
          <div class="room-qr-frame">${svg}</div>
          <div class="room-qr-meta">
            <div class="room-qr-heading">${asSpectator ? '👁️ 掃描以觀戰加入' : '🎮 掃描直接加入對局'}</div>
            <div class="room-qr-sub muted">${escapeHtml(this.gameMeta.name)} · 房號 <code class="room-code-chip">${escapeHtml(code)}</code></div>
            ${roomHasPassword ? '<div class="room-qr-pwd-note">🔒 此房已設密碼，掃碼後請輸入密碼</div>' : ''}
            <div class="room-qr-url-box" title="${escapeHtml(url)}">${escapeHtml(url)}</div>
            <button type="button" class="btn btn-primary btn-sm room-qr-copy-btn" ${actionAttr}="qr-copy">
              📋 ${asSpectator ? '複製觀戰網址' : '複製加入網址'}
            </button>
          </div>
        </div>
      </div>
    `;
  }

  _renderQrDialogContent() {
    if (!this.qrDialogEl) return;
    const code = this.connectionInfo.roomCode || '';
    const roomHasPassword = Boolean(this.lastRenderData?.roomHasPassword);
    this.qrDialogEl.innerHTML = `
      <div class="dialog-head">
        <h3 style="margin:0;">📱 邀請加入 QR Code</h3>
        <button type="button" class="dialog-close-btn" data-qr-dialog-act="close" aria-label="關閉 QR Code">✕</button>
      </div>
      ${this._renderQrPanelHtml({ code, roomHasPassword, inDialog: true })}
    `;
  }

  _openQrDialog() {
    if (!this.qrDialogEl || !this.connectionInfo.roomCode) return;
    this._renderQrDialogContent();
    if (!this.qrDialogEl.open) {
      this.qrDialogEl.showModal?.();
    }
  }

  _renderP2pCompactInfo(data) {
    const code = this.connectionInfo.roomCode || '';
    const roomHasPassword = Boolean(data?.roomHasPassword);
    const compact = this.root.querySelector('#p2p-compact-info');
    if (!compact) return;
    compact.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:8px;font-size:0.82rem;">
        ${code ? `<div style="display:flex;align-items:center;justify-content:space-between;gap:6px;"><span>房號：<code class="room-code-chip">${escapeHtml(code)}</code></span>${roomHasPassword ? '<span class="tag">🔒 密碼</span>' : ''}</div>` : ''}
        <div class="row-inline" style="flex-wrap:wrap;">
          ${code ? `
            <button type="button" class="btn btn-sm" data-p2p-act="copy-play" style="flex:1;">📋 連結</button>
            <button type="button" class="btn btn-sm" data-p2p-act="copy-spec" style="flex:1;">👁️ 觀戰</button>
            <button type="button" class="btn btn-sm ${this._qrExpanded ? 'btn-primary' : ''}" data-p2p-act="toggle-qr" aria-expanded="${this._qrExpanded}" style="flex:1;">📱 QR</button>
          ` : ''}
          <button type="button" class="btn btn-sm btn-danger" data-p2p-act="leave">離開</button>
        </div>
        ${code && this._qrExpanded ? this._renderQrPanelHtml({ code, roomHasPassword, compact: true }) : ''}
      </div>
    `;
  }

  getBoardMount() {
    return this.boardMount;
  }

  updateConnectionState(state, info = {}) {
    this.connectionState = state;
    if (info.mode === 'local') {
      this.connectionInfo = { mode: 'local', role: 'local' };
      this._qrExpanded = false;
      if (this.qrDialogEl?.open) this.qrDialogEl.close();
    } else {
      this.connectionInfo = { ...this.connectionInfo, ...info };
    }
    const text = info.mode === 'local' ? '本地遊戲' : (STATE_LABELS[state] || state);
    for (const sel of ['#conn-badge', '#conn-badge-players']) {
      const badge = this.root.querySelector(sel);
      if (badge) {
        badge.className = `status-badge ${state}`;
        badge.textContent = text;
      }
    }
    if (info.message) showToast(info.message, state === 'error' ? 'warn' : 'info');
    if (this.lastRenderData?.roomPhase === 'lobby') {
      this._renderLobby(this.lastRenderData);
    }
  }

  _renderSettingsControls(schema, roomOptions, canEdit, { includePlayerCount = true } = {}) {
    const items = schema.filter((item) => includePlayerCount || item.key !== 'playerCount');
    if (items.length === 0) {
      return '';
    }
    return items.map((item) => {
      if (item.dependsOn && !roomOptions[item.dependsOn]) return '';
      const isSub = Boolean(item.dependsOn);
      const isOpen = this._openHelpKey === item.key;
      const helpHtml = item.description
        ? `
          <span class="rule-help-wrap ${isOpen ? 'is-open' : ''}">
            <button type="button" class="rule-help-btn" data-rule-help-key="${escapeHtml(item.key)}" aria-label="${escapeHtml(item.label)} 規則說明" aria-expanded="${isOpen}">?</button>
            <span class="rule-help-popover" role="tooltip">${escapeHtml(item.description)}</span>
          </span>
        `
        : '';
      const mobileDescHtml = item.description && isOpen
        ? `<div class="rule-help-inline-detail">${escapeHtml(item.description)}</div>`
        : '';

      if (item.type === 'segmented') {
        const cur = roomOptions[item.key];
        return `
          <div class="lobby-setting-row ${isSub ? 'is-sub-option' : ''}">
            <span class="lobby-setting-label-wrap">
              <span class="lobby-setting-label">${isSub ? '↳ ' : ''}${escapeHtml(item.label)}</span>
              ${helpHtml}
            </span>
            <div class="segmented" role="group" aria-label="${escapeHtml(item.label)}">
              ${item.options.map((opt) => `
                <button type="button"
                  class="${String(cur) === String(opt.value) ? 'active' : ''}"
                  data-opt-key="${escapeHtml(item.key)}"
                  data-opt-val="${escapeHtml(opt.value)}"
                  data-opt-type="${typeof opt.value}"
                  ${canEdit ? '' : 'disabled'}>
                  ${escapeHtml(opt.label)}
                </button>
              `).join('')}
            </div>
            ${mobileDescHtml}
          </div>
        `;
      }
      if (item.type === 'toggle') {
        const enabled = Boolean(roomOptions[item.key]);
        return `
          <div class="lobby-setting-row ${isSub ? 'is-sub-option' : ''}">
            <span class="lobby-setting-label-wrap">
              <span class="lobby-setting-label">${isSub ? '↳ ' : ''}${escapeHtml(item.label)}</span>
              ${helpHtml}
            </span>
            <button type="button"
              class="btn btn-sm ${enabled ? 'btn-primary' : ''}"
              data-opt-toggle="${escapeHtml(item.key)}"
              ${canEdit ? '' : 'disabled'}>
              ${enabled ? '✓ 已開啟' : '✕ 關閉'}
            </button>
            ${mobileDescHtml}
          </div>
        `;
      }
      return '';
    }).join('');
  }

  setTurnAnimationBusy(busy) {
    const next = Boolean(busy);
    if (this._turnAnimBusy === next) return;
    this._turnAnimBusy = next;
    if (this.lastRenderData) {
      this._renderSettlement(this.lastRenderData);
      this._syncEndedBannerText(this.lastRenderData);
    }
  }

  _syncEndedBannerText(data) {
    const { state, players = [], roomPhase = 'playing' } = data;
    if (roomPhase === 'lobby' || state.winner === null || state.winner === undefined) return;
    const playerCount = state.playerCount || players.length || 2;
    const sideLabels = state.sideLabels || this.gameMeta.sideLabels || Array.from({ length: playerCount }, (_, i) => `座位 ${i + 1}`);
    const nameOf = (side) => players[side]?.nickname || sideLabels[side] || `座位 ${side + 1}`;
    const turnText = this.root.querySelector('#turn-text');
    const turnSub = this.root.querySelector('#turn-sub');
    const fsStatusText = this.root.querySelector('#fs-status-text');
    if (!turnText || !turnSub) return;

    if (this._turnAnimBusy) {
      turnText.textContent = '⏳ 最終回合運算與動畫進行中…';
      turnSub.textContent = '請等待本回合結束後再確認進入結算';
    } else {
      turnText.textContent = state.winner === 'draw'
        ? '🏁 本局和局結束！'
        : `🏁 最終回合結束 · 🏆 ${nameOf(state.winner)} 獲勝！`;
      turnSub.textContent = '請確認最終牌面後點擊「進入結算畫面」';
    }
    if (fsStatusText) {
      fsStatusText.textContent = turnText.textContent;
    }
  }

  _renderSettlement(data) {
    const { state, players = [], roomPhase = 'playing', transportMode, transportRole } = data;
    const isLobby = roomPhase === 'lobby';
    const isEnded = !isLobby && state.winner !== null && state.winner !== undefined;
    const reopenBtn = this.root.querySelector('#reopen-settlement-btn');

    const mode = resolveSettlementDisplayState({
      isEnded,
      isLobby,
      turnAnimBusy: this._turnAnimBusy,
      settlementApproved: this._settlementApproved,
    });

    if (mode === 'hidden') {
      this.settlementEl.hidden = true;
      this.settlementEl.innerHTML = '';
      if (this.endgameConfirmSlot) this.endgameConfirmSlot.innerHTML = '';
      if (reopenBtn) reopenBtn.style.display = 'none';
      return;
    }

    if (mode === 'resolving') {
      this.settlementEl.hidden = true;
      this.settlementEl.innerHTML = '';
      if (reopenBtn) reopenBtn.style.display = 'none';
      if (this.endgameConfirmSlot) {
        this.endgameConfirmSlot.innerHTML = `
          <div class="endgame-confirm-banner is-resolving" role="status" aria-live="polite">
            <span class="endgame-confirm-copy">⏳ <strong>最終回合結算中</strong> · 正在完成最後一手牌與回合動畫…</span>
          </div>
        `;
      }
      return;
    }

    const playerCount = state.playerCount || players.length || 2;
    const sideLabels = state.sideLabels || this.gameMeta.sideLabels || Array.from({ length: playerCount }, (_, i) => `座位 ${i + 1}`);
    const info = buildSettlementData(this.gameMeta.id, state, players, sideLabels);

    if (mode === 'awaiting_approval') {
      this.settlementEl.hidden = true;
      if (reopenBtn) {
        reopenBtn.textContent = '🏆 進入結算畫面';
        reopenBtn.style.display = '';
      }
      if (this.endgameConfirmSlot) {
        const resultLabel = info.isDraw
          ? '本局平手和局'
          : `${info.winnerAvatar} ${info.winnerName} 獲勝！`;
        this.endgameConfirmSlot.innerHTML = `
          <div class="endgame-confirm-banner is-ready anim-cutscene-in" role="status" aria-live="polite">
            <div class="endgame-confirm-copy">
              <span class="endgame-confirm-badge">🏁 最終回合已結算</span>
              <span><strong>${escapeHtml(resultLabel)}</strong> <span class="muted">（確認最終盤面後點擊進入結算）</span></span>
            </div>
            <button type="button" class="btn btn-primary btn-sm" data-endgame-action="open-settlement">
              ✅ 確認，進入結算畫面
            </button>
          </div>
        `;
      }
      return;
    }

    if (reopenBtn) reopenBtn.style.display = 'none';
    if (this.endgameConfirmSlot) this.endgameConfirmSlot.innerHTML = '';
    const canReturnLobby = transportMode === 'local' || transportRole === 'host';
    const rankIcons = ['🥇', '🥈', '🥉'];

    this.settlementEl.innerHTML = `
      <div class="settlement-card anim-cutscene-in" role="dialog" aria-modal="true" aria-label="本局結算畫面">
        <div class="settlement-hero ${info.isDraw ? 'is-draw' : 'is-win'}">
          <div class="settlement-trophy" aria-hidden="true">${info.isDraw ? '🤝' : '🏆'}</div>
          <div class="settlement-kicker">${escapeHtml(this.gameMeta.name)} · 對局結算</div>
          <h3 class="settlement-title">
            <span class="settlement-winner-avatar">${escapeHtml(info.winnerAvatar)}</span>
            <span>${info.isDraw ? '平局和棋！' : `${escapeHtml(info.winnerName)} 獲勝！`}</span>
          </h3>
          <p class="settlement-subtitle">${escapeHtml(info.subtitle)}</p>
          ${info.extraHtml}
        </div>

        <div class="settlement-standings">
          ${info.rows.map((r) => `
            <div class="settlement-row ${r.highlight ? 'is-winner' : ''}">
              <div class="settlement-row-left">
                <span class="settlement-rank">${rankIcons[r.rank - 1] || `#${r.rank}`}</span>
                <span class="settlement-row-avatar">${escapeHtml(r.avatar)}</span>
                <span class="settlement-row-name">${escapeHtml(r.name)}</span>
              </div>
              <span class="settlement-row-metric">${escapeHtml(r.metric)}</span>
            </div>
          `).join('')}
        </div>

        <div class="settlement-actions">
          <button type="button" class="btn btn-primary settlement-main-btn" data-settlement-action="replay">🔄 再來一局</button>
          <button type="button" class="btn" data-settlement-action="inspect">🔍 檢視最終盤面</button>
          ${canReturnLobby ? '<button type="button" class="btn" data-settlement-action="lobby">⚙️ 房間設定</button>' : ''}
          <button type="button" class="btn" data-settlement-action="portal">🏠 返回大廳</button>
        </div>
      </div>
    `;
    this.settlementEl.hidden = false;
  }

  _renderLobby(data) {
    const {
      players = [],
      spectators = [],
      localSide,
      roomOptions = {},
      roomHasPassword = false,
      canStart,
      startBlockReason,
      myReady,
      openSeatsCount,
      settingsNotice,
      transportMode,
      transportRole,
      preferredJoinRole,
    } = data;

    const isLocal = transportMode === 'local';
    const isHost = transportRole === 'host';
    const isGuest = transportRole === 'guest';
    const isSpectator = localSide === -1;
    const schema = this.gameMeta.settingsSchema || [];
    const sideLabels = this.gameMeta.sideLabels || [];
    const code = this.connectionInfo.roomCode || '';

    // -------- CASE 1: Already connected / hosting a P2P room -> Clean Waiting Room --------
    if (!isLocal) {
      const canEditSettings = isHost;
      const settingsHtml = this._renderSettingsControls(schema, roomOptions, canEditSettings, { includePlayerCount: true });

      const memberRowsHtml = players.map((p, idx) => {
        const roleTag = sideLabels[idx] || `座位 ${idx + 1}`;
        let rightHtml = '';
        if (idx === 0) {
          rightHtml = '<span class="lobby-ready-pill host">👑 房主</span>';
        } else if (p.isBot) {
          if (isHost) {
            rightHtml = `
              <div class="lobby-seat-controls">
                <div class="segmented segmented-compact bot-diff-group" role="group" aria-label="座位 ${idx + 1} 電腦難度">
                  <button type="button" class="${p.botDifficulty === 'easy' ? 'active' : ''}" data-bot-diff-side="${idx}" data-bot-diff="easy">簡單</button>
                  <button type="button" class="${p.botDifficulty === 'medium' ? 'active' : ''}" data-bot-diff-side="${idx}" data-bot-diff="medium">中等</button>
                  <button type="button" class="${p.botDifficulty === 'hard' ? 'active' : ''}" data-bot-diff-side="${idx}" data-bot-diff="hard">困難</button>
                </div>
                <button type="button" class="btn btn-sm btn-danger" data-bot-toggle-side="${idx}" data-bot-enabled="0" title="移除電腦">✕</button>
              </div>
            `;
          } else {
            rightHtml = '<span class="lobby-ready-pill ok">🤖 電腦就緒</span>';
          }
        } else if (!p.isConnected) {
          rightHtml = isHost
            ? `<button type="button" class="btn btn-sm" data-bot-toggle-side="${idx}" data-bot-enabled="1">+ 🤖 加入電腦</button>`
            : '<span class="lobby-ready-pill waiting">⏳ 等待加入</span>';
        } else if (p.ready) {
          rightHtml = '<span class="lobby-ready-pill ok">✅ 已準備</span>';
        } else {
          rightHtml = '<span class="lobby-ready-pill pending">⏳ 未準備</span>';
        }

        return `
          <div class="lobby-member-row ${p.isConnected ? '' : 'empty'} ${p.isBot ? 'is-bot' : ''}">
            <div class="lobby-member-left">
              <span class="lobby-member-avatar">${escapeHtml(p.avatar)}</span>
              <div style="min-width:0;display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                <span class="lobby-member-name">${escapeHtml(p.nickname)}${p.isSelf ? ' <span class="muted">(你)</span>' : ''}</span>
                <span class="tag">${escapeHtml(roleTag)}</span>
              </div>
            </div>
            ${rightHtml}
          </div>
        `;
      }).join('');

      const spectatorsHtml = spectators.length > 0
        ? `<div class="lobby-spec-list">${spectators.map((sp) => `<span class="tag">👁️ ${escapeHtml(sp.avatar)} ${escapeHtml(sp.nickname)}</span>`).join('')}</div>`
        : '<div class="muted">目前無觀戰者</div>';

      let footerHtml = '';
      if (settingsNotice && isGuest && !isSpectator && !myReady) {
        footerHtml += `<div class="lobby-notice">🔔 ${escapeHtml(settingsNotice)}</div>`;
      }
      if (isHost) {
        footerHtml += `
          <button type="button" class="btn btn-primary lobby-cta-btn" data-lobby-action="start" ${canStart ? '' : 'disabled'}>
            ${canStart ? '🚀 開始遊戲 (Start)' : `⏳ ${escapeHtml(startBlockReason || '等待所有參賽玩家準備…')}`}
          </button>
        `;
      } else if (isSpectator) {
        footerHtml += `
          <div class="lobby-spec-wait">👁️ 目前為觀戰席，房主開始後將自動同步畫面</div>
        `;
      } else {
        footerHtml += `
          <button type="button" class="btn ${myReady ? 'lobby-ready-done' : 'btn-primary'} lobby-cta-btn" data-lobby-action="toggle-ready">
            ${myReady ? '✅ 已準備（點擊取消）' : '⚡ 準備 (Ready)'}
          </button>
        `;
      }

      this.lobbyMount.innerHTML = `
        <div class="room-lobby-panel">
          <div class="lobby-card">
            <div class="lobby-card-head">
              <div class="row-inline" style="flex-wrap:wrap;">
                <span>🌐 房間 ${code ? `<code class="room-code-chip">${escapeHtml(code)}</code>` : '連線中'}</span>
                ${roomHasPassword ? '<span class="tag">🔒 已設密碼</span>' : ''}
              </div>
              <div class="row-inline" style="flex-wrap:wrap;">
                ${code ? `
                  <button type="button" class="btn btn-sm" data-lobby-action="copy-play-url">📋 複製連結</button>
                  <button type="button" class="btn btn-sm" data-lobby-action="copy-spectate-url">👁️ 觀戰連結</button>
                  <button type="button" class="btn btn-sm ${this._qrExpanded ? 'btn-primary' : ''}" data-lobby-action="toggle-qr" aria-expanded="${this._qrExpanded}">📱 QR Code</button>
                ` : ''}
                <button type="button" class="btn btn-sm btn-danger" data-lobby-action="leave-room">🚪 離開房間</button>
              </div>
            </div>
            ${code && this._qrExpanded ? this._renderQrPanelHtml({ code, roomHasPassword, compact: false }) : ''}
            ${isGuest ? `
              <div class="lobby-role-bar">
                <span>${isSpectator ? '👁️ 目前身分：觀戰者' : `🎮 座位：${escapeHtml(sideLabels[localSide] || `座位 ${localSide + 1}`)}`}</span>
                ${isSpectator
                  ? `<button type="button" class="btn btn-primary btn-sm" data-lobby-action="switch-player" ${openSeatsCount > 0 ? '' : 'disabled'}>🎮 切換參賽${openSeatsCount > 0 ? '' : '（已滿）'}</button>`
                  : '<button type="button" class="btn btn-sm" data-lobby-action="switch-spectator">👁️ 切換觀戰</button>'}
              </div>
            ` : ''}
          </div>

          ${settingsHtml ? `
            <div class="lobby-card">
              <div class="lobby-card-head">
                <span>⚙️ 房間人數與規則</span>
                ${!canEditSettings ? '<span class="tag">🔒 僅房主可調整</span>' : ''}
              </div>
              <div class="lobby-settings-body">${settingsHtml}</div>
            </div>
          ` : ''}

          <div class="lobby-card">
            <div class="lobby-card-head">
              <span>👥 成員與準備狀態</span>
              <div class="row-inline" style="flex-wrap:wrap;">
                <span class="tag">${players.filter((p) => p.isConnected).length} / ${players.length} 參賽${spectators.length ? ` · ${spectators.length} 觀戰` : ''}</span>
                ${isHost && openSeatsCount > 0 ? '<button type="button" class="btn btn-sm" data-lobby-action="fill-bots">🤖 電腦補滿</button>' : ''}
              </div>
            </div>
            <div class="lobby-members-list">${memberRowsHtml}</div>
            <div class="lobby-spec-section">
              <div class="lobby-spec-title">👁️ 觀戰席</div>
              ${spectatorsHtml}
            </div>
          </div>

          <div class="lobby-footer">${footerHtml}</div>
        </div>
      `;
      return;
    }

    // -------- CASE 2: Pre-room Mode Selector (本地／電腦 / 開設房間 / 加入房間) --------
    const modeTabsHtml = `
      <div class="lobby-mode-tabs cols-3" role="tablist" aria-label="遊戲模式選擇">
        <button type="button" role="tab" aria-selected="${this.lobbyMode === 'local'}" class="lobby-mode-tab ${this.lobbyMode === 'local' ? 'active' : ''}" data-lobby-mode="local">
          <span class="mode-tab-icon">🏠</span>
          <span class="mode-tab-title">本地／電腦</span>
          <span class="mode-tab-desc">單人打電腦或同機</span>
        </button>
        <button type="button" role="tab" aria-selected="${this.lobbyMode === 'host'}" class="lobby-mode-tab ${this.lobbyMode === 'host' ? 'active' : ''}" data-lobby-mode="host">
          <span class="mode-tab-icon">🌐</span>
          <span class="mode-tab-title">開設房間</span>
          <span class="mode-tab-desc">P2P 連線・可補電腦</span>
        </button>
        <button type="button" role="tab" aria-selected="${this.lobbyMode === 'join'}" class="lobby-mode-tab ${this.lobbyMode === 'join' ? 'active' : ''}" data-lobby-mode="join">
          <span class="mode-tab-icon">🔑</span>
          <span class="mode-tab-title">加入房間</span>
          <span class="mode-tab-desc">輸入房號立即加入</span>
        </button>
      </div>
    `;

    let bodyHtml = '';

    if (this.lobbyMode === 'local') {
      const settingsHtml = this._renderSettingsControls(schema, roomOptions, true, { includePlayerCount: true });
      const botCount = players.filter((p) => p.isBot).length;
      const humanCount = players.length - botCount;

      const memberRowsHtml = players.map((p, idx) => {
        const roleTag = sideLabels[idx] || `座位 ${idx + 1}`;
        const nameControl = idx === 0
          ? `<span class="lobby-member-name">${escapeHtml(p.nickname)} <span class="muted">(你)</span></span>`
          : (p.isBot
            ? `<span class="lobby-member-name">${escapeHtml(p.nickname)}</span>`
            : `<input type="text" class="lobby-name-input" data-local-name-side="${idx}" value="${escapeHtml(p.nickname)}" maxlength="16" aria-label="設定座位 ${idx + 1} 名稱" />`);

        const rightControls = idx === 0
          ? '<span class="lobby-ready-pill ok">✓ 就緒</span>'
          : `
            <div class="lobby-seat-controls">
              <div class="segmented segmented-compact" role="group" aria-label="座位 ${idx + 1} 玩家或電腦">
                <button type="button" class="${!p.isBot ? 'active' : ''}" data-bot-toggle-side="${idx}" data-bot-enabled="0">👤 玩家</button>
                <button type="button" class="${p.isBot ? 'active' : ''}" data-bot-toggle-side="${idx}" data-bot-enabled="1">🤖 電腦</button>
              </div>
              ${p.isBot ? `
                <div class="segmented segmented-compact bot-diff-group" role="group" aria-label="座位 ${idx + 1} 電腦難度">
                  <button type="button" class="${p.botDifficulty === 'easy' ? 'active' : ''}" data-bot-diff-side="${idx}" data-bot-diff="easy">簡單</button>
                  <button type="button" class="${p.botDifficulty === 'medium' ? 'active' : ''}" data-bot-diff-side="${idx}" data-bot-diff="medium">中等</button>
                  <button type="button" class="${p.botDifficulty === 'hard' ? 'active' : ''}" data-bot-diff-side="${idx}" data-bot-diff="hard">困難</button>
                </div>
              ` : ''}
            </div>
          `;

        return `
          <div class="lobby-member-row ${p.isBot ? 'is-bot' : ''}">
            <div class="lobby-member-left">
              <span class="lobby-member-avatar">${escapeHtml(p.avatar)}</span>
              <div style="min-width:0;display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                ${nameControl}
                <span class="tag">${escapeHtml(roleTag)}</span>
              </div>
            </div>
            ${rightControls}
          </div>
        `;
      }).join('');

      const hiddenNotice = this.isHiddenLocalTest
        ? (humanCount > 1
          ? '<div class="lobby-notice">💡 目前包含多位本地真人玩家，將以單裝置多視角切換顯示；若想各自隱藏手牌，建議改設為「🤖 電腦」或使用「開設房間」。</div>'
          : (botCount > 0 ? '<div class="lobby-notice lobby-notice-info">🔒 單人對戰電腦模式：僅顯示你的手牌／暗棋，電腦嚴格遵守資訊隱藏規則。</div>' : ''))
        : '';

      const startLabel = players.length === 1
        ? '🚀 開始單人遊戲'
        : (botCount === players.length - 1
          ? '🚀 開始對戰電腦'
          : (botCount > 0 ? '🚀 開始本地＋電腦對局' : '🚀 開始本地遊戲'));

      bodyHtml = `
        ${hiddenNotice}
        ${settingsHtml ? `
          <div class="lobby-card">
            <div class="lobby-card-head"><span>⚙️ 對局設定</span></div>
            <div class="lobby-settings-body">${settingsHtml}</div>
          </div>
        ` : ''}
        <div class="lobby-card">
          <div class="lobby-card-head">
            <span>👥 對局座位與電腦難度</span>
            <div class="row-inline" style="flex-wrap:wrap;">
              <span class="tag">${players.length} 人${botCount > 0 ? ` · ${botCount} 電腦` : ''}</span>
              ${players.length >= 2 && botCount < players.length - 1 ? '<button type="button" class="btn btn-sm" data-lobby-action="fill-bots">🤖 全部電腦</button>' : ''}
              ${players.length >= 2 && botCount > 0 ? '<button type="button" class="btn btn-sm" data-lobby-action="clear-bots">👤 改全玩家</button>' : ''}
            </div>
          </div>
          <div class="lobby-members-list">${memberRowsHtml}</div>
        </div>
        <div class="lobby-footer">
          <button type="button" class="btn btn-primary lobby-cta-btn" data-lobby-action="start">
            ${startLabel}
          </button>
        </div>
      `;
    } else if (this.lobbyMode === 'host') {
      const settingsHtml = this._renderSettingsControls(schema, roomOptions, true, { includePlayerCount: true });
      bodyHtml = `
        <form id="host-room-form" class="room-lobby-panel" style="gap:12px;">
          <div class="lobby-card">
            <div class="lobby-card-head"><span>⚙️ 房間設定（決定人數與規則）</span></div>
            <div class="lobby-settings-body">
              ${settingsHtml || `<div class="muted">${escapeHtml(this.gameMeta.summary)}</div>`}
              <div class="lobby-setting-row">
                <label class="lobby-setting-label" for="host-pwd-input">🔒 房間密碼（可選）</label>
                <input
                  type="text"
                  class="field-input lobby-pwd-input"
                  id="host-pwd-input"
                  placeholder="留空代表免密碼"
                  maxlength="24"
                  value="${escapeHtml(this.draftHostPassword)}"
                  autocomplete="off"
                />
              </div>
            </div>
          </div>

          <div class="lobby-footer">
            <button type="submit" class="btn btn-primary lobby-cta-btn">
              🌐 建立房間並產生邀請房號
            </button>
          </div>
        </form>
      `;
    } else {
      // 'join' mode: ID + Password (optional) + Enter -> Ready!
      bodyHtml = `
        <form id="join-room-form" class="lobby-card">
          <div class="lobby-card-head"><span>🔑 加入好友房間</span></div>
          <div class="lobby-form-grid">
            <label class="lobby-field-label">
              <span>房間 ID</span>
              <input
                type="text"
                class="field-input lobby-code-input"
                id="join-room-input"
                placeholder="輸入 6 碼房號（例如 AB3K9P）"
                maxlength="12"
                value="${escapeHtml(this.draftJoinCode)}"
                autocomplete="off"
                required
              />
            </label>
            <label class="lobby-field-label">
              <span>房間密碼 <span class="muted">（可選）</span></span>
              <input
                type="password"
                class="field-input"
                id="join-pwd-input"
                placeholder="無密碼直接留空按 Enter"
                maxlength="24"
                value="${escapeHtml(this.draftJoinPassword)}"
                autocomplete="off"
              />
            </label>
          </div>
          ${this.authError ? `<div class="lobby-error">⚠️ ${escapeHtml(this.authError)}</div>` : ''}
          <label class="lobby-checkbox">
            <input type="checkbox" id="chk-join-spectate" ${preferredJoinRole === 'spectator' ? 'checked' : ''} />
            <span>👁️ 先以觀戰身分加入（進房後可切換參賽）</span>
          </label>
          <button type="submit" class="btn btn-primary lobby-cta-btn">
            🚀 加入房間（按 Enter 進入準備）
          </button>
        </form>
      `;
    }

    // Collapsed advanced fallback
    const advancedFallback = `
      <details class="lobby-advanced">
        <summary>進階連線工具（同分頁測試／免伺服器手動 WebRTC）</summary>
        <div class="lobby-advanced-body">
          <div class="lobby-adv-block">
            <div class="muted" style="font-weight:700;margin-bottom:6px;">同瀏覽器多分頁測試</div>
            <div class="row-inline" style="flex-wrap:wrap;">
              <input type="text" class="field-input" id="bc-code-input" value="TEST01" maxlength="12" style="flex:1;min-width:110px;" />
              <button type="button" class="btn btn-sm btn-primary" data-lobby-action="bc-host">當房主</button>
              <button type="button" class="btn btn-sm" data-lobby-action="bc-guest">當訪客</button>
            </div>
            <label class="lobby-checkbox" style="margin-top:6px;">
              <input type="checkbox" id="chk-bc-spectate" ${preferredJoinRole === 'spectator' ? 'checked' : ''} />
              <span>以觀戰身分加入分頁測試</span>
            </label>
          </div>
          <div class="lobby-adv-block">
            <div class="muted" style="font-weight:700;margin-bottom:6px;">免伺服器手動 WebRTC Offer/Answer</div>
            <div class="row-inline" style="flex-wrap:wrap;margin-bottom:6px;">
              <button type="button" class="btn btn-sm" data-lobby-action="manual-offer">1. 產生邀請碼</button>
              <button type="button" class="btn btn-sm" data-lobby-action="manual-answer">2. 貼入並回傳</button>
              <button type="button" class="btn btn-sm" data-lobby-action="manual-copy">複製代碼</button>
            </div>
            <textarea class="field-textarea" id="manual-local-code" placeholder="產生的代碼顯示於此" readonly></textarea>
            <textarea class="field-textarea" id="manual-remote-code" placeholder="貼上對方代碼" style="margin-top:6px;"></textarea>
            <button type="button" class="btn btn-sm btn-primary" data-lobby-action="manual-connect" style="margin-top:6px;">3. 房主套用回應碼連線</button>
          </div>
        </div>
      </details>
    `;

    this.lobbyMount.innerHTML = `
      <div class="room-lobby-panel">
        ${modeTabsHtml}
        ${bodyHtml}
        <div class="lobby-subtle-footer">
          ${advancedFallback}
        </div>
      </div>
    `;
  }

  renderState(data) {
    this.lastRenderData = data;
    const {
      state,
      localSide,
      players = [],
      spectators = [],
      roomPhase = 'playing',
      roomHasPassword = false,
      transportMode,
      transportRole,
      transportState,
      canUndo = false,
      pendingProposal = null,
    } = data;

    const playerCount = state.playerCount || players.length || 2;
    const sideLabels = state.sideLabels || this.gameMeta.sideLabels || Array.from({ length: playerCount }, (_, i) => `座位 ${i + 1}`);
    const nameOf = (side) => players[side]?.nickname || sideLabels[side] || `座位 ${side + 1}`;

    const banner = this.root.querySelector('#turn-banner');
    const turnText = this.root.querySelector('#turn-text');
    const turnSub = this.root.querySelector('#turn-sub');
    const fsStatusText = this.root.querySelector('#fs-status-text');
    const fsBtn = this.root.querySelector('#fullscreen-game-btn');
    const lobbySettingsBtn = this.root.querySelector('#lobby-settings-btn');
    const undoBtn = this.root.querySelector('#undo-game-btn');
    const resignBtn = this.root.querySelector('#resign-game-btn');
    const resetBtn = this.root.querySelector('#reset-game-btn');
    const proposalSlot = this.root.querySelector('#proposal-slot');
    const specBannerSlot = this.root.querySelector('#spectator-banner-slot');

    const isLobby = roomPhase === 'lobby';
    const isLocal = transportMode === 'local';
    const isEnded = state.winner !== null && state.winner !== undefined;

    if (isLobby) {
      this._userExitedAutoFs = false;
      if (this._isFullscreen) this.exitFullscreen();
    } else if (this._isAppMode && !this._isFullscreen && !this._userExitedAutoFs) {
      this.enterFullscreen({ auto: true });
    }

    if (this._isFullscreen) {
      this._scheduleFullscreenSync();
    }

    if (!isEnded || isLobby) {
      this._wasEnded = false;
      this._settlementApproved = false;
    } else if (!this._wasEnded) {
      this._wasEnded = true;
      this._settlementApproved = false;
    }

    this.lobbyMount.style.display = isLobby ? '' : 'none';
    if (this.stageViewportEl) this.stageViewportEl.style.display = isLobby ? 'none' : '';
    this.boardMount.style.display = isLobby ? 'none' : '';
    this._renderSettlement(data);

    const canReturnLobby = !isLobby && (isLocal || transportRole === 'host');
    if (fsBtn) fsBtn.style.display = isLobby ? 'none' : '';
    if (lobbySettingsBtn) lobbySettingsBtn.style.display = canReturnLobby ? '' : 'none';
    if (undoBtn) {
      undoBtn.style.display = isLobby ? 'none' : '';
      undoBtn.disabled = isLobby || !canUndo || Boolean(pendingProposal) || localSide === -1;
      undoBtn.textContent = isLocal ? '悔棋' : '請求悔棋';
    }
    if (resignBtn) {
      resignBtn.style.display = isLobby ? 'none' : '';
      resignBtn.disabled = isLobby || isEnded || localSide === -1;
    }
    if (resetBtn) resetBtn.style.display = isLobby ? 'none' : '';

    // Sync fullscreen popover buttons
    const fsUndo = this.root.querySelector('#fs-undo-btn');
    const fsResign = this.root.querySelector('#fs-resign-btn');
    const fsLobby = this.root.querySelector('#fs-lobby-btn');
    const fsChat = this.root.querySelector('#fs-chat-btn');
    const fsQr = this.root.querySelector('#fs-qr-btn');
    if (fsUndo) fsUndo.disabled = isLobby || !canUndo || Boolean(pendingProposal) || localSide === -1;
    if (fsResign) fsResign.disabled = isLobby || isEnded || localSide === -1;
    if (fsLobby) fsLobby.style.display = canReturnLobby ? '' : 'none';
    if (fsChat) fsChat.style.display = isLocal ? 'none' : '';
    if (fsQr) fsQr.style.display = !isLocal && Boolean(this.connectionInfo.roomCode) ? '' : 'none';

    if (specBannerSlot) {
      specBannerSlot.innerHTML = !isLobby && localSide === -1
        ? '<div class="spectator-live-banner"><span>👁️ 目前為觀戰模式（即時同步對局畫面與計分）</span></div>'
        : '';
    }

    if (isLobby) {
      this._renderLobby(data);
    }

    if (proposalSlot) {
      if (!pendingProposal || isLobby) {
        proposalSlot.innerHTML = '';
      } else {
        const label = pendingProposal.kind === 'undo' ? '悔棋回到上一步' : '提前數子結算';
        if (pendingProposal.direction === 'incoming') {
          proposalSlot.innerHTML = `
            <div class="proposal-banner">
              <span>📩 對手請求「${label}」，是否同意？</span>
              <div class="row-inline">
                <button type="button" class="btn btn-primary btn-sm" data-proposal-reply="accept">同意</button>
                <button type="button" class="btn btn-sm" data-proposal-reply="reject">拒絕</button>
              </div>
            </div>
          `;
        } else {
          proposalSlot.innerHTML = `
            <div class="proposal-banner">
              <span>⏳ 已送出「${label}」請求，等待對手同意…</span>
            </div>
          `;
        }
      }
    }

    banner.className = 'turn-banner';
    if (isLobby) {
      turnText.textContent = isLocal ? '⚙️ 選擇模式與設定' : '🌐 連線房間等待大廳';
      turnSub.textContent = isLocal
        ? '選擇本地遊戲、開設房間或加入房間'
        : '所有參賽玩家點擊準備後，由房主開始';
    } else if (isEnded) {
      banner.classList.add('winner');
      this._syncEndedBannerText(data);
    } else if (state.phase === 'setup') {
      turnText.textContent = this.gameMeta.id === 'battleship'
        ? '⚓ 秘密佈艦階段：點擊船艦調整位置或隨機佈艦'
        : '佈陣階段：點擊兩枚己方棋子可交換位置';
      turnSub.textContent = `準備進度：${nameOf(0)}${state.ready?.[0] ? '✓' : '…'} / ${nameOf(1)}${state.ready?.[1] ? '✓' : '…'}`;
    } else if (state.turnBannerText) {
      const replaceNames = (txt) => String(txt).replace(/玩家\s*(\d+)/g, (_, num) => nameOf(Number(num) - 1));
      turnText.textContent = replaceNames(state.turnBannerText);
      turnSub.textContent = state.turnBannerSub
        ? replaceNames(state.turnBannerSub)
        : (localSide === -1 ? '觀戰模式' : '');
    } else {
      const currentName = nameOf(state.turn);
      const isMyTurn = localSide === null || localSide === state.turn;
      turnText.textContent = `輪到：${currentName}${state.inCheck || state.status === 'check' ? '（將軍！）' : ''}`;
      if (state.inCheck || state.status === 'check') banner.classList.add('alert');
      if (localSide === -1) {
        turnSub.textContent = '觀戰模式';
      } else if (players[state.turn]?.isBot) {
        turnSub.textContent = '🤖 電腦思考中…';
      } else {
        turnSub.textContent = localSide === null
          ? (playerCount === 1 ? '單人挑戰模式' : (playerCount > 2 ? `本地 ${playerCount} 人輪流` : '本地輪流操作'))
          : (isMyTurn ? '輪到你行動' : `等待 ${currentName}…`);
      }
    }

    if (fsStatusText) {
      fsStatusText.textContent = turnText.textContent;
    }

    // Sidebar visibility: clean and minimal — no redundant P2P tab switcher!
    const playersPanel = this.root.querySelector('#players-panel');
    const p2pStatusPanel = this.root.querySelector('#p2p-status-panel');
    const hideSidebarPlayers = isLobby || Boolean(this.gameMeta.hasTableHud);
    const showP2pStatus = !isLocal && !isLobby;
    const showChat = !isLocal;
    const showSidebar = !hideSidebarPlayers || showP2pStatus || showChat;

    if (playersPanel) playersPanel.style.display = hideSidebarPlayers ? 'none' : '';
    if (p2pStatusPanel) p2pStatusPanel.style.display = showP2pStatus ? '' : 'none';
    if (this.chatPanelEl) this.chatPanelEl.style.display = showChat ? '' : 'none';
    if (this.sidebarEl) this.sidebarEl.style.display = showSidebar ? '' : 'none';
    this.layoutEl?.classList.toggle('single-column', !showSidebar);

    if (showP2pStatus) {
      this._renderP2pCompactInfo(data);
    }

    const playersList = this.root.querySelector('#players-list');
    if (!hideSidebarPlayers && playersList) {
      playersList.innerHTML = players.map((p) => {
        const isResigned = state.resignedSides?.includes(p.side);
        const isActive = !isLobby && state.winner === null && state.turn === p.side;
        const scoreBadge = !isLobby ? extractPlayerScoreBadge(this.gameMeta.id, state, p.side) : null;
        const readyText = sideLabels[p.side] || `座位 ${p.side + 1}`;

        return `
          <div class="player-row ${isActive ? 'active-turn' : ''}" style="${isResigned ? 'opacity:0.55;' : ''}">
            ${scoreBadge ? `<span class="player-row-score tone-${scoreBadge.tone}">${escapeHtml(scoreBadge.text)}</span>` : ''}
            <div class="player-info">
              <span style="font-size:1.2rem;">${escapeHtml(p.avatar)}</span>
              <div style="min-width:0;">
                <div class="player-name">${escapeHtml(p.nickname)} ${p.isSelf ? '<span class="muted">(你)</span>' : ''}${isResigned ? ' <span class="muted">(棄)</span>' : ''}</div>
                <div class="player-sub">${escapeHtml(readyText)}</div>
              </div>
            </div>
          </div>
        `;
      }).join('');
    }

    const spectatorsMarkup = spectators.length > 0
      ? `
        <div class="sidebar-spectators">
          <div class="muted" style="font-weight:700;margin-bottom:6px;">👁️ 觀戰席 (${spectators.length})</div>
          <div class="tag-list">
            ${spectators.map((sp) => `<span class="tag">${escapeHtml(sp.avatar)} ${escapeHtml(sp.nickname)}</span>`).join('')}
          </div>
        </div>
      `
      : '';

    const specSidebar = this.root.querySelector('#spectators-sidebar-slot');
    const specCompact = this.root.querySelector('#spectators-compact-slot');
    if (specSidebar) specSidebar.innerHTML = hideSidebarPlayers ? '' : spectatorsMarkup;
    if (specCompact) specCompact.innerHTML = hideSidebarPlayers && !isLobby ? spectatorsMarkup : '';

    const connText = isLocal
      ? (playerCount === 1 ? '單人單機' : (playerCount > 2 ? `本地 ${playerCount} 人` : '本地遊戲'))
      : (transportState === 'connected'
        ? `P2P (${players.filter((p) => p.isConnected).length || 1}/${playerCount}人${spectators.length ? ` +${spectators.length}觀` : ''})`
        : null);
    if (connText) {
      for (const sel of ['#conn-badge', '#conn-badge-players']) {
        const badge = this.root.querySelector(sel);
        if (badge) {
          badge.className = isLocal ? 'status-badge' : 'status-badge connected';
          badge.textContent = connText;
        }
      }
    }
  }

  renderChat(messages) {
    const log = this.root.querySelector('#chat-log');
    if (!log || !messages.length) return;
    log.innerHTML = messages.map((m) => `
      <div class="chat-msg ${m.self ? 'self' : ''}">
        <div class="chat-sender">${escapeHtml(m.avatar)} ${escapeHtml(m.nickname)}</div>
        <div>${escapeHtml(m.text)}</div>
      </div>
    `).join('');
    log.scrollTop = log.scrollHeight;
  }

  notify(msg, tone = 'info') {
    showToast(msg, tone);
  }

  destroy() {
    if (this._fitRafId !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(this._fitRafId);
      this._fitRafId = null;
    }
    this._resizeObserver?.disconnect?.();
    this._mutationObserver?.disconnect?.();
    document.removeEventListener('fullscreenchange', this._onFsChange);
    document.removeEventListener('click', this._onDocHelpClose);
    if (typeof window !== 'undefined') {
      window.removeEventListener('resize', this._onViewportResize);
      window.removeEventListener('orientationchange', this._onViewportResize);
    }
    if (this.qrDialogEl?.open) this.qrDialogEl.close();
    this.exitFullscreen();
    this.root.innerHTML = '';
  }
}
