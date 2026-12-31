// ============================================================================
// Generador QR Code Model 2 (ISO/IEC 18004) — Modo Byte, Nivel ECC M
// Zero dependencies: genera una matriz booleana escaneable para Cargo PDF SVG
// ============================================================================

interface VersionSpecM {
  version: number;
  size: number;
  totalDataCW: number;
  ecCWPerBlock: number;
  g1Blocks: number;
  g1DataCW: number;
  g2Blocks: number;
  g2DataCW: number;
  alignments: readonly number[];
}

// Tabla ISO/IEC 18004 — Error Correction Level M (15%), Versiones 1 a 12
const VERSION_SPECS_M: readonly VersionSpecM[] = [
  { version: 1, size: 21, totalDataCW: 16, ecCWPerBlock: 10, g1Blocks: 1, g1DataCW: 16, g2Blocks: 0, g2DataCW: 0, alignments: [] },
  { version: 2, size: 25, totalDataCW: 28, ecCWPerBlock: 16, g1Blocks: 1, g1DataCW: 28, g2Blocks: 0, g2DataCW: 0, alignments: [6, 18] },
  { version: 3, size: 29, totalDataCW: 44, ecCWPerBlock: 26, g1Blocks: 1, g1DataCW: 44, g2Blocks: 0, g2DataCW: 0, alignments: [6, 22] },
  { version: 4, size: 33, totalDataCW: 64, ecCWPerBlock: 18, g1Blocks: 2, g1DataCW: 32, g2Blocks: 0, g2DataCW: 0, alignments: [6, 26] },
  { version: 5, size: 37, totalDataCW: 86, ecCWPerBlock: 24, g1Blocks: 2, g1DataCW: 43, g2Blocks: 0, g2DataCW: 0, alignments: [6, 30] },
  { version: 6, size: 41, totalDataCW: 108, ecCWPerBlock: 16, g1Blocks: 4, g1DataCW: 27, g2Blocks: 0, g2DataCW: 0, alignments: [6, 34] },
  { version: 7, size: 45, totalDataCW: 124, ecCWPerBlock: 18, g1Blocks: 4, g1DataCW: 31, g2Blocks: 0, g2DataCW: 0, alignments: [6, 22, 38] },
  { version: 8, size: 49, totalDataCW: 154, ecCWPerBlock: 22, g1Blocks: 2, g1DataCW: 38, g2Blocks: 2, g2DataCW: 39, alignments: [6, 24, 42] },
  { version: 9, size: 53, totalDataCW: 182, ecCWPerBlock: 22, g1Blocks: 3, g1DataCW: 36, g2Blocks: 2, g2DataCW: 37, alignments: [6, 26, 46] },
  { version: 10, size: 57, totalDataCW: 216, ecCWPerBlock: 26, g1Blocks: 4, g1DataCW: 43, g2Blocks: 1, g2DataCW: 44, alignments: [6, 28, 50] },
  { version: 11, size: 61, totalDataCW: 254, ecCWPerBlock: 30, g1Blocks: 1, g1DataCW: 50, g2Blocks: 4, g2DataCW: 51, alignments: [6, 30, 54] },
  { version: 12, size: 65, totalDataCW: 290, ecCWPerBlock: 22, g1Blocks: 6, g1DataCW: 36, g2Blocks: 2, g2DataCW: 37, alignments: [6, 32, 58] },
];

// Aritmética GF(256) con polinomio primitivo x^8 + x^4 + x^3 + x^2 + 1 (0x11D)
const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);

(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) {
      x ^= 0x11d;
    }
  }
  for (let i = 255; i < 512; i++) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function buildRsGenerator(degree: number): Uint8Array {
  let poly: number[] = [1];
  for (let i = 0; i < degree; i++) {
    const next = new Array<number>(poly.length + 1).fill(0);
    const factor = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }
  return Uint8Array.from(poly.slice(1));
}

function computeRsRemainder(data: Uint8Array, ecCount: number): Uint8Array {
  const gen = buildRsGenerator(ecCount);
  const rem = new Uint8Array(ecCount);
  for (let i = 0; i < data.length; i++) {
    const factor = data[i] ^ rem[0];
    for (let j = 0; j < ecCount - 1; j++) {
      rem[j] = rem[j + 1] ^ gfMul(gen[j], factor);
    }
    rem[ecCount - 1] = gfMul(gen[ecCount - 1], factor);
  }
  return rem;
}

function selectSpec(byteLength: number): VersionSpecM {
  for (const spec of VERSION_SPECS_M) {
    const countBits = spec.version <= 9 ? 8 : 16;
    const capacityBytes = Math.floor((spec.totalDataCW * 8 - 4 - countBits) / 8);
    if (byteLength <= capacityBytes) {
      return spec;
    }
  }
  return VERSION_SPECS_M[VERSION_SPECS_M.length - 1];
}

function encodeDataCodewords(bytes: Uint8Array, spec: VersionSpecM): Uint8Array {
  const countBits = spec.version <= 9 ? 8 : 16;
  const maxBytes = Math.floor((spec.totalDataCW * 8 - 4 - countBits) / 8);
  const payload = bytes.length > maxBytes ? bytes.subarray(0, maxBytes) : bytes;

  const bits: number[] = [];
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i--) {
      bits.push((val >>> i) & 1);
    }
  };

  // Indicador de modo Byte: 0100
  pushBits(0b0100, 4);
  pushBits(payload.length, countBits);
  for (let i = 0; i < payload.length; i++) {
    pushBits(payload[i], 8);
  }

  const totalBits = spec.totalDataCW * 8;
  const terminatorLen = Math.min(4, totalBits - bits.length);
  pushBits(0, terminatorLen);

  while (bits.length % 8 !== 0) {
    bits.push(0);
  }

  const padBytes = [0xec, 0x11];
  let padIdx = 0;
  while (bits.length < totalBits) {
    pushBits(padBytes[padIdx % 2], 8);
    padIdx++;
  }

  const codewords = new Uint8Array(spec.totalDataCW);
  for (let i = 0; i < spec.totalDataCW; i++) {
    let byteVal = 0;
    for (let b = 0; b < 8; b++) {
      byteVal = (byteVal << 1) | bits[i * 8 + b];
    }
    codewords[i] = byteVal;
  }
  return codewords;
}

function interleaveBlocks(dataCW: Uint8Array, spec: VersionSpecM): Uint8Array {
  const dataBlocks: Uint8Array[] = [];
  const ecBlocks: Uint8Array[] = [];

  let offset = 0;
  for (let i = 0; i < spec.g1Blocks; i++) {
    const block = dataCW.subarray(offset, offset + spec.g1DataCW);
    dataBlocks.push(block);
    ecBlocks.push(computeRsRemainder(block, spec.ecCWPerBlock));
    offset += spec.g1DataCW;
  }
  for (let i = 0; i < spec.g2Blocks; i++) {
    const block = dataCW.subarray(offset, offset + spec.g2DataCW);
    dataBlocks.push(block);
    ecBlocks.push(computeRsRemainder(block, spec.ecCWPerBlock));
    offset += spec.g2DataCW;
  }

  const maxDataLen = Math.max(spec.g1DataCW, spec.g2DataCW);
  const totalBlocks = spec.g1Blocks + spec.g2Blocks;
  const result = new Uint8Array(spec.totalDataCW + totalBlocks * spec.ecCWPerBlock);
  let out = 0;

  for (let col = 0; col < maxDataLen; col++) {
    for (const block of dataBlocks) {
      if (col < block.length) {
        result[out++] = block[col];
      }
    }
  }
  for (let col = 0; col < spec.ecCWPerBlock; col++) {
    for (const block of ecBlocks) {
      result[out++] = block[col];
    }
  }

  return result;
}

function drawFinderPattern(
  modules: boolean[][],
  isFunction: boolean[][],
  topRow: number,
  leftCol: number
): void {
  const size = modules.length;
  for (let dr = -1; dr <= 7; dr++) {
    for (let dc = -1; dc <= 7; dc++) {
      const r = topRow + dr;
      const c = leftCol + dc;
      if (r < 0 || r >= size || c < 0 || c >= size) continue;
      const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
      const onBorder = dr === 0 || dr === 6 || dc === 0 || dc === 6;
      const inCore = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
      modules[r][c] = inOuter && (onBorder || inCore);
      isFunction[r][c] = true;
    }
  }
}

function drawAlignmentPattern(
  modules: boolean[][],
  isFunction: boolean[][],
  centerRow: number,
  centerCol: number
): void {
  for (let dr = -2; dr <= 2; dr++) {
    for (let dc = -2; dc <= 2; dc++) {
      const dist = Math.max(Math.abs(dr), Math.abs(dc));
      modules[centerRow + dr][centerCol + dc] = dist !== 1;
      isFunction[centerRow + dr][centerCol + dc] = true;
    }
  }
}

function drawFormatBits(
  modules: boolean[][],
  isFunction: boolean[][],
  maskPattern: number
): void {
  const size = modules.length;
  // EC Level M = 00 -> 5 bits de datos + 10 bits BCH(15,5) XOR 0x5412
  const data = (0b00 << 3) | (maskPattern & 0b111);
  let rem = data;
  for (let i = 0; i < 10; i++) {
    rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
  }
  const bits = ((data << 10) | rem) ^ 0x5412;

  // Copia 1 (alrededor del finder superior izquierdo): MSB (bit 14) -> LSB (bit 0)
  const bitAt = (indexFromLsb: number) => ((bits >>> indexFromLsb) & 1) !== 0;

  for (let i = 0; i <= 5; i++) {
    modules[8][i] = bitAt(14 - i);
    isFunction[8][i] = true;
  }
  modules[8][7] = bitAt(8);
  isFunction[8][7] = true;
  modules[8][8] = bitAt(7);
  isFunction[8][8] = true;
  modules[7][8] = bitAt(6);
  isFunction[7][8] = true;
  for (let i = 0; i <= 5; i++) {
    modules[5 - i][8] = bitAt(5 - i);
    isFunction[5 - i][8] = true;
  }

  // Copia 2 (inferior izquierda: bits 14..8; superior derecha: bits 7..0)
  for (let i = 0; i < 7; i++) {
    modules[size - 1 - i][8] = bitAt(14 - i);
    isFunction[size - 1 - i][8] = true;
  }
  modules[size - 8][8] = true; // Módulo oscuro fijo
  isFunction[size - 8][8] = true;

  for (let i = 0; i < 8; i++) {
    modules[8][size - 8 + i] = bitAt(7 - i);
    isFunction[8][size - 8 + i] = true;
  }
}

function drawVersionBits(
  modules: boolean[][],
  isFunction: boolean[][],
  version: number
): void {
  if (version < 7) return;
  const size = modules.length;
  let rem = version;
  for (let i = 0; i < 12; i++) {
    rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
  }
  const bits = (version << 12) | rem;

  for (let i = 0; i < 18; i++) {
    const bit = ((bits >>> i) & 1) !== 0;
    const a = size - 11 + (i % 3);
    const b = Math.floor(i / 3);
    modules[a][b] = bit;
    isFunction[a][b] = true;
    modules[b][a] = bit;
    isFunction[b][a] = true;
  }
}

function applyMask(
  modules: boolean[][],
  isFunction: boolean[][],
  maskPattern: number
): void {
  const size = modules.length;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (isFunction[r][c]) continue;
      let invert = false;
      switch (maskPattern) {
        case 0:
          invert = (r + c) % 2 === 0;
          break;
        case 1:
          invert = r % 2 === 0;
          break;
        case 2:
          invert = c % 3 === 0;
          break;
        case 3:
          invert = (r + c) % 3 === 0;
          break;
        case 4:
          invert = (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
          break;
        case 5:
          invert = ((r * c) % 2) + ((r * c) % 3) === 0;
          break;
        case 6:
          invert = (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
          break;
        case 7:
          invert = (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
          break;
      }
      if (invert) {
        modules[r][c] = !modules[r][c];
      }
    }
  }
}

function computePenalty(modules: boolean[][]): number {
  const size = modules.length;
  let score = 0;

  // Regla 1: corridas consecutivas horizontales y verticales
  for (let r = 0; r < size; r++) {
    let runColor = modules[r][0];
    let runLen = 1;
    for (let c = 1; c < size; c++) {
      if (modules[r][c] === runColor) {
        runLen++;
      } else {
        if (runLen >= 5) score += 3 + (runLen - 5);
        runColor = modules[r][c];
        runLen = 1;
      }
    }
    if (runLen >= 5) score += 3 + (runLen - 5);
  }

  for (let c = 0; c < size; c++) {
    let runColor = modules[0][c];
    let runLen = 1;
    for (let r = 1; r < size; r++) {
      if (modules[r][c] === runColor) {
        runLen++;
      } else {
        if (runLen >= 5) score += 3 + (runLen - 5);
        runColor = modules[r][c];
        runLen = 1;
      }
    }
    if (runLen >= 5) score += 3 + (runLen - 5);
  }

  // Regla 2: bloques 2x2 del mismo color
  for (let r = 0; r < size - 1; r++) {
    for (let c = 0; c < size - 1; c++) {
      const color = modules[r][c];
      if (
        color === modules[r][c + 1] &&
        color === modules[r + 1][c] &&
        color === modules[r + 1][c + 1]
      ) {
        score += 3;
      }
    }
  }

  // Regla 4: proporción de módulos oscuros respecto al 50%
  let darkCount = 0;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (modules[r][c]) darkCount++;
    }
  }
  const total = size * size;
  const k = Math.floor(Math.abs(darkCount * 20 - total * 10) / total);
  score += k * 10;

  return score;
}

export interface QrMatrix {
  size: number;
  version: number;
  modules: boolean[][];
}

export function generateQrMatrix(text: string): QrMatrix {
  const bytes = new TextEncoder().encode(text);
  const spec = selectSpec(bytes.length);
  const dataCW = encodeDataCodewords(bytes, spec);
  const allCodewords = interleaveBlocks(dataCW, spec);

  const size = spec.size;
  const modules: boolean[][] = Array.from({ length: size }, () =>
    new Array<boolean>(size).fill(false)
  );
  const isFunction: boolean[][] = Array.from({ length: size }, () =>
    new Array<boolean>(size).fill(false)
  );

  // Timing patterns
  for (let i = 0; i < size; i++) {
    modules[6][i] = i % 2 === 0;
    isFunction[6][i] = true;
    modules[i][6] = i % 2 === 0;
    isFunction[i][6] = true;
  }

  // Finder patterns
  drawFinderPattern(modules, isFunction, 0, 0);
  drawFinderPattern(modules, isFunction, 0, size - 7);
  drawFinderPattern(modules, isFunction, size - 7, 0);

  // Alignment patterns
  const align = spec.alignments;
  for (let i = 0; i < align.length; i++) {
    for (let j = 0; j < align.length; j++) {
      const isCorner =
        (i === 0 && j === 0) ||
        (i === 0 && j === align.length - 1) ||
        (i === align.length - 1 && j === 0);
      if (!isCorner) {
        drawAlignmentPattern(modules, isFunction, align[i], align[j]);
      }
    }
  }

  // Reservar bits de formato y versión
  drawFormatBits(modules, isFunction, 0);
  drawVersionBits(modules, isFunction, spec.version);

  // Colocar bits de datos y ECC en zigzag de derecha a izquierda (saltando col 6)
  let bitIndex = 0;
  let upward = true;
  const totalBits = allCodewords.length * 8;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) {
      right = 5;
    }
    for (let vert = 0; vert < size; vert++) {
      const r = upward ? size - 1 - vert : vert;
      for (let j = 0; j < 2; j++) {
        const c = right - j;
        if (c < 0 || isFunction[r][c]) continue;
        let bit = false;
        if (bitIndex < totalBits) {
          bit = ((allCodewords[bitIndex >>> 3] >>> (7 - (bitIndex & 7))) & 1) !== 0;
        }
        modules[r][c] = bit;
        bitIndex++;
      }
    }
    upward = !upward;
  }

  // Evaluar las 8 máscaras y conservar la de menor penalización
  let bestMask = 0;
  let bestScore = Number.POSITIVE_INFINITY;
  for (let mask = 0; mask < 8; mask++) {
    applyMask(modules, isFunction, mask);
    drawFormatBits(modules, isFunction, mask);
    const score = computePenalty(modules);
    if (score < bestScore) {
      bestScore = score;
      bestMask = mask;
    }
    applyMask(modules, isFunction, mask);
  }

  applyMask(modules, isFunction, bestMask);
  drawFormatBits(modules, isFunction, bestMask);

  return { size, version: spec.version, modules };
}
