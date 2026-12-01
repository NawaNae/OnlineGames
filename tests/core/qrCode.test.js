import test from 'node:test';
import assert from 'node:assert/strict';
import { encodeQrMatrix, renderQrSvg } from '../../src/core/qrCode.js';
import { buildRoomInviteUrl } from '../../src/ui/RoomView.js';

// Independent GF(256) helpers to verify Reed-Solomon syndromes on decoded matrices
const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
{
  let x = 1;
  for (let i = 0; i < 255; i += 1) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i += 1) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
}

function gfMul(a, b) {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

// Verify polynomial evaluated at alpha^i is 0 for i = 0..ecCount-1
function verifyRsSyndrome(codewords, ecCount) {
  for (let i = 0; i < ecCount; i += 1) {
    const root = GF_EXP[i];
    let val = 0;
    for (const cw of codewords) {
      val = gfMul(val, root) ^ cw;
    }
    if (val !== 0) return false;
  }
  return true;
}

const ALIGN_CENTERS = {
  1: [],
  2: [6, 18],
  3: [6, 22],
  4: [6, 26],
  5: [6, 30],
  6: [6, 34],
  7: [6, 22, 38],
  8: [6, 24, 42],
  9: [6, 26, 46],
  10: [6, 28, 50],
  11: [6, 30, 54],
  12: [6, 32, 58],
};

// ECC Level M block specs: [totalCodewords, ecPerBlock, numBlocks]
const LEVEL_M_SPECS = {
  1: [26, 10, 1],
  2: [44, 16, 1],
  3: [70, 26, 1],
  4: [100, 18, 2],
  5: [134, 24, 2],
  6: [172, 16, 4],
  7: [196, 18, 4],
  8: [242, 22, 4],
  9: [292, 22, 5],
  10: [346, 26, 5],
  11: [404, 30, 5],
  12: [466, 22, 8],
};

const MASK_FNS = [
  (r, c) => (r + c) % 2 === 0,
  (r) => r % 2 === 0,
  (_r, c) => c % 3 === 0,
  (r, c) => (r + c) % 3 === 0,
  (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
  (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
  (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
  (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0,
];

function buildFunctionMask(version, size) {
  const fn = Array.from({ length: size }, () => Array(size).fill(false));
  const markRect = (r0, c0, h, w) => {
    for (let r = r0; r < r0 + h; r += 1) {
      for (let c = c0; c < c0 + w; c += 1) {
        if (r >= 0 && r < size && c >= 0 && c < size) fn[r][c] = true;
      }
    }
  };
  // Finders + separators + format
  markRect(0, 0, 9, 9);
  markRect(0, size - 8, 9, 8);
  markRect(size - 8, 0, 8, 9);
  // Timing
  for (let i = 0; i < size; i += 1) {
    fn[6][i] = true;
    fn[i][6] = true;
  }
  // Alignments
  const centers = ALIGN_CENTERS[version];
  for (const r of centers) {
    for (const c of centers) {
      if ((r === 6 && c === 6) || (r === 6 && c === size - 7) || (r === size - 7 && c === 6)) continue;
      markRect(r - 2, c - 2, 5, 5);
    }
  }
  // Version info
  if (version >= 7) {
    markRect(0, size - 11, 6, 3);
    markRect(size - 11, 0, 3, 6);
  }
  return fn;
}

/**
 * Independent ISO/IEC 18004 decoder for Byte-mode ECC-M QR matrices.
 * Verifies format bits, version bits, Reed-Solomon syndromes, and recovers exact UTF-8 payload.
 */
function decodeQrMatrix(matrix) {
  const size = matrix.length;
  const version = (size - 17) / 4;
  assert.equal(Number.isInteger(version) && version >= 1 && version <= 12, true);

  // Check dark module
  assert.equal(matrix[size - 8][8], 1, 'Dark module must be 1');

  // Read copy 1 of format bits
  let fmt1 = 0;
  for (let i = 0; i <= 5; i += 1) fmt1 |= (matrix[i][8] & 1) << i;
  fmt1 |= (matrix[7][8] & 1) << 6;
  fmt1 |= (matrix[8][8] & 1) << 7;
  fmt1 |= (matrix[8][7] & 1) << 8;
  for (let i = 9; i <= 14; i += 1) fmt1 |= (matrix[8][14 - i] & 1) << i;

  // Read copy 2 of format bits
  let fmt2 = 0;
  for (let i = 0; i <= 7; i += 1) fmt2 |= (matrix[8][size - 1 - i] & 1) << i;
  for (let i = 8; i <= 14; i += 1) fmt2 |= (matrix[size - 15 + i][8] & 1) << i;

  assert.equal(fmt1, fmt2, 'Both format info copies must match');
  const unmaskedFmt = fmt1 ^ 0x5412;
  // Verify BCH(15, 5) remainder is 0
  let rem = unmaskedFmt;
  for (let i = 4; i >= 0; i -= 1) {
    if (rem & (1 << (i + 10))) rem ^= 0x537 << i;
  }
  assert.equal(rem, 0, 'Format info BCH check must be 0');

  const eccBits = (unmaskedFmt >> 13) & 3;
  const maskId = (unmaskedFmt >> 10) & 7;
  assert.equal(eccBits, 0, 'ECC level M indicator must be 00');

  // Verify version info for v >= 7
  if (version >= 7) {
    let v1 = 0;
    let v2 = 0;
    for (let i = 0; i < 18; i += 1) {
      const a = Math.floor(i / 3);
      const b = size - 11 + (i % 3);
      v1 |= (matrix[a][b] & 1) << i;
      v2 |= (matrix[b][a] & 1) << i;
    }
    assert.equal(v1, v2, 'Both version info blocks must match');
    assert.equal(v1 >> 12, version, 'Version info must encode exact version');
    let vrem = v1;
    for (let i = 5; i >= 0; i -= 1) {
      if (vrem & (1 << (i + 12))) vrem ^= 0x1f25 << i;
    }
    assert.equal(vrem, 0, 'Version info BCH check must be 0');
  }

  // Extract raw bits in zigzag order and unmask
  const isFunc = buildFunctionMask(version, size);
  const maskFn = MASK_FNS[maskId];
  const bits = [];
  let upward = true;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let step = 0; step < size; step += 1) {
      const r = upward ? size - 1 - step : step;
      for (let j = 0; j < 2; j += 1) {
        const c = right - j;
        if (!isFunc[r][c]) {
          const bit = matrix[r][c] ^ (maskFn(r, c) ? 1 : 0);
          bits.push(bit);
        }
      }
    }
    upward = !upward;
  }

  const [totalCw, ecPerBlock, numBlocks] = LEVEL_M_SPECS[version];
  assert.equal(Math.floor(bits.length / 8), totalCw, 'Available matrix byte capacity must match ISO spec');

  const rawCodewords = [];
  for (let i = 0; i < totalCw; i += 1) {
    let byte = 0;
    for (let b = 0; b < 8; b += 1) {
      byte = (byte << 1) | bits[i * 8 + b];
    }
    rawCodewords.push(byte);
  }

  // De-interleave data and EC blocks
  const dataCwTotal = totalCw - ecPerBlock * numBlocks;
  const shortLen = Math.floor(dataCwTotal / numBlocks);
  const numLong = dataCwTotal % numBlocks;
  const numShort = numBlocks - numLong;

  const dataBlocks = Array.from({ length: numBlocks }, () => []);
  let cursor = 0;
  for (let i = 0; i < shortLen; i += 1) {
    for (let b = 0; b < numBlocks; b += 1) {
      dataBlocks[b].push(rawCodewords[cursor++]);
    }
  }
  for (let b = numShort; b < numBlocks; b += 1) {
    dataBlocks[b].push(rawCodewords[cursor++]);
  }

  const ecBlocks = Array.from({ length: numBlocks }, () => []);
  for (let i = 0; i < ecPerBlock; i += 1) {
    for (let b = 0; b < numBlocks; b += 1) {
      ecBlocks[b].push(rawCodewords[cursor++]);
    }
  }

  // Verify Reed-Solomon syndrome for every block
  for (let b = 0; b < numBlocks; b += 1) {
    const fullBlock = [...dataBlocks[b], ...ecBlocks[b]];
    assert.equal(
      verifyRsSyndrome(fullBlock, ecPerBlock),
      true,
      `Block ${b} of version ${version} must satisfy Reed-Solomon syndrome === 0`,
    );
  }

  // Parse Byte-mode stream
  const dataBits = [];
  for (const block of dataBlocks) {
    for (const byte of block) {
      for (let bit = 7; bit >= 0; bit -= 1) {
        dataBits.push((byte >> bit) & 1);
      }
    }
  }
  const readBits = (pos, count) => {
    let v = 0;
    for (let i = 0; i < count; i += 1) v = (v << 1) | dataBits[pos + i];
    return v;
  };
  const mode = readBits(0, 4);
  assert.equal(mode, 0b0100, 'Mode indicator must be Byte mode (0100)');
  const countBits = version >= 10 ? 16 : 8;
  const byteLen = readBits(4, countBits);
  const payload = new Uint8Array(byteLen);
  let bitPos = 4 + countBits;
  for (let i = 0; i < byteLen; i += 1) {
    payload[i] = readBits(bitPos, 8);
    bitPos += 8;
  }
  return new TextDecoder().decode(payload);
}

test('encodeQrMatrix produces valid ISO/IEC 18004 QR matrices that round-trip decode across versions 1-12', () => {
  const samples = [
    'HELLO', // v1 (5 bytes)
    'https://a.co/#/g/go?r=AB3K', // v2 (26 bytes)
    'https://nawanae.github.io/webgames/#/game/xiangqi?room=AB3K9P', // v4 (61 bytes)
    'https://nawanae.github.io/webgames/#/game/chinese-checkers?room=AB3K9P&spectate=1', // v5 (81 bytes)
    'https://example-tabletop-hub.github.io/multiplayer-games/#/game/jian-hong-dian?room=XYZ789&spectate=1&ref=qr-share-1234', // v7+ (118 bytes, tests version info!)
    'https://example.org/join?' + 'a=1&'.repeat(55), // v10+ (245 bytes, tests 16-bit byte length!)
  ];

  for (const text of samples) {
    const { matrix, size, version } = encodeQrMatrix(text);
    assert.equal(matrix.length, size);
    assert.equal(size, 4 * version + 17);
    // Check 7x7 finder patterns at 3 corners
    for (const [r0, c0] of [[0, 0], [0, size - 7], [size - 7, 0]]) {
      assert.equal(matrix[r0][c0], 1);
      assert.equal(matrix[r0 + 3][c0 + 3], 1);
      assert.equal(matrix[r0 + 1][c0 + 1], 0);
    }
    const decoded = decodeQrMatrix(matrix);
    assert.equal(decoded, text);
  }
});

test('encodeQrMatrix rejects empty input or input exceeding max capacity', () => {
  assert.throws(() => encodeQrMatrix(''), /empty/i);
  assert.throws(() => encodeQrMatrix('x'.repeat(300)), /too long/i);
});

test('renderQrSvg returns crisp standalone SVG with quiet zone and accessibility label', () => {
  const url = 'https://nawanae.github.io/webgames/#/game/go?room=AB3K9P';
  const svg = renderQrSvg(url, { label: '圍棋加入 QR Code' });
  assert.match(svg, /^<svg\b[^>]*viewBox="0 0 \d+ \d+"/);
  assert.match(svg, /shape-rendering="crispEdges"/);
  assert.match(svg, /fill="#ffffff"/i);
  assert.match(svg, /fill="#000000"/i);
  assert.match(svg, /aria-label="圍棋加入 QR Code"/);
  assert.match(svg, /<\/svg>$/);
});

test('buildRoomInviteUrl builds deterministic play and spectator join URLs for any game', () => {
  const playUrl = buildRoomInviteUrl({
    origin: 'https://nawanae.github.io',
    pathname: '/webgames/',
    gameId: 'xiangqi',
    roomCode: 'ab3k9p',
    asSpectator: false,
  });
  assert.equal(playUrl, 'https://nawanae.github.io/webgames/#/game/xiangqi?room=AB3K9P');

  const spectateUrl = buildRoomInviteUrl({
    origin: 'https://nawanae.github.io',
    pathname: '/webgames/',
    gameId: 'big-two',
    roomCode: 'XY92KP',
    asSpectator: true,
  });
  assert.equal(spectateUrl, 'https://nawanae.github.io/webgames/#/game/big-two?room=XY92KP&spectate=1');

  assert.equal(
    buildRoomInviteUrl({ origin: 'https://x.test', pathname: '/', gameId: 'go', roomCode: '' }),
    '',
  );
});
