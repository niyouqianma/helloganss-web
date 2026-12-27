import {
  build24GKeymapPackets,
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
  buildUsbRealtimeRgbBuffer,
  buildUserRgbBuffer,
  toHex,
} from './protocol';
import type { LogFn } from './transport';
import type {
  DeviceStatus,
  KeyAction,
  LightingConfig,
  MacroDef,
  SystemConfig,
  Xs75tTransport,
} from './types';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export class MockXs75tTransport implements Xs75tTransport {
  readonly status: DeviceStatus = {
    mode: 'demo',
    productName: 'XS75T 模拟演示设备',
    hasControl: true,
    hasLcd: true,
    battery: 82,
  };
  private log: LogFn;
  private streamSeq = 0;

  constructor(log: LogFn) {
    this.log = log;
    this.log({ dir: 'INFO', channel: 'DEMO', note: '已进入模拟演示模式，所有操作仅记录生成的真实 HID 报文' });
  }

  async ping(): Promise<boolean> {
    this.log({ dir: 'TX', channel: 'DEMO', note: 'Ping 握手', hex: toHex(build24GPacket([0x02]), 12) });
    this.log({ dir: 'RX', channel: 'DEMO', note: 'Ping ACK', hex: '02 00 00 40 30 00 00 AC 05 4F 02' });
    return true;
  }

  async getBattery(): Promise<number | null> {
    this.log({ dir: 'TX', channel: 'DEMO', note: '查询电量', hex: toHex(build24GPacket([0x20, 0x01]), 12) });
    this.log({ dir: 'RX', channel: 'DEMO', note: '电量 82%', hex: '20 01 00 52 00 00 00 00' });
    return this.status.battery;
  }

  async writeKeymap(fnLayer: boolean, actions: Map<number, KeyAction>): Promise<void> {
    const buf = buildKeymapBuffer(actions);
    const pkts = build24GKeymapPackets(fnLayer, buf);
    this.log({
      dir: 'TX',
      channel: 'DEMO',
      note: `写入改键(${fnLayer ? 'Fn 层' : '标准层'}) ${pkts.length} 包 (${actions.size} 个自定义键)`,
      hex: toHex(pkts[0], 16),
    });
    await sleep(120);
  }

  async writeSingleKey(fnLayer: boolean, keyIndex: number, origCode: number, action: KeyAction): Promise<void> {
    const tx = build24GSingleKeyPacket(fnLayer, keyIndex, origCode, action);
    this.log({ dir: 'TX', channel: 'DEMO', note: `单键写入 #${keyIndex}`, hex: toHex(tx, 16) });
    await sleep(60);
  }

  async writeLighting(cfg: LightingConfig): Promise<void> {
    const tx = build24GLightingPacket(cfg);
    this.log({ dir: 'TX', channel: 'DEMO', note: `写入灯效 mode=${cfg.mode} bri=${cfg.brightness} spd=${cfg.speed}`, hex: toHex(tx, 20) });
    await sleep(60);
  }

  async writeUserRgb(brightness: number, lightColors: Map<number, [number, number, number]>): Promise<void> {
    const buf = buildUserRgbBuffer(lightColors);
    const pkts = build24GUserRgbPackets(buf);
    this.log({
      dir: 'TX',
      channel: 'DEMO',
      note: `写入自定义灯光 bri=${brightness} (${lightColors.size} 颗灯珠, ${pkts.length} 包)`,
      hex: toHex(pkts[0], 16),
    });
    await sleep(100);
  }

  async writeMacros(macros: MacroDef[]): Promise<void> {
    const { packets, usedBytes, overflow } = build24GMacroPackets(macros);
    if (overflow) throw new Error('宏总大小超出键盘板载空间上限 (3584B)');
    this.log({
      dir: 'TX',
      channel: 'DEMO',
      note: `写入宏 (${macros.length} 个宏, ${usedBytes}B, ${packets.length} 包)`,
      hex: toHex(packets[0], 16),
    });
    await sleep(120);
  }

  async writeSystemSettings(cfg: SystemConfig): Promise<void> {
    const tx = build24GSystemSettingsPacket(cfg);
    this.log({
      dir: 'TX',
      channel: 'DEMO',
      note: `写入系统设置 (禁Alt+Tab:${+cfg.disableAltTab} 禁Alt+F4:${+cfg.disableAltF4} 禁Win:${+cfg.disableWin} 休眠:${cfg.sleepTime} 延迟:${cfg.keyRespondTime + 1}档)`,
      hex: toHex(tx, 20),
    });
    await sleep(60);
  }

  async syncTime(date = new Date(), slot = 1): Promise<void> {
    const tx = build24GTimeSyncPacket(date, slot);
    this.log({
      dir: 'TX',
      channel: 'DEMO',
      note: `同步屏幕时间 ${date.toLocaleString('zh-CN')}`,
      hex: toHex(tx, 20),
    });
    await sleep(60);
  }

  async uploadLcd(
    frames: Array<{ rgba: Uint8ClampedArray; delayMs: number }>,
    _slot = 1,
    onProgress?: (current: number, total: number) => void
  ): Promise<void> {
    const { chunks, frameCount, rawLength } = buildLcdBlob(frames, 4096);
    this.log({
      dir: 'TX',
      channel: 'DEMO',
      note: `模拟上传 LCD: ${frameCount} 帧, ${(rawLength / 1024).toFixed(1)} KB (${chunks}×4KB 块)`,
    });
    const steps = Math.min(chunks, 12);
    for (let i = 1; i <= steps; i++) {
      await sleep(70);
      onProgress?.(Math.round((i / steps) * chunks), chunks);
    }
    this.log({ dir: 'RX', channel: 'DEMO', note: 'LCD 上传模拟完成' });
  }

  async sendMusic24G(
    foreMode: number,
    backMode: number,
    backBrightness: number,
    columns21: Uint8Array | number[]
  ): Promise<void> {
    const seq = ++this.streamSeq;
    if (seq === 1 || seq % 50 === 0) {
      const tx = build24GMusicPacket(foreMode, backMode, backBrightness, columns21);
      this.log({
        dir: 'TX',
        channel: 'DEMO',
        note: `音乐律动帧 #${seq} (fore=${foreMode}, back=${backMode}, bri=${backBrightness})`,
        hex: toHex(tx, 16),
      });
    }
  }

  async sendRealtimeRgbFrame(entries: Array<[number, number, number, number]>): Promise<void> {
    const seq = ++this.streamSeq;
    if (seq === 1 || seq % 50 === 0) {
      const buf = buildUsbRealtimeRgbBuffer(entries);
      this.log({
        dir: 'TX',
        channel: 'DEMO',
        note: `实时RGB帧 #${seq} (${entries.length} 颗灯珠, 512B)`,
        hex: toHex(buf, 16),
      });
    }
  }

  async factoryReset(): Promise<void> {
    this.log({ dir: 'TX', channel: 'DEMO', note: '恢复出厂设置', hex: toHex(build24GPacket([0x0f]), 12) });
    await sleep(100);
  }

  async disconnect(): Promise<void> {
    this.log({ dir: 'INFO', channel: 'DEMO', note: '已退出演示模式' });
  }
}
