/**
 * Pure zero-dependency ISO/IEC 18004 QR Code encoder (Byte mode, ECC Level M, Versions 1–12).
 * Supports up to 287 UTF-8 bytes and renders crisp scalable SVG with mandatory quiet zone.
 */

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
  return a === 0 || b === 0 ? 0 : GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

// [version, totalCodewords, ecPerBlock, numBlocks, alignmentCenters]
const VERSION_SPECS = [
  null,
  [1, 26, 10, 1, []],
  [2, 44, 16, 1, [6, 18]],
  [3, 70, 26, 1, [6, 22]],
  [4, 100, 18, 2, [6, 26]],
  [5, 134, 24, 2, [6, 30]],
  [6, 172, 16, 4, [6, 34]],
  [7, 196, 18, 4, [6, 22, 38]],
  [8, 242, 22, 4, [6, 24, 42]],
  [9, 292, 22, 5, [6, 26, 46]],
  [10, 346, 26, 5, [6, 28, 50]],
  [11, 404, 30, 5, [6, 30, 54]],
  [12, 466, 22, 8, [6, 32, 58]],
];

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

function rsGeneratorPoly(degree) {
  let poly = [1];
  for (let i = 0; i < degree; i += 1) {
    const next = new Array(poly.length + 1).fill(0);
    const root = GF_EXP[i];
    for (let j = 0; j < poly.length; j += 1) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], root);
    }
    poly = next;
  }
  return poly;
}

function rsRemainder(data, ecCount) {
  const gen = rsGeneratorPoly(ecCount);
  const rem = new Uint8Array(ecCount);
  for (const byte of data) {
    const factor = byte ^ rem[0];
    rem.copyWithin(0, 1);
    rem[ecCount - 1] = 0;
    if (factor !== 0) {
      for (let i = 0; i < ecCount; i += 1) {
        rem[i] ^= gfMul(gen[i + 1], factor);
      }
    }
  }
  return rem;
}

function selectVersion(byteLen) {
  for (let v = 1; v < VERSION_SPECS.length; v += 1) {
    const [, totalCw, ecPerBlock, numBlocks] = VERSION_SPECS[v];
    const dataCw = totalCw - ecPerBlock * numBlocks;
    const headerBytes = v >= 10 ? 3 : 2; // 4-bit mode + (8 or 16)-bit length rounded up
    if (byteLen <= dataCw - headerBytes) return VERSION_SPECS[v];
  }
  throw new Error(`QR payload is too long (${byteLen} bytes; max 287 bytes)`);
}

function buildCodewords(bytes, spec) {
  const [version, totalCw, ecPerBlock, numBlocks] = spec;
  const dataCw = totalCw - ecPerBlock * numBlocks;
  const bits = [];
  const pushBits = (val, count) => {
    for (let i = count - 1; i >= 0; i -= 1) bits.push((val >> i) & 1);
  };

  pushBits(0b0100, 4); // Byte mode
  pushBits(bytes.length, version >= 10 ? 16 : 8);
  for (const b of bytes) pushBits(b, 8);

  const maxBits = dataCw * 8;
  const term = Math.min(4, maxBits - bits.length);
  for (let i = 0; i < term; i += 1) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);

  const dataBytes = [];
  for (let i = 0; i < bits.length; i += 8) {
    let val = 0;
    for (let j = 0; j < 8; j += 1) val = (val << 1) | bits[i + j];
    dataBytes.push(val);
  }
  let padToggle = 0;
  while (dataBytes.length < dataCw) {
    dataBytes.push(padToggle === 0 ? 0xec : 0x11);
    padToggle ^= 1;
  }

  // Split into RS blocks & interleave
  const shortLen = Math.floor(dataCw / numBlocks);
  const numLong = dataCw % numBlocks;
  const numShort = numBlocks - numLong;
  const blocks = [];
  const ecBlocks = [];
  let offset = 0;
  for (let b = 0; b < numBlocks; b += 1) {
    const len = shortLen + (b >= numShort ? 1 : 0);
    const slice = dataBytes.slice(offset, offset + len);
    offset += len;
    blocks.push(slice);
    ecBlocks.push(rsRemainder(slice, ecPerBlock));
  }

  const out = [];
  for (let i = 0; i < shortLen + 1; i += 1) {
    for (let b = 0; b < numBlocks; b += 1) {
      if (i < blocks[b].length) out.push(blocks[b][i]);
    }
  }
  for (let i = 0; i < ecPerBlock; i += 1) {
    for (let b = 0; b < numBlocks; b += 1) {
      out.push(ecBlocks[b][i]);
    }
  }
  return out;
}

function drawFormatInfo(matrix, size, maskId) {
  // ECC Level M = 00 -> 5-bit data is maskId
  let rem = maskId << 10;
  for (let i = 4; i >= 0; i -= 1) {
    if (rem & (1 << (i + 10))) rem ^= 0x537 << i;
  }
  const bits = ((maskId << 10) | rem) ^ 0x5412;

  for (let i = 0; i <= 5; i += 1) matrix[i][8] = (bits >> i) & 1;
  matrix[7][8] = (bits >> 6) & 1;
  matrix[8][8] = (bits >> 7) & 1;
  matrix[8][7] = (bits >> 8) & 1;
  for (let i = 9; i <= 14; i += 1) matrix[8][14 - i] = (bits >> i) & 1;

  for (let i = 0; i <= 7; i += 1) matrix[8][size - 1 - i] = (bits >> i) & 1;
  for (let i = 8; i <= 14; i += 1) matrix[size - 15 + i][8] = (bits >> i) & 1;
  matrix[size - 8][8] = 1; // Dark module
}

function drawVersionInfo(matrix, isFunc, size, version) {
  if (version < 7) return;
  let rem = version << 12;
  for (let i = 5; i >= 0; i -= 1) {
    if (rem & (1 << (i + 12))) rem ^= 0x1f25 << i;
  }
  const bits = (version << 12) | rem;
  for (let i = 0; i < 18; i += 1) {
    const bit = (bits >> i) & 1;
    const a = Math.floor(i / 3);
    const b = size - 11 + (i % 3);
    matrix[a][b] = bit;
    matrix[b][a] = bit;
    isFunc[a][b] = true;
    isFunc[b][a] = true;
  }
}

function scorePenalty(matrix, size) {
  let penalty = 0;

  // Rule 1: 5+ consecutive same-color modules in rows & cols
  const scoreLine = (getCell) => {
    let runColor = getCell(0);
    let runLen = 1;
    for (let i = 1; i < size; i += 1) {
      const c = getCell(i);
      if (c === runColor) {
        runLen += 1;
      } else {
        if (runLen >= 5) penalty += 3 + (runLen - 5);
        runColor = c;
        runLen = 1;
      }
    }
    if (runLen >= 5) penalty += 3 + (runLen - 5);
  };
  for (let r = 0; r < size; r += 1) scoreLine((c) => matrix[r][c]);
  for (let c = 0; c < size; c += 1) scoreLine((r) => matrix[r][c]);

  // Rule 2: 2x2 same-color blocks
  for (let r = 0; r < size - 1; r += 1) {
    for (let c = 0; c < size - 1; c += 1) {
      const v = matrix[r][c];
      if (v === matrix[r][c + 1] && v === matrix[r + 1][c] && v === matrix[r + 1][c + 1]) {
        penalty += 3;
      }
    }
  }

  // Rule 3: 1:1:3:1:1 finder-like patterns with 4 light modules on either side
  const checkFinderLike = (getCell) => {
    for (let i = 0; i <= size - 11; i += 1) {
      const p1 = getCell(i) === 1 && getCell(i + 1) === 0 && getCell(i + 2) === 1
        && getCell(i + 3) === 1 && getCell(i + 4) === 1 && getCell(i + 5) === 0
        && getCell(i + 6) === 1 && getCell(i + 7) === 0 && getCell(i + 8) === 0
        && getCell(i + 9) === 0 && getCell(i + 10) === 0;
      const p2 = getCell(i) === 0 && getCell(i + 1) === 0 && getCell(i + 2) === 0
        && getCell(i + 3) === 0 && getCell(i + 4) === 1 && getCell(i + 5) === 0
        && getCell(i + 6) === 1 && getCell(i + 7) === 1 && getCell(i + 8) === 1
        && getCell(i + 9) === 0 && getCell(i + 10) === 1;
      if (p1 || p2) penalty += 40;
    }
  };
  for (let r = 0; r < size; r += 1) checkFinderLike((c) => matrix[r][c]);
  for (let c = 0; c < size; c += 1) checkFinderLike((r) => matrix[r][c]);

  // Rule 4: Dark/light balance
  let dark = 0;
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) dark += matrix[r][c];
  }
  const pct = (dark * 100) / (size * size);
  penalty += Math.floor(Math.abs(pct - 50) / 5) * 10;
  return penalty;
}

export function encodeQrMatrix(text) {
  const str = String(text ?? '');
  if (!str) throw new Error('QR payload cannot be empty');
  const bytes = new TextEncoder().encode(str);
  const spec = selectVersion(bytes.length);
  const [version, , , , centers] = spec;
  const size = 4 * version + 17;

  const matrix = Array.from({ length: size }, () => new Uint8Array(size));
  const isFunc = Array.from({ length: size }, () => Array(size).fill(false));

  const setFunc = (r, c, val) => {
    if (r >= 0 && r < size && c >= 0 && c < size) {
      matrix[r][c] = val;
      isFunc[r][c] = true;
    }
  };

  // Finder patterns + separators
  const drawFinder = (r0, c0) => {
    for (let dr = -1; dr <= 7; dr += 1) {
      for (let dc = -1; dc <= 7; dc += 1) {
        const dist = Math.max(Math.abs(dr - 3), Math.abs(dc - 3));
        const dark = dist !== 2 && dist !== 4 ? 1 : 0;
        setFunc(r0 + dr, c0 + dc, dark);
      }
    }
  };
  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  // Timing patterns
  for (let i = 8; i < size - 8; i += 1) {
    setFunc(6, i, i % 2 === 0 ? 1 : 0);
    setFunc(i, 6, i % 2 === 0 ? 1 : 0);
  }

  // Alignment patterns
  for (const r of centers) {
    for (const c of centers) {
      if ((r === 6 && c === 6) || (r === 6 && c === size - 7) || (r === size - 7 && c === 6)) continue;
      for (let dr = -2; dr <= 2; dr += 1) {
        for (let dc = -2; dc <= 2; dc += 1) {
          const dist = Math.max(Math.abs(dr), Math.abs(dc));
          setFunc(r + dr, c + dc, dist !== 1 ? 1 : 0);
        }
      }
    }
  }

  // Reserve format info zones + dark module
  for (let i = 0; i <= 8; i += 1) {
    isFunc[8][i] = true;
    isFunc[i][8] = true;
  }
  for (let i = size - 8; i < size; i += 1) {
    isFunc[8][i] = true;
    isFunc[i][8] = true;
  }
  setFunc(size - 8, 8, 1);

  drawVersionInfo(matrix, isFunc, size, version);

  // Place interleaved codewords in zigzag order
  const codewords = buildCodewords(bytes, spec);
  let bitIdx = 0;
  const totalBits = codewords.length * 8;
  let upward = true;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let step = 0; step < size; step += 1) {
      const r = upward ? size - 1 - step : step;
      for (let j = 0; j < 2; j += 1) {
        const c = right - j;
        if (!isFunc[r][c]) {
          let bit = 0;
          if (bitIdx < totalBits) {
            bit = (codewords[bitIdx >> 3] >> (7 - (bitIdx & 7))) & 1;
            bitIdx += 1;
          }
          matrix[r][c] = bit;
        }
      }
    }
    upward = !upward;
  }

  // Select mask with minimum ISO penalty
  let bestMask = 0;
  let bestPenalty = Infinity;
  let bestMatrix = null;
  for (let maskId = 0; maskId < 8; maskId += 1) {
    const candidate = matrix.map((row) => new Uint8Array(row));
    const maskFn = MASK_FNS[maskId];
    for (let r = 0; r < size; r += 1) {
      for (let c = 0; c < size; c += 1) {
        if (!isFunc[r][c] && maskFn(r, c)) {
          candidate[r][c] ^= 1;
        }
      }
    }
    drawFormatInfo(candidate, size, maskId);
    const p = scorePenalty(candidate, size);
    if (p < bestPenalty) {
      bestPenalty = p;
      bestMask = maskId;
      bestMatrix = candidate;
    }
  }

  return { matrix: bestMatrix, size, version, mask: bestMask };
}

function escapeAttr(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function renderQrSvg(text, { quietZone = 4, label = 'QR Code' } = {}) {
  const { matrix, size } = encodeQrMatrix(text);
  const total = size + quietZone * 2;
  const parts = [];
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      if (matrix[r][c]) {
        parts.push(`M${c + quietZone} ${r + quietZone}h1v1h-1z`);
      }
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" role="img" aria-label="${escapeAttr(label)}" shape-rendering="crispEdges"><rect width="${total}" height="${total}" fill="#ffffff"/><path fill="#000000" d="${parts.join('')}"/></svg>`;
}
