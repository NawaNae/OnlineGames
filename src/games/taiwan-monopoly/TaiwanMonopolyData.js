export const TM_VALID_PLAYER_COUNTS = Object.freeze([2, 3, 4]);
export const TM_VALID_MAX_ROUNDS = Object.freeze([0, 15, 25]);
export const TM_INITIAL_CASH = 3000;
export const TM_START_PASS_BONUS = 300;
export const TM_INITIAL_TAIEX = 20000;
export const TM_HOSPITAL_DISCHARGE_FEE = 150;
export const TM_TRANSIT_FEE = 150;
export const TM_TEMPLE_FEE = 10;
export const TM_HOUSING_MIN = 0.5;
export const TM_HOUSING_MAX = 2.2;
export const TM_CALM_GLOBAL_TEXT = '今日全台風平浪靜，股房正常開盤';

export const TM_PLAYER_COLORS = Object.freeze([
  '#FF453A',
  '#0A84FF',
  '#FF9F0A',
  '#BF5AF2',
]);

export const TM_ZONES = Object.freeze({
  metro: Object.freeze({
    id: 'metro',
    tier: 'T0',
    label: '天龍與科技蛋黃',
    color: '#D4AF37',
    icon: '🏢',
    buildRates: Object.freeze([0, 0.3, 0.55, 0.85, 1.3]),
    tollRates: Object.freeze([0.05, 0.1, 0.2, 0.32, 0.5]),
    levelNames: Object.freeze(['空地', '頂加雅房', '老公寓／竹北兩房', '電梯豪宅', '信義商辦／科技總部']),
  }),
  tech: Object.freeze({
    id: 'tech',
    tier: 'T1',
    label: '都會與科技核心',
    color: '#5AC8FA',
    icon: '🏠',
    buildRates: Object.freeze([0, 0.25, 0.45, 0.75, 1.15]),
    tollRates: Object.freeze([0.05, 0.12, 0.22, 0.35, 0.55]),
    levelNames: Object.freeze(['空地', '分租套房', '透天厝', '重劃區大樓', '地標商辦']),
  }),
  agri: Object.freeze({
    id: 'agri',
    tier: 'T2',
    label: '農業與觀光帶',
    color: '#30D158',
    icon: '🏨',
    buildRates: Object.freeze([0, 0.2, 0.4, 0.65, 1.0]),
    tollRates: Object.freeze([0.05, 0.14, 0.25, 0.4, 0.6]),
    levelNames: Object.freeze(['空地', '鐵皮屋', '農舍／老宅民宿', '景觀莊園', '五星溫泉／海景渡假村']),
  }),
});

export const TM_ETFS = Object.freeze([
  Object.freeze({ code: '0050', label: '0050', mult: 1, multLabel: '+1×', decay: 0, basePrice: 200, desc: '穩健大盤，每 3 輪配息 2%' }),
  Object.freeze({ code: '正2', label: '正2', mult: 2, multLabel: '+2×', decay: 0, basePrice: 200, desc: '牛市印鈔機，黑天鵝直接腰斬' }),
  Object.freeze({ code: '反1', label: '反1', mult: -1, multLabel: '-1×', decay: 0.005, basePrice: 200, desc: '避險工具，長期微幅耗損' }),
  Object.freeze({ code: '反2', label: '反2', mult: -2, multLabel: '-2×', decay: 0.01, basePrice: 200, desc: '空軍翻盤神器，押中暴跌翻倍' }),
]);

// 10×8 Clockwise Geographical Taiwan Stations (32 Tiles)
// Aligned strictly with code_artifact.md Section 2.2 & Section 5.1 corrections:
// - Hsinchu -> metro (T0, 1700), Xizhi & Keelung -> tech (T1)
// - 8 temple stations: 台北車站, 板橋, 台中, 彰化, 斗六, 嘉義, 台南, 屏東
export const TM_TILES = Object.freeze([
  // Top row (0..9)
  Object.freeze({ id: 0, name: '台北車站', type: 'corner', corner: 'start', sub: '起點+300', row: 1, col: 1, edge: 'edge-top', xy: [151.0, 39.4], region: 'north', temple: true, templeName: '龍山寺', risks: [] }),
  Object.freeze({ id: 1, name: '松山', zone: 'metro', price: 1950, ref: '95萬/坪', row: 1, col: 2, edge: 'edge-top', xy: [155.5, 39.1], region: 'north', temple: false, risks: [] }),
  Object.freeze({ id: 2, name: '南港', zone: 'metro', price: 1850, ref: '88萬/坪', row: 1, col: 3, edge: 'edge-top', xy: [159.0, 38.9], region: 'north', temple: false, risks: [] }),
  Object.freeze({ id: 3, name: '汐止', zone: 'tech', price: 1400, ref: '52萬/坪', row: 1, col: 4, edge: 'edge-top', xy: [163.9, 37.4], region: 'north', temple: false, risks: ['flood'] }),
  Object.freeze({ id: 4, name: '基隆', zone: 'tech', price: 1150, ref: '35萬/坪', row: 1, col: 5, edge: 'edge-top', xy: [170.8, 31.2], region: 'north', temple: false, risks: ['flood'] }),
  Object.freeze({ id: 5, name: '礁溪', zone: 'agri', price: 1000, ref: '34萬/坪', row: 1, col: 6, edge: 'edge-top', xy: [173.2, 60.5], region: 'east', temple: false, risks: ['flood'] }),
  Object.freeze({ id: 6, name: '宜蘭', zone: 'agri', price: 900, ref: '28萬/坪', row: 1, col: 7, edge: 'edge-top', xy: [172.5, 67.8], region: 'east', temple: false, risks: ['flood'] }),
  Object.freeze({ id: 7, name: '羅東', zone: 'agri', price: 850, ref: '27萬/坪', row: 1, col: 8, edge: 'edge-top', xy: [173.6, 75.0], region: 'east', temple: false, risks: ['flood'] }),
  Object.freeze({ id: 8, name: '花蓮', zone: 'agri', price: 850, ref: '26萬/坪', row: 1, col: 9, edge: 'edge-top', xy: [158.5, 141.8], region: 'east', temple: false, risks: ['quake', 'typhoon'] }),
  Object.freeze({ id: 9, name: '急診室', type: 'corner', corner: 'hosp', sub: '休養/自費', row: 1, col: 10, edge: 'edge-top', xy: [158.5, 141.8], region: 'east', temple: false, risks: [] }),

  // Right col (10..15)
  Object.freeze({ id: 10, name: '玉里', zone: 'agri', price: 700, ref: '16萬/坪', row: 2, col: 10, edge: 'edge-right', xy: [132.8, 206.1], region: 'east', temple: false, risks: ['quake'] }),
  Object.freeze({ id: 11, name: '台東', zone: 'agri', price: 780, ref: '22萬/坪', row: 3, col: 10, edge: 'edge-right', xy: [116.0, 258.4], region: 'east', temple: false, risks: ['quake', 'typhoon'] }),
  Object.freeze({ id: 12, name: '知本', zone: 'agri', price: 720, ref: '18萬/坪', row: 4, col: 10, edge: 'edge-right', xy: [110.2, 267.5], region: 'east', temple: false, risks: ['quake'] }),
  Object.freeze({ id: 13, name: '潮州', zone: 'agri', price: 750, ref: '20萬/坪', row: 5, col: 10, edge: 'edge-right', xy: [63.7, 281.9], region: 'south', temple: false, risks: ['flood', 'typhoon'] }),
  Object.freeze({ id: 14, name: '屏東', zone: 'agri', price: 850, ref: '24萬/坪', row: 6, col: 10, edge: 'edge-right', xy: [59.3, 270.4], region: 'south', temple: true, templeName: '福安宮', risks: ['flood', 'typhoon'] }),
  Object.freeze({ id: 15, name: '高雄', zone: 'tech', price: 1250, ref: '42萬/坪', row: 7, col: 10, edge: 'edge-right', xy: [42.9, 273.3], region: 'south', temple: false, risks: ['flood'] }),

  // Bottom row R->L (16..25)
  Object.freeze({ id: 16, name: '高鐵航空', type: 'corner', corner: 'transit', sub: '任意飛', row: 8, col: 10, edge: 'edge-bottom', xy: [43.5, 268.0], region: 'south', temple: false, risks: [] }),
  Object.freeze({ id: 17, name: '新左營', zone: 'tech', price: 1180, ref: '40萬/坪', row: 8, col: 9, edge: 'edge-bottom', xy: [43.4, 267.8], region: 'south', temple: false, risks: [] }),
  Object.freeze({ id: 18, name: '台南', zone: 'tech', price: 1200, ref: '38萬/坪', row: 8, col: 8, edge: 'edge-bottom', xy: [34.9, 238.6], region: 'south', temple: true, templeName: '古廟群', risks: ['flood'] }),
  Object.freeze({ id: 19, name: '善化', zone: 'tech', price: 1080, ref: '36萬/坪', row: 8, col: 7, edge: 'edge-bottom', xy: [42.0, 223.0], region: 'south', temple: false, risks: [] }),
  Object.freeze({ id: 20, name: '嘉義', zone: 'agri', price: 900, ref: '31萬/坪', row: 8, col: 6, edge: 'edge-bottom', xy: [55.3, 191.7], region: 'central', temple: true, templeName: '奉天宮', risks: ['quake'] }),
  Object.freeze({ id: 21, name: '斗六', zone: 'agri', price: 820, ref: '23萬/坪', row: 8, col: 5, edge: 'edge-bottom', xy: [64.1, 169.1], region: 'central', temple: true, templeName: '朝天宮', risks: ['flood'] }),
  Object.freeze({ id: 22, name: '彰化', zone: 'tech', price: 960, ref: '29萬/坪', row: 8, col: 4, edge: 'edge-bottom', xy: [63.9, 133.2], region: 'central', temple: true, templeName: '南瑤宮', risks: [] }),
  Object.freeze({ id: 23, name: '台中', zone: 'tech', price: 1450, ref: '54萬/坪', row: 8, col: 3, edge: 'edge-bottom', xy: [77.0, 127.9], region: 'central', temple: true, templeName: '鎮瀾宮', risks: [] }),
  Object.freeze({ id: 24, name: '豐原', zone: 'tech', price: 1020, ref: '33萬/坪', row: 8, col: 2, edge: 'edge-bottom', xy: [80.5, 114.5], region: 'central', temple: false, risks: [] }),
  Object.freeze({ id: 25, name: '清水站', type: 'corner', corner: 'rest', sub: '發票對獎', row: 8, col: 1, edge: 'edge-bottom', xy: [68.0, 112.0], region: 'central', temple: false, risks: [] }),

  // Left col B->T (26..31)
  Object.freeze({ id: 26, name: '苗栗', zone: 'agri', price: 880, ref: '25萬/坪', row: 7, col: 1, edge: 'edge-left', xy: [89.2, 85.8], region: 'taozhumiao', temple: false, risks: ['quake'] }),
  Object.freeze({ id: 27, name: '竹南', zone: 'tech', price: 950, ref: '32萬/坪', row: 6, col: 1, edge: 'edge-left', xy: [94.0, 74.4], region: 'taozhumiao', temple: false, risks: [] }),
  Object.freeze({ id: 28, name: '新竹', zone: 'metro', price: 1700, ref: '68萬/坪', row: 5, col: 1, edge: 'edge-left', xy: [102.5, 63.3], region: 'taozhumiao', temple: false, risks: ['typhoon'] }),
  Object.freeze({ id: 29, name: '中壢', zone: 'tech', price: 1120, ref: '41萬/坪', row: 4, col: 1, edge: 'edge-left', xy: [125.0, 48.0], region: 'taozhumiao', temple: false, risks: [] }),
  Object.freeze({ id: 30, name: '桃園', zone: 'tech', price: 1280, ref: '45萬/坪', row: 3, col: 1, edge: 'edge-left', xy: [133.0, 45.0], region: 'taozhumiao', temple: false, risks: [] }),
  Object.freeze({ id: 31, name: '板橋', zone: 'metro', price: 1800, ref: '82萬/坪', row: 2, col: 1, edge: 'edge-left', xy: [146.3, 42.6], region: 'north', temple: true, templeName: '慈惠宮', risks: [] }),
]);

export const TM_TEMPLE_IDS = Object.freeze(
  TM_TILES.filter((t) => t.temple).map((t) => t.id),
);

export const TM_SVG_PATHS = Object.freeze({
  island: 'M 105.9,275.0 L 95.7,298.6 L 90.5,342.7 L 82.2,339.7 L 67.5,300.7 L 43.8,282.3 L 36.7,265.8 L 22.6,223.8 L 28.4,199.5 L 27.7,174.8 L 72.0,94.7 L 108.5,40.8 L 137.3,28.6 L 145.0,19.9 L 157.8,17.2 L 185.4,38.6 L 187.3,46.7 L 177.7,61.1 L 178.4,89.2 L 159.8,136.1 L 140.5,221.4 L 119.4,259.9 L 105.9,275.0 Z',
  tra: 'M 170.8,31.0 L 169.7,33.7 L 166.9,36.4 L 163.1,37.8 L 157.6,39.1 L 151.8,39.5 L 149.0,40.9 L 142.7,45.1 L 136.9,48.2 L 135.1,48.1 L 133.2,45.0 L 125.9,48.1 L 118.6,52.4 L 108.6,54.0 L 106.0,58.3 L 102.7,63.1 L 97.6,66.4 L 94.4,74.4 M 94.4,74.4 L 93.8,78.3 L 90.8,81.2 L 89.0,84.4 L 88.4,87.2 L 85.9,92.5 L 84.8,99.5 L 84.8,102.4 L 82.3,108.2 L 81.7,114.6 L 80.2,116.8 L 78.8,120.9 L 77.8,127.5 L 73.7,129.6 L 70.2,130.4 L 67.9,129.9 L 67.0,131.5 L 63.9,133.2 M 63.9,133.2 L 66.4,143.7 L 68.8,155.4 L 72.5,163.3 L 65.9,168.8 L 59.2,172.4 L 55.7,180.9 L 56.0,190.1 L 49.8,200.0 L 44.7,210.0 L 44.2,222.9 L 37.9,235.0 L 35.5,243.0 L 38.6,249.1 L 42.8,258.7 L 44.8,266.4 L 41.1,271.5 L 42.9,273.3 M 42.9,273.3 L 48.4,274.1 L 51.1,273.2 L 53.1,272.9 L 53.6,271.3 L 55.3,271.1 L 58.8,270.4 L 59.7,270.5 L 60.7,272.1 L 62.7,275.4 L 63.9,280.1 L 63.6,283.0 L 61.7,285.7 L 61.5,288.4 L 61.5,293.2 L 63.2,294.3 L 66.8,296.5 L 69.0,299.7 M 69.0,299.7 L 71.8,303.6 L 74.0,309.0 L 77.2,308.3 L 79.9,308.0 L 89.9,306.7 L 94.3,301.5 L 97.2,298.3 L 99.5,292.6 L 100.8,288.2 L 101.8,284.6 L 103.9,279.4 L 104.5,277.1 L 105.7,275.0 L 107.2,271.5 L 109.5,268.3 L 112.4,262.0 L 115.9,258.3 M 115.9,258.3 L 117.8,249.9 L 119.1,243.7 L 118.8,236.8 L 120.8,229.8 L 122.0,226.8 L 126.2,223.5 L 129.0,218.6 L 131.9,212.1 L 133.8,203.0 L 136.9,191.9 L 138.8,182.2 L 142.2,174.5 L 143.6,167.6 L 145.8,161.8 L 151.4,152.5 L 154.7,145.9 L 158.5,141.9 M 158.5,141.9 L 158.8,139.5 L 158.9,134.9 L 161.2,129.7 L 162.6,127.6 L 163.3,124.9 L 165.1,120.7 L 168.8,117.4 L 172.6,111.0 L 174.8,103.1 L 174.2,97.9 L 174.2,96.6 L 176.0,96.1 L 179.2,91.8 L 179.0,89.8 L 180.0,84.4 L 179.1,83.1 L 178.7,82.0 M 180.8,83.3 L 179.1,82.4 L 177.1,81.2 L 174.0,73.1 L 172.8,65.1 L 176.2,59.8 L 180.5,55.0 L 183.4,52.2 L 186.3,48.6 L 189.1,46.1 L 187.5,42.3 L 182.1,40.8 L 180.8,38.3 L 178.4,36.3 L 178.4,33.7 L 175.4,33.1 L 172.1,34.2 L 169.9,33.5',
  thsr: 'M 160.3,38.7 L 153.1,39.7 L 149.7,40.8 L 145.4,43.6 L 132.7,38.7 L 125.6,41.1 L 110.1,57.3 L 105.7,69.2 L 95.6,79.0 L 81.9,89.7 L 75.4,113.9 L 71.5,124.8 L 70.8,147.5 L 63.5,155.4 L 54.5,160.6 L 45.7,179.8 L 46.7,213.0 L 40.6,225.2 L 40.3,240.6 L 44.2,254.9 L 47.5,266.6 L 42.4,269.6',
});

export function getLivePrice(tile, housingMult = 1) {
  if (!tile || !tile.price) return 0;
  const surgeMult = tile.surge ? 1 + tile.surge / 100 : 1;
  return Math.max(100, Math.round(tile.price * housingMult * surgeMult));
}

export function getUpgradeCost(tile, targetLevel) {
  if (!tile || !tile.zone || targetLevel < 1 || targetLevel > 4) return 0;
  const z = TM_ZONES[tile.zone];
  if (!z) return 0;
  return Math.round(tile.price * z.buildRates[targetLevel]);
}

export function getBaseToll(tile, housingMult = 1) {
  if (!tile || !tile.zone) return 0;
  const z = TM_ZONES[tile.zone];
  if (!z) return 0;
  const lv = Math.max(0, Math.min(4, Number(tile.lv) || 0));
  const live = getLivePrice(tile, housingMult);
  return Math.round(live * z.tollRates[lv]);
}

export function getDisasterRepairMult(lv) {
  const level = Math.max(0, Math.min(4, Number(lv) || 0));
  if (level === 0) return 0;
  if (level === 1) return 1.5;
  if (level === 2) return 1.0;
  if (level === 3) return 0.5;
  return 0.2;
}

export function getBuildingName(zone, lv) {
  const z = TM_ZONES[zone];
  if (!z) return '';
  return z.levelNames[Math.max(0, Math.min(4, Number(lv) || 0))] || '空地';
}

// Layer 1 Global Events (Section 4)
export const TM_GLOBAL_EVENTS = Object.freeze([
  {
    id: 'missile_alert',
    title: '飛彈飛越台灣上空簡訊',
    desc: '手機警報大響，台灣人馬照跑舞照跳，大盤僅微震 -2%。',
    stockDelta: -0.02,
    housingDelta: 0,
    tone: 'warn',
  },
  {
    id: 'military_drill',
    title: '繞台實彈軍演',
    desc: '外資短線恐慌撤離，台股大盤急跌 -18%！空軍趁勢大賺。',
    stockDelta: -0.18,
    housingDelta: -0.03,
    tone: 'danger',
  },
  {
    id: 'trade_war',
    title: '美中貿易戰／關稅大棒',
    desc: '大盤重挫 -12%，但台商廠房回流帶動桃竹苗地價 +10%！',
    stockDelta: -0.12,
    housingDelta: 0,
    surgeRegion: 'taozhumiao',
    surgeDelta: 10,
    tone: 'warn',
  },
  {
    id: 'ai_keynote',
    title: 'AI 教父來台演講',
    desc: '皮衣教主逛夜市點名供應鏈！大盤狂飆 +15%，新竹地價 +10%！',
    stockDelta: 0.15,
    housingDelta: 0.03,
    surgeTileIds: [28],
    surgeDelta: 10,
    tone: 'bull',
  },
  {
    id: 'rate_cut',
    title: '全球降息景氣大好',
    desc: '資金派對重啟！大盤 +10%、全台房價同步上漲 +12%！',
    stockDelta: 0.10,
    housingDelta: 0.12,
    tone: 'bull',
  },
  {
    id: 'housing_crackdown',
    title: '央行無預警打房',
    desc: '第八波選擇性信用管制出鞘！全台房價重摔 -15%，小心房貸追繳！',
    stockDelta: -0.02,
    housingDelta: -0.15,
    tone: 'danger',
  },
  {
    id: 'tsm_fab',
    title: '護國神山 (TSM) 宣布設廠',
    desc: '先進封裝新廠落腳熱區！指定站點地價直接飆漲 +30%！',
    stockDelta: 0.05,
    housingDelta: 0.02,
    surgeRandomFrom: [15, 19, 20, 23, 28],
    surgeDelta: 30,
    tone: 'bull',
  },
  {
    id: 'typhoon_flood',
    title: '豪雨／颱風淹水警報',
    desc: '強降雨襲台！淹水高風險區房產須支付泡水家具重買修繕費（高階建築抗災減免）。',
    stockDelta: -0.03,
    housingDelta: 0,
    disaster: 'flood',
    baseRepair: 90,
    tone: 'danger',
  },
  {
    id: 'big_quake',
    title: '有感大地震來襲',
    desc: '地牛翻身！地震高風險區屋主須結算結構與老屋修繕費（Lv.4 減免 80%）。',
    stockDelta: -0.04,
    housingDelta: 0,
    disaster: 'quake',
    baseRepair: 110,
    tone: 'danger',
  },
  {
    id: 'tourism_boom',
    title: '國旅旺季觀光熱潮',
    desc: '連假報復性出遊！本輪所有 T2 農業觀光帶過路費翻倍！',
    stockDelta: 0.02,
    housingDelta: 0.03,
    doubleZone: 'agri',
    tone: 'bull',
  },
]);

// Layer 2 Local Station Events grouped by region & sentiment (positive | negative | flavor)
export const TM_LOCAL_EVENTS = Object.freeze({
  north: {
    positive: [
      { title: '廟口宵夜能量滿滿', desc: '基隆廟口吃爆營養三明治與泡泡冰，精神大振獲得額外擲骰一次！', extraRoll: true },
      { title: 'AI 總部進駐傳聞', desc: '外傳皮衣教主看中北北基園區，本站地價飆升 +15%！', tileSurge: 15 },
      { title: '都更容積獎勵過關', desc: '老屋都更案順利核准，進帳補助與紅包 +120 萬！', cash: 120 },
    ],
    negative: [
      { title: '汐止看海大淹水', desc: '午後暴雨成災，緊急搶修抽水機與除濕機燒壞，支出 -90 萬。', cash: -90 },
      { title: '國道紫爆動彈不得', desc: '下班尖峰雪山與汐五高架全面紫爆，下回合停走 1 次！', skipTurns: 1 },
      { title: '板橋撒旦城塞爆', desc: '誤闖年底板橋耶誕人海動彈不得，計程車繞路花費 -70 萬。', cash: -70 },
    ],
    flavor: [
      { title: '大巨蛋看球遇屋頂漏水', desc: '剛好滴在隔壁座位，工作人員送上折價券 +30 萬壓壓驚。', cash: 30 },
      { title: '信義區排隊買限量吐司', desc: '排了兩小時只買到邊角料，花了 -20 萬但打卡很香。', cash: -20 },
      { title: '除濕機滿水逼逼叫', desc: '北部濕氣日常，倒完水繼續環島看房，平安無事。', cash: 0 },
    ],
  },
  taozhumiao: {
    positive: [
      { title: '竹科分紅季狂潮', desc: '工程師領完年終看房不手軟！本輪你名下桃竹苗房產收租翻倍！', doubleRegion: 'taozhumiao' },
      { title: '航空城徵收起飛', desc: '區段徵收補償入袋，現賺 +160 萬現金！', cash: 160 },
      { title: '去巨城吹冷氣避暑', desc: '新竹最強結界加持！本回合免疫負面小災並撿到折價 +40 萬。', cash: 40 },
      { title: '苗栗秘境露營充電', desc: '遠離看盤焦慮身心舒暢，獲得免受下輪小跌保護＋現金 +50 萬！', cash: 50 },
    ],
    negative: [
      { title: '九降風巨型貢丸砸中', desc: '新竹九降風把招牌貢丸吹飛正中腦門！急送急診室休養 1 回合（獲大難不死）。', hospital: 1 },
      { title: '南寮放風箏被吹飛', desc: '強風一陣把你連人帶風箏吹到環島隨機車站！', randomTeleport: true },
      { title: '苗栗國測速照相連拍', desc: '區間測速連吞三張超速紅單，繳交罰鍰 -110 萬！', cash: -110 },
      { title: '桃園機場錯過班機', desc: '安檢大排長龍目送班機起飛，改票損失 -80 萬。', cash: -80 },
    ],
    flavor: [
      { title: '中壢夜市買地瓜球', desc: '老闆多塞兩顆，心情大好 +15 萬小確幸。', cash: 15 },
      { title: '竹北高鐵站找車位', desc: '繞了三圈終於停好，繳停車費 -15 萬。', cash: -15 },
      { title: '風城日常逆風前行', desc: '逆風騎車像重訓，平安抵達本站。', cash: 0 },
    ],
  },
  central: {
    positive: [
      { title: '台中爵士音樂節爆滿', desc: '草悟道人潮湧現！本輪你名下中彰雲嘉房產收租翻倍！', doubleRegion: 'central' },
      { title: '大甲媽／白沙屯鑽轎底', desc: '虔誠鑽轎底獲神明庇佑！直接獲得「媽祖護身符」1 面！', grantMazu: true },
      { title: '護國神山 CoWoS 擴廠', desc: '先進封裝產能進駐！本站地價狂飆 +30%！', tileSurge: 30 },
      { title: '淋爆東泉辣椒醬', desc: '萬物皆可東泉！下次擲骰點數額外 +1！', diceBonus: 1 },
    ],
    negative: [
      { title: '台中街頭神秘巨響', desc: '巷口傳來神秘「慶記」聲響！閃避不及擦傷送醫（70% 閃過 / 30% 住院）。', gambleHospital: 0.3 },
      { title: '彰雲午後暴雨淹水', desc: '排水溝宣洩不及，急買防水閘門花費 -85 萬。', cash: -85 },
      { title: '嘉義戰火雞肉飯忘看盤', desc: '為了哪家雞肉飯最頂吵翻天，忘記停損手續費噴了 -60 萬。', cash: -60 },
    ],
    flavor: [
      { title: '肉圓要蒸的還是炸的', desc: '在地鄉親熱烈辯論，請客買單花了 -20 萬。', cash: -20 },
      { title: '草悟道散步喝珍奶', desc: '手搖杯發源地微糖去冰，順便撿到 +25 萬優惠券。', cash: 25 },
      { title: '中台灣艷陽高照', desc: '好天氣最適合看建案，平安無事。', cash: 0 },
    ],
  },
  south: {
    positive: [
      { title: '巨星世運主場館開唱', desc: '演唱會經濟大爆發！本輪高雄／南部房產收租直接 2 倍！', doubleRegion: 'south' },
      { title: '標到東港第一鮪', desc: '黑鮪魚季一戰成名，轉售分紅進帳 +180 萬！', cash: 180 },
      { title: '台南老宅翻紅免費升級', desc: '文創咖啡廳進駐！若你持有本站且未滿等，免費升 1 級（否則領 +100 萬）！', freeUpgradeOrCash: 100 },
      { title: '凌晨四點喝溫體牛肉湯', desc: '湯頭鮮甜精力充沛，順勢再多前進 2 格！', moveForward: 2 },
    ],
    negative: [
      { title: '台南圓環鬼打牆＋檢舉魔人', desc: '圓環切錯車道連吃紅單又擦撞，罰款修理共 -110 萬！', cash: -110 },
      { title: '高雄兩段式待轉遇三寶', desc: '待轉區突襲擦撞，醫藥修車費 -95 萬！', cash: -95 },
      { title: '墾丁大街天價滷味與陽傘', desc: '順路去墾丁被當盤子狠宰，荷包大失血 -130 萬！', cash: -130 },
      { title: '全糖危機掛門診', desc: '連喝五杯全糖手搖飲血糖飆高，掛急診檢查 -65 萬。', cash: -65 },
    ],
    flavor: [
      { title: '丹丹漢堡點九號餐', desc: '麵線配漢堡超高 CP 值，省下飯錢 +25 萬。', cash: 25 },
      { title: '高雄輕軌看港景', desc: '海風徐徐吹過駁二，悠哉度過本回合。', cash: 0 },
      { title: '台南巷弄排隊吃碗粿', desc: '太晚到賣完改吃米糕，花了 -15 萬。', cash: -15 },
    ],
  },
  east: {
    positive: [
      { title: '台東熱氣球嘉年華', desc: '打卡抽中觀光局大獎！獲贈「免費國內線機票」1 張（高鐵航空免費飛）！', grantTicket: true },
      { title: '礁溪溫泉泡湯解厄', desc: '美人湯洗去一身晦氣！立刻解除所有負面狀態並回血 +60 萬！', cleanseAndCash: 60 },
      { title: '東部民宿連假全滿房', desc: '海景第一排一房難求，進帳旅遊旺季收益 +140 萬！', cash: 140 },
    ],
    negative: [
      { title: '雪山隧道塞爆龜速', desc: '週末收假雪隧回堵十公里，困在車陣下回合停走 1 次！', skipTurns: 1 },
      { title: '蘇花公路土石流受困', desc: '落石搶通中行程延誤，下回合停走 1 次！', skipTurns: 1 },
      { title: '花東有感地震屋損', desc: '震度四級磁磚剝落，緊急修繕支出 -100 萬。', cash: -100 },
      { title: '蘭陽平原豪雨淹水', desc: '田間道路積水成河，車輛拖吊修繕 -85 萬。', cash: -85 },
    ],
    flavor: [
      { title: '花蓮買公正包子配紅茶', desc: '排隊美食銅板價，順手賺回 +20 萬旅費。', cash: 20 },
      { title: '太平洋海岸看日出', desc: '山海無敵美景治癒炒股心靈，平安無事。', cash: 0 },
      { title: '知本泡腳吃溫泉蛋', desc: '買了一籃雞蛋 -15 萬，味道一級棒。', cash: -15 },
    ],
  },
});
