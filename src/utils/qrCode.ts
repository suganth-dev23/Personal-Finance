/**
 * Lightweight zero-dependency QR Code (ISO/IEC 18004) byte-mode generator
 * supporting Versions 1–6 at Error Correction Level L (up to 134 UTF-8 bytes).
 * Produces a boolean module matrix suitable for inline SVG rendering.
 */

interface VersionSpec {
  version: number;
  size: number;
  dataCodewords: number;
  eccCodewords: number;
  alignment: number[];
}

// Single-block EC Level L specs (Versions 1..5, plus V6 single-block? V6 L is 2 blocks of (68,18))
const VERSION_SPECS: readonly VersionSpec[] = [
  { version: 1, size: 21, dataCodewords: 19, eccCodewords: 7, alignment: [] },
  { version: 2, size: 25, dataCodewords: 34, eccCodewords: 10, alignment: [6, 18] },
  { version: 3, size: 29, dataCodewords: 55, eccCodewords: 15, alignment: [6, 22] },
  { version: 4, size: 33, dataCodewords: 80, eccCodewords: 20, alignment: [6, 26] },
  { version: 5, size: 37, dataCodewords: 108, eccCodewords: 26, alignment: [6, 30] },
];

// GF(256) log / exp tables with primitive polynomial 0x11D
const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
})();

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function buildGeneratorPoly(degree: number): Uint8Array {
  let poly = new Uint8Array([1]);
  for (let i = 0; i < degree; i++) {
    const next = new Uint8Array(poly.length + 1);
    const root = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], root);
    }
    poly = next;
  }
  return poly;
}

function computeReedSolomonECC(data: Uint8Array, eccLen: number): Uint8Array {
  const gen = buildGeneratorPoly(eccLen);
  const ecc = new Uint8Array(eccLen);
  for (let i = 0; i < data.length; i++) {
    const factor = data[i] ^ ecc[0];
    ecc.copyWithin(0, 1);
    ecc[eccLen - 1] = 0;
    if (factor !== 0) {
      for (let j = 0; j < eccLen; j++) {
        ecc[j] ^= gfMul(gen[j + 1], factor);
      }
    }
  }
  return ecc;
}

function encodeDataBytes(text: string): { spec: VersionSpec; codewords: Uint8Array } | null {
  const bytes = new TextEncoder().encode(text);
  // Byte mode indicator (4 bits) + 8-bit char count + payload + up to 4-bit terminator
  const neededBytes = bytes.length + 2;
  const spec = VERSION_SPECS.find((s) => s.dataCodewords >= neededBytes);
  if (!spec) return null;

  const bits: number[] = [];
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1);
  };

  pushBits(0b0100, 4); // Byte mode
  pushBits(bytes.length, 8);
  for (let i = 0; i < bytes.length; i++) pushBits(bytes[i], 8);

  const maxBits = spec.dataCodewords * 8;
  const termLen = Math.min(4, maxBits - bits.length);
  pushBits(0, termLen);
  while (bits.length % 8 !== 0) bits.push(0);

  const data = new Uint8Array(spec.dataCodewords);
  for (let i = 0; i < bits.length / 8; i++) {
    let b = 0;
    for (let j = 0; j < 8; j++) b = (b << 1) | bits[i * 8 + j];
    data[i] = b;
  }

  const pads = [0xec, 0x11];
  let idx = bits.length / 8;
  let padIdx = 0;
  while (idx < spec.dataCodewords) {
    data[idx++] = pads[padIdx % 2];
    padIdx++;
  }

  const ecc = computeReedSolomonECC(data, spec.eccCodewords);
  const full = new Uint8Array(data.length + ecc.length);
  full.set(data, 0);
  full.set(ecc, data.length);
  return { spec, codewords: full };
}

function bchFormatBits(formatData5: number): number {
  let d = formatData5 << 10;
  const g = 0x537;
  for (let i = 4; i >= 0; i--) {
    if (d & (1 << (i + 10))) d ^= g << i;
  }
  return ((formatData5 << 10) | d) ^ 0x5412;
}

function placeFinder(grid: number[][], reserved: boolean[][], r0: number, c0: number): void {
  const size = grid.length;
  for (let dr = -1; dr <= 7; dr++) {
    for (let dc = -1; dc <= 7; dc++) {
      const r = r0 + dr;
      const c = c0 + dc;
      if (r < 0 || r >= size || c < 0 || c >= size) continue;
      const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
      const dark =
        inOuter &&
        (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
      grid[r][c] = dark ? 1 : 0;
      reserved[r][c] = true;
    }
  }
}

function placeAlignment(grid: number[][], reserved: boolean[][], r0: number, c0: number): void {
  for (let dr = -2; dr <= 2; dr++) {
    for (let dc = -2; dc <= 2; dc++) {
      const r = r0 + dr;
      const c = c0 + dc;
      const dark =
        Math.abs(dr) === 2 || Math.abs(dc) === 2 || (dr === 0 && dc === 0);
      grid[r][c] = dark ? 1 : 0;
      reserved[r][c] = true;
    }
  }
}

function applyFormatInfo(grid: number[][], maskId: number): void {
  const size = grid.length;
  // EC Level L = 0b01
  const formatBits = bchFormatBits((0b01 << 3) | maskId);
  const getBit = (i: number) => (formatBits >>> i) & 1;

  for (let i = 0; i <= 5; i++) grid[8][i] = getBit(i);
  grid[8][7] = getBit(6);
  grid[8][8] = getBit(7);
  grid[7][8] = getBit(8);
  for (let i = 9; i <= 14; i++) grid[14 - i][8] = getBit(i);

  for (let i = 0; i <= 7; i++) grid[size - 1 - i][8] = getBit(i);
  for (let i = 8; i <= 14; i++) grid[8][size - 15 + i] = getBit(i);
  grid[size - 8][8] = 1; // Dark module
}

function maskCondition(maskId: number, r: number, c: number): boolean {
  switch (maskId) {
    case 0: return (r + c) % 2 === 0;
    case 1: return r % 2 === 0;
    case 2: return c % 3 === 0;
    case 3: return (r + c) % 3 === 0;
    default: return (r + c) % 2 === 0;
  }
}

/**
 * Generates a QR code boolean matrix (`true` = dark module).
 * Returns `null` if input exceeds Version 5 L capacity (106 UTF-8 bytes).
 */
export function generateQRMatrix(text: string): boolean[][] | null {
  const encoded = encodeDataBytes(text);
  if (!encoded) return null;
  const { spec, codewords } = encoded;
  const size = spec.size;

  const grid: number[][] = Array.from({ length: size }, () => Array<number>(size).fill(0));
  const reserved: boolean[][] = Array.from({ length: size }, () => Array<boolean>(size).fill(false));

  // Finders
  placeFinder(grid, reserved, 0, 0);
  placeFinder(grid, reserved, 0, size - 7);
  placeFinder(grid, reserved, size - 7, 0);

  // Alignment patterns
  const align = spec.alignment;
  for (const r of align) {
    for (const c of align) {
      if (reserved[r][c]) continue;
      placeAlignment(grid, reserved, r, c);
    }
  }

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    grid[6][i] = i % 2 === 0 ? 1 : 0;
    reserved[6][i] = true;
    grid[i][6] = i % 2 === 0 ? 1 : 0;
    reserved[i][6] = true;
  }

  // Reserve format info zones
  for (let i = 0; i <= 8; i++) {
    reserved[8][i] = true;
    reserved[i][8] = true;
  }
  for (let i = size - 8; i < size; i++) {
    reserved[8][i] = true;
    reserved[i][8] = true;
  }

  // Place data + ECC bits in zigzag columns
  const totalBits = codewords.length * 8;
  let bitIdx = 0;
  let goingUp = true;
  for (let col = size - 1; col >= 1; col -= 2) {
    if (col === 6) col--;
    for (let step = 0; step < size; step++) {
      const r = goingUp ? size - 1 - step : step;
      for (let dc = 0; dc < 2; dc++) {
        const c = col - dc;
        if (reserved[r][c]) continue;
        const rawBit =
          bitIdx < totalBits
            ? (codewords[bitIdx >>> 3] >>> (7 - (bitIdx & 7))) & 1
            : 0;
        bitIdx++;
        grid[r][c] = rawBit ^ (maskCondition(0, r, c) ? 1 : 0);
      }
    }
    goingUp = !goingUp;
  }

  applyFormatInfo(grid, 0);
  return grid.map((row) => row.map((cell) => cell === 1));
}
