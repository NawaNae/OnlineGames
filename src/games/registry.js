export const CATEGORY_LABELS = {
  all: '全部遊戲',
  poker: '撲克牌類',
  chinese: '中式棋類',
  hidden: '暗棋與牌類',
  strategy: '國際與策略',
};

export const GAME_REGISTRY = [
  {
    id: 'xiangqi',
    name: '中國象棋',
    enName: 'Xiangqi',
    category: 'chinese',
    players: '2 人',
    sideLabels: ['紅方 (先手)', '黑方 (後手)'],
    tags: ['經典', '楚河漢界', '紅木擬物'],
    summary: '標準 9×10 紅木描金棋盤與雕刻木棋，完整支援蹩馬腿、塞象眼、炮打隔山、王不見王與將死判定。',
    previewSvg: `<svg viewBox="0 0 120 76" width="110" height="70">
      <rect x="8" y="6" width="104" height="64" rx="5" fill="var(--svg-rosewood-fill)" stroke="var(--svg-gold-line)" stroke-width="1.6"/>
      <line x1="8" y1="38" x2="112" y2="38" stroke="var(--svg-gold-line)" stroke-dasharray="3 2"/>
      <circle cx="38" cy="24" r="12" fill="var(--svg-piece-fill)" stroke="var(--piece-black)" stroke-width="1.5"/>
      <text x="38" y="29" text-anchor="middle" font-size="13" font-family="var(--font-calligraphy)" font-weight="700" fill="var(--piece-black)">將</text>
      <circle cx="82" cy="52" r="12" fill="var(--svg-piece-fill)" stroke="var(--piece-red)" stroke-width="1.5"/>
      <text x="82" y="57" text-anchor="middle" font-size="13" font-family="var(--font-calligraphy)" font-weight="700" fill="var(--piece-red)">帥</text>
    </svg>`,
    load: () => import('./xiangqi/index.js'),
  },
  {
    id: 'banqi',
    name: '台灣暗棋',
    enName: 'Banqi',
    category: 'hidden',
    players: '2 人',
    sideLabels: ['先翻', '後翻'],
    settingsSchema: [
      {
        key: 'enableRookCharge',
        label: '車衝（車直線直衝吃子）',
        type: 'toggle',
        description: '車平時走空格仍限 1 格；吃子時可沿直線無阻擋直衝吃掉遠方敵方明棋。',
      },
      {
        key: 'rookChargeIgnoreRank',
        label: '車衝破階衝撞（距離 ≥ 2 格）',
        type: 'toggle',
        dependsOn: 'enableRookCharge',
        description: '車直衝距離 ≥ 2 格時無視階級（可撞死將／士／象／騎）；關閉則仍須依階級吃子。',
      },
      {
        key: 'enableHorseDiag',
        label: '馬斜（馬斜角一格吃子）',
        type: 'toggle',
        description: '馬平時走空格仍限十字 1 格；吃子時可斜角 1 格吃掉敵方明棋（預設限同階或以下）。',
      },
      {
        key: 'horseDiagIgnoreRank',
        label: '馬斜跨階級（可斜吃比馬大的棋）',
        type: 'toggle',
        dependsOn: 'enableHorseDiag',
        description: '開啟後，馬斜角吃子無視階級限制，可直接斜吃車／象／士／將／騎；十字方向仍維持原階級。',
      },
      {
        key: 'enableCavalry',
        label: '騎兵（兵＋馬合體成騎）',
        type: 'toggle',
        description: '相鄰己方明棋「兵/卒」與「馬/傌」互點合體為最強「騎」（騎 > 將 > 士 > 象 > 車 > 馬 > 炮 > 兵）；特例：車克騎兵，車可吃騎且騎不可吃車。',
      },
      {
        key: 'enableChainCapture',
        label: '連吃（吃子後可連續追擊）',
        type: 'toggle',
        description: '己方棋子吃掉敵方明棋後，若落點處仍能繼續吃其他敵方明棋，可選擇繼續連吃（不可走空或翻棋），或點「結束連吃」換對手。',
      },
    ],
    tags: ['普通暗棋', '車衝', '馬斜', '騎兵', '連吃', '自訂規則'],
    summary: '4×8 台灣暗棋全規則整合版！預設經典普通暗棋，開局可自由混搭「車衝、馬斜（可選跨階級）、騎兵合體、連吃」等進階玩法。',
    previewSvg: `<svg viewBox="0 0 120 76" width="110" height="70">
      <rect x="6" y="10" width="108" height="56" rx="6" fill="var(--svg-rosewood-fill)" stroke="var(--svg-gold-line)" stroke-width="1.5"/>
      <circle cx="30" cy="38" r="13" fill="var(--svg-piece-back-fill)" stroke="rgba(255,240,210,0.45)" stroke-width="1.4"/>
      <circle cx="30" cy="38" r="8.5" fill="none" stroke="rgba(92,54,20,0.45)" stroke-width="1.2"/>
      <circle cx="60" cy="38" r="13" fill="var(--svg-piece-fill)" stroke="var(--piece-red)" stroke-width="1.5"/>
      <text x="60" y="43" text-anchor="middle" font-size="13" font-family="var(--font-calligraphy)" font-weight="700" fill="var(--piece-red)">炮</text>
      <circle cx="90" cy="38" r="13" fill="var(--svg-piece-fill)" stroke="var(--piece-black)" stroke-width="1.5"/>
      <text x="90" y="43" text-anchor="middle" font-size="13" font-family="var(--font-calligraphy)" font-weight="700" fill="var(--piece-black)">卒</text>
    </svg>`,
    load: () => import('./banqi/index.js'),
  },
  {
    id: 'junqi',
    name: '陸軍棋',
    enName: 'Junqi',
    category: 'hidden',
    players: '2 人',
    hiddenInfoLocalTest: true,
    sideLabels: ['紅軍 (先手)', '藍軍 (後手)'],
    tags: ['戰爭迷霧', '佈陣策略', '工兵鐵路'],
    summary: '5×12 鐵路公路與行營保護，P2P 內建真實戰爭迷霧，開局可自訂交換佈陣與奪軍旗。',
    previewSvg: `<svg viewBox="0 0 120 76" width="110" height="70">
      <rect x="8" y="6" width="104" height="64" rx="5" fill="var(--svg-wood-fill)" stroke="var(--board-grid-line)" stroke-width="1.4"/>
      <line x1="18" y1="38" x2="102" y2="38" stroke="var(--board-grid-line)" stroke-width="2" stroke-dasharray="4 3"/>
      <rect x="20" y="14" width="32" height="18" rx="4" fill="#2563eb"/>
      <text x="36" y="27" text-anchor="middle" font-size="10" font-weight="700" fill="#fff">軍旗</text>
      <rect x="68" y="44" width="32" height="18" rx="4" fill="#dc2626"/>
      <text x="84" y="57" text-anchor="middle" font-size="10" font-weight="700" fill="#fff">司令</text>
    </svg>`,
    load: () => import('./junqi/index.js'),
  },
  {
    id: 'chess',
    name: '西洋棋',
    enName: 'Chess',
    category: 'strategy',
    players: '2 人',
    sideLabels: ['白方 (先手)', '黑方 (後手)'],
    tags: ['木頭/石頭風格', '王車易位', '經典策略'],
    summary: '支援木頭與石頭兩種棋盤棋子材質切換，完整國際象棋規則：王車易位、吃過路兵、兵升變與逼和。',
    previewSvg: `<svg viewBox="0 0 120 76" width="110" height="70">
      <rect x="14" y="6" width="92" height="64" rx="4" fill="var(--chess-light)" stroke="var(--border-strong)"/>
      <rect x="14" y="6" width="23" height="32" fill="var(--chess-dark)"/>
      <rect x="60" y="6" width="23" height="32" fill="var(--chess-dark)"/>
      <rect x="37" y="38" width="23" height="32" fill="var(--chess-dark)"/>
      <rect x="83" y="38" width="23" height="32" fill="var(--chess-dark)"/>
      <text x="48" y="32" text-anchor="middle" font-size="24" fill="#111827">♞</text>
      <text x="72" y="62" text-anchor="middle" font-size="24" fill="#ffffff" stroke="#111" stroke-width="0.6">♕</text>
    </svg>`,
    load: () => import('./chess/index.js'),
  },
  {
    id: 'go',
    name: '圍棋',
    enName: 'Go / Weiqi',
    category: 'strategy',
    players: '2 人',
    sideLabels: ['黑棋 (先手)', '白棋 (貼6.5目)'],
    settingsSchema: [
      {
        key: 'size',
        label: '棋盤路數',
        type: 'segmented',
        options: [
          { value: 19, label: '19 路 (標準)' },
          { value: 13, label: '13 路' },
          { value: 9, label: '9 路 (快棋)' },
        ],
      },
    ],
    tags: ['預設19路', '地盤試算', '提子打劫'],
    summary: '預設標準 19 路（可切換 13/9 路），黑白落子預覽、提子打劫、盤面地盤歸屬標示與中國數子明細。',
    previewSvg: `<svg viewBox="0 0 120 76" width="110" height="70">
      <rect x="12" y="6" width="96" height="64" rx="5" fill="var(--svg-wood-fill)" stroke="var(--board-grid-line)" stroke-width="1.3"/>
      <path d="M26 20H94 M26 38H94 M26 56H94 M38 12V64 M60 12V64 M82 12V64" stroke="var(--board-grid-line)" stroke-width="1"/>
      <circle cx="38" cy="38" r="9" fill="#18181b"/>
      <circle cx="60" cy="38" r="9" fill="#ffffff" stroke="#334155"/>
      <circle cx="60" cy="20" r="9" fill="#18181b"/>
      <circle cx="82" cy="56" r="9" fill="#ffffff" stroke="#334155"/>
    </svg>`,
    load: () => import('./go/index.js'),
  },
  {
    id: 'gomoku',
    name: '五子棋',
    enName: 'Gomoku',
    category: 'strategy',
    players: '2 人',
    sideLabels: ['黑棋 (先手)', '白棋 (後手)'],
    tags: ['15路標準盤', '五子連線', '輕快對弈'],
    summary: '經典 15×15 棋盤五子連線對決，支援黑白落子預覽、最後一手標記與勝利五連珠高亮顯示。',
    previewSvg: `<svg viewBox="0 0 120 76" width="110" height="70">
      <rect x="12" y="6" width="96" height="64" rx="5" fill="var(--svg-wood-fill)" stroke="var(--board-grid-line)" stroke-width="1.3"/>
      <path d="M22 22H98 M22 38H98 M22 54H98 M34 12V64 M50 12V64 M66 12V64 M82 12V64" stroke="var(--board-grid-line)" stroke-width="1"/>
      <circle cx="34" cy="54" r="6.5" fill="#18181b"/>
      <circle cx="50" cy="38" r="6.5" fill="#18181b"/>
      <circle cx="66" cy="22" r="6.5" fill="#18181b"/>
      <circle cx="66" cy="54" r="6.5" fill="#ffffff" stroke="#334155"/>
      <circle cx="82" cy="38" r="6.5" fill="#ffffff" stroke="#334155"/>
    </svg>`,
    load: () => import('./gomoku/index.js'),
  },
  {
    id: 'hanafuda',
    name: '花牌 (花札)',
    enName: 'Hanafuda Koi-Koi',
    category: 'hidden',
    players: '2 人 (限雙人)',
    hasTableHud: true,
    hiddenInfoLocalTest: true,
    sideLabels: ['先手', '後手'],
    tags: ['日式花札', '來來規則', '限雙人'],
    summary: '48 張十二月份傳統花牌雙人來來對決！完整五光、豬鹿蝶、赤短青短、花見月見酒役種與 P2P 隱藏手牌。',
    previewSvg: `<svg viewBox="0 0 120 76" width="110" height="70">
      <rect x="8" y="8" width="104" height="60" rx="6" fill="var(--svg-felt-fill)" stroke="var(--border-strong)"/>
      <rect x="20" y="16" width="24" height="44" rx="3" fill="#fffbeb" stroke="#b45309" stroke-width="1.8"/>
      <circle cx="32" cy="30" r="7" fill="#dc2626"/>
      <rect x="48" y="16" width="24" height="44" rx="3" fill="#fffdf8" stroke="#be123c" stroke-width="1.8"/>
      <rect x="55" y="24" width="10" height="26" rx="1.5" fill="#dc2626"/>
      <rect x="76" y="16" width="24" height="44" rx="3" fill="#991b1b" stroke="#18181b" stroke-width="1.8"/>
    </svg>`,
    load: () => import('./hanafuda/index.js'),
  },
  {
    id: 'chinese-checkers',
    name: '中國跳棋',
    enName: 'Chinese Checkers',
    category: 'chinese',
    players: '2 / 3 / 4 / 6 人',
    maxPlayers: 6,
    allowedPlayerCounts: [2, 3, 4, 6],
    sideLabels: ['紅方 (先手)', '藍方', '綠方', '橘方', '紫方', '黃方'],
    settingsSchema: [
      {
        key: 'playerCount',
        label: '參賽人數',
        type: 'segmented',
        options: [
          { value: 2, label: '2 人' },
          { value: 3, label: '3 人' },
          { value: 4, label: '4 人' },
          { value: 6, label: '6 人' },
        ],
      },
    ],
    tags: ['2-6人連線', '六角星盤', '多段連跳'],
    summary: '經典 121 洞六角木質星盤，完整支援 2、3、4、6 人同機或 P2P 多人連線，各色目標區清楚標示。',
    previewSvg: `<svg viewBox="0 0 120 76" width="110" height="70">
      <circle cx="60" cy="38" r="32" fill="var(--svg-wood-fill)" stroke="var(--board-grid-line)" stroke-width="1.5"/>
      <polygon points="60,10 84,52 36,52" fill="rgba(255,255,255,0.22)" stroke="var(--board-grid-line)" stroke-width="1.1"/>
      <polygon points="60,66 36,24 84,24" fill="rgba(255,255,255,0.22)" stroke="var(--board-grid-line)" stroke-width="1.1"/>
      <circle cx="60" cy="18" r="4.5" fill="#2563eb"/>
      <circle cx="55" cy="25" r="4.5" fill="#2563eb"/>
      <circle cx="65" cy="25" r="4.5" fill="#2563eb"/>
      <circle cx="60" cy="58" r="4.5" fill="#dc2626"/>
      <circle cx="55" cy="51" r="4.5" fill="#dc2626"/>
      <circle cx="65" cy="51" r="4.5" fill="#dc2626"/>
    </svg>`,
    load: () => import('./chinese-checkers/index.js'),
  },
  {
    id: 'last-card',
    name: '彩牌快出',
    enName: 'Last Card',
    category: 'hidden',
    players: '2–6 人',
    maxPlayers: 6,
    hasTableHud: true,
    hiddenInfoLocalTest: true,
    allowedPlayerCounts: [2, 3, 4, 5, 6],
    sideLabels: ['先手', '2號位', '3號位', '4號位', '5號位', '6號位'],
    settingsSchema: [
      {
        key: 'playerCount',
        label: '參賽人數',
        type: 'segmented',
        options: [2, 3, 4, 5, 6].map((n) => ({ value: n, label: `${n} 人` })),
      },
      {
        key: 'afterDrawRule',
        label: '抽牌後規則',
        type: 'segmented',
        options: [
          { value: 'play_drawn', label: '抽到可立即出' },
          { value: 'end_turn', label: '抽牌即換下一位' },
        ],
        description: '「抽到可立即出」（官方 UNO 規則）：抽 1 張牌後若該張牌符合牌面，可選擇立刻打出或保留跳過；「抽牌即換下一位」（常見民間玩法）：抽 1 張牌後直接結束本回合。',
      },
      {
        key: 'allowDrawStacking',
        label: '允許 +2 與 +4 互疊罰抽',
        type: 'toggle',
        description: '開啟後，面對 +2 可疊出 +2 或 +4，面對 +4 也可疊出 +2 或 +4，罰抽張數持續累計直到有人無法疊牌而承受。',
      },
      {
        key: 'allowJumpIn',
        label: '完全同牌搶出（比下家快即可搶）',
        type: 'toggle',
        description: '非自己回合時，若持有與棄牌頂張「完全同色且同數字／符號」的彩色牌，搶在下家出牌前點擊即可直接搶出，並由搶出者的下一位繼續！',
      },
      {
        key: 'enableSwapTarget',
        label: '加入「換牌」卡（固定色指定交換）',
        type: 'toggle',
        description: '四種顏色各加入 1 張換牌卡，打出後可指定任一對手交換整副手牌。',
      },
      {
        key: 'enableRotateAll',
        label: '加入「旋轉換牌」卡（萬用選色輪轉）',
        type: 'toggle',
        description: '加入萬用旋轉換牌卡，打出選色後全體玩家依目前方向輪轉手牌。',
      },
    ],
    tags: ['2-6人連線', '喊LAST', '+2/+4互疊', '同牌搶出', '派對牌類'],
    summary: '原創四色快節奏接龍牌局！剩一張記得大喊「LAST!」，支援 +2/+4 互疊罰抽、完全同牌搶出、指定換牌與萬用旋轉換牌。',
    previewSvg: `<svg viewBox="0 0 120 76" width="110" height="70">
      <rect x="8" y="8" width="104" height="60" rx="6" fill="var(--svg-felt-fill)" stroke="var(--border-strong)"/>
      <g transform="rotate(-8 33 38)">
        <rect x="20" y="16" width="26" height="44" rx="5" fill="#dc2626" stroke="#f8fafc" stroke-width="1.6"/>
        <polygon points="33,24 42,38 33,52 24,38" fill="rgba(255,255,255,0.22)"/>
        <text x="33" y="43" text-anchor="middle" font-size="13" font-weight="900" fill="#fff">7</text>
      </g>
      <rect x="47" y="15" width="26" height="44" rx="5" fill="#2563eb" stroke="#f8fafc" stroke-width="1.6"/>
      <polygon points="60,23 69,37 60,51 51,37" fill="rgba(255,255,255,0.22)"/>
      <text x="60" y="42" text-anchor="middle" font-size="13" font-weight="900" fill="#fff">+2</text>
      <g transform="rotate(8 87 38)">
        <rect x="74" y="16" width="26" height="44" rx="5" fill="#0f172a" stroke="#f8fafc" stroke-width="1.6"/>
        <polygon points="87,25 95,38 87,51 79,38" fill="rgba(250,204,21,0.24)" stroke="#facc15" stroke-width="1.2"/>
        <text x="87" y="41" text-anchor="middle" font-size="9" font-weight="900" fill="#fef08a">LAST</text>
      </g>
    </svg>`,
    load: () => import('./last-card/index.js'),
  },
  {
    id: 'pepper-row',
    name: '辣椒警報',
    enName: 'Pepper Panic',
    category: 'hidden',
    players: '2–6 人',
    maxPlayers: 6,
    hasTableHud: true,
    hiddenInfoLocalTest: true,
    allowedPlayerCounts: [2, 3, 4, 5, 6],
    sideLabels: ['1號位', '2號位', '3號位', '4號位', '5號位', '6號位'],
    settingsSchema: [
      {
        key: 'playerCount',
        label: '參賽人數',
        type: 'segmented',
        options: [2, 3, 4, 5, 6].map((n) => ({ value: n, label: `${n} 人` })),
      },
      {
        key: 'mode',
        label: '賽制模式',
        type: 'segmented',
        options: [
          { value: 'classic100', label: '100 HP 標準賽' },
          { value: 'single', label: '10回合速戰' },
        ],
        description: '每位玩家開局擁有 100 HP 耐辣血條，吃下辣椒即扣血！標準賽打到有人血條歸零（≤ 0 HP）為止，剩餘血量最多者勝出。',
      },
    ],
    tags: ['2-6人同步出牌', '吃辣扣血條', '避開第6張', '心機派對'],
    summary: '原創辣椒主題 1–104 數字列心機對決！每人 100 HP 耐辣血條，全員同步暗選亮牌，小心避開第 6 張爆辣扣血，剩最多 HP 者勝出！',
    previewSvg: `<svg viewBox="0 0 120 76" width="110" height="70">
      <rect x="8" y="8" width="104" height="60" rx="6" fill="var(--svg-felt-fill)" stroke="var(--border-strong)"/>
      <rect x="18" y="16" width="24" height="44" rx="4" fill="#fffbeb" stroke="#ea580c" stroke-width="1.8"/>
      <text x="30" y="38" text-anchor="middle" font-size="12" font-weight="800" fill="#9a3412">25</text>
      <text x="30" y="52" text-anchor="middle" font-size="9" fill="#ea580c">🌶🌶</text>
      <rect x="48" y="16" width="24" height="44" rx="4" fill="#fef3c7" stroke="#ca8a04" stroke-width="2"/>
      <text x="60" y="38" text-anchor="middle" font-size="12" font-weight="900" fill="#854d0e">55</text>
      <text x="60" y="52" text-anchor="middle" font-size="8.5" fill="#b45309">7🌶</text>
      <rect x="78" y="16" width="24" height="44" rx="4" fill="#fef2f2" stroke="#dc2626" stroke-width="1.8"/>
      <text x="90" y="38" text-anchor="middle" font-size="12" font-weight="800" fill="#991b1b">88</text>
      <text x="90" y="52" text-anchor="middle" font-size="8.5" fill="#dc2626">5🌶</text>
    </svg>`,
    load: () => import('./pepper-row/index.js'),
  },
  {
    id: 'yacht-dice',
    name: '快艇骰子',
    enName: 'Yacht Dice',
    category: 'strategy',
    players: '1–4 人',
    maxPlayers: 4,
    hasTableHud: true,
    allowedPlayerCounts: [1, 2, 3, 4],
    sideLabels: ['先手', '2號位', '3號位', '4號位'],
    settingsSchema: [
      {
        key: 'playerCount',
        label: '參賽人數',
        type: 'segmented',
        options: [
          { value: 1, label: '1人單機' },
          { value: 2, label: '2 人' },
          { value: 3, label: '3 人' },
          { value: 4, label: '4 人' },
        ],
      },
    ],
    tags: ['1-4人連線', '五顆骰子', '上區獎勵', '策略運氣'],
    summary: '經典五骰十二格計分對決！每回合最多擲骰 3 次並自由保留骰子，拚葫蘆、大小順、+35 上區獎勵與 50 分快艇大滿貫。',
    previewSvg: `<svg viewBox="0 0 120 76" width="110" height="70">
      <rect x="8" y="8" width="104" height="60" rx="6" fill="var(--svg-wood-fill)" stroke="var(--board-grid-line)" stroke-width="1.4"/>
      <rect x="20" y="21" width="32" height="32" rx="6" fill="#ffffff" stroke="#334155" stroke-width="1.6"/>
      <circle cx="36" cy="37" r="4.2" fill="#dc2626"/>
      <rect x="66" y="21" width="32" height="32" rx="6" fill="#ffffff" stroke="#334155" stroke-width="1.6"/>
      <circle cx="75" cy="30" r="2.8" fill="#18181b"/>
      <circle cx="89" cy="30" r="2.8" fill="#18181b"/>
      <circle cx="82" cy="37" r="2.8" fill="#18181b"/>
      <circle cx="75" cy="44" r="2.8" fill="#18181b"/>
      <circle cx="89" cy="44" r="2.8" fill="#18181b"/>
    </svg>`,
    load: () => import('./yacht-dice/index.js'),
  },
  {
    id: 'liars-dice',
    name: '吹牛骰',
    enName: "Liar's Dice",
    category: 'hidden',
    players: '2–6 人',
    maxPlayers: 6,
    hasTableHud: true,
    hiddenInfoLocalTest: true,
    allowedPlayerCounts: [2, 3, 4, 5, 6],
    sideLabels: ['1號位', '2號位', '3號位', '4號位', '5號位', '6號位'],
    settingsSchema: [
      {
        key: 'playerCount',
        label: '參賽人數',
        type: 'segmented',
        options: [2, 3, 4, 5, 6].map((n) => ({ value: n, label: `${n} 人` })),
      },
      {
        key: 'startingDice',
        label: '初始骰數',
        type: 'segmented',
        options: [
          { value: 5, label: '5 顆標準' },
          { value: 3, label: '3 顆快賽' },
        ],
        description: '每位玩家開局擁有的骰子數，每次抓錯或吹牛被抓會失去 1 顆骰子，留到最後者勝出。',
      },
      {
        key: 'wildOnes',
        label: '1 點百搭（喊 1 破齋）',
        type: 'toggle',
        description: '開啟後，1 點可當作任意點數計入開骰總數；若本回合有人直接喊「1 點」即破齋，該回合 1 點不再百搭。',
      },
      {
        key: 'allowSpotOn',
        label: '允許喊「剛好！」(Spot On)',
        type: 'toggle',
        description: '開啟後，除加注與抓吹牛外，還可猜「全場正好等於上家喊的數量」：命中則原叫價者扣 1 骰且你回 1 骰，猜錯則自己扣 1 骰。',
      },
    ],
    tags: ['2-6人心機', '骰子吹牛', '1點百搭', '開盅抓包'],
    summary: '經典酒館心機大話骰！搖盅蓋牌輪流加注喊點，隨時開盅抓吹牛或精準喊「剛好」，完整呈現百搭清點算式與搖盅開蓋動畫。',
    previewSvg: `<svg viewBox="0 0 120 76" width="110" height="70">
      <rect x="8" y="8" width="104" height="60" rx="6" fill="var(--svg-felt-fill)" stroke="var(--border-strong)"/>
      <path d="M22 24 L48 24 L53 56 L17 56 Z" fill="#7c2d12" stroke="#f59e0b" stroke-width="1.6"/>
      <ellipse cx="35" cy="24" rx="13" ry="4" fill="#9a3412" stroke="#f59e0b" stroke-width="1.3"/>
      <rect x="64" y="18" width="22" height="22" rx="4.5" fill="#ffffff" stroke="#334155" stroke-width="1.4"/>
      <circle cx="75" cy="29" r="3.4" fill="#dc2626"/>
      <rect x="82" y="38" width="22" height="22" rx="4.5" fill="#ffffff" stroke="#f59e0b" stroke-width="1.6"/>
      <circle cx="88" cy="44" r="2.2" fill="#18181b"/>
      <circle cx="98" cy="44" r="2.2" fill="#18181b"/>
      <circle cx="93" cy="49" r="2.2" fill="#18181b"/>
      <circle cx="88" cy="54" r="2.2" fill="#18181b"/>
      <circle cx="98" cy="54" r="2.2" fill="#18181b"/>
    </svg>`,
    load: () => import('./liars-dice/index.js'),
  },
  {
    id: 'roulette',
    name: '幸運輪盤',
    enName: 'Roulette',
    category: 'strategy',
    players: '1–4 人',
    maxPlayers: 4,
    hasTableHud: true,
    allowedPlayerCounts: [1, 2, 3, 4],
    sideLabels: ['1號位', '2號位', '3號位', '4號位'],
    settingsSchema: [
      {
        key: 'playerCount',
        label: '參賽人數',
        type: 'segmented',
        options: [
          { value: 1, label: '1人單機' },
          { value: 2, label: '2 人' },
          { value: 3, label: '3 人' },
          { value: 4, label: '4 人' },
        ],
      },
      {
        key: 'totalRounds',
        label: '賽制模式',
        type: 'segmented',
        options: [
          { value: 0, label: '無限破產戰' },
          { value: 5, label: '5 局快賽' },
          { value: 10, label: '10 局標準' },
        ],
        description: '「無限破產戰」不限局數，單人可暢玩至籌碼歸零為止，多人則血戰至僅剩最後 1 位存活者奪冠！',
      },
    ],
    tags: ['單零輪盤', '1-4人可單機', '無限破產戰', '紅黑綠0'],
    summary: '經典歐式單零輪盤（18 紅、18 黑、僅 1 格綠 0）！支援 1 人單機暢玩與 2–4 人籌碼對戰，內建無限破產戰、流暢轉盤落袋動畫與逐筆賠率拆解。',
    previewSvg: `<svg viewBox="0 0 120 76" width="110" height="70">
      <rect x="8" y="8" width="104" height="60" rx="6" fill="var(--svg-felt-fill)" stroke="var(--border-strong)"/>
      <circle cx="60" cy="38" r="25" fill="#3b1d0c" stroke="#f59e0b" stroke-width="2"/>
      <circle cx="60" cy="38" r="20" fill="#18181b" stroke="#facc15" stroke-width="1"/>
      <path d="M60 18 A20 20 0 0 1 67 19.3 L63.5 28.5 A10 10 0 0 0 60 28 Z" fill="#16a34a"/>
      <path d="M67 19.3 A20 20 0 0 1 78 29 L69 33.5 A10 10 0 0 0 63.5 28.5 Z" fill="#dc2626"/>
      <path d="M78 29 A20 20 0 0 1 78 47 L69 42.5 A10 10 0 0 0 69 33.5 Z" fill="#18181b"/>
      <path d="M78 47 A20 20 0 0 1 60 58 L60 48 A10 10 0 0 0 69 42.5 Z" fill="#dc2626"/>
      <path d="M60 58 A20 20 0 0 1 42 47 L51 42.5 A10 10 0 0 0 60 48 Z" fill="#18181b"/>
      <path d="M42 47 A20 20 0 0 1 42 29 L51 33.5 A10 10 0 0 0 51 42.5 Z" fill="#dc2626"/>
      <path d="M42 29 A20 20 0 0 1 60 18 L60 28 A10 10 0 0 0 51 33.5 Z" fill="#18181b"/>
      <circle cx="60" cy="38" r="9" fill="#1e293b" stroke="#facc15" stroke-width="1.5"/>
      <text x="60" y="41.5" text-anchor="middle" font-size="9" font-weight="900" fill="#4ade80">0</text>
      <circle cx="64" cy="22" r="2.6" fill="#ffffff"/>
    </svg>`,
    load: () => import('./roulette/index.js'),
  },
  {
    id: 'reversi',
    name: '黑白棋',
    enName: 'Reversi',
    category: 'strategy',
    players: '2 人',
    sideLabels: ['黑棋 (先手)', '白棋 (後手)'],
    tags: ['8×8翻棋', '夾擊逆轉', '經典策略'],
    summary: '經典 8×8 翻面黑白棋！夾擊對手棋子整排翻轉成己色，支援合法落子提示、即時翻面動畫與無步自動讓先。',
    previewSvg: `<svg viewBox="0 0 120 76" width="110" height="70">
      <rect x="14" y="6" width="92" height="64" rx="5" fill="#1e5631" stroke="var(--board-grid-line)" stroke-width="1.5"/>
      <path d="M14 27H106 M14 49H106 M37 6V70 M60 6V70 M83 6V70" stroke="rgba(255,255,255,0.22)" stroke-width="1"/>
      <circle cx="48.5" cy="27" r="8.5" fill="#ffffff" stroke="#cbd5e1" stroke-width="1"/>
      <circle cx="71.5" cy="27" r="8.5" fill="#18181b" stroke="#52525b" stroke-width="1"/>
      <circle cx="48.5" cy="49" r="8.5" fill="#18181b" stroke="#52525b" stroke-width="1"/>
      <circle cx="71.5" cy="49" r="8.5" fill="#ffffff" stroke="#cbd5e1" stroke-width="1"/>
      <circle cx="25.5" cy="27" r="3" fill="rgba(74,222,128,0.85)"/>
      <circle cx="94.5" cy="49" r="3" fill="rgba(74,222,128,0.85)"/>
    </svg>`,
    load: () => import('./reversi/index.js'),
  },
  {
    id: 'battleship',
    name: '海軍棋 (海戰棋)',
    enName: 'Naval Battle',
    category: 'hidden',
    players: '2 人',
    hiddenInfoLocalTest: true,
    sideLabels: ['藍海艦隊 (先手)', '紅洋艦隊 (後手)'],
    settingsSchema: [
      {
        key: 'extraTurnOnHit',
        label: '命中目標可連續開火',
        type: 'toggle',
        description: '開啟後，只要砲擊命中敵艦即可繼續開火，直到落空才換對方行動。',
      },
    ],
    tags: ['10×10海戰', '佈艦轟炸', '戰爭迷霧'],
    summary: '經典 10×10 座標猜船海戰棋！秘密部署航母、戰艦、巡洋艦、潛艇與驅逐艦五艘軍艦，輪流鎖定座標開火擊沉敵方全艦。',
    previewSvg: `<svg viewBox="0 0 120 76" width="110" height="70">
      <rect x="10" y="6" width="100" height="64" rx="6" fill="#0f2942" stroke="#38bdf8" stroke-width="1.4"/>
      <path d="M10 22H110 M10 38H110 M10 54H110 M30 6V70 M50 6V70 M70 6V70 M90 6V70" stroke="rgba(56,189,248,0.2)" stroke-width="1"/>
      <rect x="22" y="25" width="54" height="10" rx="5" fill="#94a3b8" stroke="#e2e8f0" stroke-width="1.2"/>
      <circle cx="60" cy="30" r="5" fill="#ef4444" stroke="#fef08a" stroke-width="1.4"/>
      <circle cx="98" cy="46" r="4" fill="#e2e8f0" opacity="0.8"/>
      <circle cx="40" cy="58" r="7" fill="none" stroke="#38bdf8" stroke-width="1.4" stroke-dasharray="2 2"/>
    </svg>`,
    load: () => import('./battleship/index.js'),
  },
  {
    id: 'big-two',
    name: '大老二',
    enName: 'Big Two',
    category: 'poker',
    players: '2–4 人',
    maxPlayers: 4,
    hasTableHud: true,
    hiddenInfoLocalTest: true,
    allowedPlayerCounts: [2, 3, 4],
    sideLabels: ['1號位', '2號位', '3號位', '4號位'],
    settingsSchema: [
      {
        key: 'playerCount',
        label: '參賽人數',
        type: 'segmented',
        options: [2, 3, 4].map((n) => ({ value: n, label: `${n} 人` })),
      },
    ],
    tags: ['撲克牌', '2-4人連線', '鐵支同花順', '台式規則'],
    summary: '經典台式大老二！支援單張、對子、順子、葫蘆、鐵支與同花順怪物壓制，梅花 3 先出、先脫手者獲勝。',
    previewSvg: `<svg viewBox="0 0 120 76" width="110" height="70">
      <rect x="8" y="8" width="104" height="60" rx="6" fill="var(--svg-felt-fill)" stroke="var(--border-strong)"/>
      <g transform="rotate(-9 40 38)">
        <rect x="24" y="15" width="28" height="44" rx="4" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.4"/>
        <text x="31" y="28" font-size="10" font-weight="900" fill="#111827">2</text>
        <text x="38" y="45" text-anchor="middle" font-size="16" fill="#111827">♠</text>
      </g>
      <g transform="rotate(8 78 38)">
        <rect x="64" y="15" width="28" height="44" rx="4" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.4"/>
        <text x="71" y="28" font-size="10" font-weight="900" fill="#dc2626">2</text>
        <text x="78" y="45" text-anchor="middle" font-size="16" fill="#dc2626">♥</text>
      </g>
    </svg>`,
    load: () => import('./big-two/index.js'),
  },
  {
    id: 'blackjack',
    name: '21點',
    enName: 'Blackjack',
    category: 'poker',
    players: '1–4 人',
    maxPlayers: 4,
    hasTableHud: true,
    allowedPlayerCounts: [1, 2, 3, 4],
    sideLabels: ['1號位', '2號位', '3號位', '4號位'],
    settingsSchema: [
      {
        key: 'playerCount',
        label: '參賽人數',
        type: 'segmented',
        options: [
          { value: 1, label: '1人單機' },
          { value: 2, label: '2 人' },
          { value: 3, label: '3 人' },
          { value: 4, label: '4 人' },
        ],
      },
      {
        key: 'totalRounds',
        label: '賽制模式',
        type: 'segmented',
        options: [
          { value: 0, label: '無限破產戰' },
          { value: 5, label: '5 局快賽' },
          { value: 10, label: '10 局標準' },
        ],
        description: '「無限破產戰」不限局數，單人可一路暢玩至籌碼歸零破產為止，多人則血戰至最後 1 位存活者奪冠！',
      },
      {
        key: 'enableFiveCardCharlie',
        label: '過五關（5 張未爆自動勝）',
        type: 'toggle',
        description: '開啟後，補滿 5 張手牌且點數 ≤ 21 即達成過五關，直接勝過莊家！',
      },
    ],
    tags: ['撲克牌', '1-4人可單機', '無限破產戰', '過五關'],
    summary: '經典賭桌 21 點！支援 1 人單機暢玩與 2–4 人同桌下注對抗莊家，完整實作無限破產戰、要牌、停牌、加倍下注、Natural 3:2 賠率與過五關。',
    previewSvg: `<svg viewBox="0 0 120 76" width="110" height="70">
      <rect x="8" y="8" width="104" height="60" rx="6" fill="var(--svg-felt-fill)" stroke="var(--border-strong)"/>
      <g transform="rotate(-7 43 38)">
        <rect x="27" y="15" width="28" height="44" rx="4" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.4"/>
        <text x="34" y="28" font-size="10" font-weight="900" fill="#111827">A</text>
        <text x="41" y="45" text-anchor="middle" font-size="16" fill="#111827">♠</text>
      </g>
      <g transform="rotate(7 74 38)">
        <rect x="59" y="15" width="28" height="44" rx="4" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.4"/>
        <text x="66" y="28" font-size="10" font-weight="900" fill="#dc2626">K</text>
        <text x="73" y="45" text-anchor="middle" font-size="16" fill="#dc2626">♥</text>
      </g>
      <rect x="78" y="47" width="28" height="16" rx="8" fill="#eab308"/>
      <text x="92" y="59" text-anchor="middle" font-size="10" font-weight="900" fill="#111827">21</text>
    </svg>`,
    load: () => import('./blackjack/index.js'),
  },
  {
    id: 'jian-hong-dian',
    name: '撿紅點',
    enName: 'Jian Hong Dian',
    category: 'poker',
    players: '2–4 人',
    maxPlayers: 4,
    hasTableHud: true,
    hiddenInfoLocalTest: true,
    allowedPlayerCounts: [2, 3, 4],
    sideLabels: ['先手', '2號位', '3號位', '4號位'],
    settingsSchema: [
      {
        key: 'playerCount',
        label: '參賽人數',
        type: 'segmented',
        options: [2, 3, 4].map((n) => ({ value: n, label: `${n} 人` })),
      },
    ],
    tags: ['撲克牌', '湊十配對', '210總紅點', '台式經典'],
    summary: '台灣經典湊十撿紅點！手牌出牌＋翻牌堆雙重配對，A~9 湊十、10/J/Q/K 同點配對，專搶紅心與方塊拿高分。',
    previewSvg: `<svg viewBox="0 0 120 76" width="110" height="70">
      <rect x="8" y="8" width="104" height="60" rx="6" fill="var(--svg-felt-fill)" stroke="var(--border-strong)"/>
      <rect x="20" y="16" width="26" height="42" rx="4" fill="#ffffff" stroke="#dc2626" stroke-width="1.5"/>
      <text x="33" y="34" text-anchor="middle" font-size="11" font-weight="900" fill="#dc2626">A♥</text>
      <text x="33" y="50" text-anchor="middle" font-size="8.5" font-weight="800" fill="#dc2626">+20</text>
      <text x="58" y="42" text-anchor="middle" font-size="14" font-weight="900" fill="#facc15">+</text>
      <rect x="70" y="16" width="26" height="42" rx="4" fill="#ffffff" stroke="#dc2626" stroke-width="1.5"/>
      <text x="83" y="34" text-anchor="middle" font-size="11" font-weight="900" fill="#dc2626">9♦</text>
      <text x="83" y="50" text-anchor="middle" font-size="8.5" font-weight="800" fill="#dc2626">+10</text>
    </svg>`,
    load: () => import('./jian-hong-dian/index.js'),
  },
  {
    id: 'old-maid',
    name: '抽鬼牌',
    enName: 'Old Maid',
    category: 'poker',
    players: '2–4 人',
    maxPlayers: 4,
    hasTableHud: true,
    hiddenInfoLocalTest: true,
    allowedPlayerCounts: [2, 3, 4],
    sideLabels: ['先手', '2號位', '3號位', '4號位'],
    settingsSchema: [
      {
        key: 'playerCount',
        label: '參賽人數',
        type: 'segmented',
        options: [2, 3, 4].map((n) => ({ value: n, label: `${n} 人` })),
      },
    ],
    tags: ['撲克牌', '派對心機', '抽牌配對', '可洗亂手牌'],
    summary: '53 張含鬼牌經典派對遊戲！開局自動成對丟棄，輪流從對手扇形暗牌抽一張湊對，還能隨時洗亂自己手牌混淆視聽！',
    previewSvg: `<svg viewBox="0 0 120 76" width="110" height="70">
      <rect x="8" y="8" width="104" height="60" rx="6" fill="var(--svg-felt-fill)" stroke="var(--border-strong)"/>
      <g transform="rotate(-12 36 40)">
        <rect x="24" y="17" width="24" height="40" rx="4" fill="#1d4ed8" stroke="#e2e8f0" stroke-width="1.4"/>
      </g>
      <rect x="46" y="14" width="28" height="46" rx="4" fill="#faf5ff" stroke="#a855f7" stroke-width="1.8"/>
      <text x="60" y="37" text-anchor="middle" font-size="17">🃏</text>
      <text x="60" y="52" text-anchor="middle" font-size="7.5" font-weight="900" fill="#7c3aed">JOKER</text>
      <g transform="rotate(12 84 40)">
        <rect x="72" y="17" width="24" height="40" rx="4" fill="#1d4ed8" stroke="#e2e8f0" stroke-width="1.4"/>
      </g>
    </svg>`,
    load: () => import('./old-maid/index.js'),
  },
  {
    id: 'sevens',
    name: '排七',
    enName: 'Sevens',
    category: 'poker',
    players: '2–4 人',
    maxPlayers: 4,
    hasTableHud: true,
    hiddenInfoLocalTest: true,
    allowedPlayerCounts: [2, 3, 4],
    sideLabels: ['1號位', '2號位', '3號位', '4號位'],
    settingsSchema: [
      {
        key: 'playerCount',
        label: '參賽人數',
        type: 'segmented',
        options: [2, 3, 4].map((n) => ({ value: n, label: `${n} 人` })),
      },
    ],
    tags: ['撲克牌', '黑桃7先出', '蓋牌心機', '2-4人連線'],
    summary: '經典撲克接龍排七！黑桃 7 率先開局，依花色往上下接牌至 A 與 K；無牌可出時必須暗蓋手牌扣點，總扣點最少者勝出。',
    previewSvg: `<svg viewBox="0 0 120 76" width="110" height="70">
      <rect x="8" y="8" width="104" height="60" rx="6" fill="var(--svg-felt-fill)" stroke="var(--border-strong)"/>
      <rect x="18" y="20" width="22" height="36" rx="3.5" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.2"/>
      <text x="29" y="42" text-anchor="middle" font-size="11" font-weight="900" fill="#111827">6♠</text>
      <rect x="47" y="16" width="26" height="44" rx="4" fill="#ffffff" stroke="#facc15" stroke-width="2"/>
      <text x="60" y="42" text-anchor="middle" font-size="13" font-weight="900" fill="#111827">7♠</text>
      <rect x="80" y="20" width="22" height="36" rx="3.5" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.2"/>
      <text x="91" y="42" text-anchor="middle" font-size="11" font-weight="900" fill="#111827">8♠</text>
    </svg>`,
    load: () => import('./sevens/index.js'),
  },
  {
    id: 'heart-attack',
    name: '心臟病',
    enName: 'Heart Attack',
    category: 'poker',
    players: '2–6 人',
    maxPlayers: 6,
    hasTableHud: true,
    allowedPlayerCounts: [2, 3, 4, 5, 6],
    sideLabels: ['1號位', '2號位', '3號位', '4號位', '5號位', '6號位'],
    settingsSchema: [
      {
        key: 'playerCount',
        label: '參賽人數',
        type: 'segmented',
        options: [2, 3, 4, 5, 6].map((n) => ({ value: n, label: `${n} 人` })),
      },
      {
        key: 'enableDoubleMatch',
        label: '連張同點可拍（Double）',
        type: 'toggle',
        description: '開啟後，連續翻出兩張相同點數的牌（例如 7♥ 接 7♠）也會立刻觸發拍牌！',
      },
      {
        key: 'enableSandwich',
        label: '夾心三明治可拍（Sandwich）',
        type: 'toggle',
        description: '開啟後，最新翻出的牌與倒數第 3 張點數相同（如 5→9→5）也會觸發拍牌！',
      },
      {
        key: 'showMatchHint',
        label: '新手命中高亮提示',
        type: 'toggle',
        description: '開啟後，命中喊牌或特殊規則時中央牌堆會閃爍提醒；關閉則為考驗眼力的原味經典模式。',
      },
    ],
    tags: ['撲克牌', '反應競速', '拍牌對決', '2-6人派對'],
    summary: '台灣經典反應系撲克派對！輪流從 A 喊到 K 翻牌，點數命中立刻搶拍中央牌堆，最慢或誤拍者罰收整疊牌，率先清空手牌奪冠！',
    previewSvg: `<svg viewBox="0 0 120 76" width="110" height="70">
      <rect x="8" y="8" width="104" height="60" rx="6" fill="var(--svg-felt-fill)" stroke="var(--border-strong)"/>
      <circle cx="33" cy="38" r="16" fill="rgba(220,38,38,0.22)" stroke="#f87171" stroke-width="1.6"/>
      <text x="33" y="34" text-anchor="middle" font-size="7.5" font-weight="800" fill="#fecaca">喊牌</text>
      <text x="33" y="47" text-anchor="middle" font-size="14" font-weight="900" fill="#ffffff">7</text>
      <g transform="rotate(-7 74 39)">
        <rect x="59" y="16" width="28" height="44" rx="4" fill="#e2e8f0" stroke="#94a3b8" stroke-width="1.2"/>
      </g>
      <g transform="rotate(4 79 38)">
        <rect x="65" y="15" width="28" height="44" rx="4" fill="#ffffff" stroke="#facc15" stroke-width="2"/>
        <text x="72" y="28" font-size="10" font-weight="900" fill="#dc2626">7</text>
        <text x="79" y="45" text-anchor="middle" font-size="16" fill="#dc2626">♥</text>
      </g>
      <circle cx="95" cy="21" r="9" fill="#ef4444" stroke="#fef08a" stroke-width="1.4"/>
      <text x="95" y="24.5" text-anchor="middle" font-size="9" font-weight="900" fill="#ffffff">✋</text>
    </svg>`,
    load: () => import('./heart-attack/index.js'),
  },
  {
    id: 'taiwan-monopoly',
    name: '台灣千萬富翁',
    enName: 'Taiwan Tycoon',
    category: 'strategy',
    players: '2–4 人',
    maxPlayers: 4,
    hasTableHud: true,
    allowedPlayerCounts: [2, 3, 4],
    sideLabels: ['1號位 (紅)', '2號位 (藍)', '3號位 (橘)', '4號位 (紫)'],
    settingsSchema: [
      {
        key: 'playerCount',
        label: '參賽人數',
        type: 'segmented',
        options: [
          { value: 2, label: '2 人' },
          { value: 3, label: '3 人' },
          { value: 4, label: '4 人' },
        ],
      },
      {
        key: 'maxRounds',
        label: '賽制模式',
        type: 'segmented',
        options: [
          { value: 0, label: '無限破產戰' },
          { value: 15, label: '15 回合速戰' },
          { value: 25, label: '25 回合標準' },
        ],
        description: '「無限破產戰」不限回合，血戰到僅剩最後 1 位存活者勝出；回合制結束時比拚總淨資產（現金＋房產即時市值＋台股部位－房貸負債），期間破產一樣提前淘汰！',
      },
      {
        key: 'initialCash',
        label: '初始金額',
        type: 'segmented',
        options: [
          { value: 3000, label: '3,000萬' },
          { value: 6000, label: '6,000萬' },
          { value: 10000, label: '1億' },
          { value: 15000, label: '1.5億' },
          { value: 20000, label: '2億' },
        ],
        description: '每位玩家開局持有的起始現金（預設 6,000 萬），可自由調整以同時佈局買房與台股部位。',
      },
      {
        key: 'startPassBonus',
        label: '繞圈起點獎金',
        type: 'segmented',
        options: [
          { value: 300, label: '300萬' },
          { value: 500, label: '500萬' },
          { value: 700, label: '700萬' },
          { value: 1000, label: '1,000萬' },
          { value: 2000, label: '2,000萬' },
          { value: 3000, label: '3,000萬' },
        ],
        description: '每次經過或抵達「台北車站」起點（繞完一整圈）時發放的政府普發獎金（預設 300 萬）。',
      },
      {
        key: 'roundIncome',
        label: '每輪存活零用金',
        type: 'segmented',
        options: [
          { value: 0, label: '關閉' },
          { value: 10, label: '10萬' },
          { value: 20, label: '20萬' },
          { value: 50, label: '50萬' },
          { value: 100, label: '100萬' },
          { value: 200, label: '200萬' },
        ],
        description: '每完成一輪（每位玩家各擲骰一次）進入下一回合時，發給每位存活玩家的固定零用金（預設 20 萬，可調整或關閉）。',
      },
      {
        key: 'allowMultiUpgrade',
        label: '同回合連續蓋房（無上限連升）',
        type: 'toggle',
        description: '預設關閉（標準地產棋規則）：每次踩到空地或己方地塊限買／升級 1 次，須下次再踩到才能繼續加蓋；開啟後只要現金足夠，當回合可一次連升至 Lv.4。',
      },
    ],
    tags: ['千萬富翁', '台股正2反2', '實價登錄', '宮廟求籤', '2-4人P2P'],
    summary: '32 格全車站環島千萬富翁！結合區域實價登錄房產升級、房貸槓桿、台股 0050／正2／反1／反2 K線看盤與損益追蹤、28 站專屬在地事件與八大宮廟求籤。',
    previewSvg: `<svg viewBox="0 0 120 76" width="110" height="70">
      <defs>
        <linearGradient id="tm-prev-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#0d2238"/>
          <stop offset="100%" stop-color="#143552"/>
        </linearGradient>
        <linearGradient id="tm-prev-land" x1="0" y1="0" x2="0.6" y2="1">
          <stop offset="0%" stop-color="#4ade80"/>
          <stop offset="100%" stop-color="#059669"/>
        </linearGradient>
        <linearGradient id="tm-prev-gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#fde68a"/>
          <stop offset="100%" stop-color="#d97706"/>
        </linearGradient>
      </defs>
      <rect x="6" y="6" width="108" height="64" rx="8" fill="url(#tm-prev-bg)" stroke="#f59e0b" stroke-opacity="0.7" stroke-width="1.5"/>
      <rect x="9.5" y="9.5" width="101" height="57" rx="5.5" fill="none" stroke="rgba(255,255,255,0.12)" stroke-width="0.8"/>
      <!-- Accurate Taiwan Island silhouette with subtle HSR arc & player pawns -->
      <g transform="translate(17, 9.5) scale(0.168)">
        <path d="M 105.9,275.0 L 95.7,298.6 L 90.5,342.7 L 82.2,339.7 L 67.5,300.7 L 43.8,282.3 L 36.7,265.8 L 22.6,223.8 L 28.4,199.5 L 27.7,174.8 L 72.0,94.7 L 108.5,40.8 L 137.3,28.6 L 145.0,19.9 L 157.8,17.2 L 185.4,38.6 L 187.3,46.7 L 177.7,61.1 L 178.4,89.2 L 159.8,136.1 L 140.5,221.4 L 119.4,259.9 L 105.9,275.0 Z" fill="url(#tm-prev-land)" stroke="#d1fae5" stroke-width="6" stroke-linejoin="round"/>
        <path d="M 153,40 L 105,69 L 71,125 L 46,213 L 43,269" fill="none" stroke="#fde047" stroke-width="6.5" stroke-dasharray="12 8" stroke-linecap="round"/>
      </g>
      <circle cx="42" cy="17.5" r="3.4" fill="#ff453a" stroke="#ffffff" stroke-width="1.1"/>
      <circle cx="25.5" cy="52" r="3.2" fill="#38bdf8" stroke="#ffffff" stroke-width="1.1"/>
      <!-- Mini Taiwan K-line Candlestick Panel (Red=Up, Green=Down) -->
      <rect x="57" y="13" width="49" height="27" rx="4.5" fill="rgba(7,15,28,0.72)" stroke="rgba(148,163,184,0.32)" stroke-width="0.9"/>
      <line x1="60" y1="22" x2="103" y2="22" stroke="rgba(148,163,184,0.16)" stroke-width="0.6" stroke-dasharray="2 2"/>
      <line x1="60" y1="31" x2="103" y2="31" stroke="rgba(148,163,184,0.16)" stroke-width="0.6" stroke-dasharray="2 2"/>
      <!-- Candles -->
      <line x1="64" y1="26" x2="64" y2="36" stroke="#30d158" stroke-width="1.1"/>
      <rect x="61.8" y="28.5" width="4.4" height="5.5" rx="0.8" fill="#30d158"/>
      <line x1="73" y1="22" x2="73" y2="34" stroke="#ff453a" stroke-width="1.1"/>
      <rect x="70.8" y="24.5" width="4.4" height="7" rx="0.8" fill="#ff453a"/>
      <line x1="82" y1="23" x2="82" y2="33" stroke="#30d158" stroke-width="1.1"/>
      <rect x="79.8" y="25.5" width="4.4" height="5" rx="0.8" fill="#30d158"/>
      <line x1="91" y1="18" x2="91" y2="30" stroke="#ff453a" stroke-width="1.1"/>
      <rect x="88.8" y="20.5" width="4.4" height="7" rx="0.8" fill="#ff453a"/>
      <line x1="100" y1="15" x2="100" y2="27" stroke="#ff453a" stroke-width="1.1"/>
      <rect x="97.8" y="16.8" width="4.4" height="8" rx="0.8" fill="#ff453a"/>
      <!-- Monopoly Buildings + 3D Die -->
      <g transform="translate(57, 45)">
        <rect x="1" y="7" width="11" height="12" rx="1.5" fill="url(#tm-prev-gold)" stroke="#fef3c7" stroke-width="0.8"/>
        <polygon points="0,8 6.5,2 13,8" fill="#f59e0b" stroke="#fef3c7" stroke-width="0.7" stroke-linejoin="round"/>
        <rect x="4.5" y="12.5" width="4" height="6.5" rx="0.8" fill="#78350f"/>
        <rect x="15" y="3" width="11" height="16" rx="1.5" fill="#38bdf8" stroke="#e0f2fe" stroke-width="0.8"/>
        <rect x="17.5" y="6" width="2.2" height="2.2" fill="#fef08a"/>
        <rect x="21.5" y="6" width="2.2" height="2.2" fill="#fef08a"/>
        <rect x="17.5" y="10.2" width="2.2" height="2.2" fill="#fef08a"/>
        <rect x="21.5" y="10.2" width="2.2" height="2.2" fill="#fef08a"/>
      </g>
      <g transform="translate(95.5, 54.5) rotate(-8)">
        <rect x="-9" y="-9" width="18" height="18" rx="4.2" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.2"/>
        <circle cx="-4.2" cy="-4.2" r="1.7" fill="#0f172a"/>
        <circle cx="4.2" cy="-4.2" r="1.7" fill="#0f172a"/>
        <circle cx="0" cy="0" r="1.9" fill="#ef4444"/>
        <circle cx="-4.2" cy="4.2" r="1.7" fill="#0f172a"/>
        <circle cx="4.2" cy="4.2" r="1.7" fill="#0f172a"/>
      </g>
    </svg>`,
    load: () => import('./taiwan-monopoly/index.js'),
  },
  {
    id: 'geomaster',
    name: '地理大師',
    enName: 'GeoMaster',
    category: 'strategy',
    externalUrl: 'https://nawanae.github.io/geoMaster/',
    players: '1–多人 P2P',
    tags: ['台灣/日本/中國/世界', '地標鐵道區塊', '多模式猜謎', 'P2P競速'],
    summary: '跨區域互動地理猜謎挑戰！完整支援日本、中國、世界與台灣地圖，涵蓋著名地標、鐵道車站與行政區塊等多模式猜謎，內建 WebRTC P2P 多人開房競速與觀戰。',
    previewSvg: `<svg viewBox="0 0 120 76" width="110" height="70">
      <defs>
        <linearGradient id="gm-sea" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#0f172a"/>
          <stop offset="100%" stop-color="#0c4a6e"/>
        </linearGradient>
        <linearGradient id="gm-globe" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#34d399"/>
          <stop offset="100%" stop-color="#0284c7"/>
        </linearGradient>
      </defs>
      <rect x="6" y="6" width="108" height="64" rx="7" fill="url(#gm-sea)" stroke="#38bdf8" stroke-width="1.2" stroke-opacity="0.6"/>
      <circle cx="58" cy="38" r="24" fill="rgba(14,165,233,0.18)" stroke="#38bdf8" stroke-width="1.3"/>
      <ellipse cx="58" cy="38" rx="11" ry="24" fill="none" stroke="rgba(125,211,252,0.45)" stroke-width="1"/>
      <line x1="34" y1="38" x2="82" y2="38" stroke="rgba(125,211,252,0.45)" stroke-width="1"/>
      <path d="M44 26 Q54 20 64 26 Q72 34 66 44 Q56 50 48 42 Z" fill="url(#gm-globe)" opacity="0.88"/>
      <circle cx="66" cy="24" r="3" fill="#f59e0b" stroke="#fff" stroke-width="1"/>
      <circle cx="48" cy="35" r="2.7" fill="#38bdf8" stroke="#fff" stroke-width="0.9"/>
      <circle cx="62" cy="48" r="2.7" fill="#fb7185" stroke="#fff" stroke-width="0.9"/>
      <g transform="translate(21 24)">
        <circle cx="0" cy="0" r="9" fill="rgba(15,23,42,0.75)" stroke="#38bdf8" stroke-width="1.2"/>
        <polygon points="0,-5.5 2.2,0 0,5.5 -2.2,0" fill="#38bdf8"/>
        <polygon points="0,-5.5 2.2,0 -2.2,0" fill="#f87171"/>
      </g>
      <text x="97" y="22" text-anchor="middle" font-size="8" font-weight="700" fill="#7dd3fc">P2P</text>
      <text x="97" y="60" text-anchor="middle" font-size="7" font-weight="700" fill="#cbd5e1">台日中世</text>
    </svg>`,
  },
];

export function getGameMeta(id) {
  return GAME_REGISTRY.find((g) => g.id === id) || null;
}
