export const TM_VALID_PLAYER_COUNTS = Object.freeze([2, 3, 4]);
export const TM_VALID_MAX_ROUNDS = Object.freeze([0, 15, 25]);
export const TM_INITIAL_CASH = 6000;
export const TM_INITIAL_CASH_MIN = 1000;
export const TM_INITIAL_CASH_MAX = 100000;
export const TM_DEFAULT_ROUND_INCOME = 20;
export const TM_ROUND_INCOME_MIN = 0;
export const TM_ROUND_INCOME_MAX = 50000;
export const TM_START_PASS_BONUS = 300;
export const TM_START_PASS_BONUS_MIN = 0;
export const TM_START_PASS_BONUS_MAX = 20000;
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

export const TM_TRANSIT_REGION_GROUPS = Object.freeze([
  Object.freeze({ id: 'north', label: '北部（北北基）', tileIds: Object.freeze([4, 3, 2, 1, 0, 31]) }),
  Object.freeze({ id: 'taozhumiao', label: '桃竹苗', tileIds: Object.freeze([30, 29, 28, 27, 26]) }),
  Object.freeze({ id: 'central', label: '中部（中彰雲嘉）', tileIds: Object.freeze([25, 24, 23, 22, 21, 20]) }),
  Object.freeze({ id: 'south', label: '南部（南高屏）', tileIds: Object.freeze([19, 18, 17, 15, 14, 13]) }),
  Object.freeze({ id: 'east', label: '東部（宜花東）', tileIds: Object.freeze([5, 6, 7, 8, 10, 11, 12]) }),
]);

export function getOrderedTransitGroups(tiles = TM_TILES) {
  const byId = new Map((tiles || []).map((t) => [t.id, t]));
  return TM_TRANSIT_REGION_GROUPS.map((group) => ({
    id: group.id,
    label: group.label,
    tiles: group.tileIds
      .map((id) => byId.get(id))
      .filter((t) => t && t.id !== 9 && t.id !== 16),
  })).filter((group) => group.tiles.length > 0);
}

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
    cg: 'missile_alert',
    title: '飛彈飛越台灣上空簡訊',
    desc: '手機警報大響，台灣人馬照跑舞照跳，大盤僅微震 -2%。',
    stockDelta: -0.02,
    housingDelta: 0,
    tone: 'warn',
  },
  {
    id: 'military_drill',
    cg: 'stock_crash',
    title: '繞台實彈軍演',
    desc: '外資短線恐慌撤離，台股大盤急跌 -16%！空軍趁勢大賺。',
    stockDelta: -0.16,
    housingDelta: -0.03,
    tone: 'danger',
  },
  {
    id: 'trade_war',
    cg: 'stock_crash',
    title: '美中貿易戰／關稅大棒',
    desc: '大盤重挫 -11%，但台商廠房回流帶動桃竹苗地價 +10%！',
    stockDelta: -0.11,
    housingDelta: 0,
    surgeRegion: 'taozhumiao',
    surgeDelta: 10,
    tone: 'warn',
  },
  {
    id: 'ai_keynote',
    cg: 'stock_surge',
    title: 'AI 教父來台演講',
    desc: '皮衣教主逛夜市點名供應鏈！大盤狂飆 +22%，新竹地價 +10%！',
    stockDelta: 0.22,
    housingDelta: 0.03,
    surgeTileIds: [28],
    surgeDelta: 10,
    tone: 'bull',
  },
  {
    id: 'rate_cut',
    cg: 'stock_surge',
    title: '全球降息景氣大好',
    desc: '資金派對重啟！大盤大漲 +16%、全台房價同步上漲 +12%！',
    stockDelta: 0.16,
    housingDelta: 0.12,
    tone: 'bull',
  },
  {
    id: 'housing_crackdown',
    cg: 'housing_crackdown',
    title: '央行無預警打房',
    desc: '第八波選擇性信用管制出鞘！全台房價重摔 -15%，小心房貸追繳！',
    stockDelta: -0.02,
    housingDelta: -0.15,
    tone: 'danger',
  },
  {
    id: 'tsm_fab',
    cg: 'housing_boom',
    title: '護國神山 (TSM) 宣布設廠',
    desc: '先進封裝新廠落腳熱區！大盤上漲 +10%，指定站點地價直接飆漲 +30%！',
    stockDelta: 0.10,
    housingDelta: 0.02,
    surgeRandomFrom: [15, 19, 20, 23, 28],
    surgeDelta: 30,
    tone: 'bull',
  },
  {
    id: 'typhoon_flood',
    cg: 'disaster_typhoon',
    title: '豪雨／颱風淹水警報',
    desc: '強降雨襲台！淹水高風險區房產須支付泡水家具重買修繕費（高階建築抗災減免）。',
    stockDelta: -0.02,
    housingDelta: 0,
    disaster: 'flood',
    baseRepair: 90,
    tone: 'danger',
  },
  {
    id: 'big_quake',
    cg: 'disaster_quake',
    title: '有感大地震來襲',
    desc: '地牛翻身！地震高風險區屋主須結算結構與老屋修繕費（Lv.4 減免 80%）。',
    stockDelta: -0.03,
    housingDelta: 0,
    disaster: 'quake',
    baseRepair: 110,
    tone: 'danger',
  },
  {
    id: 'tourism_boom',
    cg: 'housing_boom',
    title: '國旅旺季觀光熱潮',
    desc: '連假報復性出遊！大盤 +4%，本輪所有 T2 農業觀光帶過路費翻倍！',
    stockDelta: 0.04,
    housingDelta: 0.03,
    doubleZone: 'agri',
    tone: 'bull',
  },
]);

const TM_FOOD_KEYWORDS = [
  '吃', '麵', '飯', '湯', '冰', '餅', '茶', '咖啡', '吐司', '夜市',
  '肉圓', '滷味', '豬腳', '小卷', '碗粿', '草莓', '豆腐', '溫泉蛋',
  '雞蛋', '糕餅', '米干', '豆干', '生魚片', '炸雞', '早午餐', '珍奶',
  '包子', '燒餅', '粿條', '香腸', '漢堡', '堡', '糖', '釋迦', '麻油',
];

function hasAnyKeyword(text, list) {
  return list.some((k) => text.includes(k));
}

export function resolveLocalEventCg(ev, category = 'flavor') {
  if (!ev) return 'flavor_sightseeing';
  if (ev.cg) return ev.cg;
  const text = `${ev.title || ''} ${ev.desc || ''}`;
  if (text.includes('貢丸砸') || (ev.hospital && text.includes('貢丸'))) return 'meatball_hit';
  if (ev.randomTeleport || text.includes('吹飛') || text.includes('風箏')) return 'blown_away';
  if (ev.grantTicket || text.includes('熱氣球')) return 'airplane_fly';
  if (ev.hospital) return 'hospital';
  if (ev.gambleHospital) return 'mystery_dodge';
  if (ev.grantMazu) return 'mazu_shield';
  if (ev.cleanseAndCash) return 'hot_spring';
  if (ev.skipTurns) return 'traffic_jam';
  if (ev.tileSurge || ev.doubleRegion || ev.freeUpgradeOrCash) return 'housing_boom';
  if (ev.extraRoll || ev.diceBonus || ev.moveForward) return 'food_boost';
  if (text.includes('錢包') || text.includes('扒手') || text.includes('被偷') || text.includes('失竊')) return 'wallet_stolen';
  if (text.includes('地震') || text.includes('餘震') || text.includes('斷層')) return 'disaster_quake';
  if (text.includes('淹水') || text.includes('豪雨') || text.includes('暴雨') || text.includes('颱風') || text.includes('發霉') || text.includes('土石') || text.includes('暴漲')) return 'disaster_typhoon';
  if (text.includes('測速') || text.includes('紅單') || text.includes('違停') || text.includes('拖吊') || text.includes('罰單') || text.includes('罰鍰') || text.includes('檢舉') || text.includes('擦撞')) {
    return 'speed_ticket';
  }
  if (ev.cash && ev.cash < 0) {
    if (hasAnyKeyword(text, TM_FOOD_KEYWORDS) && ev.cash > -100 && !text.includes('盤子') && !text.includes('看盤')) {
      return 'snack_spend';
    }
    return 'cash_loss';
  }
  if (category === 'positive' || (ev.cash && ev.cash > 0)) {
    if (hasAnyKeyword(text, TM_FOOD_KEYWORDS)) {
      return 'food_boost';
    }
    return 'windfall_cash';
  }
  if (category === 'negative') {
    return 'cash_loss';
  }
  return 'flavor_sightseeing';
}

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

// Station-specific Local Events keyed strictly by tile.id (all 28 non-corner stations)
// Prevents cross-county mismatches (e.g. Gongzheng Baozi in Zhiben, Tainan Wa Kueh in Kaohsiung).
export const TM_TILE_EVENTS = Object.freeze({
  // 1: 松山 (台北)
  1: {
    positive: [
      { title: '五分埔批貨搶到爆款', desc: '眼光精準轉手賣爆！進帳現金 +130 萬！', cash: 130 },
      { title: '饒河街胡椒餅能量滿格', desc: '剛出爐脆皮胡椒餅配藥燉排骨，精神大振獲得額外擲骰一次！', extraRoll: true },
      { title: '大巨蛋演唱會商機外溢', desc: '松山信義走廊人潮爆滿，本站地價飆升 +15%！', tileSurge: 15 },
    ],
    negative: [
      { title: '市民大道尖峰動彈不得', desc: '下班車潮從松山一路紫爆到基隆路，下回合停走 1 次！', skipTurns: 1 },
      { title: '松山機場雷雨航班延誤', desc: '改簽商務行程加上機場停車費，支出 -85 萬。', cash: -85 },
    ],
    flavor: [
      { title: '民生社區質感咖啡廳放空', desc: '手沖單品配肉桂捲花了 -20 萬，順便聽隔壁聊內線。', cash: -20 },
      { title: '松菸文創市集撿到寶', desc: '逛設計展抽中周邊折價券 +25 萬，心情愉悅。', cash: 25 },
      { title: '大巨蛋看球遇屋頂漏水', desc: '剛好滴在隔壁空位，工作人員致贈補償券 +30 萬壓壓驚。', cash: 30 },
    ],
  },
  // 2: 南港 (台北)
  2: {
    positive: [
      { title: 'COMPUTEX 國際大展爆場', desc: 'AI 教父現身南港展覽館點名供應鏈！本站地價狂飆 +20%！', tileSurge: 20 },
      { title: '南港軟體園區分紅入袋', desc: '科技業專案達標發獎金，進帳現金 +150 萬！', cash: 150 },
      { title: '三鐵共構商辦租金上揚', desc: '本輪你名下北部房產收租直接翻倍！', doubleRegion: 'north' },
    ],
    negative: [
      { title: '南港 LaLaport 逛街大失血', desc: '日系百貨開幕人擠人失手刷爆卡，支出 -95 萬！', cash: -95 },
      { title: '南港三鐵共構迷宮繞暈', desc: '台鐵高鐵捷運轉乘走錯出口錯過班次，下回合停走 1 次！', skipTurns: 1 },
    ],
    flavor: [
      { title: '瓶蓋工廠台北製造所散步', desc: '老廠房改建文創聚落，免費看展平安無事。', cash: 0 },
      { title: '南港午後雷陣雨傘開花', desc: '風太大吹壞摺疊傘，路邊急買雨傘 -15 萬。', cash: -15 },
    ],
  },
  // 3: 汐止 (新北)
  3: {
    positive: [
      { title: '汐東捷運核定動工利多', desc: '等了二十年終於動起來！本站地價大漲 +18%！', tileSurge: 18 },
      { title: '汐科園區加班獎金進帳', desc: '科技大廠趕貨發放激勵獎金 +120 萬！', cash: 120 },
    ],
    negative: [
      { title: '汐止看海大淹水', desc: '午後強降雨宣洩不及，急購抽水機與除濕機燒壞支出 -95 萬！', cash: -95 },
      { title: '國道汐五高架全面紫爆', desc: '康寧街一路塞回交流道動彈不得，下回合停走 1 次！', skipTurns: 1 },
    ],
    flavor: [
      { title: '汐止觀光夜市吃紅燒鰻', desc: '在地老攤熱呼呼好過癮，老闆多送小菜 +15 萬小確幸。', cash: 15 },
      { title: '除濕機 24 小時全開逼逼叫', desc: '汐止日常一天倒三桶水，繳了微幅電費 -10 萬。', cash: -10 },
    ],
  },
  // 4: 基隆 (基隆)
  4: {
    positive: [
      { title: '基隆廟口宵夜能量滿滿', desc: '連吃營養三明治、鼎邊趖與泡泡冰，精神大振獲得額外擲骰一次！', extraRoll: true },
      { title: '崁仔頂凌晨標到現流海產', desc: '半夜魚市低價搶鮮轉售餐廳，現賺 +140 萬！', cash: 140 },
      { title: '國際郵輪停靠基隆港', desc: '滿船觀光客湧入市區消費，本站地價上漲 +15%！', tileSurge: 15 },
    ],
    negative: [
      { title: '雨都連下三十天發霉警報', desc: '衣櫃鞋櫃全面長香菇，急買烘衣機除霉支出 -85 萬！', cash: -85 },
      { title: '基隆港區貨櫃車大回堵', desc: '港西聯外道塞滿大車動彈不得，下回合停走 1 次！', skipTurns: 1 },
    ],
    flavor: [
      { title: '正濱漁港彩色屋打卡', desc: '藍天難得露臉拍出威尼斯美照，平安無事。', cash: 0 },
      { title: '仁愛市場二樓排生魚片', desc: '超厚切刺身太划算，花了 -20 萬但 CP 值爆表。', cash: -20 },
    ],
  },
  // 5: 礁溪 (宜蘭)
  5: {
    positive: [
      { title: '礁溪美人湯泡湯解厄', desc: '碳酸氫鈉泉洗去一身晦氣！解除所有負面狀態並回血 +60 萬！', cleanseAndCash: 60 },
      { title: '連假溫泉飯店一房難求', desc: '泡湯旺季全館客滿，進帳觀光收益 +130 萬！', cash: 130 },
    ],
    negative: [
      { title: '週日雪山隧道回堵十公里', desc: '國道五號北上入口從頭城一路紫爆，困在車陣下回合停走 1 次！', skipTurns: 1 },
      { title: '蘭陽東北季風連日豪雨', desc: '溫泉管線搶修加上排水工程，支出 -80 萬。', cash: -80 },
    ],
    flavor: [
      { title: '礁溪柯氏蔥油餅排隊加蛋', desc: '酥脆餅皮配獨門甜辣醬花了 -15 萬，排隊超值得。', cash: -15 },
      { title: '湯圍溝溫泉公園免費泡腳', desc: '熱水一泡煩惱全消，還順手撿到 +20 萬消費券。', cash: 20 },
    ],
  },
  // 6: 宜蘭 (宜蘭)
  6: {
    positive: [
      { title: '宜蘭高鐵延伸案話題發酵', desc: '投資客搶進蘭陽平原！本站地價大漲 +18%！', tileSurge: 18 },
      { title: '蘭陽田園民宿連假全滿房', desc: '稻田景觀包棟大受歡迎，進帳租金紅利 +140 萬！', cash: 140 },
    ],
    negative: [
      { title: '蘭陽平原豪雨田間淹水', desc: '低窪農路積水成河，車輛拖吊修繕支出 -85 萬！', cash: -85 },
      { title: '國五高乘載管制改走北宜', desc: '九彎十八拐開到頭暈眼花，下回合停走 1 次！', skipTurns: 1 },
    ],
    flavor: [
      { title: '宜蘭蒜味肉羹配檸檬愛玉', desc: '滿滿蒜香吃完元氣恢復，省下旅費 +20 萬。', cash: 20 },
      { title: '幾米公園拍火車散步', desc: '文青打卡拍照放空，平安無事。', cash: 0 },
    ],
  },
  // 7: 羅東 (宜蘭)
  7: {
    positive: [
      { title: '冬山河童玩節遊客爆滿', desc: '羅東周邊民宿與店面生意興隆，本輪你名下東部房產收租翻倍！', doubleRegion: 'east' },
      { title: '三星蔥大豐收農產分紅', desc: '合夥契作頂級蔥油餅熱銷，進帳現金 +125 萬！', cash: 125 },
    ],
    negative: [
      { title: '羅東夜市人海擠掉錢包', desc: '買包心粉圓排隊太專心，荷包失血 -80 萬！', cash: -80 },
      { title: '羅東轉運站收假大排長龍', desc: '客運班班客滿等車等太久，下回合停走 1 次！', skipTurns: 1 },
    ],
    flavor: [
      { title: '羅東夜市三星蔥餅＋羊肉湯', desc: '在地宵夜霸主花了 -20 萬，飽到走不動。', cash: -20 },
      { title: '羅東林業文化園區看貯木池', desc: '檜木香伴隨微風超療癒，平安無事。', cash: 0 },
    ],
  },
  // 8: 花蓮 (花蓮)
  8: {
    positive: [
      { title: '花蓮七星潭海景民宿爆滿', desc: '太平洋第一排一房難求，進帳旅遊旺季收益 +150 萬！', cash: 150 },
      { title: '東大門夜市烤肉能量補滿', desc: '大口吃原住民馬告香腸配紅茶，體力滿格再多前進 2 格！', moveForward: 2 },
    ],
    negative: [
      { title: '蘇花公路落石搶通受困', desc: '山區強降雨邊坡落石實施交管，下回合停走 1 次！', skipTurns: 1 },
      { title: '花蓮近海有感地震屋損', desc: '震度四級磁磚與水塔受損，緊急修繕支出 -105 萬！', cash: -105 },
    ],
    flavor: [
      { title: '花蓮買公正包子配廟口紅茶', desc: '銅板價熱騰騰小籠包超滿足，省下旅費 +20 萬。', cash: 20 },
      { title: '七星潭聽太平洋海浪疊石頭', desc: '湛藍海岸治癒炒股焦慮，平安無事。', cash: 0 },
    ],
  },
  // 10: 玉里 (花蓮)
  10: {
    positive: [
      { title: '赤科山六十石山金針花季', desc: '滿山金黃花海吸引賞花人潮，民宿大賺 +135 萬！', cash: 135 },
      { title: '花東縱谷慢活溫泉充電', desc: '安通溫泉泡湯紓壓！解除所有負面狀態並回血 +50 萬！', cleanseAndCash: 50 },
    ],
    negative: [
      { title: '縱谷斷層有感餘震檢修', desc: '玉里大橋與屋頂管線巡檢維修，支出 -90 萬！', cash: -90 },
      { title: '台九線玉里段道路拓寬塞車', desc: '單線雙向管制等紅燈太久，下回合停走 1 次！', skipTurns: 1 },
    ],
    flavor: [
      { title: '玉里麵配橋頭臭豆腐', desc: '排隊名店酥脆配蘿蔔絲超爽，花了 -15 萬心甘情願。', cash: -15 },
      { title: '客城鐵橋拍火車配翠綠稻海', desc: '花東縱谷最美構圖到手，平安無事。', cash: 0 },
    ],
  },
  // 11: 台東 (台東)
  11: {
    positive: [
      { title: '台東鹿野熱氣球嘉年華', desc: '打卡抽中觀光局大獎！獲贈「免費國內線機票」1 張（高鐵航空免費飛）！', grantTicket: true },
      { title: '池上伯朗大道收割慶典', desc: '頂級池上米伴手禮外銷爆單，進帳現金 +145 萬！', cash: 145 },
    ],
    negative: [
      { title: '台東外海颱風逼近防颱', desc: '緊急加裝防風門窗與招牌加固，支出 -95 萬！', cash: -95 },
      { title: '南迴鐵路豪雨慢行誤點', desc: '山海線強風大雨班車延誤，下回合停走 1 次！', skipTurns: 1 },
    ],
    flavor: [
      { title: '台東市吃卑南豬血湯配炸雞', desc: '藍蜻蜓與阿鋐難分軒輊全都要，花了 -20 萬超滿足。', cash: -20 },
      { title: '鐵花村聽慢活原民音樂', desc: '晚風輕吹熱氣球彩繪燈海，心情平靜 +15 萬靈感。', cash: 15 },
    ],
  },
  // 12: 知本 (台東)
  12: {
    positive: [
      { title: '知本美人湯溫泉泡湯解厄', desc: '正宗台東知本溫泉洗盡疲憊！立刻解除所有負面狀態並回血 +65 萬！', cleanseAndCash: 65 },
      { title: '知本老字號溫泉飯店爆滿', desc: '秋冬泡湯旺季全館訂滿，分紅收益進帳 +140 萬！', cash: 140 },
    ],
    negative: [
      { title: '知本溪暴漲溫泉路搶修', desc: '山區大雨沖刷聯外坡道，緊急加固支出 -90 萬！', cash: -90 },
      { title: '南迴改隧道車禍回堵', desc: '往返知本與屏東車流回堵，下回合停走 1 次！', skipTurns: 1 },
    ],
    flavor: [
      { title: '知本泡腳煮黃金溫泉蛋', desc: '買了一籃放山雞蛋 -15 萬，半熟蛋黃入口即化。', cash: -15 },
      { title: '知本國家森林遊樂區深呼吸', desc: '漫步好漢坡看百年白榕吸收芬多精，平安無事。', cash: 0 },
      { title: '順路買太麻里大目釋迦', desc: '果農阿伯多送兩顆超甜釋迦，小確幸 +20 萬。', cash: 20 },
    ],
  },
  // 13: 潮州 (屏東)
  13: {
    positive: [
      { title: '潮州日式園區觀光人潮', desc: '文創進駐老屋翻紅！若你持有本站且未滿等免費升 1 級（否則領 +100 萬）！', freeUpgradeOrCash: 100 },
      { title: '潮州台鐵機廠觀光財爆發', desc: '鐵道文化園區開幕人潮湧入，本站地價大漲 +15%！', tileSurge: 15 },
    ],
    negative: [
      { title: '屏東平原午後雷暴雨淹水', desc: '短時強降雨淹進騎樓，急買防水擋板花費 -85 萬。', cash: -85 },
      { title: '台 88 快速道路潮州端塞爆', desc: '連假南下墾丁車潮外溢，下回合停走 1 次！', skipTurns: 1 },
    ],
    flavor: [
      { title: '潮州圓環吃正老牌燒冷冰', desc: '熱湯圓配挫冰冰火二重天，消暑省錢 +20 萬。', cash: 20 },
      { title: '潮州炒粿條配木瓜牛奶', desc: '粉紅色獨門甜辣醬超涮嘴，花了 -15 萬。', cash: -15 },
    ],
  },
  // 14: 屏東 (屏東)
  14: {
    positive: [
      { title: '標到東港第一鮪黑鮪魚', desc: '屏東黑鮪魚季一戰成名，轉售分紅進帳 +180 萬！', cash: 180 },
      { title: '屏東勝利星村文創熱潮', desc: '眷村老宅變身排隊名店，本站地價上漲 +16%！', tileSurge: 16 },
    ],
    negative: [
      { title: '順遊墾丁大街天價滷味陽傘', desc: '南下恆春被當盤子狠宰，荷包大失血 -125 萬！', cash: -125 },
      { title: '屏鵝公路連假南下大塞車', desc: '車龍綿延數十公里動彈不得，下回合停走 1 次！', skipTurns: 1 },
    ],
    flavor: [
      { title: '萬巒買豬腳沾特製蒜蓉醬', desc: '外帶兩大盒當伴手禮花了 -20 萬，香氣逼人。', cash: -20 },
      { title: '恆春吃綠豆蒜配洋蔥餅', desc: '南國熱情太陽曬得暖呼呼，小確幸 +20 萬。', cash: 20 },
    ],
  },
  // 15: 高雄 (高雄)
  15: {
    positive: [
      { title: '國際巨星世運主場館開唱', desc: '高雄演唱會經濟大爆發！本輪你名下南部房產收租直接 2 倍！', doubleRegion: 'south' },
      { title: '亞灣 5G AIoT 園區大廠進駐', desc: '高雄港灣轉型升級！本站地價狂飆 +20%！', tileSurge: 20 },
      { title: '瑞豐夜市吃爆能量滿滿', desc: '天使雞排配木瓜牛奶吃到爽，順勢多前進 2 格！', moveForward: 2 },
    ],
    negative: [
      { title: '高雄路口待轉遇三寶擦撞', desc: '高雄式左轉突襲閃避不及，修車醫藥費支出 -95 萬！', cash: -95 },
      { title: '愛河灣豪雨漲潮積水', desc: '颱風外圍環流遇天文大潮，緊急抽水修繕 -90 萬。', cash: -90 },
    ],
    flavor: [
      { title: '丹丹漢堡點九號餐', desc: '麵線羹配鮮脆雞腿堡超高 CP 值，省下飯錢 +25 萬！', cash: 25 },
      { title: '高雄輕軌看駁二海港夕陽', desc: '海風徐徐吹過大港橋旋轉秀，悠哉平安無事。', cash: 0 },
      { title: '搭渡輪去旗津吃烤小卷', desc: '現烤炭香小卷配海產粥花了 -20 萬，大滿足。', cash: -20 },
    ],
  },
  // 17: 新左營 (高雄)
  17: {
    positive: [
      { title: '台積電楠梓廠擴建利多', desc: '北高雄科技廊帶成型！本站地價直接飆漲 +22%！', tileSurge: 22 },
      { title: '左營三鐵共構商旅全客滿', desc: '演唱會散場高鐵站人山人海，進帳租金收益 +145 萬！', cash: 145 },
    ],
    negative: [
      { title: '漢神巨蛋週年慶失心瘋', desc: '排隊搶限量精品刷到忘我，支出 -100 萬！', cash: -100 },
      { title: '國道十號左營端大回堵', desc: '高鐵接送車潮塞滿大中路，下回合停走 1 次！', skipTurns: 1 },
    ],
    flavor: [
      { title: '蓮池潭龍虎塔左進右出避邪', desc: '龍口入虎口出趨吉避凶，心情舒暢 +20 萬小確幸。', cash: 20 },
      { title: '果貿社區吃眷村燒餅油條', desc: '半圓形建築拍完照再喝鹹豆漿，花了 -15 萬。', cash: -15 },
    ],
  },
  // 18: 台南 (台南)
  18: {
    positive: [
      { title: '台南老宅翻紅免費升級', desc: '文創咖啡廳進駐古都！若你持有本站且未滿等，免費升 1 級（否則領 +100 萬）！', freeUpgradeOrCash: 100 },
      { title: '凌晨四點喝現沖溫體牛肉湯', desc: '湯頭鮮甜精力充沛，順勢再多前進 2 格！', moveForward: 2 },
    ],
    negative: [
      { title: '台南圓環鬼打牆＋檢舉魔人', desc: '東門圓環切錯車道連吃紅單，罰款支出 -110 萬！', cash: -110 },
      { title: '全糖之都血糖飆高掛門診', desc: '連喝五杯全糖手搖飲配鱔魚意麵，掛急診檢查 -65 萬。', cash: -65 },
    ],
    flavor: [
      { title: '台南巷弄排隊吃碗粿配魚羹', desc: '太晚到名店賣完改吃米糕，花了 -15 萬但一樣超香。', cash: -15 },
      { title: '國華街從早吃到晚', desc: '小卷米粉配白糖粿銅板價美食，省下旅費 +20 萬。', cash: 20 },
    ],
  },
  // 19: 善化 (台南)
  19: {
    positive: [
      { title: '南科工程師領分紅瘋搶房', desc: '台積電南科廠區剛性需求爆棚！本站地價狂飆 +25%！', tileSurge: 25 },
      { title: '善化牛墟市集挖到古董寶', desc: '逢二五八開市撿漏轉賣，現賺 +130 萬！', cash: 130 },
    ],
    negative: [
      { title: '新港社大道上下班大塞車', desc: '南科十萬大軍同步下班動彈不得，下回合停走 1 次！', skipTurns: 1 },
      { title: '南科重劃區建案交屋追加款', desc: '裝潢缺工原物料漲價，多付工程尾款 -90 萬。', cash: -90 },
    ],
    flavor: [
      { title: '善化糖廠吃古早味紅豆冰', desc: '園區員工最愛消暑甜點花了 -10 萬，甜而不膩。', cash: -10 },
      { title: '善化胡麻節買純正麻油', desc: '濃醇香氣撲鼻，店家贈試吃包 +15 萬小確幸。', cash: 15 },
    ],
  },
  // 20: 嘉義 (嘉義)
  20: {
    positive: [
      { title: '嘉義太保 CoWoS 先進封裝廠', desc: '護國神山擴廠效應爆發！本站地價狂飆 +28%！', tileSurge: 28 },
      { title: '阿里山小火車全線通車旺季', desc: '海內外旅客擠爆嘉義市區，進帳觀光收益 +135 萬！', cash: 135 },
    ],
    negative: [
      { title: '戰哪家火雞肉飯最頂忘看盤', desc: '跟在地人吵翻天錯過停損點，手續費與滑價虧了 -70 萬！', cash: -70 },
      { title: '嘉南斷層微震緊急屋檢', desc: '老屋磁磚龜裂找師傅補強，支出 -85 萬。', cash: -85 },
    ],
    flavor: [
      { title: '文化路夜市排林聰明＋御香屋', desc: '沙鍋魚頭配葡萄柚綠茶排了一小時，花了 -20 萬超值。', cash: -20 },
      { title: '嘉義火雞肉飯配半熟荷包蛋', desc: '淋上油蔥酥只要銅板價，省下飯錢 +20 萬。', cash: 20 },
    ],
  },
  // 21: 斗六 (雲林)
  21: {
    positive: [
      { title: '斗六老旦文旦中秋賣到缺貨', desc: '頂級果園契作大豐收，分紅進帳 +135 萬！', cash: 135 },
      { title: '北港朝天宮進香團庇佑', desc: '虔誠參拜獲得神明加持！直接獲得「媽祖護身符」1 面！', grantMazu: true },
    ],
    negative: [
      { title: '雲林午後暴雨田間排水不及', desc: '豪雨成災急購抽水設備，支出 -85 萬！', cash: -85 },
      { title: '國道一號西螺雲林段塞車', desc: '連假返鄉車潮大回堵，下回合停走 1 次！', skipTurns: 1 },
    ],
    flavor: [
      { title: '斗六人文夜市逛到腿軟', desc: '中台灣超大夜市吃喝玩樂花了 -20 萬超開心。', cash: -20 },
      { title: '古坑莊園品嚐台灣手沖咖啡', desc: '山風配咖啡香提神醒腦，平安無事。', cash: 0 },
    ],
  },
  // 22: 彰化 (彰化)
  22: {
    positive: [
      { title: '大甲媽遶境過境彰化鑽轎底', desc: '虔誠鑽轎底獲神明庇佑！直接獲得「媽祖護身符」1 面！', grantMazu: true },
      { title: '彰化鐵路高架化題材發酵', desc: '車站周邊更新啟動！本站地價上漲 +18%！', tileSurge: 18 },
    ],
    negative: [
      { title: '肉圓要脆皮還是軟皮大亂鬥', desc: '請整桌鄉親各點一顆實測買單，荷包支出 -65 萬！', cash: -65 },
      { title: '國道一號彰化交流道週末紫爆', desc: '南來北往瓶頸路段龜速前進，下回合停走 1 次！', skipTurns: 1 },
    ],
    flavor: [
      { title: '彰化宵夜場吃排隊爌肉飯', desc: '肥瘦適中插牙籤配半熟蛋，省錢大滿足 +20 萬。', cash: 20 },
      { title: '扇形車庫看火車頭轉盤秀', desc: '國寶級鐵道活古蹟打卡拍照，平安無事。', cash: 0 },
      { title: '鹿港老街買牛舌餅配麵線糊', desc: '順道摸乳巷打卡買伴手禮花了 -15 萬。', cash: -15 },
    ],
  },
  // 23: 台中 (台中)
  23: {
    positive: [
      { title: '台中爵士音樂節草悟道爆滿', desc: '市民廣場人潮湧現！本輪你名下中彰雲嘉房產收租翻倍！', doubleRegion: 'central' },
      { title: '萬物皆可淋爆東泉辣椒醬', desc: '炒麵配台中神醬靈魂覺醒！下次擲骰點數額外 +1！', diceBonus: 1 },
      { title: '七期豪宅交易創區域新高', desc: '中部富豪置產潮湧現，本站地價大漲 +18%！', tileSurge: 18 },
    ],
    negative: [
      { title: '台中街頭神秘「慶記」巨響', desc: '巷口突傳巨響！閃避不及擦傷送醫（70% 閃過 / 30% 住院）。', gambleHospital: 0.3 },
      { title: '台灣大道尖峰塞到懷疑人生', desc: '從七期一路塞到火車站動彈不得，下回合停走 1 次！', skipTurns: 1 },
    ],
    flavor: [
      { title: '春水堂珍奶發源地朝聖', desc: '點杯微糖去冰珍奶配功夫麵，順便抽中 +25 萬優惠券。', cash: 25 },
      { title: '逢甲夜市買大腸包小腸', desc: '夜市發源地一路吃到尾花了 -20 萬，心滿意足。', cash: -20 },
    ],
  },
  // 24: 豐原 (台中)
  24: {
    positive: [
      { title: '中科后里園區外溢買盤湧入', desc: '科技新貴轉進豐原置產！本站地價大漲 +18%！', tileSurge: 18 },
      { title: '廟東夜市排骨酥麵補滿元氣', desc: '熱騰騰清水排骨酥配鳳梨冰，精神百倍獲得額外擲骰一次！', extraRoll: true },
    ],
    negative: [
      { title: '國道四號接豐原交流道塞爆', desc: '週末往谷關麗寶車流回堵，下回合停走 1 次！', skipTurns: 1 },
      { title: '豐原糕餅老店伴手禮買爆', desc: '雪花齋綠豆椪與鳳梨酥全包送親友，支出 -70 萬。', cash: -70 },
    ],
    flavor: [
      { title: '后豐鐵馬道騎車穿九號隧道', desc: '吹著大甲溪涼風看花樑鋼橋，神清氣爽平安無事。', cash: 0 },
      { title: '廟東夜市買酥炸菱角酥', desc: '排隊銅板點心外酥內鬆，花了 -15 萬超香。', cash: -15 },
    ],
  },
  // 26: 苗栗 (苗栗)
  26: {
    positive: [
      { title: '苗栗秘境豪華露營充電', desc: '遠離看盤焦慮身心舒暢！解除負面狀態並獲現金 +60 萬！', cleanseAndCash: 60 },
      { title: '三義木雕＋舊山線觀光旺季', desc: '勝興車站鐵道自行車票全秒殺，分紅進帳 +130 萬！', cash: 130 },
    ],
    negative: [
      { title: '苗栗國區間測速照相連拍', desc: '台三線與國道連吞三張超速紅單，繳交罰鍰 -110 萬！', cash: -110 },
      { title: '苗栗山區豪雨土石滑落', desc: '露營區聯外道路清理修繕，支出 -80 萬。', cash: -80 },
    ],
    flavor: [
      { title: '大湖草莓季採草莓失血', desc: '一籃紅通通大草莓秤重花了 -20 萬，香甜多汁。', cash: -20 },
      { title: '客家小館吃粄條配薑絲大腸', desc: '酸香開胃超下飯，老闆贈桔醬小確幸 +15 萬。', cash: 15 },
    ],
  },
  // 27: 竹南 (苗栗)
  27: {
    positive: [
      { title: '竹南科學園區封測廠擴廠', desc: 'AI 先進封測產能全開！本站地價狂飆 +24%！', tileSurge: 24 },
      { title: '竹南頭份科技新貴租屋爆滿', desc: '套房供不應求，進帳租賃紅利 +135 萬！', cash: 135 },
    ],
    negative: [
      { title: '台 61 西濱側風狂吹行車慢', desc: '海線強陣風吹到方向盤抓不穩，下回合停走 1 次！', skipTurns: 1 },
      { title: '竹南重劃區車位一位難求', desc: '違停被拖吊加罰單，荷包失血 -75 萬。', cash: -75 },
    ],
    flavor: [
      { title: '龍鳳漁港吃現炸花枝丸', desc: '海風配夕陽配酥脆海鮮，花了 -15 萬真享受。', cash: -15 },
      { title: '竹南啤酒廠拍巨型啤酒瓶', desc: '順手試喝新鮮麥汁，打卡平安無事。', cash: 0 },
    ],
  },
  // 28: 新竹 (新竹)
  28: {
    positive: [
      { title: '竹科分紅季工程師狂掃房', desc: '領完年終看房不手軟！本輪你名下桃竹苗房產收租翻倍！', doubleRegion: 'taozhumiao' },
      { title: '去巨城吹冷氣最強結界', desc: '新竹週末唯一指定聖地！避開所有小災並撿到折價 +45 萬。', cash: 45 },
      { title: '竹科先進製程訂單滿載', desc: '護國神山帶飛整個風城，本站地價再漲 +18%！', tileSurge: 18 },
    ],
    negative: [
      { title: '九降風巨型貢丸砸中腦門', desc: '新竹強風把招牌貢丸吹飛正中額頭！送急診室休養 1 回合（獲大難不死）。', hospital: 1 },
      { title: '南寮放風箏連人被吹飛', desc: '強勁九降風把你連人帶風箏吹到環島隨機車站！', randomTeleport: true },
      { title: '光復路慈雲路早晚例行紫爆', desc: '上下班進園區塞到懷疑人生，下回合停走 1 次！', skipTurns: 1 },
    ],
    flavor: [
      { title: '城隍廟吃鴨香飯配貢丸湯', desc: '荷包蛋戳破拌飯超絕，花了 -15 萬飽餐一頓。', cash: -15 },
      { title: '逆風騎車像免費重訓', desc: '風城日常逆風前行，平安抵達本站。', cash: 0 },
    ],
  },
  // 29: 中壢 (桃園)
  29: {
    positive: [
      { title: '青埔高鐵特區房價起飛', desc: '雙北通勤族大舉移入！本站地價大漲 +18%！', tileSurge: 18 },
      { title: '桃園青埔商場人潮爆表', desc: '假日逛街人潮塞滿機捷，進帳商辦分紅 +135 萬！', cash: 135 },
    ],
    negative: [
      { title: '華泰名品城＋Xpark 逛到破產', desc: 'Outlet 折扣太誘人刷到手軟，荷包失血 -95 萬！', cash: -95 },
      { title: '中壢車站前圓環施工塞爆', desc: '機捷延伸工程改道迷航，下回合停走 1 次！', skipTurns: 1 },
    ],
    flavor: [
      { title: '中壢觀光夜市買爆地瓜球', desc: '排隊名攤老闆多塞兩顆，心情大好 +15 萬小確幸。', cash: 15 },
      { title: '龍岡忠貞市場吃正宗米干', desc: '蛋包配大薄片料多實在，花了 -15 萬。', cash: -15 },
    ],
  },
  // 30: 桃園 (桃園)
  30: {
    positive: [
      { title: '桃園航空城區段徵收起飛', desc: '補償與開發紅利入袋，現賺 +165 萬現金！', cash: 165 },
      { title: '桃園藝文特區捷運綠線利多', desc: '黃金門牌效應發威，本站地價上漲 +16%！', tileSurge: 16 },
    ],
    negative: [
      { title: '桃園機場安檢大排長龍', desc: '排到天荒地老目送班機起飛，改票損失 -85 萬！', cash: -85 },
      { title: '南崁交流道日常紫爆', desc: '國道一號北上匝道塞成停車場，下回合停走 1 次！', skipTurns: 1 },
    ],
    flavor: [
      { title: '大溪老街買黑豆干配花生糖', desc: '古早味現切滷豆干花了 -15 萬，順路看大溪橋。', cash: -15 },
      { title: '桃園市立總圖書館吹冷氣充電', desc: '絕美生命樹建築看財經雜誌，獲得投資靈感 +20 萬。', cash: 20 },
    ],
  },
  // 31: 板橋 (新北)
  31: {
    positive: [
      { title: '新板特區三鐵共構豪宅漲價', desc: '新北政經核心交易熱絡！本站地價大漲 +18%！', tileSurge: 18 },
      { title: '板橋都更危老容積獎勵過關', desc: '老屋改建案順利核准，進帳補助與紅包 +135 萬！', cash: 135 },
    ],
    negative: [
      { title: '誤闖板橋新北耶誕撒旦城', desc: '縣民大道被數十萬人潮淹沒，改搭小黃繞路花費 -80 萬！', cash: -80 },
      { title: '板橋文化路下班車潮紫爆', desc: '華江橋與新海橋全面塞滿，下回合停走 1 次！', skipTurns: 1 },
    ],
    flavor: [
      { title: '板橋早午餐一級戰區排隊', desc: '網美店吃爆漿起司吐司花了 -20 萬，打卡按讚破百。', cash: -20 },
      { title: '南雅夜市喝麻油雞配蚵仔餃', desc: '在地老饕私房宵夜暖胃又划算，小確幸 +20 萬。', cash: 20 },
      { title: '林家花園漫步拍古色古香美照', desc: '鬧中取靜欣賞傳統園林，平安無事。', cash: 0 },
    ],
  },
});
