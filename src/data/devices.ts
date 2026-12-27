import { XS75T_BOARD, XS75T_KEYS, type Xs75tKeyDef } from './xs75tLayout';
import { XS98T_BOARD, XS98T_KEYS } from './xs98tLayout';

export interface RectBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface KeyboardModelDef {
  id: string;
  name: string;
  subtitle: string;
  verified: boolean;
  source: 'builtin' | 'custom-xml';
  vid: number;
  pid: number;
  productMatchNames: string[];
  board: {
    width: number;
    height: number;
    cols: number;
    rows: number;
  };
  lcd: {
    enabled: boolean;
    width: number;
    height: number;
    headerLength: number;
    maxFrames: number;
  };
  decor?: {
    knobRing?: RectBox;
    joystickRing?: RectBox;
    tftMini?: RectBox;
  };
  keys: Xs75tKeyDef[];
}

export const XS75T_MODEL: KeyboardModelDef = {
  id: 'xs75t',
  name: 'XS75T',
  subtitle: '75% Tri-Mode + 1.14" TFT + Knob + 5-Way Joystick',
  verified: true,
  source: 'builtin',
  vid: 0x05ac,
  pid: 0x024f,
  productMatchNames: ['xs75t'],
  board: XS75T_BOARD,
  lcd: {
    enabled: true,
    width: 240,
    height: 135,
    headerLength: 256,
    maxFrames: 108,
  },
  decor: {
    knobRing: { x: 716, y: 9, w: 42, h: 42 },
    joystickRing: { x: 718, y: 187, w: 51, h: 48 },
    tftMini: { x: 84, y: 11, w: 41, h: 36 },
  },
  keys: XS75T_KEYS,
};

export const XS98T_MODEL: KeyboardModelDef = {
  id: 'xs98t',
  name: 'XS98T',
  subtitle: '98% Tri-Mode + 1.14" TFT + Volume Wheel + NumPad',
  verified: false,
  source: 'builtin',
  vid: 0x05ac,
  pid: 0x024f,
  productMatchNames: ['xs98t'],
  board: XS98T_BOARD,
  lcd: {
    enabled: true,
    width: 240,
    height: 135,
    headerLength: 256,
    maxFrames: 108,
  },
  decor: {
    tftMini: { x: 51, y: 22, w: 38, h: 35 },
  },
  keys: XS98T_KEYS,
};

export const BUILTIN_MODELS: KeyboardModelDef[] = [XS75T_MODEL, XS98T_MODEL];

const WASD_CODES = new Set([0x1a, 0x04, 0x16, 0x07]);
const ARROW_CODES = new Set([0x52, 0x50, 0x51, 0x4f]);
const NUMBER_CODES = new Set([0x1e, 0x1f, 0x20, 0x21, 0x22, 0x23, 0x24, 0x25, 0x26, 0x27]);
const FN_ROW_CODES = new Set([0x3a, 0x3b, 0x3c, 0x3d, 0x3e, 0x3f, 0x40, 0x41, 0x42, 0x43, 0x44, 0x45]);
const NUMPAD_CODES = new Set([
  0x53, 0x54, 0x55, 0x56, 0x57, 0x58, 0x59, 0x5a, 0x5b, 0x5c, 0x5d, 0x5e, 0x5f, 0x60, 0x61, 0x62, 0x63,
]);
const MODIFIER_CODES = new Set([
  0x29, 0x2a, 0x28, 0x2b, 0x39, 0xe0, 0xe1, 0xe2, 0xe3, 0xe4, 0xe5, 0xe6, 0xe7, 0xaf,
]);

export function computeZonesForKeys(keys: Xs75tKeyDef[]) {
  const wasd: number[] = [];
  const arrows: number[] = [];
  const numbers: number[] = [];
  const fnRow: number[] = [];
  const numpad: number[] = [];
  const modifiers: number[] = [];

  for (const k of keys) {
    if (k.kind === 'knob' || k.kind === 'joystick') continue;
    if (WASD_CODES.has(k.code)) wasd.push(k.lightIndex);
    if (ARROW_CODES.has(k.code)) arrows.push(k.lightIndex);
    if (NUMBER_CODES.has(k.code)) numbers.push(k.lightIndex);
    if (FN_ROW_CODES.has(k.code)) fnRow.push(k.lightIndex);
    if (NUMPAD_CODES.has(k.code)) numpad.push(k.lightIndex);
    if (MODIFIER_CODES.has(k.code)) modifiers.push(k.lightIndex);
  }

  return { wasd, arrows, numbers, fnRow, numpad, modifiers };
}

export function detectModelFromDeviceInfo(
  info: { vendorId?: number; productId?: number; productNames: string[] },
  models: KeyboardModelDef[]
): { model: KeyboardModelDef | null; confident: boolean; reason: string } {
  const lowerNames = info.productNames
    .map((n) => n.trim().toLowerCase())
    .filter(Boolean);

  // 1. Prefer productName match (works for USB wired where XS75T/XS98T share VID/PID)
  if (lowerNames.length > 0) {
    // Check custom models first only if builtin doesn't match, or longest match wins
    let best: { model: KeyboardModelDef; len: number } | null = null;
    for (const model of models) {
      for (const token of model.productMatchNames) {
        const t = token.trim().toLowerCase();
        if (!t) continue;
        if (lowerNames.some((n) => n.includes(t))) {
          if (!best || t.length > best.len) {
            best = { model, len: t.length };
          }
        }
      }
    }
    if (best) {
      return { model: best.model, confident: true, reason: 'productName' };
    }
  }

  // 2. Fallback to unique VID/PID match
  if (typeof info.vendorId === 'number' && typeof info.productId === 'number') {
    const matched = models.filter((m) => m.vid === info.vendorId && m.pid === info.productId);
    if (matched.length === 1) {
      return { model: matched[0], confident: true, reason: 'vidPid' };
    }
  }

  return { model: null, confident: false, reason: 'shared-or-unknown' };
}
