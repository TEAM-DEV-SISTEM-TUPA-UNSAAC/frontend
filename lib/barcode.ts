// ============================================================================
// Generador puro de Código de Barras Code 39 (cero dependencias externas)
// Ideal para códigos de expediente UNSAAC (ej. EXP-2026-000001) en tickets 80mm
// ============================================================================

const CODE39_TABLE: Readonly<Record<string, string>> = {
  "0": "nnnwwnwnn",
  "1": "wnnwnnnnw",
  "2": "nnwwnnnnw",
  "3": "wnwwnnnnn",
  "4": "nnnwwnnnw",
  "5": "wnnwwnnnn",
  "6": "nnwwwnnnn",
  "7": "nnnwnnwnw",
  "8": "wnnwnnwnn",
  "9": "nnwwnnwnn",
  A: "wnnnnwnnw",
  B: "nnwnnwnnw",
  C: "wnwnnwnnn",
  D: "nnnnwwnnw",
  E: "wnnnwwnnn",
  F: "nnwnwwnnn",
  G: "nnnnnwwnw",
  H: "wnnnnwwnn",
  I: "nnwnnwwnn",
  J: "nnnnwwwnn",
  K: "wnnnnnnww",
  L: "nnwnnnnww",
  M: "wnwnnnnwn",
  N: "nnnnwnnww",
  O: "wnnnwnnwn",
  P: "nnwnwnnwn",
  Q: "nnnnnnwww",
  R: "wnnnnnwwn",
  S: "nnwnnnwwn",
  T: "nnnnwnwwn",
  U: "wwnnnnnnw",
  V: "nwwnnnnnw",
  W: "wwwnnnnnn",
  X: "nwnnwnnnw",
  Y: "wwnnwnnnn",
  Z: "nwwnwnnnn",
  "-": "nwnnnnwnw",
  ".": "wwnnnnwnn",
  " ": "nwwnnnwnn",
  $: "nwnwnwnnn",
  "/": "nwnwnnnwn",
  "+": "nwnnnwnwn",
  "%": "nnnwnwnwn",
  "*": "nwnnwnwnn",
};

export interface BarcodeBar {
  x: number;
  width: number;
}

export interface BarcodeGeometry {
  bars: BarcodeBar[];
  totalWidth: number;
  encodedValue: string;
}

const NARROW = 1;
const WIDE = 2.6;
const QUIET_ZONE = 8;

export function sanitizeCode39Value(raw: string): string {
  const upper = (raw || "").trim().toUpperCase();
  const filtered = Array.from(upper)
    .filter((ch) => ch !== "*" && Object.prototype.hasOwnProperty.call(CODE39_TABLE, ch))
    .join("");
  return filtered || "EXP-000000";
}

export function encodeCode39(raw: string): BarcodeGeometry {
  const sanitized = sanitizeCode39Value(raw);
  const full = `*${sanitized}*`;
  const bars: BarcodeBar[] = [];
  let cursor = QUIET_ZONE;

  for (let i = 0; i < full.length; i += 1) {
    const pattern = CODE39_TABLE[full[i]];
    if (!pattern) continue;

    for (let j = 0; j < pattern.length; j += 1) {
      const width = pattern[j] === "w" ? WIDE : NARROW;
      const isBar = j % 2 === 0;
      if (isBar) {
        bars.push({ x: cursor, width });
      }
      cursor += width;
    }

    if (i < full.length - 1) {
      cursor += NARROW;
    }
  }

  return {
    bars,
    totalWidth: cursor + QUIET_ZONE,
    encodedValue: sanitized,
  };
}

export function enmascararDocumento(documento: string): string {
  const limpio = (documento || "").trim();
  if (!limpio) return "—";
  if (limpio.length <= 4) return limpio;
  const visibles = limpio.slice(-4);
  const ocultos = "*".repeat(Math.min(4, limpio.length - 4));
  return `${ocultos}${visibles}`;
}
