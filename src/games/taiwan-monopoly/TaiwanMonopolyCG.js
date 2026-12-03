// Pure inline-SVG animated CG illustration scenes for 台灣千萬富翁 (zero external assets).
// Every scene renders a widescreen 360x176 vector artwork paired with GPU-accelerated CSS animations.

export const TM_CG_SCENE_META = Object.freeze({
  cash_handout: Object.freeze({ badge: '政府普發', accent: '#f59e0b', bg: 'gold', icon: '💰', sfx: 'fanfare' }),
  stock_surge: Object.freeze({ badge: '股價大漲', accent: '#ef4444', bg: 'bull', icon: '🚀', sfx: 'fanfare' }),
  stock_crash: Object.freeze({ badge: '股價大跌', accent: '#10b981', bg: 'bear', icon: '📉', sfx: 'alarm' }),
  temple_great_luck: Object.freeze({ badge: '宮廟大吉', accent: '#f59e0b', bg: 'temple', icon: '⛩️', sfx: 'fanfare' }),
  temple_mid_luck: Object.freeze({ badge: '宮廟吉籤', accent: '#f97316', bg: 'temple', icon: '🎋', sfx: 'chime' }),
  curse_god: Object.freeze({ badge: '衰神降臨', accent: '#a855f7', bg: 'curse', icon: '🌩️', sfx: 'curse' }),
  hospital: Object.freeze({ badge: '緊急送醫', accent: '#ef4444', bg: 'alert', icon: '🚑', sfx: 'siren' }),
  mazu_shield: Object.freeze({ badge: '神明庇佑', accent: '#fbbf24', bg: 'gold', icon: '🛡️', sfx: 'fanfare' }),
  disaster_typhoon: Object.freeze({ badge: '豪雨颱風', accent: '#38bdf8', bg: 'storm', icon: '🌀', sfx: 'alarm' }),
  disaster_quake: Object.freeze({ badge: '有感地震', accent: '#f97316', bg: 'alert', icon: '🌋', sfx: 'alarm' }),
  housing_boom: Object.freeze({ badge: '地價狂飆', accent: '#eab308', bg: 'gold', icon: '🏙️', sfx: 'fanfare' }),
  housing_crackdown: Object.freeze({ badge: '央行打房', accent: '#ef4444', bg: 'alert', icon: '🔨', sfx: 'alarm' }),
  missile_alert: Object.freeze({ badge: '國家級警報', accent: '#f59e0b', bg: 'storm', icon: '📱', sfx: 'siren' }),
  bankrupt: Object.freeze({ badge: '破產淘汰', accent: '#ef4444', bg: 'curse', icon: '💀', sfx: 'curse' }),
  meatball_hit: Object.freeze({ badge: '九降風襲擊', accent: '#f97316', bg: 'alert', icon: '🍡', sfx: 'impact' }),
  blown_away: Object.freeze({ badge: '強風吹飛', accent: '#06b6d4', bg: 'sky', icon: '🪁', sfx: 'whoosh' }),
  airplane_fly: Object.freeze({ badge: '直飛起飛', accent: '#38bdf8', bg: 'sky', icon: '✈️', sfx: 'whoosh' }),
  receipt_lottery: Object.freeze({ badge: '雲端發票', accent: '#f59e0b', bg: 'gold', icon: '🧾', sfx: 'chime' }),
  traffic_jam: Object.freeze({ badge: '國道紫爆', accent: '#c084fc', bg: 'curse', icon: '🚗', sfx: 'alarm' }),
  food_boost: Object.freeze({ badge: '美食能量', accent: '#fb923c', bg: 'temple', icon: '🍜', sfx: 'chime' }),
  hot_spring: Object.freeze({ badge: '溫泉解厄', accent: '#34d399', bg: 'zen', icon: '♨️', sfx: 'chime' }),
  speed_ticket: Object.freeze({ badge: '交通罰單', accent: '#f43f5e', bg: 'alert', icon: '📸', sfx: 'alarm' }),
  wallet_stolen: Object.freeze({ badge: '錢包被扒', accent: '#f43f5e', bg: 'alert', icon: '🥷', sfx: 'alarm' }),
  cash_loss: Object.freeze({ badge: '荷包失血', accent: '#f43f5e', bg: 'alert', icon: '💸', sfx: 'alarm' }),
  snack_spend: Object.freeze({ badge: '特色小吃', accent: '#fb923c', bg: 'temple', icon: '🍢', sfx: 'chime' }),
  windfall_cash: Object.freeze({ badge: '賺錢進帳', accent: '#f59e0b', bg: 'gold', icon: '💰', sfx: 'fanfare' }),
  mystery_dodge: Object.freeze({ badge: '極限閃避', accent: '#22d3ee', bg: 'sky', icon: '⚡', sfx: 'whoosh' }),
  flavor_sightseeing: Object.freeze({ badge: '環島風景', accent: '#34d399', bg: 'zen', icon: '🚃', sfx: 'chime' }),
});

function renderTempleDrawingScene() {
  return `
    <defs>
      <radialGradient id="cgDrawHalo" cx="50%" cy="52%" r="58%">
        <stop offset="0%" stop-color="#fef08a" stop-opacity="0.82"/>
        <stop offset="55%" stop-color="#ea580c" stop-opacity="0.34"/>
        <stop offset="100%" stop-color="#450a0a" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="360" height="176" fill="url(#cgDrawHalo)"/>
    <!-- Mystic Rotating Ring -->
    <circle cx="180" cy="92" r="64" fill="none" stroke="#fde047" stroke-width="2" stroke-dasharray="7 6" class="tm-cg-spin" style="transform-origin:180px 92px;" opacity="0.58"/>
    <!-- Temple Roof -->
    <path d="M58,52 Q96,36 180,22 Q264,36 302,52 L286,60 Q180,44 74,60 Z" fill="#991b1b" stroke="#facc15" stroke-width="2"/>
    <!-- Incense Smoke Swirls -->
    <g class="tm-cg-float" fill="none" stroke="#fef3c7" stroke-width="2.5" stroke-linecap="round" opacity="0.6">
      <path d="M116,136 Q104,114 118,92 Q128,76 116,60"/>
      <path d="M244,136 Q256,114 242,92 Q232,76 244,60"/>
    </g>
    <!-- Vigorously Shaking Bamboo Fortune Cylinder + Mystery Stick -->
    <g class="tm-cg-gacha-shake" style="transform-origin:180px 136px;">
      <!-- Bunch of unlabeled bamboo sticks inside -->
      <rect x="158" y="64" width="9" height="44" rx="3" fill="#fde68a" stroke="#92400e" stroke-width="1.3" transform="rotate(-9 162 90)"/>
      <rect x="193" y="64" width="9" height="44" rx="3" fill="#fde68a" stroke="#92400e" stroke-width="1.3" transform="rotate(9 197 90)"/>
      <rect x="170" y="58" width="9" height="48" rx="3" fill="#fef3c7" stroke="#92400e" stroke-width="1.3" transform="rotate(-3 174 88)"/>
      <!-- Rising Mystery Stick with "?" -->
      <g class="tm-cg-stick-pull">
        <rect x="167" y="24" width="26" height="84" rx="5" fill="#fffbeb" stroke="#f59e0b" stroke-width="2.5"/>
        <rect x="167" y="24" width="26" height="16" rx="4" fill="#d97706"/>
        <text x="180" y="68" text-anchor="middle" font-size="24" font-weight="900" fill="#b45309">？</text>
      </g>
      <!-- Cylinder Body -->
      <rect x="148" y="92" width="64" height="68" rx="9" fill="#991b1b" stroke="#facc15" stroke-width="2.5"/>
      <line x1="148" y1="112" x2="212" y2="112" stroke="#fde047" stroke-width="2"/>
      <line x1="148" y1="144" x2="212" y2="144" stroke="#fde047" stroke-width="2"/>
      <circle cx="180" cy="128" r="12" fill="#facc15"/>
      <text x="180" y="133" text-anchor="middle" font-size="13" font-weight="900" fill="#7f1d1d">籤</text>
    </g>
    <!-- Shaking Motion Arcs -->
    <g class="tm-cg-pulse" fill="none" stroke="#fef08a" stroke-width="2.6" stroke-linecap="round">
      <path d="M132,102 Q124,116 132,130"/>
      <path d="M228,102 Q236,116 228,130"/>
    </g>
  `;
}

function renderSceneBody(kind, cue = {}) {
  if (cue.revealPhase === 'drawing' && (kind === 'temple_great_luck' || kind === 'temple_mid_luck' || kind === 'curse_god')) {
    return renderTempleDrawingScene();
  }
  switch (kind) {
    case 'cash_handout':
      return `
        <defs>
          <radialGradient id="cgGoldGlow" cx="50%" cy="55%" r="60%">
            <stop offset="0%" stop-color="#fef08a" stop-opacity="0.95"/>
            <stop offset="55%" stop-color="#f59e0b" stop-opacity="0.45"/>
            <stop offset="100%" stop-color="#78350f" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <rect width="360" height="176" fill="url(#cgGoldGlow)"/>
        <!-- Rotating sunburst rays -->
        <g class="tm-cg-spin-slow" style="transform-origin:180px 98px;" opacity="0.34">
          ${Array.from({ length: 12 }, (_, i) => `<polygon points="180,98 ${180 + Math.cos((i * 30 - 7) * Math.PI / 180) * 185},${98 + Math.sin((i * 30 - 7) * Math.PI / 180) * 185} ${180 + Math.cos((i * 30 + 7) * Math.PI / 180) * 185},${98 + Math.sin((i * 30 + 7) * Math.PI / 180) * 185}" fill="#fde047"/>`).join('')}
        </g>
        <!-- Taipei Station silhouette -->
        <path d="M52,154 L52,124 L82,102 L278,102 L308,124 L308,154 Z" fill="#92400e" opacity="0.26"/>
        <!-- Flying NT$1000 bills -->
        <g class="tm-cg-float">
          <g transform="translate(76,42) rotate(-22)">
            <rect width="58" height="28" rx="4" fill="#38bdf8" stroke="#e0f2fe" stroke-width="1.6"/>
            <circle cx="29" cy="14" r="7" fill="#0284c7" opacity="0.55"/>
            <text x="29" y="18" text-anchor="middle" font-size="11" font-weight="900" fill="#fff">1000</text>
          </g>
          <g transform="translate(226,34) rotate(18)">
            <rect width="58" height="28" rx="4" fill="#38bdf8" stroke="#e0f2fe" stroke-width="1.6"/>
            <circle cx="29" cy="14" r="7" fill="#0284c7" opacity="0.55"/>
            <text x="29" y="18" text-anchor="middle" font-size="11" font-weight="900" fill="#fff">1000</text>
          </g>
          <g transform="translate(148,16) rotate(-6)">
            <rect width="62" height="30" rx="4" fill="#60a5fa" stroke="#ffffff" stroke-width="1.8"/>
            <text x="31" y="19.5" text-anchor="middle" font-size="12" font-weight="900" fill="#fff">$1000</text>
          </g>
        </g>
        <!-- Bursting Red & Gold Treasury Envelope -->
        <g class="tm-cg-bounce" style="transform-origin:180px 118px;">
          <rect x="122" y="76" width="116" height="74" rx="10" fill="#dc2626" stroke="#fde047" stroke-width="2.5"/>
          <polygon points="122,76 180,116 238,76" fill="#b91c1c" stroke="#fde047" stroke-width="2"/>
          <circle cx="180" cy="114" r="20" fill="#facc15" stroke="#fffbeb" stroke-width="2.5"/>
          <text x="180" y="121" text-anchor="middle" font-size="18" font-weight="900" fill="#991b1b">發</text>
        </g>
        <!-- Sparkling Gold Coins -->
        <g class="tm-cg-pulse">
          <circle cx="98" cy="108" r="11" fill="#facc15" stroke="#fef9c3" stroke-width="2"/>
          <text x="98" y="112" text-anchor="middle" font-size="11" font-weight="900" fill="#92400e">$</text>
          <circle cx="264" cy="102" r="12" fill="#facc15" stroke="#fef9c3" stroke-width="2"/>
          <text x="264" y="106.5" text-anchor="middle" font-size="12" font-weight="900" fill="#92400e">$</text>
          <circle cx="62" cy="82" r="6" fill="#fde047"/>
          <circle cx="298" cy="76" r="7" fill="#fde047"/>
        </g>
      `;

    case 'stock_surge':
      return `
        <defs>
          <linearGradient id="cgBullBg" x1="0" y1="1" x2="1" y2="0">
            <stop offset="0%" stop-color="#7f1d1d" stop-opacity="0.45"/>
            <stop offset="100%" stop-color="#f59e0b" stop-opacity="0.35"/>
          </linearGradient>
        </defs>
        <rect width="360" height="176" fill="url(#cgBullBg)"/>
        <!-- Grid lines -->
        <g stroke="rgba(255,255,255,0.14)" stroke-width="1" stroke-dasharray="4 4">
          <line x1="24" y1="42" x2="336" y2="42"/>
          <line x1="24" y1="86" x2="336" y2="86"/>
          <line x1="24" y1="130" x2="336" y2="130"/>
        </g>
        <!-- Rising Red Taiwan Candlesticks -->
        <g class="tm-cg-rise">
          <line x1="58" y1="112" x2="58" y2="152" stroke="#fca5a5" stroke-width="2.2"/>
          <rect x="49" y="122" width="18" height="22" rx="3" fill="#ef4444" stroke="#fecaca" stroke-width="1.2"/>
          <line x1="104" y1="96" x2="104" y2="142" stroke="#fca5a5" stroke-width="2.2"/>
          <rect x="95" y="105" width="18" height="26" rx="3" fill="#ef4444" stroke="#fecaca" stroke-width="1.2"/>
          <line x1="150" y1="78" x2="150" y2="128" stroke="#fca5a5" stroke-width="2.2"/>
          <rect x="141" y="86" width="18" height="32" rx="3" fill="#ff3b30" stroke="#fde047" stroke-width="1.4"/>
          <line x1="196" y1="54" x2="196" y2="112" stroke="#fde047" stroke-width="2.4"/>
          <rect x="187" y="64" width="18" height="38" rx="3" fill="#ff3b30" stroke="#fde047" stroke-width="1.5"/>
          <line x1="242" y1="32" x2="242" y2="96" stroke="#fde047" stroke-width="2.6"/>
          <rect x="233" y="42" width="18" height="44" rx="3" fill="#ef4444" stroke="#fef08a" stroke-width="1.6"/>
          <line x1="288" y1="14" x2="288" y2="82" stroke="#fef08a" stroke-width="3"/>
          <rect x="278" y="24" width="20" height="48" rx="3.5" fill="#dc2626" stroke="#fef08a" stroke-width="2"/>
        </g>
        <!-- Glowing Golden Breakout Arrow -->
        <g class="tm-cg-fly-up">
          <path d="M36,148 L128,118 L174,126 L308,28" fill="none" stroke="#fde047" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/>
          <polygon points="318,20 292,24 307,44" fill="#fef08a" stroke="#dc2626" stroke-width="1.5"/>
        </g>
        <!-- Sparkles -->
        <g class="tm-cg-pulse" fill="#fef08a">
          <path d="M72,38 L76,48 L86,52 L76,56 L72,66 L68,56 L58,52 L68,48 Z"/>
          <path d="M324,84 L327,91 L334,94 L327,97 L324,104 L321,97 L314,94 L321,91 Z"/>
        </g>
      `;

    case 'stock_crash':
      return `
        <defs>
          <linearGradient id="cgBearBg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#064e3b" stop-opacity="0.52"/>
            <stop offset="100%" stop-color="#0f172a" stop-opacity="0.62"/>
          </linearGradient>
        </defs>
        <rect width="360" height="176" fill="url(#cgBearBg)"/>
        <g stroke="rgba(255,255,255,0.12)" stroke-width="1" stroke-dasharray="4 4">
          <line x1="24" y1="42" x2="336" y2="42"/>
          <line x1="24" y1="88" x2="336" y2="88"/>
          <line x1="24" y1="134" x2="336" y2="134"/>
        </g>
        <!-- Plunging Green Taiwan Candlesticks -->
        <g class="tm-cg-shake">
          <line x1="62" y1="22" x2="62" y2="66" stroke="#86efac" stroke-width="2.2"/>
          <rect x="53" y="28" width="18" height="28" rx="3" fill="#22c55e" stroke="#bbf7d0" stroke-width="1.2"/>
          <line x1="112" y1="38" x2="112" y2="92" stroke="#86efac" stroke-width="2.2"/>
          <rect x="103" y="46" width="18" height="36" rx="3" fill="#16a34a" stroke="#bbf7d0" stroke-width="1.2"/>
          <line x1="162" y1="62" x2="162" y2="118" stroke="#4ade80" stroke-width="2.4"/>
          <rect x="153" y="70" width="18" height="40" rx="3" fill="#15803d" stroke="#86efac" stroke-width="1.4"/>
          <line x1="212" y1="82" x2="212" y2="144" stroke="#4ade80" stroke-width="2.6"/>
          <rect x="203" y="90" width="18" height="44" rx="3" fill="#16a34a" stroke="#86efac" stroke-width="1.5"/>
          <line x1="262" y1="98" x2="262" y2="162" stroke="#86efac" stroke-width="3"/>
          <rect x="252" y="106" width="20" height="48" rx="3.5" fill="#22c55e" stroke="#dcfce7" stroke-width="1.8"/>
        </g>
        <!-- Crash Plunge Arrow -->
        <g class="tm-cg-fall">
          <path d="M40,26 L138,62 L182,54 L306,144" fill="none" stroke="#4ade80" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/>
          <polygon points="318,153 292,150 307,130" fill="#86efac" stroke="#064e3b" stroke-width="1.5"/>
        </g>
        <!-- Warning Triangle -->
        <g class="tm-cg-pulse" transform="translate(292,38)">
          <polygon points="0,-20 20,16 -20,16" fill="#ef4444" stroke="#fef08a" stroke-width="2" stroke-linejoin="round"/>
          <text x="0" y="10" text-anchor="middle" font-size="18" font-weight="900" fill="#fff">!</text>
        </g>
      `;

    case 'temple_great_luck':
    case 'temple_mid_luck': {
      const isGreat = kind === 'temple_great_luck';
      const grade = cue.gradeLabel || (isGreat ? '大吉' : '中吉');
      const g1 = grade[0] || (isGreat ? '大' : '中');
      const g2 = grade[1] || '吉';
      return `
        <defs>
          <radialGradient id="cgTempleHalo" cx="50%" cy="46%" r="58%">
            <stop offset="0%" stop-color="${isGreat ? '#fef08a' : '#fed7aa'}" stop-opacity="0.95"/>
            <stop offset="60%" stop-color="${isGreat ? '#dc2626' : '#ea580c'}" stop-opacity="0.38"/>
            <stop offset="100%" stop-color="#450a0a" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <rect width="360" height="176" fill="url(#cgTempleHalo)"/>
        <!-- Radiant halo -->
        <circle cx="180" cy="84" r="64" fill="none" stroke="#fde047" stroke-width="2.5" stroke-dasharray="8 6" class="tm-cg-spin-slow" style="transform-origin:180px 84px;" opacity="0.78"/>
        <!-- Temple Swallowtail Roof -->
        <path d="M56,64 Q94,48 180,34 Q266,48 304,64 L286,74 Q180,58 74,74 Z" fill="#b91c1c" stroke="#facc15" stroke-width="2.2"/>
        <path d="M78,56 Q180,38 282,56" fill="none" stroke="#fde047" stroke-width="2"/>
        <!-- Hanging Lanterns -->
        <g class="tm-cg-float">
          <ellipse cx="82" cy="96" rx="14" ry="18" fill="#ef4444" stroke="#fde047" stroke-width="1.8"/>
          <text x="82" y="101" text-anchor="middle" font-size="12" font-weight="900" fill="#fef08a">福</text>
          <ellipse cx="278" cy="96" rx="14" ry="18" fill="#ef4444" stroke="#fde047" stroke-width="1.8"/>
          <text x="278" y="101" text-anchor="middle" font-size="12" font-weight="900" fill="#fef08a">祿</text>
        </g>
        <!-- Revealed Fortune Stick -->
        <g class="tm-cg-rise">
          <rect x="167" y="16" width="26" height="92" rx="5" fill="#fef3c7" stroke="#b45309" stroke-width="2.2"/>
          <rect x="167" y="16" width="26" height="18" rx="4" fill="#dc2626"/>
          <text x="180" y="54" text-anchor="middle" font-size="16" font-weight="900" fill="#991b1b">${g1}</text>
          <text x="180" y="74" text-anchor="middle" font-size="16" font-weight="900" fill="#991b1b">${g2}</text>
        </g>
        <!-- Bamboo Fortune Cylinder (籤筒) -->
        <g style="transform-origin:180px 136px;">
          <rect x="148" y="92" width="64" height="68" rx="9" fill="#991b1b" stroke="#facc15" stroke-width="2.5"/>
          <line x1="148" y1="112" x2="212" y2="112" stroke="#fde047" stroke-width="2"/>
          <line x1="148" y1="144" x2="212" y2="144" stroke="#fde047" stroke-width="2"/>
          <circle cx="180" cy="128" r="12" fill="#facc15"/>
          <text x="180" y="133" text-anchor="middle" font-size="13" font-weight="900" fill="#7f1d1d">籤</text>
        </g>
        <!-- Dramatic Gacha Grade Reveal Seal -->
        <g class="tm-cg-slam" style="transform-origin:244px 72px;">
          <g transform="translate(244,72) rotate(-10)">
            <rect x="-34" y="-20" width="68" height="40" rx="10" fill="${isGreat ? '#dc2626' : '#ea580c'}" stroke="#fef08a" stroke-width="3"/>
            <text x="0" y="8" text-anchor="middle" font-size="22" font-weight="900" fill="#fef08a" letter-spacing="2">${grade}</text>
          </g>
        </g>
      `;
    }

    case 'curse_god':
      return `
        <defs>
          <radialGradient id="cgCurseGlow" cx="50%" cy="50%" r="60%">
            <stop offset="0%" stop-color="#9333ea" stop-opacity="0.65"/>
            <stop offset="100%" stop-color="#0f0720" stop-opacity="0.8"/>
          </radialGradient>
        </defs>
        <rect width="360" height="176" fill="url(#cgCurseGlow)"/>
        <!-- Dark Storm Clouds -->
        <g class="tm-cg-float">
          <path d="M72,62 C58,62 50,46 64,38 C70,22 98,18 112,30 C128,16 164,18 176,34 C194,20 232,20 244,36 C264,26 294,34 294,54 C308,60 300,76 282,76 L80,76 C68,76 64,68 72,62 Z" fill="#3b0764" stroke="#c084fc" stroke-width="2"/>
        </g>
        <!-- Lightning Bolts -->
        <g class="tm-cg-siren">
          <polygon points="108,74 94,110 110,110 96,148 126,102 110,102 124,74" fill="#fde047" stroke="#f59e0b" stroke-width="1.2"/>
          <polygon points="246,74 234,106 248,106 236,142 264,98 250,98 262,74" fill="#e879f9" stroke="#f0abfc" stroke-width="1.2"/>
        </g>
        <!-- Cartoon Unlucky God (衰神) Spirit -->
        <g class="tm-cg-bounce" style="transform-origin:180px 110px;">
          <path d="M144,116 C144,80 216,80 216,116 L216,154 Q202,142 192,154 Q180,142 168,154 Q156,142 144,154 Z" fill="#581c87" stroke="#d8b4fe" stroke-width="2.4"/>
          <path d="M158,104 L172,111" stroke="#fde047" stroke-width="3" stroke-linecap="round"/>
          <path d="M202,104 L188,111" stroke="#fde047" stroke-width="3" stroke-linecap="round"/>
          <circle cx="166" cy="115" r="4" fill="#fde047"/>
          <circle cx="194" cy="115" r="4" fill="#fde047"/>
          <path d="M168,132 Q180,124 192,132" fill="none" stroke="#f0abfc" stroke-width="2.8" stroke-linecap="round"/>
          <rect x="169" y="70" width="22" height="26" rx="4" fill="#fef08a" stroke="#991b1b" stroke-width="1.8"/>
          <text x="180" y="88" text-anchor="middle" font-size="15" font-weight="900" fill="#991b1b">衰</text>
        </g>
        <!-- Gacha Grade Stamp: 大凶 -->
        <g class="tm-cg-slam" style="transform-origin:256px 70px;">
          <g transform="translate(256,70) rotate(9)">
            <rect x="-34" y="-20" width="68" height="40" rx="10" fill="#581c87" stroke="#f43f5e" stroke-width="3"/>
            <text x="0" y="8" text-anchor="middle" font-size="22" font-weight="900" fill="#fecdd3" letter-spacing="2">${cue.gradeLabel || '大凶'}</text>
          </g>
        </g>
      `;

    case 'hospital':
      return `
        <rect width="360" height="176" fill="rgba(127,29,29,0.28)"/>
        <!-- Flashing Siren Glows -->
        <circle cx="118" cy="48" r="44" fill="#ef4444" opacity="0.28" class="tm-cg-siren"/>
        <circle cx="242" cy="48" r="44" fill="#3b82f6" opacity="0.28" class="tm-cg-siren-alt"/>
        <!-- Road & Speed Lines -->
        <line x1="20" y1="146" x2="340" y2="146" stroke="rgba(255,255,255,0.28)" stroke-width="3" stroke-dasharray="16 10"/>
        <g stroke="#fca5a5" stroke-width="2.5" stroke-linecap="round" opacity="0.7">
          <line x1="34" y1="78" x2="82" y2="78"/>
          <line x1="22" y1="98" x2="72" y2="98"/>
          <line x1="46" y1="118" x2="86" y2="118"/>
        </g>
        <!-- Speeding Ambulance -->
        <g class="tm-cg-drive">
          <rect x="106" y="64" width="112" height="68" rx="10" fill="#ffffff" stroke="#cbd5e1" stroke-width="2"/>
          <path d="M214,76 L248,76 Q262,76 268,94 L274,112 L274,132 L214,132 Z" fill="#f8fafc" stroke="#cbd5e1" stroke-width="2"/>
          <path d="M222,84 L246,84 L256,104 L222,104 Z" fill="#38bdf8" stroke="#0284c7" stroke-width="1.5"/>
          <!-- Red stripe & Hospital Cross -->
          <rect x="106" y="114" width="168" height="9" fill="#ef4444"/>
          <rect x="154" y="75" width="14" height="34" rx="2" fill="#dc2626"/>
          <rect x="144" y="85" width="34" height="14" rx="2" fill="#dc2626"/>
          <!-- Roof Siren -->
          <rect x="164" y="52" width="14" height="12" rx="4" fill="#ef4444" class="tm-cg-siren"/>
          <rect x="180" y="52" width="14" height="12" rx="4" fill="#3b82f6" class="tm-cg-siren-alt"/>
          <!-- Wheels -->
          <circle cx="142" cy="136" r="14" fill="#1e293b" stroke="#94a3b8" stroke-width="3"/>
          <circle cx="142" cy="136" r="5" fill="#e2e8f0"/>
          <circle cx="242" cy="136" r="14" fill="#1e293b" stroke="#94a3b8" stroke-width="3"/>
          <circle cx="242" cy="136" r="5" fill="#e2e8f0"/>
        </g>
        <!-- Floating ER Cross -->
        <g class="tm-cg-float" transform="translate(298,42)">
          <rect x="-16" y="-16" width="32" height="32" rx="8" fill="#dc2626" stroke="#fff" stroke-width="2"/>
          <rect x="-4" y="-10" width="8" height="20" rx="1.5" fill="#fff"/>
          <rect x="-10" y="-4" width="20" height="8" rx="1.5" fill="#fff"/>
        </g>
      `;

    case 'mazu_shield':
      return `
        <defs>
          <radialGradient id="cgShieldGlow" cx="50%" cy="50%" r="58%">
            <stop offset="0%" stop-color="#fef08a" stop-opacity="0.92"/>
            <stop offset="55%" stop-color="#f59e0b" stop-opacity="0.35"/>
            <stop offset="100%" stop-color="#0f172a" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <rect width="360" height="176" fill="url(#cgShieldGlow)"/>
        <!-- Expanding Shield Rings -->
        <circle cx="180" cy="88" r="68" fill="none" stroke="#fde047" stroke-width="3" class="tm-cg-pulse"/>
        <circle cx="180" cy="88" r="52" fill="none" stroke="#f59e0b" stroke-width="2" stroke-dasharray="10 6" class="tm-cg-spin-slow" style="transform-origin:180px 88px;"/>
        <!-- Octagonal Mazu Talisman (平安符) -->
        <g class="tm-cg-bounce" style="transform-origin:180px 88px;">
          <line x1="180" y1="14" x2="180" y2="36" stroke="#dc2626" stroke-width="4"/>
          <polygon points="154,36 206,36 226,56 226,118 206,138 154,138 134,118 134,56" fill="#dc2626" stroke="#fef08a" stroke-width="3.5" stroke-linejoin="round"/>
          <polygon points="158,44 202,44 218,60 218,114 202,130 158,130 142,114 142,60" fill="none" stroke="#facc15" stroke-width="1.6"/>
          <text x="180" y="82" text-anchor="middle" font-size="24" font-weight="900" fill="#fef08a">平</text>
          <text x="180" y="112" text-anchor="middle" font-size="24" font-weight="900" fill="#fef08a">安</text>
        </g>
        <!-- Golden Sparkles -->
        <g class="tm-cg-float" fill="#fef08a">
          <circle cx="92" cy="56" r="5"/>
          <circle cx="270" cy="64" r="6"/>
          <circle cx="104" cy="128" r="4"/>
          <circle cx="260" cy="124" r="5"/>
        </g>
      `;

    case 'disaster_typhoon':
      return `
        <rect width="360" height="176" fill="rgba(12,74,110,0.45)"/>
        <!-- Slanting Rain Sheets -->
        <g stroke="#7dd3fc" stroke-width="2.2" stroke-linecap="round" opacity="0.65" class="tm-cg-fall">
          <line x1="46" y1="12" x2="28" y2="54"/>
          <line x1="96" y1="20" x2="78" y2="62"/>
          <line x1="146" y1="8" x2="128" y2="50"/>
          <line x1="226" y1="14" x2="208" y2="56"/>
          <line x1="278" y1="18" x2="260" y2="60"/>
          <line x1="322" y1="10" x2="304" y2="52"/>
        </g>
        <!-- Spinning Typhoon Spiral -->
        <g class="tm-cg-spin" style="transform-origin:180px 76px;">
          <path d="M180,76 m-48,0 a48,48 0 0,1 82,-34" fill="none" stroke="#38bdf8" stroke-width="10" stroke-linecap="round"/>
          <path d="M180,76 m48,0 a48,48 0 0,1 -82,34" fill="none" stroke="#0ea5e9" stroke-width="10" stroke-linecap="round"/>
          <path d="M180,76 m-26,0 a26,26 0 0,1 46,-18" fill="none" stroke="#bae6fd" stroke-width="6" stroke-linecap="round"/>
          <path d="M180,76 m26,0 a26,26 0 0,1 -46,18" fill="none" stroke="#e0f2fe" stroke-width="6" stroke-linecap="round"/>
          <circle cx="180" cy="76" r="10" fill="#0f172a" stroke="#e0f2fe" stroke-width="2.5"/>
        </g>
        <!-- Rising Flood Waves -->
        <g class="tm-cg-float">
          <path d="M0,144 Q45,126 90,144 T180,144 T270,144 T360,144 L360,176 L0,176 Z" fill="#0284c7" opacity="0.72"/>
          <path d="M0,156 Q45,142 90,156 T180,156 T270,156 T360,156 L360,176 L0,176 Z" fill="#38bdf8" opacity="0.58"/>
        </g>
      `;

    case 'disaster_quake':
      return `
        <rect width="360" height="176" fill="rgba(124,45,18,0.42)"/>
        <!-- Seismic Shockwave Rings -->
        <circle cx="180" cy="138" r="78" fill="none" stroke="#fb923c" stroke-width="2" opacity="0.45" class="tm-cg-pulse"/>
        <circle cx="180" cy="138" r="46" fill="none" stroke="#f97316" stroke-width="2.5" opacity="0.65" class="tm-cg-pulse"/>
        <!-- Shaking City Buildings -->
        <g class="tm-cg-shake" style="transform-origin:180px 136px;">
          <rect x="86" y="64" width="46" height="78" rx="4" fill="#475569" stroke="#fed7aa" stroke-width="2"/>
          <rect x="150" y="34" width="60" height="108" rx="5" fill="#334155" stroke="#fdba74" stroke-width="2.2"/>
          <rect x="228" y="54" width="48" height="88" rx="4" fill="#475569" stroke="#fed7aa" stroke-width="2"/>
          <!-- Lit windows -->
          <g fill="#fef08a">
            <rect x="162" y="48" width="12" height="10" rx="1"/>
            <rect x="186" y="48" width="12" height="10" rx="1"/>
            <rect x="162" y="68" width="12" height="10" rx="1"/>
            <rect x="186" y="68" width="12" height="10" rx="1"/>
            <rect x="98" y="78" width="10" height="10" rx="1"/>
            <rect x="240" y="70" width="10" height="10" rx="1"/>
          </g>
        </g>
        <!-- Seismograph Waveform -->
        <polyline points="18,142 74,142 94,124 114,158 136,102 158,162 180,86 202,162 224,106 246,156 266,126 286,142 342,142" fill="none" stroke="#fef08a" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" class="tm-cg-siren"/>
      `;

    case 'housing_boom':
      return `
        <defs>
          <linearGradient id="cgBoomSky" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stop-color="#713f12" stop-opacity="0.45"/>
            <stop offset="100%" stop-color="#facc15" stop-opacity="0.28"/>
          </linearGradient>
        </defs>
        <rect width="360" height="176" fill="url(#cgBoomSky)"/>
        <!-- Microchip Wafer Halo -->
        <g class="tm-cg-spin-slow" style="transform-origin:180px 88px;" opacity="0.45">
          <circle cx="180" cy="88" r="62" fill="none" stroke="#fde047" stroke-width="2.5" stroke-dasharray="12 6"/>
          <rect x="148" y="56" width="64" height="64" rx="8" fill="none" stroke="#38bdf8" stroke-width="2"/>
        </g>
        <!-- Rising Skyline Towers -->
        <g class="tm-cg-rise">
          <rect x="82" y="88" width="44" height="72" rx="4" fill="#0ea5e9" stroke="#e0f2fe" stroke-width="2"/>
          <rect x="142" y="42" width="76" height="118" rx="6" fill="#eab308" stroke="#fef9c3" stroke-width="2.4"/>
          <polygon points="180,18 196,42 164,42" fill="#fef08a"/>
          <rect x="234" y="72" width="46" height="88" rx="4" fill="#38bdf8" stroke="#e0f2fe" stroke-width="2"/>
          <g fill="#fef9c3">
            <rect x="156" y="58" width="14" height="12" rx="1.5"/>
            <rect x="190" y="58" width="14" height="12" rx="1.5"/>
            <rect x="156" y="82" width="14" height="12" rx="1.5"/>
            <rect x="190" y="82" width="14" height="12" rx="1.5"/>
            <rect x="156" y="106" width="14" height="12" rx="1.5"/>
            <rect x="190" y="106" width="14" height="12" rx="1.5"/>
          </g>
        </g>
        <!-- Upward Golden Chevrons -->
        <g class="tm-cg-float" fill="none" stroke="#fef08a" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">
          <polyline points="42,96 58,76 74,96"/>
          <polyline points="286,96 302,76 318,96"/>
        </g>
      `;

    case 'housing_crackdown':
      return `
        <rect width="360" height="176" fill="rgba(127,29,29,0.4)"/>
        <!-- Wobbling House -->
        <g class="tm-cg-shake" style="transform-origin:180px 134px;">
          <polygon points="116,102 180,58 244,102" fill="#f59e0b" stroke="#fef3c7" stroke-width="2.2"/>
          <rect x="130" y="102" width="100" height="54" rx="4" fill="#e2e8f0" stroke="#94a3b8" stroke-width="2"/>
          <rect x="166" y="122" width="28" height="34" rx="3" fill="#64748b"/>
          <path d="M180,62 L172,94 L188,108 L178,132" fill="none" stroke="#dc2626" stroke-width="3" stroke-linecap="round"/>
        </g>
        <!-- Giant Red Stamp Slamming Down -->
        <g class="tm-cg-slam" style="transform-origin:220px 72px;">
          <g transform="rotate(-12 180 78)">
            <rect x="108" y="54" width="144" height="48" rx="9" fill="rgba(220,38,38,0.92)" stroke="#fef08a" stroke-width="3"/>
            <text x="180" y="86" text-anchor="middle" font-size="22" font-weight="900" fill="#fef08a" letter-spacing="3">信用管制</text>
          </g>
        </g>
      `;

    case 'missile_alert':
      return `
        <rect width="360" height="176" fill="rgba(15,23,42,0.52)"/>
        <!-- Radar Rings -->
        <circle cx="110" cy="88" r="56" fill="none" stroke="#f59e0b" stroke-width="1.8" opacity="0.45" class="tm-cg-pulse"/>
        <circle cx="110" cy="88" r="32" fill="none" stroke="#fbbf24" stroke-width="1.8" opacity="0.65"/>
        <!-- Flying Missile Arc -->
        <path d="M26,112 Q180,8 332,58" fill="none" stroke="#fca5a5" stroke-width="2.2" stroke-dasharray="6 5"/>
        <g class="tm-cg-fly-diag">
          <g transform="translate(242,40) rotate(12)">
            <ellipse cx="0" cy="0" rx="18" ry="6" fill="#e2e8f0" stroke="#ef4444" stroke-width="1.6"/>
            <polygon points="-24,-6 -14,0 -24,6" fill="#f97316"/>
            <polygon points="14,-5 24,0 14,5" fill="#ef4444"/>
          </g>
        </g>
        <!-- Vibrating Smartphone with National Alert -->
        <g class="tm-cg-shake" style="transform-origin:180px 100px;">
          <rect x="134" y="42" width="92" height="118" rx="14" fill="#1e293b" stroke="#fbbf24" stroke-width="2.6"/>
          <rect x="142" y="56" width="76" height="88" rx="6" fill="#f59e0b"/>
          <polygon points="180,68 198,100 162,100" fill="#dc2626" stroke="#fff" stroke-width="1.8" stroke-linejoin="round"/>
          <text x="180" y="95" text-anchor="middle" font-size="16" font-weight="900" fill="#fff">!</text>
          <text x="180" y="120" text-anchor="middle" font-size="12" font-weight="900" fill="#111827">國家級警報</text>
          <text x="180" y="136" text-anchor="middle" font-size="9" font-weight="700" fill="#451a03">照常看盤吃飯</text>
        </g>
      `;

    case 'bankrupt':
      return `
        <rect width="360" height="176" fill="rgba(69,10,10,0.52)"/>
        <!-- Broken Empty Wallet / Piggy Bank -->
        <g class="tm-cg-shake">
          <rect x="118" y="64" width="124" height="78" rx="12" fill="#475569" stroke="#cbd5e1" stroke-width="2.2"/>
          <path d="M180,64 L168,94 L190,112 L176,142" fill="none" stroke="#0f172a" stroke-width="4"/>
          <circle cx="152" cy="96" r="5" fill="#e2e8f0"/>
          <text x="152" y="100" text-anchor="middle" font-size="11" font-weight="900" fill="#0f172a">×</text>
          <circle cx="208" cy="96" r="5" fill="#e2e8f0"/>
          <text x="208" y="100" text-anchor="middle" font-size="11" font-weight="900" fill="#0f172a">×</text>
        </g>
        <!-- Giant Bankruptcy Seal -->
        <g class="tm-cg-slam" style="transform-origin:180px 88px;">
          <g transform="rotate(-10 180 88)">
            <rect x="116" y="60" width="128" height="54" rx="10" fill="rgba(220,38,38,0.94)" stroke="#fecaca" stroke-width="3"/>
            <text x="180" y="96" text-anchor="middle" font-size="28" font-weight="900" fill="#fff" letter-spacing="6">破產</text>
          </g>
        </g>
      `;

    case 'meatball_hit':
      return `
        <defs>
          <radialGradient id="cgMeatballGrad" cx="35%" cy="30%" r="70%">
            <stop offset="0%" stop-color="#fde68a"/>
            <stop offset="45%" stop-color="#d97706"/>
            <stop offset="100%" stop-color="#78350f"/>
          </radialGradient>
        </defs>
        <rect width="360" height="176" fill="rgba(154,52,18,0.38)"/>
        <!-- Hsinchu Nine-Descent Wind Ribbons -->
        <g class="tm-cg-wind" fill="none" stroke="#bae6fd" stroke-width="3.2" stroke-linecap="round" opacity="0.82">
          <path d="M16,44 Q92,24 148,52 T248,46"/>
          <path d="M8,94 Q78,76 138,100"/>
          <path d="M22,138 Q102,122 178,144"/>
        </g>
        <!-- Comic Impact Starburst on Right -->
        <g class="tm-cg-pulse" transform="translate(262,92)">
          <polygon points="0,-54 14,-22 48,-36 28,-6 58,12 24,18 36,50 4,28 -18,52 -16,18 -48,14 -20,-6 -34,-40 -4,-22" fill="#facc15" stroke="#dc2626" stroke-width="2.5" stroke-linejoin="round"/>
          <text x="4" y="10" text-anchor="middle" font-size="24" font-weight="900" fill="#991b1b">咚!</text>
        </g>
        <!-- GIANT Flying Hsinchu Meatball (巨型貢丸) -->
        <g class="tm-cg-slam" style="transform-origin:178px 88px;">
          <circle cx="174" cy="88" r="46" fill="url(#cgMeatballGrad)" stroke="#fef3c7" stroke-width="2.8"/>
          <!-- Meatball texture dimples -->
          <circle cx="156" cy="72" r="5" fill="#92400e" opacity="0.45"/>
          <circle cx="188" cy="68" r="4" fill="#92400e" opacity="0.4"/>
          <circle cx="196" cy="96" r="6" fill="#78350f" opacity="0.45"/>
          <circle cx="164" cy="108" r="4.5" fill="#78350f" opacity="0.42"/>
          <ellipse cx="158" cy="66" rx="12" ry="6" fill="#ffffff" opacity="0.28" transform="rotate(-25 158 66)"/>
          <!-- Tiny dizzy stars -->
          <text x="116" y="42" font-size="18" fill="#fef08a">★</text>
          <text x="218" y="34" font-size="15" fill="#fde047">✦</text>
        </g>
      `;

    case 'blown_away':
      return `
        <defs>
          <linearGradient id="cgSkyWind" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#0284c7" stop-opacity="0.5"/>
            <stop offset="100%" stop-color="#06b6d4" stop-opacity="0.28"/>
          </linearGradient>
        </defs>
        <rect width="360" height="176" fill="url(#cgSkyWind)"/>
        <!-- Swirling Wind Gusts -->
        <g class="tm-cg-wind" fill="none" stroke="#e0f2fe" stroke-width="3.5" stroke-linecap="round">
          <path d="M18,128 Q94,104 166,118 Q218,128 242,102 Q256,84 236,74"/>
          <path d="M36,68 Q112,48 186,62 Q232,70 250,48"/>
          <path d="M72,152 Q168,140 278,150"/>
        </g>
        <!-- Fluffy Clouds -->
        <g fill="#ffffff" opacity="0.26">
          <ellipse cx="76" cy="40" rx="34" ry="14"/>
          <ellipse cx="294" cy="138" rx="40" ry="15"/>
        </g>
        <!-- Soaring Colorful Kite + Tiny Blown Traveler -->
        <g class="tm-cg-fly-diag">
          <g transform="translate(216,58) rotate(22)">
            <polygon points="0,-34 26,0 0,34 -26,0" fill="#f43f5e" stroke="#fef08a" stroke-width="2.5"/>
            <polygon points="0,-34 26,0 0,0" fill="#facc15"/>
            <polygon points="0,34 -26,0 0,0" fill="#38bdf8"/>
            <line x1="0" y1="-34" x2="0" y2="34" stroke="#fff" stroke-width="1.5"/>
            <line x1="-26" y1="0" x2="26" y2="0" stroke="#fff" stroke-width="1.5"/>
          </g>
          <!-- Kite String & Dangling Traveler -->
          <path d="M196,86 Q164,114 134,122" fill="none" stroke="#fef9c3" stroke-width="2" stroke-dasharray="4 3"/>
          <g transform="translate(128,124) rotate(-28)">
            <circle cx="0" cy="-12" r="8" fill="#fef08a" stroke="#0f172a" stroke-width="1.8"/>
            <line x1="0" y1="-4" x2="0" y2="14" stroke="#fff" stroke-width="3.5" stroke-linecap="round"/>
            <line x1="0" y1="0" x2="12" y2="-10" stroke="#fff" stroke-width="3" stroke-linecap="round"/>
            <line x1="0" y1="14" x2="-10" y2="24" stroke="#fff" stroke-width="3" stroke-linecap="round"/>
            <line x1="0" y1="14" x2="10" y2="22" stroke="#fff" stroke-width="3" stroke-linecap="round"/>
          </g>
        </g>
      `;

    case 'airplane_fly':
      return `
        <defs>
          <linearGradient id="cgFlightSky" x1="0" y1="1" x2="1" y2="0">
            <stop offset="0%" stop-color="#1e3a8a" stop-opacity="0.58"/>
            <stop offset="100%" stop-color="#38bdf8" stop-opacity="0.42"/>
          </linearGradient>
        </defs>
        <rect width="360" height="176" fill="url(#cgFlightSky)"/>
        <!-- Sunlit Clouds -->
        <g fill="#ffffff" opacity="0.28" class="tm-cg-wind">
          <ellipse cx="78" cy="138" rx="44" ry="15"/>
          <ellipse cx="104" cy="130" rx="28" ry="13"/>
          <ellipse cx="286" cy="46" rx="40" ry="14"/>
          <ellipse cx="308" cy="54" rx="26" ry="11"/>
        </g>
        <!-- Flight Contrail Arc -->
        <path d="M24,146 Q152,118 248,66" fill="none" stroke="#e0f2fe" stroke-width="4.5" stroke-linecap="round" stroke-dasharray="10 7" opacity="0.82"/>
        <!-- Sleek Animated Airplane -->
        <g class="tm-cg-fly-diag">
          <g transform="translate(212,78) rotate(-22)">
            <!-- Wings -->
            <polygon points="-8,-4 -42,-42 -22,-42 18,-4" fill="#38bdf8" stroke="#e0f2fe" stroke-width="1.8"/>
            <polygon points="-8,6 -36,42 -16,42 18,6" fill="#0284c7" stroke="#bae6fd" stroke-width="1.8"/>
            <!-- Tail fin -->
            <polygon points="-50,-4 -68,-26 -54,-26 -38,-4" fill="#f97316" stroke="#fed7aa" stroke-width="1.5"/>
            <!-- Fuselage -->
            <path d="M-56,0 C-56,-9 28,-11 54,0 C28,11 -56,9 -56,0 Z" fill="#ffffff" stroke="#cbd5e1" stroke-width="2"/>
            <!-- Cockpit & windows -->
            <path d="M30,-5 C40,-5 46,-2 48,0 L30,0 Z" fill="#0f172a"/>
            <g fill="#38bdf8">
              <circle cx="14" cy="-2" r="2.3"/>
              <circle cx="4" cy="-2" r="2.3"/>
              <circle cx="-6" cy="-2" r="2.3"/>
              <circle cx="-16" cy="-2" r="2.3"/>
              <circle cx="-26" cy="-2" r="2.3"/>
            </g>
          </g>
        </g>
        <!-- Destination Pin -->
        <g class="tm-cg-pulse" transform="translate(304,126)">
          <circle cx="0" cy="0" r="14" fill="rgba(250,204,21,0.28)"/>
          <circle cx="0" cy="0" r="6" fill="#facc15" stroke="#fff" stroke-width="2"/>
        </g>
      `;

    case 'receipt_lottery': {
      const won = cue.tone === 'bull';
      return `
        <rect width="360" height="176" fill="${won ? 'rgba(180,83,9,0.34)' : 'rgba(51,65,85,0.38)'}"/>
        <!-- Glowing Receipt Slip (統一發票) -->
        <g class="tm-cg-bounce" style="transform-origin:180px 92px;">
          <path d="M116,24 L244,24 L244,152 L232,144 L220,152 L208,144 L196,152 L184,144 L172,152 L160,144 L148,152 L136,144 L124,152 L116,146 Z" fill="#fffbeb" stroke="${won ? '#f59e0b' : '#94a3b8'}" stroke-width="2.6"/>
          <text x="180" y="50" text-anchor="middle" font-size="13" font-weight="900" fill="#1e293b">電子發票證明聯</text>
          <line x1="130" y1="60" x2="230" y2="60" stroke="#cbd5e1" stroke-width="1.5" stroke-dasharray="4 3"/>
          <rect x="130" y="72" width="100" height="30" rx="6" fill="${won ? '#fef08a' : '#e2e8f0'}" stroke="${won ? '#dc2626' : '#94a3b8'}" stroke-width="1.8"/>
          <text x="180" y="92" text-anchor="middle" font-size="14" font-weight="900" fill="${won ? '#dc2626' : '#475569'}">TW-88881688</text>
          <text x="180" y="124" text-anchor="middle" font-size="16" font-weight="900" fill="${won ? '#15803d' : '#64748b'}">${won ? '★ 恭喜中獎 ★' : '差一碼殘念'}</text>
        </g>
        ${won ? `
          <g class="tm-cg-pulse" fill="#fde047">
            <circle cx="76" cy="54" r="7"/>
            <circle cx="286" cy="56" r="8"/>
            <circle cx="88" cy="122" r="5"/>
            <circle cx="274" cy="126" r="6"/>
          </g>
        ` : ''}
      `;
    }

    case 'traffic_jam':
      return `
        <rect width="360" height="176" fill="rgba(88,28,135,0.38)"/>
        <!-- Purple Highway Strip -->
        <path d="M14,132 Q180,96 346,132" fill="none" stroke="#a855f7" stroke-width="30" stroke-linecap="round" opacity="0.45"/>
        <path d="M14,132 Q180,96 346,132" fill="none" stroke="#e9d5ff" stroke-width="2" stroke-dasharray="10 10" opacity="0.6"/>
        <!-- Jammed Cars -->
        <g class="tm-cg-shake">
          <g transform="translate(62,102)">
            <rect x="0" y="12" width="54" height="22" rx="6" fill="#ef4444" stroke="#fecaca" stroke-width="1.6"/>
            <path d="M10,12 L16,0 L40,0 L46,12 Z" fill="#fca5a5"/>
            <circle cx="12" cy="34" r="6" fill="#0f172a"/>
            <circle cx="42" cy="34" r="6" fill="#0f172a"/>
          </g>
          <g transform="translate(152,88)">
            <rect x="0" y="12" width="56" height="22" rx="6" fill="#3b82f6" stroke="#bfdbfe" stroke-width="1.6"/>
            <path d="M10,12 L16,0 L42,0 L48,12 Z" fill="#93c5fd"/>
            <circle cx="12" cy="34" r="6" fill="#0f172a"/>
            <circle cx="44" cy="34" r="6" fill="#0f172a"/>
          </g>
          <g transform="translate(242,102)">
            <rect x="0" y="12" width="54" height="22" rx="6" fill="#f59e0b" stroke="#fde68a" stroke-width="1.6"/>
            <path d="M10,12 L16,0 L40,0 L46,12 Z" fill="#fef08a"/>
            <circle cx="12" cy="34" r="6" fill="#0f172a"/>
            <circle cx="42" cy="34" r="6" fill="#0f172a"/>
          </g>
        </g>
        <!-- Glowing Purple-Red Jam Badge -->
        <g class="tm-cg-pulse" transform="translate(180,44)">
          <rect x="-58" y="-18" width="116" height="34" rx="17" fill="#7e22ce" stroke="#f0abfc" stroke-width="2.2"/>
          <text x="0" y="5" text-anchor="middle" font-size="15" font-weight="900" fill="#fff">紫爆停走！</text>
        </g>
      `;

    case 'food_boost': {
      const cashText = `${cue.stat || ''} ${cue.desc || ''}`;
      const hasCashGain = cashText.includes('+') && cashText.includes('萬');
      return `
        <rect width="360" height="176" fill="rgba(194,65,12,0.34)"/>
        <!-- Rising Steam Ribbons -->
        <g class="tm-cg-float" fill="none" stroke="#fed7aa" stroke-width="3.2" stroke-linecap="round" opacity="0.82">
          <path d="M128,66 Q118,48 130,32 Q140,20 128,12"/>
          <path d="M160,62 Q150,42 162,26 Q172,16 160,8"/>
          <path d="M192,66 Q182,48 194,32 Q204,20 192,12"/>
        </g>
        <!-- Taiwanese Night Market Bowl -->
        <g class="tm-cg-bounce" style="transform-origin:160px 112px;">
          <path d="M96,88 L224,88 C220,132 194,148 160,148 C126,148 100,132 96,88 Z" fill="#dc2626" stroke="#fde047" stroke-width="2.8"/>
          <ellipse cx="160" cy="88" rx="64" ry="14" fill="#fef3c7" stroke="#f59e0b" stroke-width="2"/>
          <circle cx="138" cy="87" r="9" fill="#f97316"/>
          <circle cx="178" cy="88" r="10" fill="#b45309"/>
          <circle cx="158" cy="86" r="7" fill="#22c55e"/>
          <line x1="188" y1="86" x2="246" y2="54" stroke="#fde68a" stroke-width="4" stroke-linecap="round"/>
          <line x1="194" y1="92" x2="254" y2="64" stroke="#f59e0b" stroke-width="4" stroke-linecap="round"/>
        </g>
        ${hasCashGain ? `
          <!-- Sparkling +$ Coins Bouncing Up (Saved/Earned Money!) -->
          <g class="tm-cg-rise">
            <circle cx="282" cy="112" r="17" fill="#facc15" stroke="#fef9c3" stroke-width="2.5"/>
            <text x="282" y="118" text-anchor="middle" font-size="16" font-weight="900" fill="#92400e">$</text>
            <circle cx="308" cy="82" r="13" fill="#fde047" stroke="#fffbeb" stroke-width="2"/>
            <text x="308" y="87" text-anchor="middle" font-size="13" font-weight="900" fill="#92400e">$</text>
            <text x="284" y="54" text-anchor="middle" font-size="22" font-weight="900" fill="#fef08a" stroke="#92400e" stroke-width="1">+$!</text>
          </g>
        ` : `
          <!-- Energy Boost Chevrons -->
          <g class="tm-cg-pulse" fill="none" stroke="#fde047" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="268,104 286,86 268,68"/>
            <polyline points="286,104 304,86 286,68"/>
          </g>
        `}
      `;
    }

    case 'hot_spring':
      return `
        <rect width="360" height="176" fill="rgba(6,95,70,0.34)"/>
        <!-- Rising Healing Steam -->
        <g class="tm-cg-float" fill="none" stroke="#a7f3d0" stroke-width="3.5" stroke-linecap="round" opacity="0.85">
          <path d="M136,74 Q126,52 138,34"/>
          <path d="M180,68 Q170,44 182,22"/>
          <path d="M224,74 Q214,52 226,34"/>
        </g>
        <!-- Wooden Hot Spring Tub -->
        <g class="tm-cg-bounce" style="transform-origin:180px 118px;">
          <rect x="96" y="92" width="168" height="58" rx="14" fill="#92400e" stroke="#fde68a" stroke-width="2.5"/>
          <ellipse cx="180" cy="92" rx="84" ry="18" fill="#38bdf8" stroke="#fef3c7" stroke-width="2.5"/>
          <ellipse cx="180" cy="92" rx="64" ry="11" fill="#7dd3fc" opacity="0.55"/>
          <rect x="218" y="78" width="26" height="16" rx="4" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.5"/>
        </g>
        <!-- Sparkles -->
        <g class="tm-cg-pulse" fill="#6ee7b7">
          <circle cx="84" cy="60" r="6"/>
          <circle cx="278" cy="58" r="7"/>
          <circle cx="294" cy="108" r="5"/>
        </g>
      `;

    case 'speed_ticket':
      return `
        <rect width="360" height="176" fill="rgba(136,19,55,0.34)"/>
        <!-- Speed Camera Strobe Flash -->
        <g class="tm-cg-siren" transform="translate(96,86)">
          <polygon points="0,-40 10,-12 38,-18 15,4 36,24 8,14 0,42 -8,14 -36,24 -15,4 -38,-18 -10,-12" fill="#fef08a" opacity="0.9"/>
          <rect x="-22" y="-18" width="44" height="36" rx="8" fill="#1e293b" stroke="#e2e8f0" stroke-width="2.2"/>
          <circle cx="0" cy="0" r="11" fill="#38bdf8" stroke="#ffffff" stroke-width="2"/>
        </g>
        <!-- Red Fine Ticket -->
        <g class="tm-cg-shake" transform="translate(202,94) rotate(6)">
          <rect x="-46" y="-34" width="92" height="68" rx="8" fill="#fee2e2" stroke="#dc2626" stroke-width="2.8"/>
          <rect x="-46" y="-34" width="92" height="19" rx="6" fill="#dc2626"/>
          <text x="0" y="-20" text-anchor="middle" font-size="11.5" font-weight="900" fill="#fff">超速罰單</text>
          <text x="0" y="10" text-anchor="middle" font-size="18" font-weight="900" fill="#991b1b">-罰鍰!</text>
          <line x1="-30" y1="21" x2="30" y2="21" stroke="#f87171" stroke-width="2"/>
        </g>
        <!-- Flying Bill Out -->
        <g class="tm-cg-fly-away" transform="translate(284,48) rotate(16)">
          <rect x="-24" y="-12" width="48" height="24" rx="4" fill="#38bdf8" stroke="#e0f2fe" stroke-width="1.6"/>
          <text x="0" y="4" text-anchor="middle" font-size="11" font-weight="900" fill="#fff">-$1000</text>
        </g>
      `;

    case 'wallet_stolen':
      return `
        <rect width="360" height="176" fill="rgba(69,10,10,0.48)"/>
        <!-- Motion Speed Lines -->
        <g class="tm-cg-wind" stroke="#fca5a5" stroke-width="2.6" stroke-linecap="round" opacity="0.72">
          <line x1="24" y1="54" x2="108" y2="54"/>
          <line x1="18" y1="88" x2="94" y2="88"/>
          <line x1="34" y1="122" x2="112" y2="122"/>
        </g>
        <!-- Victim's Shocked Empty Pocket / Dropped Coins on Left -->
        <g transform="translate(66,112)">
          <path d="M-24,-18 L24,-18 L20,20 Q0,30 -20,20 Z" fill="#334155" stroke="#94a3b8" stroke-width="2.2" stroke-dasharray="4 3"/>
          <text x="0" y="5" text-anchor="middle" font-size="13" font-weight="900" fill="#fca5a5">空!</text>
          <text x="0" y="-28" text-anchor="middle" font-size="22" font-weight="900" fill="#fde047" class="tm-cg-pulse">?!</text>
        </g>
        <!-- Sneaky Masked Pickpocket Running Away With Stolen Wallet -->
        <g class="tm-cg-run-away">
          <!-- Running Legs -->
          <path d="M188,120 L166,150 M200,120 L226,146" stroke="#0f172a" stroke-width="7" stroke-linecap="round"/>
          <!-- Striped Bandit Torso -->
          <rect x="172" y="78" width="42" height="46" rx="12" fill="#1e293b" stroke="#cbd5e1" stroke-width="2"/>
          <line x1="174" y1="92" x2="212" y2="92" stroke="#f8fafc" stroke-width="4"/>
          <line x1="174" y1="106" x2="212" y2="106" stroke="#f8fafc" stroke-width="4"/>
          <!-- Bandit Head + Beanie + Eye Mask -->
          <circle cx="196" cy="56" r="21" fill="#fde68a" stroke="#0f172a" stroke-width="2"/>
          <path d="M174,50 C176,30 216,30 218,50 Z" fill="#0f172a"/>
          <rect x="175" y="48" width="42" height="12" rx="6" fill="#0f172a"/>
          <ellipse cx="188" cy="54" rx="4.5" ry="2.8" fill="#ffffff"/>
          <ellipse cx="204" cy="54" rx="4.5" ry="2.8" fill="#ffffff"/>
          <circle cx="189.5" cy="54" r="1.6" fill="#0f172a"/>
          <circle cx="205.5" cy="54" r="1.6" fill="#0f172a"/>
          <!-- Arm Clutching Stolen Brown Wallet + Sticking-Out NT$1000 Bill -->
          <path d="M210,92 L242,88" stroke="#1e293b" stroke-width="8" stroke-linecap="round"/>
          <g transform="translate(264,84) rotate(-14)">
            <rect x="-18" y="-26" width="44" height="22" rx="3" fill="#38bdf8" stroke="#e0f2fe" stroke-width="1.6"/>
            <text x="4" y="-11" text-anchor="middle" font-size="10" font-weight="900" fill="#fff">$1000</text>
            <rect x="-26" y="-12" width="54" height="36" rx="7" fill="#92400e" stroke="#fde68a" stroke-width="2.2"/>
            <rect x="10" y="-1" width="18" height="13" rx="4" fill="#b45309" stroke="#fde68a" stroke-width="1.6"/>
            <circle cx="18" cy="5.5" r="2.8" fill="#fef08a"/>
            <text x="-8" y="12" text-anchor="middle" font-size="15" font-weight="900" fill="#fde047">$</text>
          </g>
        </g>
        <!-- Spilling Coins & -$ Callout -->
        <g class="tm-cg-float">
          <circle cx="132" cy="134" r="9" fill="#facc15" stroke="#fef9c3" stroke-width="1.8"/>
          <text x="132" y="138" text-anchor="middle" font-size="10" font-weight="900" fill="#92400e">$</text>
          <circle cx="152" cy="118" r="7" fill="#fde047" stroke="#fffbeb" stroke-width="1.5"/>
          <text x="308" y="42" text-anchor="middle" font-size="22" font-weight="900" fill="#fda4af">-$$!</text>
        </g>
      `;

    case 'cash_loss':
      return `
        <rect width="360" height="176" fill="rgba(136,19,55,0.4)"/>
        <!-- Downward Loss Arrows Backdrop -->
        <g fill="none" stroke="rgba(253,164,175,0.28)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">
          <polyline points="42,40 42,96"/>
          <polyline points="30,82 42,96 54,82"/>
          <polyline points="318,46 318,102"/>
          <polyline points="306,88 318,102 330,88"/>
        </g>
        <!-- Upside-Down Shaking Open Wallet -->
        <g class="tm-cg-shake" style="transform-origin:112px 124px;">
          <g transform="translate(112,126) rotate(-18)">
            <rect x="-44" y="-26" width="88" height="52" rx="10" fill="#78350f" stroke="#fde68a" stroke-width="2.6"/>
            <path d="M-40,-16 L40,-16 L34,4 L-34,4 Z" fill="#451a03"/>
            <rect x="16" y="-2" width="28" height="18" rx="5" fill="#92400e" stroke="#fde68a" stroke-width="1.8"/>
            <circle cx="28" cy="7" r="3.5" fill="#fef08a"/>
            <text x="-12" y="14" text-anchor="middle" font-size="14" font-weight="900" fill="#fca5a5">空空</text>
          </g>
        </g>
        <!-- Winged NT$1000 Bills Literally Flying Away! -->
        <g class="tm-cg-fly-away">
          <g transform="translate(186,74) rotate(-20)">
            <!-- Cartoon Wings -->
            <path d="M-26,-6 C-48,-24 -52,-2 -26,4 Z" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1.5"/>
            <path d="M26,-6 C48,-24 52,-2 26,4 Z" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1.5"/>
            <rect x="-28" y="-14" width="56" height="28" rx="4" fill="#38bdf8" stroke="#e0f2fe" stroke-width="1.8"/>
            <text x="0" y="5" text-anchor="middle" font-size="12" font-weight="900" fill="#fff">$1000</text>
          </g>
          <g transform="translate(262,46) rotate(-12)">
            <path d="M-22,-5 C-40,-20 -44,-2 -22,3 Z" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1.4"/>
            <path d="M22,-5 C40,-20 44,-2 22,3 Z" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1.4"/>
            <rect x="-24" y="-12" width="48" height="24" rx="4" fill="#60a5fa" stroke="#ffffff" stroke-width="1.6"/>
            <text x="0" y="4" text-anchor="middle" font-size="10.5" font-weight="900" fill="#fff">$1000</text>
          </g>
        </g>
        <!-- Scattering Gold Coins & Bold -$ Callout -->
        <g class="tm-cg-float">
          <circle cx="240" cy="116" r="11" fill="#facc15" stroke="#fef9c3" stroke-width="2"/>
          <text x="240" y="120" text-anchor="middle" font-size="11" font-weight="900" fill="#92400e">$</text>
          <circle cx="276" cy="134" r="9" fill="#fde047" stroke="#fffbeb" stroke-width="1.8"/>
          <text x="276" y="138" text-anchor="middle" font-size="9.5" font-weight="900" fill="#92400e">$</text>
          <text x="284" y="96" text-anchor="middle" font-size="22" font-weight="900" fill="#fda4af">-$$!</text>
        </g>
      `;

    case 'snack_spend':
      return `
        <rect width="360" height="176" fill="rgba(154,52,18,0.38)"/>
        <!-- Night Market Red Lantern Glow -->
        <g class="tm-cg-float">
          <ellipse cx="48" cy="46" rx="15" ry="19" fill="#dc2626" stroke="#fde047" stroke-width="1.8"/>
          <text x="48" y="51" text-anchor="middle" font-size="12" font-weight="900" fill="#fef08a">味</text>
        </g>
        <!-- Rising Delicious Steam -->
        <g class="tm-cg-float" fill="none" stroke="#fed7aa" stroke-width="2.8" stroke-linecap="round" opacity="0.82">
          <path d="M112,72 Q104,54 114,38"/>
          <path d="M142,68 Q134,50 144,32"/>
          <path d="M172,72 Q164,54 174,38"/>
        </g>
        <!-- Taiwanese Local Street Food Platter (Steaming Bowl + Grilled Skewer + Drink) -->
        <g class="tm-cg-bounce" style="transform-origin:144px 116px;">
          <!-- Bubble Tea Cup Behind -->
          <g transform="translate(88,108)">
            <line x1="2" y1="-34" x2="6" y2="-16" stroke="#f43f5e" stroke-width="4.5" stroke-linecap="round"/>
            <polygon points="-16,-16 16,-16 12,26 -12,26" fill="#fde68a" stroke="#fffbeb" stroke-width="1.8"/>
            <circle cx="-4" cy="18" r="3" fill="#451a03"/>
            <circle cx="4" cy="19" r="3" fill="#451a03"/>
          </g>
          <!-- Steaming Snack Bowl -->
          <path d="M98,94 L196,94 C192,130 172,144 147,144 C122,144 102,130 98,94 Z" fill="#dc2626" stroke="#fde047" stroke-width="2.4"/>
          <ellipse cx="147" cy="94" rx="49" ry="11" fill="#fef3c7" stroke="#f59e0b" stroke-width="1.8"/>
          <circle cx="132" cy="93" r="7" fill="#f97316"/>
          <circle cx="160" cy="94" r="7.5" fill="#b45309"/>
          <circle cx="146" cy="92" r="5.5" fill="#22c55e"/>
          <!-- Grilled Skewer (串燒/花枝丸) -->
          <g transform="translate(198,86) rotate(32)">
            <line x1="0" y1="-28" x2="0" y2="30" stroke="#fde68a" stroke-width="3" stroke-linecap="round"/>
            <circle cx="0" cy="-14" r="8" fill="#d97706" stroke="#fef3c7" stroke-width="1.5"/>
            <circle cx="0" cy="2" r="8" fill="#b45309" stroke="#fef3c7" stroke-width="1.5"/>
          </g>
        </g>
        <!-- Small Wallet Paying Coins Out (-$) -->
        <g transform="translate(274,118) rotate(-10)">
          <rect x="-28" y="-18" width="56" height="36" rx="7" fill="#78350f" stroke="#fde68a" stroke-width="2.2"/>
          <rect x="10" y="-4" width="18" height="12" rx="4" fill="#92400e" stroke="#fde68a" stroke-width="1.5"/>
          <circle cx="18" cy="2" r="2.4" fill="#fef08a"/>
        </g>
        <g class="tm-cg-fly-away">
          <circle cx="256" cy="72" r="11" fill="#facc15" stroke="#fef9c3" stroke-width="2"/>
          <text x="256" y="76" text-anchor="middle" font-size="11" font-weight="900" fill="#92400e">$</text>
          <circle cx="294" cy="56" r="9.5" fill="#fde047" stroke="#fffbeb" stroke-width="1.8"/>
          <text x="294" y="60" text-anchor="middle" font-size="10" font-weight="900" fill="#92400e">$</text>
          <text x="298" y="38" text-anchor="middle" font-size="18" font-weight="900" fill="#fda4af">-$</text>
        </g>
      `;

    case 'windfall_cash':
      return `
        <defs>
          <radialGradient id="cgWindfallGlow" cx="50%" cy="55%" r="58%">
            <stop offset="0%" stop-color="#fef08a" stop-opacity="0.9"/>
            <stop offset="55%" stop-color="#f59e0b" stop-opacity="0.38"/>
            <stop offset="100%" stop-color="#78350f" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <rect width="360" height="176" fill="url(#cgWindfallGlow)"/>
        <!-- Sunburst Rays -->
        <g class="tm-cg-spin-slow" style="transform-origin:180px 104px;" opacity="0.32">
          ${Array.from({ length: 10 }, (_, i) => `<polygon points="180,104 ${180 + Math.cos((i * 36 - 8) * Math.PI / 180) * 180},${104 + Math.sin((i * 36 - 8) * Math.PI / 180) * 180} ${180 + Math.cos((i * 36 + 8) * Math.PI / 180) * 180},${104 + Math.sin((i * 36 + 8) * Math.PI / 180) * 180}" fill="#fde047"/>`).join('')}
        </g>
        <!-- Raining NT$1000 Bills Pouring Into Wallet -->
        <g class="tm-cg-fall">
          <g transform="translate(88,28) rotate(-18)">
            <rect width="54" height="26" rx="4" fill="#38bdf8" stroke="#e0f2fe" stroke-width="1.6"/>
            <text x="27" y="17" text-anchor="middle" font-size="11" font-weight="900" fill="#fff">$1000</text>
          </g>
          <g transform="translate(154,14) rotate(6)">
            <rect width="58" height="28" rx="4" fill="#60a5fa" stroke="#ffffff" stroke-width="1.8"/>
            <text x="29" y="18" text-anchor="middle" font-size="11.5" font-weight="900" fill="#fff">$1000</text>
          </g>
          <g transform="translate(226,30) rotate(20)">
            <rect width="54" height="26" rx="4" fill="#38bdf8" stroke="#e0f2fe" stroke-width="1.6"/>
            <text x="27" y="17" text-anchor="middle" font-size="11" font-weight="900" fill="#fff">$1000</text>
          </g>
        </g>
        <!-- Overflowing Gold Coin Stacks & Lucky Bag -->
        <g class="tm-cg-bounce" style="transform-origin:180px 116px;">
          <!-- Left Coin Stack -->
          <ellipse cx="104" cy="136" rx="22" ry="7" fill="#eab308" stroke="#fef08a" stroke-width="1.5"/>
          <ellipse cx="104" cy="126" rx="22" ry="7" fill="#facc15" stroke="#fef9c3" stroke-width="1.5"/>
          <ellipse cx="104" cy="116" rx="22" ry="7" fill="#fde047" stroke="#fffbeb" stroke-width="1.5"/>
          <!-- Right Coin Stack -->
          <ellipse cx="256" cy="136" rx="22" ry="7" fill="#eab308" stroke="#fef08a" stroke-width="1.5"/>
          <ellipse cx="256" cy="126" rx="22" ry="7" fill="#facc15" stroke="#fef9c3" stroke-width="1.5"/>
          <ellipse cx="256" cy="116" rx="22" ry="7" fill="#fde047" stroke="#fffbeb" stroke-width="1.5"/>
          <ellipse cx="256" cy="106" rx="22" ry="7" fill="#fef08a" stroke="#ffffff" stroke-width="1.5"/>
          <!-- Center Bursting Treasure Pouch -->
          <path d="M150,64 L210,64 L200,80 L160,80 Z" fill="#dc2626" stroke="#fde047" stroke-width="2"/>
          <path d="M156,78 C126,90 126,148 180,148 C234,148 234,90 204,78 Z" fill="#dc2626" stroke="#fde047" stroke-width="2.8"/>
          <rect x="154" y="74" width="52" height="8" rx="4" fill="#facc15"/>
          <circle cx="180" cy="114" r="20" fill="#facc15" stroke="#fffbeb" stroke-width="2.2"/>
          <text x="180" y="121" text-anchor="middle" font-size="20" font-weight="900" fill="#991b1b">賺</text>
        </g>
        <!-- Bold Rising +$$ Sparkles -->
        <g class="tm-cg-rise">
          <text x="64" y="84" text-anchor="middle" font-size="22" font-weight="900" fill="#fef08a" stroke="#92400e" stroke-width="1">+$</text>
          <text x="298" y="80" text-anchor="middle" font-size="22" font-weight="900" fill="#fef08a" stroke="#92400e" stroke-width="1">+$$</text>
        </g>
      `;

    case 'mystery_dodge':
      return `
        <rect width="360" height="176" fill="rgba(8,145,178,0.32)"/>
        <g stroke="#67e8f9" stroke-width="2.5" stroke-linecap="round" opacity="0.65" class="tm-cg-wind">
          <line x1="20" y1="54" x2="112" y2="54"/>
          <line x1="40" y1="120" x2="146" y2="120"/>
          <line x1="226" y1="42" x2="338" y2="42"/>
        </g>
        <g class="tm-cg-fly-up">
          <circle cx="180" cy="88" r="46" fill="none" stroke="#22d3ee" stroke-width="3" stroke-dasharray="10 6"/>
          <polygon points="180,38 194,76 232,88 194,100 180,138 166,100 128,88 166,76" fill="#fef08a" stroke="#0284c7" stroke-width="2.5"/>
          <text x="180" y="95" text-anchor="middle" font-size="22" font-weight="900" fill="#0f172a">閃!</text>
        </g>
      `;

    case 'flavor_sightseeing':
    default:
      return `
        <defs>
          <linearGradient id="cgPostcardSky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.45"/>
            <stop offset="100%" stop-color="#34d399" stop-opacity="0.34"/>
          </linearGradient>
        </defs>
        <rect width="360" height="176" fill="url(#cgPostcardSky)"/>
        <!-- Warm Sun & Coastal Breeze -->
        <circle cx="278" cy="46" r="22" fill="#fde047" class="tm-cg-pulse"/>
        <path d="M0,138 Q90,124 180,138 T360,138 L360,176 L0,176 Z" fill="#0284c7" opacity="0.48"/>
        <!-- Scenic Taiwan Rail Train Passing By -->
        <g class="tm-cg-drive">
          <rect x="64" y="88" width="224" height="42" rx="12" fill="#f8fafc" stroke="#cbd5e1" stroke-width="2.2"/>
          <rect x="64" y="112" width="224" height="10" fill="#f97316"/>
          <g fill="#38bdf8" stroke="#0284c7" stroke-width="1.2">
            <rect x="86" y="96" width="28" height="14" rx="3"/>
            <rect x="124" y="96" width="28" height="14" rx="3"/>
            <rect x="162" y="96" width="28" height="14" rx="3"/>
            <rect x="200" y="96" width="28" height="14" rx="3"/>
            <rect x="238" y="96" width="32" height="14" rx="4"/>
          </g>
          <circle cx="96" cy="134" r="6" fill="#1e293b"/>
          <circle cx="144" cy="134" r="6" fill="#1e293b"/>
          <circle cx="210" cy="134" r="6" fill="#1e293b"/>
          <circle cx="256" cy="134" r="6" fill="#1e293b"/>
        </g>
        <!-- Travel Camera Badge -->
        <g class="tm-cg-float" transform="translate(86,52)">
          <rect x="-18" y="-12" width="36" height="24" rx="6" fill="#1e293b" stroke="#fef08a" stroke-width="1.8"/>
          <circle cx="0" cy="0" r="7" fill="#38bdf8" stroke="#fff" stroke-width="1.5"/>
          <circle cx="11" cy="-6" r="2.5" fill="#fde047"/>
        </g>
      `;
  }
}

export function renderCgSceneSvg(kind, cue = {}) {
  const safeKind = TM_CG_SCENE_META[kind] ? kind : 'flavor_sightseeing';
  const body = renderSceneBody(safeKind, cue);
  return `<svg class="tm-cg-svg" viewBox="0 0 360 176" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${body}</svg>`;
}

export function getCgSceneMeta(kind) {
  return TM_CG_SCENE_META[kind] || TM_CG_SCENE_META.flavor_sightseeing;
}
