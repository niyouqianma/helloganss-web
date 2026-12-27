import { XS75T_MODEL, type KeyboardModelDef } from '../data/devices';
import { XS75T_KEYS, type Xs75tKeyDef } from '../data/xs75tLayout';
import { hslToRgb, scaleRgb } from '../data/musicModes';
import { hexToRgb, rgbToHex } from '../hid/protocol';
import type { LightingConfig } from '../hid/types';

export interface KeyRipple {
  col: number;
  row: number;
  timeSec: number;
  lightIndex: number;
}

const DEMO_HIT_KEYS = [
  { col: 4, row: 3, lightIndex: 58 }, // D
  { col: 8, row: 3, lightIndex: 62 }, // J
  { col: 11, row: 2, lightIndex: 48 }, // {
  { col: 6, row: 4, lightIndex: 78 }, // B
  { col: 2, row: 2, lightIndex: 39 }, // W
  { col: 9, row: 4, lightIndex: 81 }, // ,<
];

const REACTIVE_MODES = new Set([2, 3, 13, 14, 15]);

/**
 * Generates deterministic simulated key hits for reactive modes (single-on,
 * single-off, trigger laser, dual ripple, ripple) so preview animates immediately
 * even before the user clicks any keycap.
 */
function getAutoDemoRipples(timeSec: number, speedFactor: number): KeyRipple[] {
  const interval = Math.max(0.55, 1.35 / Math.max(0.5, speedFactor));
  const out: KeyRipple[] = [];
  const curIdx = Math.floor(timeSec / interval);
  for (let offset = 0; offset <= 1; offset++) {
    const slot = curIdx - offset;
    if (slot < 0) continue;
    const hit = DEMO_HIT_KEYS[slot % DEMO_HIT_KEYS.length];
    out.push({
      col: hit.col,
      row: hit.row,
      lightIndex: hit.lightIndex,
      timeSec: slot * interval,
    });
  }
  return out;
}

export function computeBuiltInLightFrame(
  cfg: LightingConfig,
  timeSec: number,
  userRipples: KeyRipple[] = [],
  model: KeyboardModelDef = XS75T_MODEL
): Record<number, string> {
  const out: Record<number, string> = {};
  const keys = model.keys;
  const board = model.board;
  if (cfg.mode === 0 || cfg.brightness <= 0) {
    for (const k of keys) out[k.lightIndex] = '#000000';
    return out;
  }

  const bri = Math.max(0, Math.min(1, cfg.brightness / 5));
  const spd = 0.45 + Math.max(0, cfg.speed) * 0.35;
  const t = timeSec * spd;
  const dir = cfg.direction === 1 ? -1 : 1;
  const baseRgb = hexToRgb(cfg.color || '#22d3ee');
  const maxCol = Math.max(1, board.cols - 1);
  const maxRow = Math.max(1, board.rows - 1);

  const ripples = REACTIVE_MODES.has(cfg.mode)
    ? [...userRipples.filter((r) => timeSec - r.timeSec >= 0 && timeSec - r.timeSec < 2.2), ...getAutoDemoRipples(timeSec, spd)]
    : [];

  for (const k of keys) {
    const u = k.col / maxCol;
    const v = k.row / maxRow;
    const dx = u - 0.5;
    const dy = v - 0.5;
    const distCenter = Math.sqrt(dx * dx + dy * dy);
    const angle = Math.atan2(dy, dx);

    let rgb: [number, number, number] = [0, 0, 0];

    switch (cfg.mode) {
      case 1: {
        // 静态恒亮
        rgb = cfg.colorful ? hslToRgb(u * 300 + v * 60, 1, 0.52) : baseRgb;
        break;
      }
      case 2: {
        // 单点亮
        let level = 0;
        for (const r of ripples) {
          if (r.lightIndex === k.lightIndex) {
            const age = timeSec - r.timeSec;
            level = Math.max(level, Math.max(0, 1 - age * 0.9));
          }
        }
        const hue = k.lightIndex * 31 + t * 50;
        rgb = scaleRgb(cfg.colorful ? hslToRgb(hue, 1, 0.55) : baseRgb, level);
        break;
      }
      case 3: {
        // 单熄灭
        let dip = 0;
        for (const r of ripples) {
          if (r.lightIndex === k.lightIndex) {
            const age = timeSec - r.timeSec;
            dip = Math.max(dip, Math.max(0, 1 - age * 0.85));
          }
        }
        const c = cfg.colorful ? hslToRgb(u * 300 + t * 25, 1, 0.52) : baseRgb;
        rgb = scaleRgb(c, 1 - dip * 0.95);
        break;
      }
      case 4: {
        // 繁星点点
        const seed = Math.sin(k.lightIndex * 12.9898 + 4.1414) * 43758.5453;
        const phase = seed - Math.floor(seed);
        const s = Math.sin(t * 2.4 + phase * Math.PI * 2);
        const twinkle = Math.pow(Math.max(0, s), 6);
        const c = cfg.colorful ? hslToRgb(phase * 360 + t * 40, 1, 0.56) : baseRgb;
        rgb = scaleRgb(c, twinkle);
        break;
      }
      case 5: {
        // 漫天飞雪
        const colSeed = ((k.col * 7 + 3) % 11) / 11;
        const fallPos = (t * 0.95 + colSeed * 3) % 1.4;
        const diff = Math.abs(v - (fallPos - 0.15));
        const glow = Math.max(0, 1 - diff * 3.8);
        const c = cfg.colorful ? hslToRgb(k.col * 28 + t * 35, 1, 0.58) : baseRgb;
        rgb = scaleRgb(c, glow * glow);
        break;
      }
      case 6: {
        // 百花争艳
        const s1 = Math.sin(t * 1.4 + k.col * 0.9 + k.row * 1.3);
        const s2 = Math.cos(t * 1.9 - k.col * 0.7 + k.row * 0.8);
        const lum = 0.25 + 0.75 * Math.max(0, (s1 + s2) * 0.5);
        rgb = scaleRgb(hslToRgb(k.lightIndex * 29 + t * 65, 1, 0.52), lum);
        break;
      }
      case 7: {
        // 动态呼吸
        const pulse = 0.08 + 0.92 * Math.pow(0.5 + 0.5 * Math.sin(t * 2.1), 1.4);
        const hue = Math.floor(t / 3) * 55 + t * 18;
        rgb = scaleRgb(cfg.colorful ? hslToRgb(hue, 1, 0.52) : baseRgb, pulse);
        break;
      }
      case 8: {
        // 光谱循环
        rgb = hslToRgb(t * 60, 1, 0.52);
        break;
      }
      case 9: {
        // 彩泉涌动
        const wave = 0.2 + 0.8 * (0.5 + 0.5 * Math.sin(distCenter * 15 - t * 4.2));
        const c = cfg.colorful ? hslToRgb(distCenter * 340 - t * 90, 1, 0.52) : baseRgb;
        rgb = scaleRgb(c, wave);
        break;
      }
      case 10: {
        // 多彩纵横
        const axis = dir > 0 ? u + v : u - v;
        const wave = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(axis * 10 - t * 3.5));
        const c = cfg.colorful ? hslToRgb(axis * 260 - t * 85, 1, 0.52) : baseRgb;
        rgb = scaleRgb(c, wave);
        break;
      }
      case 11: {
        // 随波逐流
        const hue = u * 320 - t * 95 * dir;
        rgb = cfg.colorful
          ? hslToRgb(hue, 1, 0.52)
          : scaleRgb(baseRgb, 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(u * 9 - t * 4 * dir)));
        break;
      }
      case 12: {
        // 峰回路转
        const hue = ((angle + Math.PI) / (Math.PI * 2)) * 360 + t * 110 * dir;
        rgb = cfg.colorful
          ? hslToRgb(hue, 1, 0.52)
          : scaleRgb(baseRgb, 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(angle * 2 + t * 4 * dir)));
        break;
      }
      case 13: {
        // 一触即发 (同行激光)
        let energy = 0;
        let hue = 190;
        for (const r of ripples) {
          if (r.row === k.row) {
            const age = timeSec - r.timeSec;
            const travel = age * 14 * spd;
            const d = Math.abs(Math.abs(k.col - r.col) - travel);
            const band = Math.max(0, 1 - d / 2.2) * Math.max(0, 1 - age * 0.75);
            if (band > energy) {
              energy = band;
              hue = r.lightIndex * 37 + k.col * 18;
            }
          }
        }
        rgb = scaleRgb(cfg.colorful ? hslToRgb(hue, 1, 0.55) : baseRgb, energy);
        break;
      }
      case 14: {
        // 一石二鸟 (双层扩散波)
        let energy = 0;
        let hue = 200;
        for (const r of ripples) {
          const age = timeSec - r.timeSec;
          const d = Math.hypot((k.col - r.col) * 0.85, (k.row - r.row) * 1.4);
          const rad1 = age * 9 * spd;
          const rad2 = Math.max(0, age - 0.18) * 9 * spd;
          const b1 = Math.max(0, 1 - Math.abs(d - rad1) / 1.5);
          const b2 = age > 0.18 ? Math.max(0, 1 - Math.abs(d - rad2) / 1.5) : 0;
          const fade = Math.max(0, 1 - age * 0.65);
          const e = Math.max(b1, b2 * 0.8) * fade;
          if (e > energy) {
            energy = e;
            hue = r.lightIndex * 43 + d * 36;
          }
        }
        rgb = scaleRgb(cfg.colorful ? hslToRgb(hue, 1, 0.55) : baseRgb, energy);
        break;
      }
      case 15: {
        // 涟漪扩散
        let energy = 0;
        let hue = 190;
        for (const r of ripples) {
          const age = timeSec - r.timeSec;
          const d = Math.hypot((k.col - r.col) * 0.85, (k.row - r.row) * 1.35);
          const rad = age * 10 * spd;
          const band = Math.max(0, 1 - Math.abs(d - rad) / 1.8) * Math.max(0, 1 - age * 0.65);
          if (band > energy) {
            energy = band;
            hue = r.lightIndex * 31 + rad * 28;
          }
        }
        rgb = scaleRgb(cfg.colorful ? hslToRgb(hue, 1, 0.55) : baseRgb, energy);
        break;
      }
      case 16: {
        // 川流不息
        const streamPos = (((u - t * 0.55 * dir) % 1) + 1) % 1;
        const glow = Math.pow(Math.max(0, Math.sin(streamPos * Math.PI * 2)), 2.2);
        const rowShift = k.row * 0.09;
        const c = cfg.colorful ? hslToRgb((u + rowShift) * 320 - t * 75 * dir, 1, 0.52) : baseRgb;
        rgb = scaleRgb(c, 0.12 + glow * 0.88);
        break;
      }
      case 17: {
        // 重峦叠嶂
        const ridge = 0.5 + 0.5 * Math.sin(u * 6.5 - t * 1.8) * Math.cos(u * 2.5 + t * 0.9);
        const height = 1 - v;
        const glow = Math.max(0, 1 - Math.abs(height - ridge) * 2.6);
        const fill = height <= ridge ? 0.32 : 0.05;
        const c = cfg.colorful ? hslToRgb(u * 260 + v * 90 + t * 40, 1, 0.52) : baseRgb;
        rgb = scaleRgb(c, Math.min(1, fill + glow * 0.95));
        break;
      }
      case 18: {
        // 斜风细雨
        const diag = u * 1.2 + v * 0.6 * dir;
        const streak = (((diag * 3.2 - t * 1.45 * dir) % 1) + 1) % 1;
        const drop = streak > 0.72 ? (streak - 0.72) / 0.28 : 0;
        const c = cfg.colorful ? hslToRgb(k.col * 24 + k.row * 35 + t * 50, 1, 0.55) : baseRgb;
        rgb = scaleRgb(c, Math.pow(drop, 1.4));
        break;
      }
      case 19: {
        // 来回穿梭
        const pos = 0.5 + 0.5 * Math.sin(t * 2.1);
        const band = Math.max(0, 1 - Math.abs(u - pos) * 5.2);
        const c = cfg.colorful ? hslToRgb(t * 70 + v * 90, 1, 0.55) : baseRgb;
        rgb = scaleRgb(c, Math.pow(band, 1.2));
        break;
      }
      default: {
        rgb = baseRgb;
        break;
      }
    }

    const scaled = scaleRgb(rgb, bri);
    out[k.lightIndex] = rgbToHex(scaled[0], scaled[1], scaled[2]);
  }

  return out;
}

const MANUAL_LABEL_MAP: Record<string, number[]> = {
  FN: [96],
  ESC: [1],
  ', <': [81],
  '. >': [82],
  '右 Shift': [84],
  M: [80],
  Caps: [55],
  '左 Win': [92],
  A: [56],
  S: [57],
  Tab: [37],
  Del: [119],
  PgUp: [118],
  PgDn: [121],
  N: [79],
  Back: [103],
  '空格': [94],
  Q: [38],
  W: [39],
  E: [40],
  R: [41],
  T: [42],
  P: [47],
  '1~7': [20, 21, 22, 23, 24, 25, 26],
  '8~0': [27, 28, 29],
  '↓': [100],
  '↑': [101],
  '←': [99],
  '→': [102],
  '~ `': [19],
  Enter: [85],
  '] }': [49],
  '\\ |': [67],
  F1: [2],
  F2: [3],
  F3: [4],
  F4: [5],
  F5: [6],
  F6: [7],
  F7: [8],
  F8: [9],
  F9: [10],
  F10: [11],
  F11: [12],
  F12: [13],
};

export function resolveManualHighlightIndices(
  keys: string[],
  modelKeys: Xs75tKeyDef[] = XS75T_KEYS
): number[] {
  const valid = new Set(modelKeys.map((k) => k.keyIndex));
  const result = new Set<number>();
  for (const label of keys) {
    const indices = MANUAL_LABEL_MAP[label.trim()];
    if (indices) {
      for (const idx of indices) {
        if (valid.has(idx)) result.add(idx);
      }
    }
  }
  return Array.from(result);
}
