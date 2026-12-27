import { MOUSE_ACTIONS } from '../data/keycodes';
import { WIN_SHORTCUTS } from '../data/keycodes';
import { XS75T_LCD } from '../data/xs75tLayout';
import type { KeyAction, LightingConfig, MacroDef, SystemConfig } from './types';

export const XS75T_VID = 0x05ac;
export const XS75T_PID = 0x024f;
export const VENDOR_USAGE_PAGE = 0xff60;
export const VENDOR_USAGE = 0x0061;

export const CMD_DELAY_MS = 35;
export const W24G_CHUNK_DELAY_MS = 2;

export const MACRO_MAX_BYTES = 0xe00; // 3584 bytes
export const MACRO_TABLE_SIZE = 0x190; // 400 bytes (up to 100 macro pointers x 4B)
export const KEYMAP_BUF_SIZE = 576; // 9 * 64B
export const USER_RGB_BUF_SIZE = 576; // 9 * 64B
export const LCD_HEADER_SIZE = XS75T_LCD.headerLength; // 256 bytes
export const LCD_FRAME_BYTES = XS75T_LCD.width * XS75T_LCD.height * 2; // 64800 bytes

const MOUSE_BY_ID = new Map(MOUSE_ACTIONS.map((m) => [m.id, m.bytes]));
const WIN_SHORTCUT_BY_ID = new Map(WIN_SHORTCUTS.map((s) => [s.id, s.bytes]));

export function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  if (clean.length !== 6) return [0, 0, 0];
  const n = parseInt(clean, 16);
  if (Number.isNaN(n)) return [0, 0, 0];
  return [(n >> 16) & 0xff, (n >> 8) & 0xff, n & 0xff];
}

export function rgbToHex(r: number, g: number, b: number): string {
  return (
    '#' +
    [r, g, b]
      .map((v) =>
        Math.max(0, Math.min(255, Math.round(v)))
          .toString(16)
          .padStart(2, '0')
      )
      .join('')
  );
}

export function toHex(bytes: Uint8Array | number[], maxBytes = 32): string {
  const arr = Array.from(bytes);
  const slice = arr.slice(0, maxBytes);
  const hex = slice.map((b) => b.toString(16).toUpperCase().padStart(2, '0')).join(' ');
  return arr.length > maxBytes ? `${hex} … (+${arr.length - maxBytes}B)` : hex;
}

/** Build a 32-byte 2.4G payload (WebHID sendReport(0, tx) prepends Report ID 0x00 on wire = 33 bytes). */
export function build24GPacket(payload: Uint8Array | number[]): Uint8Array {
  const tx = new Uint8Array(32);
  const len = Math.min(payload.length, 31);
  for (let i = 0; i < len; i++) {
    tx[i] = payload[i] & 0xff;
  }
  let sum = 0;
  for (let i = 0; i < 31; i++) {
    sum += tx[i];
  }
  tx[31] = sum & 0xff;
  return tx;
}

/** Build a 64-byte USB feature report payload (WebHID sendFeatureReport(0, tx) prepends Report ID 0x00). */
export function buildUsb64(payload: ArrayLike<number>): Uint8Array {
  const tx = new Uint8Array(64);
  const len = Math.min(payload.length, 64);
  for (let i = 0; i < len; i++) {
    tx[i] = payload[i] & 0xff;
  }
  return tx;
}

export function buildUsbCmdHeader(cmd: number, sub1 = 0, blocks = 0): Uint8Array {
  return buildUsb64([
    0x04,
    cmd & 0xff,
    sub1 & 0xff,
    0,
    0,
    0,
    0,
    0,
    blocks & 0xff,
    (blocks >> 8) & 0xff,
  ]);
}

export function isUsbAckOk(data: DataView): boolean {
  if (data.byteLength >= 65) return data.getUint8(4) === 1;
  if (data.byteLength >= 4) return data.getUint8(3) === 1;
  return false;
}

/** Encode a single key action to 4 bytes (verified from DeviceDriver.exe 0x4181e0). */
export function encodeKeyAction(action: KeyAction): [number, number, number, number] {
  switch (action.type) {
    case 'default':
      return [0, 0, 0, 0];
    case 'disable':
      return [0x05, 0x03, 0x00, 0x00];
    case 'key': {
      const code = action.hidCode & 0xff;
      const mods = action.modifiers & 0xff;
      if (mods === 0 && code >= 0xe0 && code <= 0xe7) {
        return [0x02, 1 << (code - 0xe0), 0x00, 0x00];
      }
      return [0x02, mods, code, 0x00];
    }
    case 'multikey':
      return [0x07, action.code1 & 0xff, action.code2 & 0xff, action.code3 & 0xff];
    case 'mouse':
      return MOUSE_BY_ID.get(action.mouseId) ?? [0, 0, 0, 0];
    case 'media':
      return [0x03, action.usage16 & 0xff, (action.usage16 >> 8) & 0xff, 0x00];
    case 'winShortcut':
      return WIN_SHORTCUT_BY_ID.get(action.shortcutId) ?? [0, 0, 0, 0];
    case 'macro':
      return [
        0x06,
        action.macroIndex & 0xff,
        action.mode & 0xff,
        Math.max(1, Math.min(255, action.loopCount)) & 0xff,
      ];
  }
}

export function buildKeymapBuffer(actions: Map<number, KeyAction>): Uint8Array {
  const buf = new Uint8Array(KEYMAP_BUF_SIZE);
  for (const [keyIndex, action] of actions.entries()) {
    if (keyIndex < 0 || keyIndex >= 143) continue;
    const [b0, b1, b2, b3] = encodeKeyAction(action);
    const off = keyIndex * 4;
    buf[off] = b0;
    buf[off + 1] = b1;
    buf[off + 2] = b2;
    buf[off + 3] = b3;
  }
  buf[KEYMAP_BUF_SIZE - 2] = 0xaa;
  buf[KEYMAP_BUF_SIZE - 1] = 0x55;
  return buf;
}

export function build24GKeymapPackets(fnLayer: boolean, buf: Uint8Array): Uint8Array[] {
  const cmd = fnLayer ? 0x12 : 0x10;
  const packets: Uint8Array[] = [];
  for (let i = 0; i < 21; i++) {
    const len = i === 20 ? 0x10 : 0x1c;
    const payload = new Uint8Array(3 + len);
    payload[0] = cmd;
    payload[1] = len;
    payload[2] = i;
    payload.set(buf.subarray(i * 28, i * 28 + len), 3);
    packets.push(build24GPacket(payload));
  }
  return packets;
}

export function build24GSingleKeyPacket(
  fnLayer: boolean,
  keyIndex: number,
  origCode: number,
  action: KeyAction
): Uint8Array {
  const [a0, a1, a2, a3] = encodeKeyAction(action);
  return build24GPacket([
    fnLayer ? 0x0d : 0x03,
    0x04,
    keyIndex & 0xff,
    0x02,
    a0,
    a1,
    a2,
    a3,
    origCode & 0xff,
    0x00,
  ]);
}

export function buildLightingPayload64(cfg: LightingConfig): Uint8Array {
  const buf = new Uint8Array(64);
  const mode = cfg.mode & 0xff;
  buf[0] = mode;
  if (mode !== 0) {
    const [r, g, b] = hexToRgb(cfg.color);
    buf[1] = r;
    buf[2] = g;
    buf[3] = b;
    buf[8] = cfg.colorful ? 1 : 0;
    buf[9] = Math.max(0, Math.min(5, Math.round(cfg.brightness)));
    buf[10] = Math.max(0, Math.min(5, Math.round(cfg.speed)));
    buf[11] = cfg.direction ? 1 : 0;
  }
  buf[14] = 0xaa;
  buf[15] = 0x55;
  return buf;
}

export function build24GLightingPacket(cfg: LightingConfig): Uint8Array {
  const mode = cfg.mode & 0xff;
  const payload = new Uint8Array(19);
  payload[0] = 0x05;
  payload[1] = 0x10;
  payload[2] = 0x00;
  payload[3] = mode;
  if (mode !== 0) {
    const [r, g, b] = hexToRgb(cfg.color);
    payload[4] = r;
    payload[5] = g;
    payload[6] = b;
    payload[11] = cfg.colorful ? 1 : 0;
    payload[12] = Math.max(0, Math.min(5, Math.round(cfg.brightness)));
    payload[13] = Math.max(0, Math.min(5, Math.round(cfg.speed)));
    payload[14] = cfg.direction ? 1 : 0;
  }
  payload[17] = 0xaa;
  payload[18] = 0x55;
  return build24GPacket(payload);
}

export function buildUserRgbMode64(brightness: number): Uint8Array {
  const buf = new Uint8Array(64);
  buf[0] = 0x80;
  buf[9] = Math.max(0, Math.min(5, Math.round(brightness)));
  buf[14] = 0xaa;
  buf[15] = 0x55;
  return buf;
}

export function build24GUserRgbModePacket(brightness: number): Uint8Array {
  const bri = Math.max(0, Math.min(5, Math.round(brightness)));
  return build24GPacket([
    0x05, 0x10, 0x00, 0x80,
    0, 0, 0, 0, 0, 0, 0, 0,
    bri, 0, 0, 0, 0,
    0xaa, 0x55,
  ]);
}

export function buildUserRgbBuffer(lightColors: Map<number, [number, number, number]>): Uint8Array {
  const buf = new Uint8Array(USER_RGB_BUF_SIZE);
  for (const [lightIndex, rgb] of lightColors.entries()) {
    if (lightIndex <= 0 || lightIndex >= 143) continue;
    const off = lightIndex * 4;
    buf[off] = lightIndex & 0xff;
    buf[off + 1] = rgb[0] & 0xff;
    buf[off + 2] = rgb[1] & 0xff;
    buf[off + 3] = rgb[2] & 0xff;
  }
  buf[USER_RGB_BUF_SIZE - 2] = 0xaa;
  buf[USER_RGB_BUF_SIZE - 1] = 0x55;
  return buf;
}

export function build24GUserRgbPackets(buf: Uint8Array): Uint8Array[] {
  const packets: Uint8Array[] = [];
  for (let i = 0; i < 21; i++) {
    const len = i === 20 ? 0x10 : 0x1c;
    const payload = new Uint8Array(3 + len);
    payload[0] = 0x14;
    payload[1] = len;
    payload[2] = i;
    payload.set(buf.subarray(i * 28, i * 28 + len), 3);
    packets.push(build24GPacket(payload));
  }
  return packets;
}

/** Serialize macros into the 3584B onboard layout (from DeviceDriver.exe 0x42db40 & 0x42e0c0). */
export function encodeMacroBuffer(macros: MacroDef[]): {
  buffer: Uint8Array;
  usedBytes: number;
  overflow: boolean;
} {
  const buffer = new Uint8Array(MACRO_MAX_BYTES);
  let offset = MACRO_TABLE_SIZE;
  let overflow = false;

  const maxCount = Math.min(macros.length, 100);
  for (let m = 0; m < maxCount; m++) {
    const steps = macros[m].steps;
    const tableOff = m * 4;
    if (steps.length === 0) {
      buffer[tableOff] = 0xff;
      buffer[tableOff + 1] = 0xff;
      buffer[tableOff + 2] = 0xff;
      buffer[tableOff + 3] = 0xff;
      continue;
    }

    const needed = 8 + steps.length * 4;
    if (offset + needed + 2 > MACRO_MAX_BYTES) {
      overflow = true;
      break;
    }

    buffer[tableOff] = offset & 0xff;
    buffer[tableOff + 1] = (offset >> 8) & 0xff;

    buffer[offset] = steps.length & 0xff;
    buffer[offset + 1] = (steps.length >> 8) & 0xff;

    let pos = offset + 8;
    for (const step of steps) {
      if (step.kind === 'keyDown') {
        buffer[pos + 2] = step.hidCode & 0xff;
        buffer[pos + 3] = 0xb0;
      } else if (step.kind === 'keyUp') {
        buffer[pos + 2] = step.hidCode & 0xff;
        buffer[pos + 3] = 0x30;
      } else if (step.kind === 'mouseDown') {
        buffer[pos + 2] = step.button & 0xff;
        buffer[pos + 3] = 0x90;
      } else if (step.kind === 'mouseUp') {
        buffer[pos + 2] = step.button & 0xff;
        buffer[pos + 3] = 0x10;
      } else {
        const d = Math.max(10, Math.min(65535, Math.round(step.ms)));
        buffer[pos] = d & 0xff;
        buffer[pos + 1] = (d >> 8) & 0xff;
        buffer[pos + 3] = 0x50;
      }
      pos += 4;
    }

    offset += needed;
  }

  return { buffer, usedBytes: offset, overflow };
}

export function buildUsbMacroPayload(macros: MacroDef[]): {
  blocks: number;
  data: Uint8Array;
  usedBytes: number;
  overflow: boolean;
} {
  const { buffer, usedBytes, overflow } = encodeMacroBuffer(macros);
  const blocks =
    usedBytes % 64 === 0 ? usedBytes / 64 + 1 : Math.floor(usedBytes / 64) + 2;
  const total = Math.min(MACRO_MAX_BYTES, blocks * 64);
  const data = new Uint8Array(total);
  data.set(buffer.subarray(0, Math.min(usedBytes, total)));
  if (total >= 2) {
    data[total - 2] = 0xaa;
    data[total - 1] = 0x55;
  }
  return { blocks: total / 64, data, usedBytes, overflow };
}

export function build24GMacroPackets(macros: MacroDef[]): {
  packets: Uint8Array[];
  usedBytes: number;
  overflow: boolean;
} {
  const { buffer, usedBytes, overflow } = encodeMacroBuffer(macros);
  const q = Math.floor(usedBytes / 28);
  const rem = usedBytes % 28;
  const count = q + (rem > 0 ? 1 : 0) + 1;
  const total = Math.min(MACRO_MAX_BYTES, count * 28);
  const padded = new Uint8Array(total);
  padded.set(buffer.subarray(0, Math.min(usedBytes, total)));
  if (total >= 2) {
    padded[total - 2] = 0xaa;
    padded[total - 1] = 0x55;
  }

  const actualCount = Math.floor(total / 28);
  const packets: Uint8Array[] = [];
  for (let i = 0; i < actualCount; i++) {
    const isLast = i === actualCount - 1;
    const len = isLast ? (rem === 0 ? 0x1c : rem) : 0x1c;
    const payload = new Uint8Array(3 + 28);
    payload[0] = 0x09;
    payload[1] = len;
    payload[2] = i;
    payload.set(padded.subarray(i * 28, i * 28 + 28), 3);
    packets.push(build24GPacket(payload));
  }
  return { packets, usedBytes, overflow };
}

export function buildTimeSyncPayload64(date = new Date(), slot = 1): Uint8Array {
  const buf = new Uint8Array(64);
  buf[0] = 0x00;
  buf[1] = slot & 0xff;
  buf[2] = 0x5a;
  buf[3] = date.getFullYear() % 2000;
  buf[4] = date.getMonth() + 1;
  buf[5] = date.getDate();
  buf[6] = date.getHours();
  buf[7] = date.getMinutes();
  buf[8] = date.getSeconds();
  buf[9] = 0x00;
  buf[10] = date.getDay();
  buf[62] = 0xaa;
  buf[63] = 0x55;
  return buf;
}

export function build24GTimeSyncPacket(date = new Date(), slot = 1): Uint8Array {
  return build24GPacket([
    0x0c,
    0x10,
    0x00,
    0x00,
    slot & 0xff,
    0x5a,
    date.getFullYear() % 2000,
    date.getMonth() + 1,
    date.getDate(),
    date.getHours(),
    date.getMinutes(),
    date.getSeconds(),
    0x00,
    date.getDay(),
    0,
    0,
    0,
    0xaa,
    0x55,
  ]);
}

/** System settings payload — note exact byte order from 0x4137d8..0x413920: Alt+Tab, Alt+F4, Win! */
export function buildSystemSettingsPayload64(cfg: SystemConfig): Uint8Array {
  const buf = new Uint8Array(64);
  buf[0] = 0x00;
  buf[1] = 0x01;
  buf[2] = cfg.disableAltTab ? 1 : 0;
  buf[3] = cfg.disableAltF4 ? 1 : 0;
  buf[4] = cfg.disableWin ? 1 : 0;
  buf[5] = cfg.fnSwitch ? 1 : 0;
  buf[6] = cfg.sleepTime & 0xff;
  buf[7] = 0x00;
  buf[8] = cfg.keyRespondTime & 0xff;
  buf[62] = 0xaa;
  buf[63] = 0x55;
  return buf;
}

export function build24GSystemSettingsPacket(cfg: SystemConfig): Uint8Array {
  return build24GPacket([
    0x07,
    0x10,
    0x00,
    0x00,
    0x01,
    cfg.disableAltTab ? 1 : 0,
    cfg.disableAltF4 ? 1 : 0,
    cfg.disableWin ? 1 : 0,
    cfg.fnSwitch ? 1 : 0,
    cfg.sleepTime & 0xff,
    0x00,
    cfg.keyRespondTime & 0xff,
    0,
    0,
    0,
    0,
    0,
    0xaa,
    0x55,
  ]);
}

/** Convert RGBA pixels to little-endian RGB565 (top-down row-major, matching mui.dll!GetImageRGB565Data). */
export function rgbaToRgb565LE(rgba: Uint8ClampedArray): Uint8Array {
  const pixelCount = Math.floor(rgba.length / 4);
  const out = new Uint8Array(pixelCount * 2);
  for (let i = 0; i < pixelCount; i++) {
    const r = rgba[i * 4];
    const g = rgba[i * 4 + 1];
    const b = rgba[i * 4 + 2];
    const v = ((r & 0xf8) << 8) | ((g & 0xfc) << 3) | (b >> 3);
    out[i * 2] = v & 0xff;
    out[i * 2 + 1] = (v >> 8) & 0xff;
  }
  return out;
}

/** Build the padded LCD binary blob (256B header + N * 64800B RGB565 frames). */
export function buildLcdBlob(
  frames: Array<{ rgba: Uint8ClampedArray; delayMs: number }>,
  align: 4096 | 28 = 4096
): { blob: Uint8Array; frameCount: number; rawLength: number; chunks: number } {
  const frameCount = Math.min(XS75T_LCD.maxFrames, frames.length);
  const rawLength = LCD_HEADER_SIZE + frameCount * LCD_FRAME_BYTES;
  const chunks = Math.ceil(rawLength / align);
  const blob = new Uint8Array(chunks * align);
  blob.fill(0xff);

  blob[0] = frameCount & 0xff;
  for (let f = 0; f < frameCount; f++) {
    const delayByte = Math.max(1, (Math.floor(frames[f].delayMs) >> 1) & 0xff);
    blob[1 + f] = delayByte;
    const rgb565 = rgbaToRgb565LE(frames[f].rgba);
    const dstOff = LCD_HEADER_SIZE + f * LCD_FRAME_BYTES;
    blob.set(rgb565.subarray(0, LCD_FRAME_BYTES), dstOff);
  }

  return { blob, frameCount, rawLength, chunks };
}

export function build24GLcdStartPacket(packets: number, slot = 1): Uint8Array {
  return build24GPacket([
    0x7f,
    0x03,
    0x00,
    slot & 0xff,
    packets & 0xff,
    (packets >> 8) & 0xff,
    (packets >> 16) & 0xff,
  ]);
}

export function build24GLcdDataPacket(index: number, chunk28: Uint8Array): Uint8Array {
  const payload = new Uint8Array(31);
  payload[0] = 0x80 | ((index >> 16) & 0xff);
  payload[1] = index & 0xff;
  payload[2] = (index >> 8) & 0xff;
  payload.set(chunk28.subarray(0, 28), 3);
  return build24GPacket(payload);
}

/** 2.4G Music Visualizer packet (verified from DeviceDriver.exe 0x433070).
 *  Payload: [0x0B, 0x1C, 0x00, foreMode, backMode, backBrightness(0..100), ...21 col heights(0..6)]
 */
export function build24GMusicPacket(
  foreMode: number,
  backMode: number,
  backBrightness: number,
  columns21: ArrayLike<number>
): Uint8Array {
  const payload = new Uint8Array(27);
  payload[0] = 0x0b;
  payload[1] = 0x1c;
  payload[2] = 0x00;
  payload[3] = foreMode & 0xff;
  payload[4] = backMode & 0xff;
  payload[5] = Math.max(0, Math.min(100, Math.round(backBrightness)));
  for (let i = 0; i < 21; i++) {
    const val = i < columns21.length ? columns21[i] : 0;
    payload[6 + i] = Math.max(0, Math.min(6, Math.round(val)));
  }
  return build24GPacket(payload);
}

/** USB 512B realtime / music RGB buffer (verified from DeviceDriver.exe 0x432f90 & 0x428261).
 *  Packs up to 128 sequential 4-byte [lightIndex, R, G, B] records.
 */
export function buildUsbRealtimeRgbBuffer(
  entries: Array<[number, number, number, number]>
): Uint8Array {
  const buf = new Uint8Array(512);
  const count = Math.min(entries.length, 128);
  for (let i = 0; i < count; i++) {
    const [lightIndex, r, g, b] = entries[i];
    const off = i * 4;
    buf[off] = lightIndex & 0xff;
    buf[off + 1] = Math.max(0, Math.min(255, Math.round(r)));
    buf[off + 2] = Math.max(0, Math.min(255, Math.round(g)));
    buf[off + 3] = Math.max(0, Math.min(255, Math.round(b)));
  }
  return buf;
}

