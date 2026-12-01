/**
 * Authentic woodblock-inspired SVG artwork for all 48 Hanafuda (花札) cards.
 * Pure, DOM-free module returning crisp vector markup for viewBox="0 0 80 104".
 *
 * Visual hierarchy:
 * - Chaff (素/渣): Understated, calm month-specific flower/plant silhouettes on warm paper.
 * - Ribbon (短冊): Month botanical backdrop + distinct Red Poetry (赤短), Blue (青短), or Plain (素短) scroll.
 * - Animal (種札): Month botanical backdrop + unmistakable focal animal/object (豬/鹿/蝶/酒/鶯/杜鵑/八橋/雁/燕).
 * - Bright (光札): Radiant gold-accented woodblock scenes (日鶴/櫻幕/芒月/柳雨道風/桐鳳凰).
 */

export const HANAFUDA_ART_VIEWBOX = '0 0 80 104';

export const MONTH_ACCENTS = Object.freeze([
  '',
  '#15803d', // 1月 松 Pine
  '#be185d', // 2月 梅 Plum
  '#e11d48', // 3月 櫻 Cherry
  '#7c3aed', // 4月 藤 Wisteria
  '#4338ca', // 5月 菖蒲 Iris
  '#db2777', // 6月 牡丹 Peony
  '#b45309', // 7月 萩 Bush Clover
  '#334155', // 8月 芒 Susuki
  '#d97706', // 9月 菊 Chrysanthemum
  '#c2410c', // 10月 楓 Maple
  '#0f766e', // 11月 柳 Willow
  '#7e22ce', // 12月 桐 Paulownia
]);

// --- Reusable Botanical Primitives ---

function pineFan(cx, cy, s = 1, rot = 0, soft = false) {
  const dark = soft ? '#2f6f47' : '#14532d';
  const mid = soft ? '#3f8558' : '#166534';
  const hi = soft ? '#5fa074' : '#22c55e';
  return `<g transform="translate(${cx} ${cy}) rotate(${rot}) scale(${s})">
    <path d="M0 0 L-16 -10 M0 0 L-12 -16 M0 0 L-5 -19 M0 0 L2 -20 M0 0 L9 -18 M0 0 L15 -13 M0 0 L17 -6" stroke="${dark}" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M0 0 L-13 -13 M0 0 L-8 -18 M0 0 L0 -20 M0 0 L7 -18 M0 0 L13 -14" stroke="${mid}" stroke-width="1.6" stroke-linecap="round"/>
    <path d="M0 -3 L-6 -15 M0 -3 L1 -17 M0 -3 L8 -14" stroke="${hi}" stroke-width="0.9" stroke-linecap="round" opacity="0.65"/>
    <circle cx="0" cy="0" r="2.2" fill="#713f12"/>
  </g>`;
}

function plumBlossom(cx, cy, r = 6.5, color = '#e11d48', soft = false) {
  const fill = soft ? '#f47292' : color;
  const stroke = soft ? '#be185d' : '#881337';
  const petals = [0, 72, 144, 216, 288].map((deg) => {
    const rad = (deg * Math.PI) / 180;
    const px = (cx + Math.cos(rad) * r * 0.62).toFixed(1);
    const py = (cy + Math.sin(rad) * r * 0.62).toFixed(1);
    return `<circle cx="${px}" cy="${py}" r="${(r * 0.52).toFixed(1)}" fill="${fill}" stroke="${stroke}" stroke-width="0.6"/>`;
  }).join('');
  return `<g>${petals}<circle cx="${cx}" cy="${cy}" r="${(r * 0.28).toFixed(1)}" fill="#fef08a"/><circle cx="${cx}" cy="${cy}" r="${(r * 0.12).toFixed(1)}" fill="#b45309"/></g>`;
}

function sakuraBlossom(cx, cy, r = 7, soft = false) {
  const fill = soft ? '#fbcfe8' : '#fda4af';
  const stroke = soft ? '#db7093' : '#e11d48';
  const petals = [0, 72, 144, 216, 288].map((deg) => (
    `<path d="M0 0 C-3 -2 -4.2 -6.5 -1.4 -8.2 L0 -6.4 L1.4 -8.2 C4.2 -6.5 3 -2 0 0 Z" transform="rotate(${deg})" fill="${fill}" stroke="${stroke}" stroke-width="0.55"/>`
  )).join('');
  const s = (r / 8).toFixed(2);
  return `<g transform="translate(${cx} ${cy}) scale(${s})">${petals}<circle cx="0" cy="0" r="1.8" fill="#be123c"/><circle cx="0" cy="0" r="0.8" fill="#fef08a"/></g>`;
}

function wisteriaCluster(x, y, drops = 5, soft = false) {
  const c1 = soft ? '#8b5cf6' : '#6d28d9';
  const c2 = soft ? '#a78bfa' : '#8b5cf6';
  const c3 = soft ? '#c4b5fd' : '#c4b5fd';
  let out = `<path d="M${x} ${y} V${y + drops * 7.5}" stroke="#4c1d95" stroke-width="1.2" opacity="0.65"/>`;
  for (let i = 0; i < drops; i += 1) {
    const cy = y + 5 + i * 7.2;
    const spread = Math.max(2.2, 6.2 - i * 0.7);
    const rx = Math.max(2.3, 4.1 - i * 0.35);
    const ry = Math.max(2.8, 4.6 - i * 0.3);
    const fill = i < 2 ? c1 : (i < 4 ? c2 : c3);
    out += `<ellipse cx="${(x - spread).toFixed(1)}" cy="${cy.toFixed(1)}" rx="${rx.toFixed(1)}" ry="${ry.toFixed(1)}" fill="${fill}"/>`;
    out += `<ellipse cx="${(x + spread).toFixed(1)}" cy="${cy.toFixed(1)}" rx="${rx.toFixed(1)}" ry="${ry.toFixed(1)}" fill="${fill}"/>`;
    out += `<ellipse cx="${x}" cy="${(cy + 1.5).toFixed(1)}" rx="${(rx * 0.9).toFixed(1)}" ry="${(ry * 0.9).toFixed(1)}" fill="${i % 2 === 0 ? c2 : c3}"/>`;
  }
  return `<g>${out}</g>`;
}

function irisBlossom(cx, cy, s = 1, soft = false) {
  const outer = soft ? '#6366f1' : '#4338ca';
  const inner = soft ? '#818cf8' : '#6366f1';
  const stroke = soft ? '#4338ca' : '#1e1b4b';
  return `<g transform="translate(${cx} ${cy}) scale(${s})">
    <path d="M0 4 C-8 2 -12 7 -8 12 C-4 13 -1 8 0 4 Z" fill="${outer}" stroke="${stroke}" stroke-width="0.6"/>
    <path d="M0 4 C8 2 12 7 8 12 C4 13 1 8 0 4 Z" fill="${outer}" stroke="${stroke}" stroke-width="0.6"/>
    <path d="M0 3 C-5 -6 -3 -13 0 -14 C3 -13 5 -6 0 3 Z" fill="${inner}" stroke="${stroke}" stroke-width="0.6"/>
    <path d="M-4 6 L0 3 L4 6" stroke="#fde047" stroke-width="1.3" fill="none" stroke-linecap="round"/>
  </g>`;
}

function peonyBlossom(cx, cy, r = 12, soft = false) {
  const p1 = soft ? '#e879a0' : '#db2777';
  const p2 = soft ? '#f4a4c0' : '#f43f5e';
  const p3 = soft ? '#fbcfe8' : '#fda4af';
  const stroke = soft ? '#9d174d' : '#831843';
  const ring = (count, dist, pr, fill) => Array.from({ length: count }, (_, i) => {
    const a = (i / count) * Math.PI * 2;
    return `<circle cx="${(cx + Math.cos(a) * dist).toFixed(1)}" cy="${(cy + Math.sin(a) * dist).toFixed(1)}" r="${pr.toFixed(1)}" fill="${fill}" stroke="${stroke}" stroke-width="0.5"/>`;
  }).join('');
  return `<g>
    ${ring(7, r * 0.56, r * 0.44, p1)}
    ${ring(6, r * 0.34, r * 0.34, p2)}
    ${ring(5, r * 0.16, r * 0.24, p3)}
    <circle cx="${cx}" cy="${cy}" r="${(r * 0.22).toFixed(1)}" fill="#facc15"/>
  </g>`;
}

function chrysanthemumBlossom(cx, cy, r = 12, color = '#eab308', inner = '#fef08a', stroke = '#92400e') {
  const petals = Array.from({ length: 12 }, (_, i) => {
    const deg = i * 30;
    return `<ellipse cx="0" cy="${(-r * 0.58).toFixed(1)}" rx="${(r * 0.22).toFixed(1)}" ry="${(r * 0.46).toFixed(1)}" transform="rotate(${deg})" fill="${color}" stroke="${stroke}" stroke-width="0.5"/>`;
  }).join('');
  const innerPetals = Array.from({ length: 8 }, (_, i) => {
    const deg = i * 45 + 15;
    return `<ellipse cx="0" cy="${(-r * 0.34).toFixed(1)}" rx="${(r * 0.16).toFixed(1)}" ry="${(r * 0.28).toFixed(1)}" transform="rotate(${deg})" fill="${inner}"/>`;
  }).join('');
  return `<g transform="translate(${cx} ${cy})">${petals}${innerPetals}<circle cx="0" cy="0" r="${(r * 0.22).toFixed(1)}" fill="#b45309"/></g>`;
}

function mapleLeaf(cx, cy, s = 1, rot = 0, fill = '#dc2626', stroke = '#7f1d1d') {
  return `<g transform="translate(${cx} ${cy}) rotate(${rot}) scale(${s})">
    <path d="M0 9 L0 2 L-7 5 L-5 0 L-11 -2 L-4 -4 L-6 -10 L-1 -6 L0 -13 L1 -6 L6 -10 L4 -4 L11 -2 L5 0 L7 5 L0 2 Z" fill="${fill}" stroke="${stroke}" stroke-width="0.65" stroke-linejoin="round"/>
  </g>`;
}

function paulowniaPlant(yShift = 0, { soft = false, goldTint = false } = {}) {
  const leaf = soft ? '#2f6f47' : '#166534';
  const leafDark = soft ? '#1f4e32' : '#14532d';
  const flower = soft ? '#9366cc' : '#7e22ce';
  const flowerHi = soft ? '#c4a7e7' : '#a855f7';
  const vein = soft ? '#86efac' : '#4ade80';
  const spike = (x, topY, count) => {
    let s = `<path d="M${x} ${topY} V${topY + count * 6.5 + 8}" stroke="${leafDark}" stroke-width="1.5"/>`;
    for (let i = 0; i < count; i += 1) {
      const cy = topY + 2 + i * 6;
      const rx = 2.8 + i * 0.35;
      s += `<ellipse cx="${x - 3.6}" cy="${cy}" rx="${rx.toFixed(1)}" ry="2.6" fill="${i === 0 ? flowerHi : flower}"/>`;
      s += `<ellipse cx="${x + 3.6}" cy="${cy}" rx="${rx.toFixed(1)}" ry="2.6" fill="${i === 0 ? flowerHi : flower}"/>`;
    }
    return s;
  };
  return `<g transform="translate(0 ${yShift})">
    ${goldTint ? `<path d="M6 94 Q40 82 74 94 L74 104 L6 104 Z" fill="#f59e0b" opacity="0.28"/>` : ''}
    ${spike(22, 34, 4)}
    ${spike(40, 22, 5)}
    ${spike(58, 34, 4)}
    <!-- Three signature broad paulownia leaves -->
    <path d="M40 94 C18 92 8 78 14 66 C20 58 32 66 40 76 Z" fill="${leaf}" stroke="${leafDark}" stroke-width="0.9"/>
    <path d="M40 94 C62 92 72 78 66 66 C60 58 48 66 40 76 Z" fill="${leaf}" stroke="${leafDark}" stroke-width="0.9"/>
    <path d="M40 96 C26 84 24 64 40 56 C56 64 54 84 40 96 Z" fill="${leaf}" stroke="${leafDark}" stroke-width="0.9"/>
    <path d="M40 94 L40 62 M40 88 L20 71 M40 88 L60 71" stroke="${vein}" stroke-width="1" opacity="0.55" stroke-linecap="round"/>
  </g>`;
}

// --- Month Botanical Layer (shared across chaff, ribbon, animal, bright) ---

function renderMonthPlant(month, { role = 'chaff', variant = 0 } = {}) {
  const soft = role === 'chaff';
  const flip = variant === 1 ? ' transform="translate(80 0) scale(-1 1)"' : '';

  switch (month) {
    case 1: // 松 Pine
      return `<g data-plant="1"${flip}>
        <path d="M-2 92 Q24 72 44 76 T82 64" fill="none" stroke="${soft ? '#8b5e34' : '#713f12'}" stroke-width="${soft ? 5 : 6}" stroke-linecap="round"/>
        <path d="M18 78 Q22 52 14 34" fill="none" stroke="${soft ? '#8b5e34' : '#713f12'}" stroke-width="4" stroke-linecap="round"/>
        ${pineFan(16, 40, soft ? 0.95 : 1.05, -18, soft)}
        ${pineFan(56, 72, soft ? 0.95 : 1.05, 16, soft)}
        ${pineFan(32, 86, soft ? 0.85 : 0.95, 5, soft)}
        ${soft ? pineFan(64, 44, 0.78, 25, true) : ''}
      </g>`;

    case 2: // 梅 Plum
      return `<g data-plant="2"${flip}>
        <path d="M-2 86 Q20 74 32 54 T76 28" fill="none" stroke="${soft ? '#78462c' : '#5c2d16'}" stroke-width="4.5" stroke-linecap="round"/>
        <path d="M26 62 Q48 64 68 78" fill="none" stroke="${soft ? '#78462c' : '#5c2d16'}" stroke-width="3.2" stroke-linecap="round"/>
        ${plumBlossom(18, 72, soft ? 6.5 : 7, '#e11d48', soft)}
        ${plumBlossom(42, 42, soft ? 7 : 7.5, '#f43f5e', soft)}
        ${plumBlossom(64, 30, soft ? 6 : 6.8, '#e11d48', soft)}
        ${plumBlossom(58, 72, soft ? 5.8 : 6.5, '#fb7185', soft)}
        <circle cx="28" cy="48" r="2.6" fill="#be185d" opacity="0.8"/>
      </g>`;

    case 3: // 櫻 Cherry
      return `<g data-plant="3"${flip}>
        <path d="M-2 26 Q28 24 54 16 T82 22" fill="none" stroke="${soft ? '#7c4d3a' : '#5c2d16'}" stroke-width="4" stroke-linecap="round"/>
        <path d="M20 24 Q14 48 28 66" fill="none" stroke="${soft ? '#7c4d3a' : '#5c2d16'}" stroke-width="2.6" stroke-linecap="round"/>
        ${sakuraBlossom(16, 22, 8, soft)}
        ${sakuraBlossom(42, 18, 9, soft)}
        ${sakuraBlossom(65, 24, 8, soft)}
        ${soft ? sakuraBlossom(26, 56, 8.5, true) + sakuraBlossom(54, 68, 7.5, true) : sakuraBlossom(26, 38, 7, false)}
        <ellipse cx="56" cy="48" rx="3" ry="1.6" transform="rotate(-25 56 48)" fill="#fda4af"/>
        <ellipse cx="18" cy="82" rx="2.8" ry="1.5" transform="rotate(20 18 82)" fill="#fda4af"/>
      </g>`;

    case 4: // 藤 Wisteria
      return `<g data-plant="4"${flip}>
        <path d="M-2 8 Q26 14 54 6 T82 10" fill="none" stroke="${soft ? '#4d3b6b' : '#3b2454'}" stroke-width="4" stroke-linecap="round"/>
        ${wisteriaCluster(16, 8, soft ? 6 : 5, soft)}
        ${wisteriaCluster(42, 6, soft ? 7 : 4, soft)}
        ${wisteriaCluster(64, 8, soft ? 5 : 5, soft)}
        <path d="M28 12 Q32 22 26 28 M52 10 Q56 20 50 26" stroke="${soft ? '#4d7c59' : '#15803d'}" stroke-width="2" fill="none" stroke-linecap="round"/>
      </g>`;

    case 5: // 菖蒲 Iris
      return `<g data-plant="5"${flip}>
        <path d="M0 92 Q20 86 40 92 T80 92 L80 104 L0 104 Z" fill="${soft ? '#bfdbfe' : '#60a5fa'}" opacity="${soft ? 0.55 : 0.7}"/>
        <path d="M16 98 Q12 66 20 34 Q22 66 22 98 Z" fill="${soft ? '#3f8558' : '#15803d'}"/>
        <path d="M36 98 Q38 60 32 28 Q42 58 44 98 Z" fill="${soft ? '#4e9668' : '#16a34a'}"/>
        <path d="M58 98 Q64 66 56 36 Q66 66 66 98 Z" fill="${soft ? '#3f8558' : '#15803d'}"/>
        ${irisBlossom(21, 36, soft ? 0.9 : 0.95, soft)}
        ${irisBlossom(56, 40, soft ? 0.95 : 1, soft)}
        ${soft ? irisBlossom(36, 28, 0.8, true) : ''}
      </g>`;

    case 6: // 牡丹 Peony
      return `<g data-plant="6"${flip}>
        <path d="M8 94 Q16 74 34 78 Q24 94 8 94 Z" fill="${soft ? '#3a7a52' : '#166534'}"/>
        <path d="M72 94 Q64 74 46 78 Q56 94 72 94 Z" fill="${soft ? '#3a7a52' : '#166534'}"/>
        <path d="M22 64 Q40 52 58 64 Q40 76 22 64 Z" fill="${soft ? '#2f6b45' : '#14532d'}"/>
        ${peonyBlossom(25, 76, soft ? 13 : 14, soft)}
        ${peonyBlossom(56, 78, soft ? 11.5 : 12.5, soft)}
        ${soft ? peonyBlossom(42, 48, 11, true) : ''}
      </g>`;

    case 7: // 萩 Bush Clover (flowing weeping arches, never an X)
      return `<g data-plant="7"${flip}>
        <path d="M-2 32 Q26 18 50 42 T78 86" fill="none" stroke="${soft ? '#4c805c' : '#15803d'}" stroke-width="2.2" stroke-linecap="round"/>
        <path d="M-2 54 Q22 44 40 66 T58 98" fill="none" stroke="${soft ? '#58946a' : '#16a34a'}" stroke-width="2" stroke-linecap="round"/>
        <path d="M18 14 Q48 10 74 34" fill="none" stroke="${soft ? '#4c805c' : '#15803d'}" stroke-width="1.9" stroke-linecap="round"/>
        ${[
          [12, 26], [24, 22], [38, 28], [50, 42], [62, 58], [70, 74],
          [14, 50], [28, 54], [40, 68], [48, 82],
          [34, 14], [52, 16], [66, 26],
        ].map(([bx, by], i) => {
          const col = i % 3 === 0 ? (soft ? '#d96b8c' : '#be185d') : (i % 3 === 1 ? (soft ? '#e88b7d' : '#e11d48') : (soft ? '#f0a6b8' : '#fb7185'));
          return `<circle cx="${bx}" cy="${by}" r="${i % 2 === 0 ? 3.4 : 2.8}" fill="${col}"/><circle cx="${bx + 4}" cy="${by - 2.2}" r="2.2" fill="${soft ? '#f6cad6' : '#fda4af'}"/>`;
        }).join('')}
        ${[
          [8, 34, -20], [32, 24, 15], [46, 36, 35], [58, 50, 45],
          [20, 48, 10], [34, 62, 35], [44, 12, 5], [60, 22, 28],
        ].map(([lx, ly, rot]) => `<ellipse cx="${lx}" cy="${ly}" rx="4.6" ry="2.1" transform="rotate(${rot} ${lx} ${ly})" fill="${soft ? '#58946a' : '#16a34a'}"/>`).join('')}
      </g>`;

    case 8: // 芒 Susuki Pampas Grass
      return `<g data-plant="8"${flip}>
        <path d="M0 104 L0 70 Q38 42 80 72 L80 104 Z" fill="${soft ? '#3f3f46' : '#18181b'}"/>
        <path d="M14 78 Q10 54 6 42 M26 70 Q24 46 20 34 M42 66 Q44 44 50 32 M60 72 Q66 52 72 40" fill="none" stroke="${soft ? '#d6c6a5' : '#fef3c7'}" stroke-width="1.8" stroke-linecap="round" opacity="${soft ? 0.85 : 0.7}"/>
        ${soft ? `
          <ellipse cx="6" cy="40" rx="2.5" ry="6" transform="rotate(-14 6 40)" fill="#e7dcc4"/>
          <ellipse cx="20" cy="32" rx="2.5" ry="6.5" transform="rotate(-8 20 32)" fill="#e7dcc4"/>
          <ellipse cx="50" cy="30" rx="2.5" ry="6.5" transform="rotate(12 50 30)" fill="#e7dcc4"/>
          <ellipse cx="72" cy="38" rx="2.5" ry="6" transform="rotate(16 72 38)" fill="#e7dcc4"/>
        ` : ''}
      </g>`;

    case 9: // 菊 Chrysanthemum
      return `<g data-plant="9"${flip}>
        <path d="M12 96 Q24 72 40 84 Q56 72 68 96 Z" fill="${soft ? '#3a7a52' : '#166534'}"/>
        <path d="M18 82 L8 68 L22 70 Z M62 82 L72 68 L58 70 Z" fill="${soft ? '#2f6b45' : '#14532d'}"/>
        ${chrysanthemumBlossom(24, 72, soft ? 13 : 13.5, soft ? '#eab308' : '#f59e0b', '#fef08a', '#92400e')}
        ${chrysanthemumBlossom(56, 76, soft ? 12 : 12.5, soft ? '#e26d5c' : '#dc2626', '#fed7aa', '#7f1d1d')}
        ${soft ? chrysanthemumBlossom(42, 42, 11.5, '#f59e0b', '#fef9c3', '#92400e') : ''}
      </g>`;

    case 10: // 楓 Maple
      return `<g data-plant="10"${flip}>
        <path d="M-2 16 Q32 22 82 14" fill="none" stroke="${soft ? '#7c4d3a' : '#5c2d16'}" stroke-width="3.5" stroke-linecap="round"/>
        ${mapleLeaf(18, 22, soft ? 1 : 1.05, -18, soft ? '#d9534f' : '#dc2626')}
        ${mapleLeaf(44, 18, soft ? 1.05 : 1.1, 10, soft ? '#e07a3c' : '#ea580c')}
        ${mapleLeaf(66, 26, soft ? 0.95 : 1, 24, soft ? '#e6a23c' : '#f59e0b')}
        ${soft ? mapleLeaf(28, 56, 1.1, -10, '#d9534f') + mapleLeaf(56, 74, 1.05, 18, '#e07a3c') : ''}
      </g>`;

    case 11: // 柳 Willow (graceful curving weeping fronds)
      return `<g data-plant="11"${flip}>
        ${soft ? `
          <!-- Classic 11-4 Willow Rainstorm chaff: calm storm cloud + gentle lightning + willow -->
          <path d="M0 0 H80 V26 Q58 34 38 24 Q18 34 0 22 Z" fill="#475569" opacity="0.26"/>
          <path d="M54 20 L44 46 L53 46 L42 74" fill="none" stroke="#eab308" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round" opacity="0.72"/>
          <path d="M16 14 L8 96 M34 10 L26 96 M68 12 L60 96" stroke="#94a3b8" stroke-width="0.9" stroke-dasharray="5 5" opacity="0.5"/>
        ` : ''}
        <path d="M-2 6 Q24 2 48 8 T82 4" fill="none" stroke="${soft ? '#2f6f5e' : '#14532d'}" stroke-width="3" stroke-linecap="round"/>
        <path d="M14 5 Q4 38 12 84 M26 5 Q16 36 22 76 M68 6 Q76 40 66 86" fill="none" stroke="${soft ? '#2f7a68' : '#15803d'}" stroke-width="1.8" stroke-linecap="round"/>
        ${[
          [11, 20, -24], [8, 34, -16], [8, 48, -10], [9, 64, 12], [11, 78, 18],
          [22, 18, -22], [19, 34, -14], [19, 50, 8], [21, 66, 16],
          [71, 22, 24], [72, 38, 16], [71, 54, -12], [68, 72, -18],
        ].map(([wx, wy, rot]) => `<path d="M0 -6 Q3.2 0 0 6 Q-3.2 0 0 -6 Z" transform="translate(${wx} ${wy}) rotate(${rot})" fill="${soft ? '#41967f' : '#16a34a'}"/>`).join('')}
      </g>`;

    case 12: // 桐 Paulownia
      return `<g data-plant="12">${paulowniaPlant(soft ? 4 : 10, { soft, goldTint: variant === 2 })}</g>`;

    default:
      return '';
  }
}

// --- Special Motifs (Ribbons, Animals, Brights) ---

function renderRibbonOverlay(art) {
  if (art === 'red-ribbon') {
    // 赤短 (Poetry Red Ribbon — 1月松/2月梅/3月櫻)
    return `<g data-motif="red-ribbon" transform="rotate(-4 40 52)">
      <rect x="24" y="16" width="32" height="72" rx="3" fill="#dc2626" stroke="#7f1d1d" stroke-width="2"/>
      <rect x="27" y="19" width="26" height="66" rx="1.5" fill="none" stroke="#fef08a" stroke-width="1" opacity="0.85"/>
      <!-- Stylized vertical poetry calligraphy strokes (あのよろし) -->
      <path d="M35 28 H45 M40 24 V34 M34 39 Q40 36 46 41 Q41 46 35 44 M36 51 Q43 50 40 58 Q37 64 44 66 M36 72 Q42 75 39 80" fill="none" stroke="#fffbeb" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
    </g>`;
  }
  if (art === 'blue-ribbon') {
    // 青短 (Indigo Blue Ribbon — 6月牡丹/9月菊/10月楓)
    return `<g data-motif="blue-ribbon" transform="rotate(4 40 50)">
      <rect x="24" y="14" width="32" height="72" rx="3" fill="#1d4ed8" stroke="#1e3a8a" stroke-width="2"/>
      <rect x="27" y="17" width="26" height="66" rx="1.5" fill="none" stroke="#bfdbfe" stroke-width="1.1"/>
      <path d="M28 24 Q40 19 52 24 M28 76 Q40 81 52 76" fill="none" stroke="#fde047" stroke-width="1.3" opacity="0.9"/>
      <circle cx="40" cy="50" r="5" fill="none" stroke="#dbeafe" stroke-width="1.3" opacity="0.65"/>
      <circle cx="40" cy="50" r="1.8" fill="#fef08a"/>
    </g>`;
  }
  // 素短 (Plain Coral/Vermilion Ribbon — 4月藤/5月菖蒲/7月萩/11月柳)
  return `<g data-motif="plain-ribbon" transform="rotate(-4 40 54)">
    <rect x="25" y="20" width="30" height="68" rx="3" fill="#ea580c" stroke="#9a3412" stroke-width="2"/>
    <rect x="28" y="23" width="24" height="62" rx="1.5" fill="none" stroke="#ffedd5" stroke-width="1" opacity="0.8"/>
    <path d="M29 36 H51 M29 68 H51" stroke="#fed7aa" stroke-width="1.2" opacity="0.7"/>
  </g>`;
}

function renderSpecialMotif(card) {
  switch (card.art) {
    // ================= 5 BRIGHTS (光札) =================
    case 'crane': // 1月 松上鶴 (日 + 鶴)
      return `
        <rect x="0" y="0" width="80" height="104" fill="#fef9e7"/>
        <!-- Radiant Crimson Rising Sun (紅日) -->
        <circle cx="56" cy="24" r="17" fill="#dc2626"/>
        <circle cx="56" cy="24" r="13.5" fill="#ef4444" opacity="0.55"/>
        <!-- Golden ceremonial cloud bands -->
        <path d="M0 44 Q20 39 36 44 Q20 49 0 44 Z M48 48 Q64 44 80 48 L80 54 Q62 51 48 48 Z" fill="#f59e0b" opacity="0.28"/>
        ${renderMonthPlant(1, { role: 'bright' })}
        <!-- Iconic Red-Crowned Crane (丹頂鶴) -->
        <g data-motif="crane">
          <!-- Slender legs -->
          <path d="M38 74 L35 96 M45 74 L49 96" stroke="#1c1917" stroke-width="2" stroke-linecap="round"/>
          <!-- Black tail plume & wingtip -->
          <path d="M18 68 Q12 62 16 54 Q26 56 32 66 Z" fill="#18181b"/>
          <!-- White body -->
          <ellipse cx="40" cy="64" rx="17" ry="12" fill="#ffffff" stroke="#1e293b" stroke-width="1.5"/>
          <path d="M28 65 Q38 69 48 62" fill="none" stroke="#94a3b8" stroke-width="1.1"/>
          <!-- Graceful S-neck & head -->
          <path d="M46 56 Q52 46 42 36 Q37 31 41 28" fill="none" stroke="#ffffff" stroke-width="6.5" stroke-linecap="round"/>
          <path d="M46 56 Q52 46 42 36 Q37 31 41 28" fill="none" stroke="#1e293b" stroke-width="1.3" stroke-linecap="round"/>
          <circle cx="40" cy="29" r="5" fill="#ffffff" stroke="#1e293b" stroke-width="1.2"/>
          <!-- Red crown (丹頂) -->
          <path d="M37 25 Q40 22.5 43 25 Z" fill="#dc2626"/>
          <!-- Golden beak pointing left-up & dark eye -->
          <path d="M35 29 L25 31 L36 32 Z" fill="#d97706" stroke="#78350f" stroke-width="0.6"/>
          <circle cx="39" cy="28.5" r="1.1" fill="#18181b"/>
        </g>`;

    case 'curtain': // 3月 櫻上幕 (花見幕)
      return `
        <rect x="0" y="0" width="80" height="104" fill="#fff5f7"/>
        <rect x="0" y="0" width="80" height="54" fill="#fef3c7" opacity="0.55"/>
        ${renderMonthPlant(3, { role: 'bright' })}
        <!-- Extra lush cherry blossom canopy -->
        ${sakuraBlossom(26, 36, 9, false)}
        ${sakuraBlossom(54, 34, 9.5, false)}
        ${sakuraBlossom(12, 42, 7.5, false)}
        ${sakuraBlossom(68, 42, 7.5, false)}
        <!-- Festive Hanami Curtain (花見幕) -->
        <g data-motif="curtain">
          <path d="M0 54 Q20 60 40 54 Q60 60 80 54 L80 104 L0 104 Z" fill="#dc2626"/>
          <rect x="16" y="56" width="14" height="48" fill="#fffbeb"/>
          <rect x="50" y="56" width="14" height="48" fill="#fffbeb"/>
          <rect x="30" y="55" width="20" height="49" fill="#581c87"/>
          <!-- Gold ceremonial cord & scalloped curtain top -->
          <path d="M0 54 Q20 61 40 54 Q60 61 80 54" fill="none" stroke="#facc15" stroke-width="2.6"/>
          <circle cx="40" cy="77" r="7.5" fill="#fef3c7" stroke="#facc15" stroke-width="1.4"/>
          ${sakuraBlossom(40, 77, 5.5, false)}
          <path d="M0 96 H80" stroke="#facc15" stroke-width="2" opacity="0.85"/>
        </g>`;

    case 'moon': // 8月 芒上明月 (月)
      return `
        <!-- Deep lacquer crimson autumn night sky -->
        <rect x="0" y="0" width="80" height="104" fill="#b91c1c"/>
        <rect x="0" y="0" width="80" height="68" fill="#dc2626" opacity="0.5"/>
        <g data-motif="moon">
          <!-- Soft golden halo + huge pure ivory Full Moon (明月) -->
          <circle cx="30" cy="31" r="22" fill="#fef08a" opacity="0.22"/>
          <circle cx="30" cy="31" r="18.5" fill="#fffef5"/>
        </g>
        <!-- Stark black Susuki Hill + subtle silver-gold plumes -->
        ${renderMonthPlant(8, { role: 'bright' })}
        <path d="M-2 104 L-2 76 Q38 40 82 70 L82 104 Z" fill="#18181b"/>
        <path d="M54 62 Q60 48 66 40 M64 66 Q70 54 75 47" stroke="#fef3c7" stroke-width="1.3" stroke-linecap="round" opacity="0.65"/>`;

    case 'rainman': // 11月 柳間道風 (柳雨 / 小野道風 + 傘 + 青蛙)
      return `
        <rect x="0" y="0" width="80" height="104" fill="#eef6fb"/>
        <rect x="0" y="0" width="80" height="24" fill="#fef3c7" opacity="0.7"/>
        <!-- Rain streaks (雨絲) -->
        <g stroke="#60a5fa" stroke-width="1.1" opacity="0.65">
          <line x1="16" y1="6" x2="10" y2="54"/><line x1="34" y1="4" x2="28" y2="48"/>
          <line x1="56" y1="8" x2="50" y2="52"/><line x1="72" y1="6" x2="66" y2="62"/>
        </g>
        <!-- Winding blue stream -->
        <path d="M0 90 Q24 82 48 92 T80 88 L80 104 L0 104 Z" fill="#38bdf8" opacity="0.55"/>
        ${renderMonthPlant(11, { role: 'bright' })}
        <!-- Ono no Michikaze + Wagasa Umbrella + Leaping Frog -->
        <g data-motif="rainman">
          <!-- Open Japanese red-and-gold umbrella (和傘) -->
          <path d="M24 38 Q48 16 74 38 Z" fill="#dc2626" stroke="#7f1d1d" stroke-width="1.5"/>
          <path d="M24 38 Q48 33 74 38" fill="none" stroke="#facc15" stroke-width="1.8"/>
          <path d="M49 24 L36 37 M49 24 L49 36 M49 24 L62 37" stroke="#fde047" stroke-width="1" opacity="0.8"/>
          <line x1="49" y1="36" x2="49" y2="62" stroke="#78350f" stroke-width="2.2"/>
          <!-- Court cap (烏帽子) & head -->
          <path d="M36 46 Q41 37 45 45 Z" fill="#18181b"/>
          <circle cx="40" cy="50" r="4.8" fill="#fde68a" stroke="#78350f" stroke-width="1"/>
          <circle cx="38.5" cy="50" r="0.9" fill="#18181b"/>
          <!-- Indigo & crimson kimono robe -->
          <path d="M34 55 L50 55 L56 88 L30 88 Z" fill="#1e3a8a" stroke="#0f172a" stroke-width="1.3"/>
          <path d="M37 55 L46 55 L43 76 L35 76 Z" fill="#b91c1c"/>
          <path d="M33 70 H52" stroke="#facc15" stroke-width="2.2"/>
          <!-- Classic emerald leaping Frog (青蛙) on lower left -->
          <ellipse cx="18" cy="83" rx="6.5" ry="4.5" transform="rotate(-18 18 83)" fill="#16a34a" stroke="#14532d" stroke-width="1.1"/>
          <circle cx="21" cy="79" r="1.5" fill="#fef08a"/>
          <circle cx="21" cy="79" r="0.7" fill="#18181b"/>
          <path d="M12 86 Q9 90 15 91" fill="none" stroke="#14532d" stroke-width="1.6" stroke-linecap="round"/>
        </g>`;

    case 'phoenix': // 12月 桐上鳳凰 (鳳凰)
      return `
        <rect x="0" y="0" width="80" height="104" fill="#fffbeb"/>
        <path d="M0 0 H80 V44 Q40 54 0 40 Z" fill="#fef08a" opacity="0.5"/>
        ${renderMonthPlant(12, { role: 'bright' })}
        <!-- Imperial Phoenix (鳳凰) soaring above paulownia -->
        <g data-motif="phoenix">
          <!-- Flowing rainbow-gold tail feathers -->
          <path d="M40 44 Q58 52 74 42 M42 46 Q62 60 76 54 M38 46 Q52 64 66 64" fill="none" stroke="#eab308" stroke-width="2.4" stroke-linecap="round"/>
          <circle cx="74" cy="42" r="2.6" fill="#dc2626"/>
          <circle cx="76" cy="54" r="2.6" fill="#0d9488"/>
          <circle cx="66" cy="64" r="2.4" fill="#7e22ce"/>
          <!-- Outstretched golden & crimson wings -->
          <path d="M38 40 Q18 14 6 24 Q14 38 32 45 Z" fill="#eab308" stroke="#92400e" stroke-width="1.2"/>
          <path d="M36 41 Q20 22 10 29 Q18 39 32 45 Z" fill="#dc2626"/>
          <path d="M42 38 Q56 12 72 18 Q64 34 46 43 Z" fill="#eab308" stroke="#92400e" stroke-width="1.2"/>
          <path d="M43 39 Q56 20 68 24 Q60 35 46 42 Z" fill="#0d9488"/>
          <!-- Body, arched neck & ornate crest -->
          <ellipse cx="40" cy="43" rx="8.5" ry="6" fill="#f59e0b" stroke="#92400e" stroke-width="1.1"/>
          <path d="M36 39 Q32 28 38 20" fill="none" stroke="#dc2626" stroke-width="5" stroke-linecap="round"/>
          <circle cx="38" cy="19" r="4.5" fill="#facc15" stroke="#92400e" stroke-width="1"/>
          <!-- Crown crest & beak -->
          <path d="M38 14 L42 8 M36 15 L36 8 M40 15 L46 11" stroke="#dc2626" stroke-width="1.6" stroke-linecap="round"/>
          <path d="M33 19 L27 21 L34 22 Z" fill="#d97706"/>
          <circle cx="36.8" cy="18.6" r="1" fill="#18181b"/>
        </g>`;

    // ================= 9 ANIMALS / TANE (種札) =================
    case 'warbler': // 2月 梅上鶯
      return `
        <rect x="0" y="0" width="80" height="104" fill="#fffaf5"/>
        ${renderMonthPlant(2, { role: 'animal' })}
        <!-- Japanese Bush Warbler (鶯) perched on plum branch -->
        <g data-motif="warbler">
          <path d="M44 58 L64 74 L58 78 L42 64 Z" fill="#3f6212"/>
          <ellipse cx="38" cy="54" rx="14" ry="9.5" transform="rotate(-12 38 54)" fill="#65a30d" stroke="#365314" stroke-width="1.3"/>
          <ellipse cx="36" cy="57" rx="9" ry="5" transform="rotate(-10 36 57)" fill="#ecfccb"/>
          <path d="M32 51 Q42 47 50 56 Q40 59 32 51 Z" fill="#4d7c0f"/>
          <circle cx="26" cy="46" r="6.5" fill="#65a30d" stroke="#365314" stroke-width="1.2"/>
          <path d="M22 44 Q26 42 30 45" stroke="#ecfccb" stroke-width="1.3" fill="none"/>
          <circle cx="24" cy="45.5" r="1.3" fill="#18181b"/>
          <path d="M20 46 L12 48 L20 49.5 Z" fill="#f59e0b" stroke="#92400e" stroke-width="0.6"/>
          <path d="M35 63 L33 70 M41 62 L41 69" stroke="#78350f" stroke-width="1.5" stroke-linecap="round"/>
        </g>`;

    case 'cuckoo': // 4月 藤上杜鵑
      return `
        <rect x="0" y="0" width="80" height="104" fill="#faf5ff"/>
        <path d="M0 58 Q40 48 80 58 L80 86 Q40 76 0 86 Z" fill="#fca5a5" opacity="0.38"/>
        ${renderMonthPlant(4, { role: 'animal' })}
        <!-- Cuckoo (杜鵑) soaring diagonally across wisteria -->
        <g data-motif="cuckoo">
          <!-- Swept wings -->
          <path d="M40 62 L14 44 L24 62 Z" fill="#475569" stroke="#1e293b" stroke-width="1.1"/>
          <path d="M42 64 L68 46 L56 68 Z" fill="#334155" stroke="#1e293b" stroke-width="1.1"/>
          <!-- Tail -->
          <path d="M44 68 L66 86 L58 88 L40 72 Z" fill="#334155"/>
          <!-- Body & cream barred belly -->
          <ellipse cx="40" cy="66" rx="12" ry="6.5" transform="rotate(-24 40 66)" fill="#64748b" stroke="#1e293b" stroke-width="1.2"/>
          <ellipse cx="38" cy="69" rx="8.5" ry="3.8" transform="rotate(-24 38 69)" fill="#f8fafc"/>
          <!-- Head & beak -->
          <circle cx="27" cy="61" r="5" fill="#475569" stroke="#1e293b" stroke-width="1.1"/>
          <path d="M22 61 L14 63 L23 64 Z" fill="#d97706"/>
          <circle cx="26" cy="60.5" r="1.1" fill="#ffffff"/>
        </g>`;

    case 'bridge': // 5月 菖蒲八橋
      return `
        <rect x="0" y="0" width="80" height="104" fill="#f0f9ff"/>
        <!-- Winding sky-blue stream -->
        <path d="M0 44 Q42 52 80 38 L80 104 L0 104 Z" fill="#38bdf8" opacity="0.45"/>
        <path d="M4 72 Q26 68 44 74 T76 70" stroke="#0284c7" stroke-width="1.3" fill="none" opacity="0.5"/>
        <!-- Iconic Zig-Zag Wooden Eight-Plank Bridge (八橋) -->
        <g data-motif="bridge">
          <path d="M0 54 L46 46 L52 56 L0 65 Z" fill="#d97706" stroke="#78350f" stroke-width="1.4"/>
          <path d="M36 56 L80 68 L80 80 L30 66 Z" fill="#f59e0b" stroke="#78350f" stroke-width="1.4"/>
          <!-- Bridge wooden posts & planks -->
          <path d="M12 63 V76 M36 59 V74 M66 76 V90" stroke="#78350f" stroke-width="2.6" stroke-linecap="round"/>
          <path d="M16 52 L19 61 M30 49 L33 58 M52 61 L48 71 M66 65 L62 75" stroke="#92400e" stroke-width="1.1"/>
        </g>
        ${renderMonthPlant(5, { role: 'animal' })}`;

    case 'butterfly': // 6月 牡丹蝴蝶 (豬鹿蝶 — 蝶)
      return `
        <rect x="0" y="0" width="80" height="104" fill="#fff7fa"/>
        ${renderMonthPlant(6, { role: 'animal' })}
        <!-- Iconic Swallowtail Butterflies (蝴蝶) -->
        <g data-motif="butterfly">
          <!-- Primary vivid golden-orange butterfly -->
          <g transform="translate(36 34) rotate(-14)">
            <!-- Upper & lower left wings -->
            <path d="M0 0 C-14 -18 -26 -10 -22 2 C-18 8 -8 6 0 2 Z" fill="#f59e0b" stroke="#451a03" stroke-width="1.4"/>
            <path d="M0 2 C-14 6 -20 18 -10 20 C-4 20 -1 12 0 4 Z" fill="#fbbf24" stroke="#451a03" stroke-width="1.3"/>
            <!-- Upper & lower right wings -->
            <path d="M0 0 C14 -18 26 -10 22 2 C18 8 8 6 0 2 Z" fill="#f59e0b" stroke="#451a03" stroke-width="1.4"/>
            <path d="M0 2 C14 6 20 18 10 20 C4 20 1 12 0 4 Z" fill="#fbbf24" stroke="#451a03" stroke-width="1.3"/>
            <!-- Wing jewel spots -->
            <circle cx="-13" cy="-5" r="3" fill="#fef08a"/>
            <circle cx="13" cy="-5" r="3" fill="#fef08a"/>
            <circle cx="-9" cy="11" r="2.2" fill="#0284c7"/>
            <circle cx="9" cy="11" r="2.2" fill="#0284c7"/>
            <!-- Thorax & curled antennae -->
            <ellipse cx="0" cy="4" rx="2.3" ry="9" fill="#1c1917"/>
            <path d="M-1 -5 Q-6 -12 -9 -11 M1 -5 Q6 -12 9 -11" fill="none" stroke="#1c1917" stroke-width="1.1" stroke-linecap="round"/>
          </g>
          <!-- Smaller companion butterfly -->
          <g transform="translate(62 20) rotate(16) scale(0.55)">
            <path d="M0 0 C-12 -14 -20 -6 -16 4 C-12 8 -6 5 0 2 Z" fill="#fb7185" stroke="#881337" stroke-width="1.5"/>
            <path d="M0 0 C12 -14 20 -6 16 4 C12 8 6 5 0 2 Z" fill="#fb7185" stroke="#881337" stroke-width="1.5"/>
            <path d="M0 2 C-10 6 -12 14 -6 15 C-2 15 0 8 0 3 Z" fill="#fde047" stroke="#881337" stroke-width="1.2"/>
            <path d="M0 2 C10 6 12 14 6 15 C2 15 0 8 0 3 Z" fill="#fde047" stroke="#881337" stroke-width="1.2"/>
            <ellipse cx="0" cy="3" rx="2" ry="7" fill="#1c1917"/>
          </g>
        </g>`;

    case 'boar': // 7月 萩上山豬 (豬鹿蝶 — 豬)
      return `
        <rect x="0" y="0" width="80" height="104" fill="#fffaf0"/>
        ${renderMonthPlant(7, { role: 'animal' })}
        <!-- Bold Wild Boar (山豬) with curved white tusks -->
        <g data-motif="boar">
          <!-- Ground shadow -->
          <ellipse cx="40" cy="86" rx="26" ry="5" fill="#78350f" opacity="0.18"/>
          <!-- Sturdy legs & hooves -->
          <path d="M22 70 L18 85 M30 71 L28 85 M48 70 L48 85 M56 68 L60 84" stroke="#451a03" stroke-width="4.2" stroke-linecap="round"/>
          <!-- Curly tail -->
          <path d="M14 58 Q7 54 11 49 Q14 48 13 52" fill="none" stroke="#451a03" stroke-width="2" stroke-linecap="round"/>
          <!-- Muscular chestnut body -->
          <ellipse cx="38" cy="59" rx="23" ry="15" fill="#78350f" stroke="#292524" stroke-width="1.5"/>
          <!-- Dark bristled mane along back -->
          <path d="M22 46 L27 42 L31 45 L36 40 L41 44 L47 40 L52 45 L56 42 L59 48" fill="#451a03" stroke="#292524" stroke-width="1" stroke-linejoin="round"/>
          <!-- Head & tapered snout -->
          <path d="M52 49 Q66 50 72 60 Q73 66 66 68 L52 68 Z" fill="#92400e" stroke="#292524" stroke-width="1.4"/>
          <ellipse cx="71" cy="62" rx="3" ry="4.2" fill="#d6a374" stroke="#451a03" stroke-width="1"/>
          <!-- Pointed ear -->
          <path d="M54 49 L58 39 L63 48 Z" fill="#5c2d16" stroke="#292524" stroke-width="1.1"/>
          <!-- Fierce eye -->
          <circle cx="59" cy="55" r="1.8" fill="#fef08a"/>
          <circle cx="59.4" cy="55" r="0.9" fill="#18181b"/>
          <!-- Iconic curved ivory Tusks (獠牙) -->
          <path d="M62 66 Q68 62 69 54 Q71 63 65 68 Z" fill="#fffef5" stroke="#451a03" stroke-width="1"/>
          <path d="M57 67 Q61 64 62 59 Q63 65 59 69 Z" fill="#fefce8" stroke="#451a03" stroke-width="0.9"/>
        </g>`;

    case 'geese': // 8月 芒上飛雁 (雁)
      return `
        <rect x="0" y="0" width="80" height="104" fill="#fef3c7"/>
        <rect x="0" y="0" width="80" height="58" fill="#fca5a5" opacity="0.45"/>
        ${renderMonthPlant(8, { role: 'animal' })}
        <!-- Three Wild Geese (飛雁) in V-flight -->
        <g data-motif="geese">
          ${[
            [24, 24, 1],
            [52, 34, 0.95],
            [32, 46, 0.9],
          ].map(([gx, gy, s]) => `
            <g transform="translate(${gx} ${gy}) scale(${s})">
              <path d="M-14 -4 Q-6 -12 0 -2 Q6 -11 14 -3 Q6 -5 0 2 Q-6 -5 -14 -4 Z" fill="#1e293b"/>
              <path d="M-12 0 L-18 -2" stroke="#1e293b" stroke-width="2" stroke-linecap="round"/>
              <path d="M-4 -1 Q0 1 5 -1" stroke="#f8fafc" stroke-width="1.2" fill="none"/>
            </g>
          `).join('')}
        </g>`;

    case 'sake': // 9月 菊上酒盃 (花見酒 / 月見酒 — 酒)
      return `
        <rect x="0" y="0" width="80" height="104" fill="#fffbeb"/>
        ${renderMonthPlant(9, { role: 'animal' })}
        ${chrysanthemumBlossom(18, 22, 10, '#f59e0b', '#fef08a', '#92400e')}
        <!-- Iconic Crimson Lacquer Sake Cup (朱漆酒盃) with Gold 壽 -->
        <g data-motif="sake">
          <!-- Pedestal foot -->
          <path d="M31 58 L28 66 H52 L49 58 Z" fill="#991b1b" stroke="#450a0a" stroke-width="1.2"/>
          <!-- Outer lacquer bowl -->
          <path d="M12 40 Q14 62 40 62 Q66 62 68 40 Z" fill="#b91c1c" stroke="#7f1d1d" stroke-width="1.5"/>
          <!-- Wide gleaming open cup interior -->
          <ellipse cx="40" cy="40" rx="28" ry="13.5" fill="#dc2626" stroke="#facc15" stroke-width="2.4"/>
          <ellipse cx="40" cy="40" rx="22" ry="9.5" fill="#ef4444" opacity="0.55"/>
          <!-- Clear bold golden 壽 calligraphy -->
          <text x="40" y="46" text-anchor="middle" font-size="18" font-weight="900" font-family="serif" fill="#fef08a" stroke="#7f1d1d" stroke-width="0.5">壽</text>
        </g>`;

    case 'deer': // 10月 楓上紅葉鹿 (豬鹿蝶 — 鹿)
      return `
        <rect x="0" y="0" width="80" height="104" fill="#fff8f1"/>
        ${renderMonthPlant(10, { role: 'animal' })}
        <!-- Graceful Autumn Stag / Deer (紅葉鹿) looking back with branching antlers -->
        <g data-motif="deer">
          <ellipse cx="42" cy="92" rx="24" ry="4.5" fill="#78350f" opacity="0.16"/>
          <!-- Slender legs & dark hooves -->
          <path d="M27 72 L25 91 M35 73 L36 91 M51 73 L50 91 M58 72 L61 91" stroke="#92400e" stroke-width="3.2" stroke-linecap="round"/>
          <path d="M24 90 H27 M35 90 H38 M49 90 H52 M60 90 H63" stroke="#1c1917" stroke-width="2.4" stroke-linecap="round"/>
          <!-- White tail -->
          <ellipse cx="20" cy="64" rx="3.8" ry="2.6" fill="#fffbeb" stroke="#92400e" stroke-width="0.8"/>
          <!-- Ochre-amber body with white fawn spots -->
          <ellipse cx="42" cy="66" rx="20" ry="11.5" fill="#d97706" stroke="#78350f" stroke-width="1.4"/>
          <ellipse cx="42" cy="72" rx="13" ry="4.5" fill="#fef3c7" opacity="0.75"/>
          <circle cx="33" cy="62" r="2" fill="#fef3c7"/>
          <circle cx="40" cy="60" r="2.2" fill="#fef3c7"/>
          <circle cx="47" cy="62" r="1.9" fill="#fef3c7"/>
          <circle cx="37" cy="66" r="1.7" fill="#fef3c7"/>
          <!-- Proud erect neck & head turned gracefully -->
          <path d="M54 62 Q58 49 52 41" fill="none" stroke="#d97706" stroke-width="8.5" stroke-linecap="round"/>
          <ellipse cx="47" cy="40" rx="8" ry="5.2" transform="rotate(-10 47 40)" fill="#d97706" stroke="#78350f" stroke-width="1.3"/>
          <!-- Nose, eye & alert ear -->
          <circle cx="40" cy="41" r="1.7" fill="#1c1917"/>
          <circle cx="46" cy="39" r="1.3" fill="#1c1917"/>
          <ellipse cx="55" cy="36" rx="4.2" ry="2.2" transform="rotate(-24 55 36)" fill="#b45309"/>
          <!-- Iconic branching Antlers (鹿角) -->
          <path d="M49 35 Q45 25 38 22 M45 28 L42 20 M52 35 Q58 24 64 22 M57 27 L60 19" fill="none" stroke="#451a03" stroke-width="2" stroke-linecap="round"/>
        </g>`;

    case 'swallow': // 11月 柳上飛燕 (燕)
      return `
        <rect x="0" y="0" width="80" height="104" fill="#f0fdfa"/>
        <path d="M0 64 Q40 54 80 64 L80 90 Q40 80 0 90 Z" fill="#fed7aa" opacity="0.5"/>
        ${renderMonthPlant(11, { role: 'animal' })}
        <!-- Sleek Barn Swallow (飛燕) with crimson throat & forked tail -->
        <g data-motif="swallow">
          <!-- Forked tail -->
          <path d="M46 62 L70 76 L56 68 L64 84 L42 66 Z" fill="#1e293b"/>
          <!-- Swept glossy navy wings -->
          <path d="M38 56 Q22 30 8 36 Q20 50 34 60 Z" fill="#0f172a" stroke="#1e293b" stroke-width="1"/>
          <path d="M42 56 Q56 28 72 34 Q60 50 45 60 Z" fill="#1e293b"/>
          <!-- Body, white breast & red throat -->
          <ellipse cx="38" cy="59" rx="11" ry="6" transform="rotate(14 38 59)" fill="#0f172a"/>
          <ellipse cx="36" cy="61.5" rx="7.5" ry="3.5" transform="rotate(14 36 61.5)" fill="#f8fafc"/>
          <circle cx="28" cy="56" r="4.8" fill="#0f172a"/>
          <path d="M24 57 Q27 61 31 59" fill="#dc2626"/>
          <path d="M23 56 L16 57.5 L24 58.5 Z" fill="#f59e0b"/>
          <circle cx="27" cy="55.2" r="1" fill="#ffffff"/>
        </g>`;

    default:
      return '';
  }
}

/**
 * Render the inner SVG markup for any Hanafuda card (`viewBox="0 0 80 104"`).
 * @param {object} card - Card entry from HANAFUDA_DECK
 * @returns {string} SVG inner HTML
 */
export function renderHanafudaArtwork(card) {
  if (!card) return '';

  // 1. Chaff (素/渣): Calm, understated month flower/plant on warm paper
  if (card.type === 'chaff') {
    const num = Number(String(card.id || '').split('-')[1]) || 3;
    const variant = card.month === 12 && num === 4 ? 2 : (num % 2 === 0 ? 1 : 0);
    return `
      <g data-rank="chaff">
        <rect x="0" y="0" width="80" height="104" fill="#f7f2e7"/>
        ${renderMonthPlant(card.month, { role: 'chaff', variant })}
      </g>`;
  }

  // 2. Ribbons (短冊): Month botanical backdrop + distinct Red Poetry / Blue / Plain scroll
  if (card.type === 'ribbon') {
    return `
      <g data-rank="ribbon">
        <rect x="0" y="0" width="80" height="104" fill="#fffdf7"/>
        ${renderMonthPlant(card.month, { role: 'ribbon' })}
        ${renderRibbonOverlay(card.art)}
      </g>`;
  }

  // 3. Brights (光) & Animals (種): Custom woodblock composition with integrated month plant
  return `<g data-rank="${card.type}">${renderSpecialMotif(card)}</g>`;
}
