import { describe, expect, it } from 'vitest';
import {
  LCD_FRAME_BYTES,
  LCD_HEADER_SIZE,
  MACRO_TABLE_SIZE,
  build24GKeymapPackets,
  build24GLcdDataPacket,
  build24GLcdStartPacket,
  build24GLightingPacket,
  build24GMacroPackets,
  build24GMusicPacket,
  build24GPacket,
  build24GSingleKeyPacket,
  build24GSystemSettingsPacket,
  build24GTimeSyncPacket,
  build24GUserRgbPackets,
  buildKeymapBuffer,
  buildLcdBlob,
  buildLightingPayload64,
  buildSystemSettingsPayload64,
  buildTimeSyncPayload64,
  buildUsbMacroPayload,
  buildUsbRealtimeRgbBuffer,
  buildUserRgbBuffer,
  encodeKeyAction,
  encodeMacroBuffer,
  isUsbAckOk,
  rgbaToRgb565LE,
} from '../protocol';
import type { KeyAction } from '../types';

describe('XS75T 2.4G framing & checksum', () => {
  it('computes live-verified Ping packet checksum', () => {
    const tx = build24GPacket([0x02]);
    expect(tx.length).toBe(32);
    expect(tx[0]).toBe(0x02);
    expect(tx[31]).toBe(0x02);
  });

  it('computes live-verified Battery packet checksum', () => {
    const tx = build24GPacket([0x20, 0x01]);
    expect(tx.length).toBe(32);
    expect(tx[0]).toBe(0x20);
    expect(tx[1]).toBe(0x01);
    expect(tx[31]).toBe(0x21);
  });

  it('wraps checksum modulo 256', () => {
    const tx = build24GPacket([0xff, 0x05]);
    expect(tx[31]).toBe(0x04);
  });
});

describe('Key action encoding', () => {
  it('encodes default and disable', () => {
    expect(encodeKeyAction({ type: 'default' })).toEqual([0, 0, 0, 0]);
    expect(encodeKeyAction({ type: 'disable' })).toEqual([0x05, 0x03, 0x00, 0x00]);
  });

  it('encodes single modifier keys 0xE0..0xE7 as bitmasks', () => {
    expect(encodeKeyAction({ type: 'key', hidCode: 0xe0, modifiers: 0 })).toEqual([0x02, 0x01, 0x00, 0x00]);
    expect(encodeKeyAction({ type: 'key', hidCode: 0xe1, modifiers: 0 })).toEqual([0x02, 0x02, 0x00, 0x00]);
    expect(encodeKeyAction({ type: 'key', hidCode: 0xe3, modifiers: 0 })).toEqual([0x02, 0x08, 0x00, 0x00]);
    expect(encodeKeyAction({ type: 'key', hidCode: 0xe7, modifiers: 0 })).toEqual([0x02, 0x80, 0x00, 0x00]);
  });

  it('encodes key + modifiers, multikey, mouse, media, winShortcut, macro', () => {
    expect(encodeKeyAction({ type: 'key', hidCode: 0x06, modifiers: 0x01 })).toEqual([0x02, 0x01, 0x06, 0x00]);
    expect(encodeKeyAction({ type: 'multikey', code1: 1, code2: 2, code3: 3 })).toEqual([0x07, 1, 2, 3]);
    expect(encodeKeyAction({ type: 'mouse', mouseId: 'left' })).toEqual([0x01, 0x01, 0x01, 0x00]);
    expect(encodeKeyAction({ type: 'mouse', mouseId: 'wheelDown' })).toEqual([0x01, 0x03, 0xff, 0x00]);
    expect(encodeKeyAction({ type: 'media', usage16: 0x0192, label: 'Calc' })).toEqual([0x03, 0x92, 0x01, 0x00]);
    expect(encodeKeyAction({ type: 'winShortcut', shortcutId: 'desktop' })).toEqual([0x02, 0x08, 0x07, 0x00]);
    expect(encodeKeyAction({ type: 'macro', macroIndex: 2, mode: 1, loopCount: 5 })).toEqual([0x06, 2, 1, 5]);
  });
});

describe('Keymap buffer & 2.4G chunking', () => {
  it('writes action at keyIndex * 4 and adds 0xAA 0x55 trailer', () => {
    const actions = new Map<number, KeyAction>([
      [1, { type: 'disable' }],
      [56, { type: 'key', hidCode: 0x05, modifiers: 0 }],
    ]);
    const buf = buildKeymapBuffer(actions);
    expect(buf.length).toBe(576);
    expect(Array.from(buf.subarray(4, 8))).toEqual([0x05, 0x03, 0x00, 0x00]);
    expect(Array.from(buf.subarray(56 * 4, 56 * 4 + 4))).toEqual([0x02, 0x00, 0x05, 0x00]);
    expect(buf[574]).toBe(0xaa);
    expect(buf[575]).toBe(0x55);

    const basePkts = build24GKeymapPackets(false, buf);
    expect(basePkts.length).toBe(21);
    expect(basePkts[0][0]).toBe(0x10);
    expect(basePkts[0][1]).toBe(0x1c);
    expect(basePkts[20][1]).toBe(0x10);
    expect(basePkts[20][2]).toBe(20);
    expect(basePkts[20][17]).toBe(0xaa);
    expect(basePkts[20][18]).toBe(0x55);

    const fnPkts = build24GKeymapPackets(true, buf);
    expect(fnPkts[0][0]).toBe(0x12);
  });

  it('encodes 2.4G single key fast path', () => {
    const tx = build24GSingleKeyPacket(true, 10, 0x42, { type: 'disable' });
    expect(Array.from(tx.subarray(0, 10))).toEqual([0x0d, 0x04, 10, 0x02, 0x05, 0x03, 0x00, 0x00, 0x42, 0x00]);
  });
});

describe('Macro binary serialization', () => {
  it('encodes pointer table, data region, opcodes, and delay floor >= 10ms', () => {
    const macros = [
      { id: 'empty', name: 'Empty', steps: [] },
      {
        id: 'm1',
        name: 'Combo',
        steps: [
          { kind: 'keyDown' as const, hidCode: 0x04, label: 'A' },
          { kind: 'delay' as const, ms: 3 }, // clamped to 10
          { kind: 'keyUp' as const, hidCode: 0x04, label: 'A' },
          { kind: 'mouseDown' as const, button: 1 as const },
          { kind: 'mouseUp' as const, button: 1 as const },
        ],
      },
    ];
    const { buffer, usedBytes, overflow } = encodeMacroBuffer(macros);
    expect(overflow).toBe(false);
    // Empty macro slot 0 = FF FF FF FF
    expect(Array.from(buffer.subarray(0, 4))).toEqual([0xff, 0xff, 0xff, 0xff]);
    // Macro 1 points to 0x0190 (LE)
    expect(buffer[4]).toBe(0x90);
    expect(buffer[5]).toBe(0x01);
    // Entry count = 5
    expect(buffer[MACRO_TABLE_SIZE]).toBe(5);
    expect(buffer[MACRO_TABLE_SIZE + 1]).toBe(0);
    // Opcodes
    const p = MACRO_TABLE_SIZE + 8;
    expect(Array.from(buffer.subarray(p, p + 4))).toEqual([0, 0, 0x04, 0xb0]);
    expect(Array.from(buffer.subarray(p + 4, p + 8))).toEqual([10, 0, 0, 0x50]);
    expect(Array.from(buffer.subarray(p + 8, p + 12))).toEqual([0, 0, 0x04, 0x30]);
    expect(Array.from(buffer.subarray(p + 12, p + 16))).toEqual([0, 0, 1, 0x90]);
    expect(Array.from(buffer.subarray(p + 16, p + 20))).toEqual([0, 0, 1, 0x10]);
    expect(usedBytes).toBe(MACRO_TABLE_SIZE + 8 + 5 * 4);

    const usb = buildUsbMacroPayload(macros);
    expect(usb.blocks).toBe(Math.floor(usedBytes / 64) + 2);
    expect(usb.data[usb.data.length - 2]).toBe(0xaa);
    expect(usb.data[usb.data.length - 1]).toBe(0x55);

    const w24 = build24GMacroPackets(macros);
    expect(w24.packets[0][0]).toBe(0x09);
    expect(w24.packets.length).toBeGreaterThan(15);
  });
});

describe('Lighting & User Per-Key RGB', () => {
  it('encodes lighting mode USB & 2.4G packets', () => {
    const cfg = { mode: 11, color: '#ff8040', brightness: 4, speed: 3, direction: 1, colorful: false };
    const usb = buildLightingPayload64(cfg);
    expect(usb[0]).toBe(11);
    expect(Array.from(usb.subarray(1, 4))).toEqual([0xff, 0x80, 0x40]);
    expect(usb[8]).toBe(0);
    expect(usb[9]).toBe(4);
    expect(usb[10]).toBe(3);
    expect(usb[11]).toBe(1);
    expect(usb[14]).toBe(0xaa);
    expect(usb[15]).toBe(0x55);

    const w24 = build24GLightingPacket(cfg);
    expect(w24[0]).toBe(0x05);
    expect(w24[1]).toBe(0x10);
    expect(w24[3]).toBe(11);
    expect(Array.from(w24.subarray(4, 7))).toEqual([0xff, 0x80, 0x40]);
    expect(w24[12]).toBe(4);
    expect(w24[13]).toBe(3);
    expect(w24[14]).toBe(1);
    expect(w24[17]).toBe(0xaa);
    expect(w24[18]).toBe(0x55);
  });

  it('zeros parameters when lighting mode is 0 (Off)', () => {
    const usb = buildLightingPayload64({
      mode: 0,
      color: '#ff0000',
      brightness: 5,
      speed: 5,
      direction: 1,
      colorful: true,
    });
    expect(usb[0]).toBe(0);
    expect(usb[1]).toBe(0);
    expect(usb[9]).toBe(0);
    expect(usb[14]).toBe(0xaa);
  });

  it('encodes per-key RGB 576B table and 21 2.4G packets', () => {
    const colors = new Map<number, [number, number, number]>([[1, [255, 0, 128]]]);
    const buf = buildUserRgbBuffer(colors);
    expect(Array.from(buf.subarray(4, 8))).toEqual([1, 255, 0, 128]);
    expect(buf[574]).toBe(0xaa);
    expect(buf[575]).toBe(0x55);
    const pkts = build24GUserRgbPackets(buf);
    expect(pkts.length).toBe(21);
    expect(pkts[0][0]).toBe(0x14);
    expect(pkts[20][1]).toBe(0x10);
  });
});

describe('TFT LCD RGB565 & Time Sync', () => {
  it('converts RGBA to little-endian RGB565 accurately', () => {
    const rgba = new Uint8ClampedArray([
      255, 0, 0, 255, // #FF0000 -> 0xF800 -> [0x00, 0xF8]
      0, 255, 0, 255, // #00FF00 -> 0x07E0 -> [0xE0, 0x07]
      0, 0, 255, 255, // #0000FF -> 0x001F -> [0x1F, 0x00]
      255, 255, 255, 255, // #FFFFFF -> 0xFFFF -> [0xFF, 0xFF]
    ]);
    expect(Array.from(rgbaToRgb565LE(rgba))).toEqual([
      0x00, 0xf8,
      0xe0, 0x07,
      0x1f, 0x00,
      0xff, 0xff,
    ]);
  });

  it('builds 256B LCD header and aligns frame blob', () => {
    const rgba = new Uint8ClampedArray(240 * 135 * 4);
    rgba[0] = 255; // pixel 0 = red
    const res = buildLcdBlob([{ rgba, delayMs: 120 }], 4096);
    expect(res.frameCount).toBe(1);
    expect(res.rawLength).toBe(LCD_HEADER_SIZE + LCD_FRAME_BYTES);
    expect(res.blob[0]).toBe(1);
    expect(res.blob[1]).toBe(60); // 120 >> 1
    expect(res.blob[2]).toBe(0xff); // unused header filled with 0xFF
    expect(res.blob[LCD_HEADER_SIZE]).toBe(0x00);
    expect(res.blob[LCD_HEADER_SIZE + 1]).toBe(0xf8);
    expect(res.blob.length % 4096).toBe(0);

    const start = build24GLcdStartPacket(0x010203, 1);
    expect(Array.from(start.subarray(0, 7))).toEqual([0x7f, 0x03, 0x00, 1, 0x03, 0x02, 0x01]);
    const chunk = build24GLcdDataPacket(0x010002, new Uint8Array(28).fill(0x55));
    expect(chunk[0]).toBe(0x81);
    expect(chunk[1]).toBe(0x02);
    expect(chunk[2]).toBe(0x00);
  });

  it('encodes time sync packets for USB and 2.4G', () => {
    const dt = new Date(2026, 11, 27, 21, 10, 30); // Sunday (dow=0)
    const usb = buildTimeSyncPayload64(dt, 1);
    expect(Array.from(usb.subarray(0, 11))).toEqual([0, 1, 0x5a, 26, 12, 27, 21, 10, 30, 0, 0]);
    expect(usb[62]).toBe(0xaa);
    expect(usb[63]).toBe(0x55);

    const w24 = build24GTimeSyncPacket(dt, 1);
    expect(Array.from(w24.subarray(0, 14))).toEqual([0x0c, 0x10, 0, 0, 1, 0x5a, 26, 12, 27, 21, 10, 30, 0, 0]);
    expect(w24[17]).toBe(0xaa);
    expect(w24[18]).toBe(0x55);
  });
});

describe('System settings & USB ACK helper', () => {
  it('preserves exact byte order: disableAltTab, disableAltF4, disableWin', () => {
    const cfg = {
      disableAltTab: true,
      disableAltF4: false,
      disableWin: true,
      fnSwitch: 1 as const,
      sleepTime: 3 as const,
      keyRespondTime: 2 as const,
    };
    const usb = buildSystemSettingsPayload64(cfg);
    expect(Array.from(usb.subarray(0, 9))).toEqual([0, 1, 1, 0, 1, 1, 3, 0, 2]);
    expect(usb[62]).toBe(0xaa);
    expect(usb[63]).toBe(0x55);

    const w24 = build24GSystemSettingsPacket(cfg);
    expect(Array.from(w24.subarray(0, 12))).toEqual([0x07, 0x10, 0, 0, 1, 1, 0, 1, 1, 3, 0, 2]);
    expect(w24[17]).toBe(0xaa);
    expect(w24[18]).toBe(0x55);
  });

  it('checks USB ACK for both 64B and 65B DataViews', () => {
    const dv64 = new DataView(new ArrayBuffer(64));
    dv64.setUint8(3, 1);
    expect(isUsbAckOk(dv64)).toBe(true);

    const dv65 = new DataView(new ArrayBuffer(65));
    dv65.setUint8(4, 1);
    expect(isUsbAckOk(dv65)).toBe(true);
  });
});

describe('Music Visualizer & Realtime RGB streaming', () => {
  it('encodes 2.4G music packet 0x0B 0x1C with clamped 21 columns and checksum', () => {
    const cols = Array.from({ length: 21 }, (_, i) => (i === 0 ? -2 : i === 20 ? 9 : i % 7));
    const tx = build24GMusicPacket(3, 5, 100, cols);
    expect(tx.length).toBe(32);
    expect(tx[0]).toBe(0x0b);
    expect(tx[1]).toBe(0x1c);
    expect(tx[2]).toBe(0x00);
    expect(tx[3]).toBe(3); // foreMode = 色谱
    expect(tx[4]).toBe(5); // backMode = 蓝色
    expect(tx[5]).toBe(100); // backBrightness
    expect(tx[6]).toBe(0); // clamped -2 -> 0
    expect(tx[26]).toBe(6); // clamped 9 -> 6
    let sum = 0;
    for (let i = 0; i < 31; i++) sum += tx[i];
    expect(tx[31]).toBe(sum & 0xff);
  });

  it('packs sequential [lightIndex, R, G, B] records into 512B USB stream buffer', () => {
    const buf = buildUsbRealtimeRgbBuffer([
      [1, 255, 128, 0],
      [56, 0, 200, 255],
    ]);
    expect(buf.length).toBe(512);
    expect(Array.from(buf.subarray(0, 8))).toEqual([1, 255, 128, 0, 56, 0, 200, 255]);
  });
});
