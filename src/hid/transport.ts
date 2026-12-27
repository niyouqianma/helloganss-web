import type { KeyboardModelDef } from '../data/devices';
import {
  CMD_DELAY_MS,
  VENDOR_USAGE,
  VENDOR_USAGE_PAGE,
  W24G_CHUNK_DELAY_MS,
  XS75T_PID,
  XS75T_VID,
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
  build24GUserRgbModePacket,
  build24GUserRgbPackets,
  buildKeymapBuffer,
  buildLcdBlob,
  buildLightingPayload64,
  buildSystemSettingsPayload64,
  buildTimeSyncPayload64,
  buildUsb64,
  buildUsbCmdHeader,
  buildUsbMacroPayload,
  buildUsbRealtimeRgbBuffer,
  buildUserRgbBuffer,
  buildUserRgbMode64,
  isUsbAckOk,
  toHex,
} from './protocol';
import type {
  DeviceStatus,
  HidLogEntry,
  KeyAction,
  LightingConfig,
  MacroDef,
  SystemConfig,
  Xs75tTransport,
} from './types';

export type LogFn = (entry: Omit<HidLogEntry, 'id' | 'ts'>) => void;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const toBufferSource = (u: Uint8Array): Uint8Array<ArrayBuffer> => new Uint8Array(u);

function getReportByteLength(reports?: Array<{ items?: Array<{ reportSize?: number; reportCount?: number }> }>): number {
  if (!reports || reports.length === 0) return 0;
  let max = 0;
  for (const rep of reports) {
    let bits = 0;
    for (const item of rep.items ?? []) {
      bits += (item.reportSize ?? 0) * (item.reportCount ?? 0);
    }
    max = Math.max(max, Math.ceil(bits / 8));
  }
  return max;
}

export function classifyDevice(device: HIDDevice): {
  is24g: boolean;
  isUsbControl: boolean;
  isUsbLcd: boolean;
} {
  let is24g = false;
  let isUsbControl = false;
  let isUsbLcd = false;

  for (const col of device.collections ?? []) {
    const outLen = getReportByteLength(col.outputReports);
    const inLen = getReportByteLength(col.inputReports);
    const featLen = getReportByteLength(col.featureReports);

    if (featLen >= 64) {
      isUsbControl = true;
    }
    if (outLen >= 4096) {
      isUsbLcd = true;
    }
    if (
      col.usagePage === VENDOR_USAGE_PAGE &&
      col.usage === VENDOR_USAGE &&
      outLen === 32 &&
      inLen === 32
    ) {
      is24g = true;
    }
  }
  return { is24g, isUsbControl, isUsbLcd };
}

export function isWebHidSupported(): boolean {
  return typeof navigator !== 'undefined' && 'hid' in navigator && !!navigator.hid;
}

function getUniqueFilters(models?: KeyboardModelDef[]): Array<{ vendorId: number; productId: number }> {
  if (!models || models.length === 0) {
    return [{ vendorId: XS75T_VID, productId: XS75T_PID }];
  }
  const seen = new Set<string>();
  const out: Array<{ vendorId: number; productId: number }> = [];
  for (const m of models) {
    const key = `${m.vid}:${m.pid}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ vendorId: m.vid, productId: m.pid });
  }
  return out;
}

export async function findAuthorizedDevices(models?: KeyboardModelDef[]): Promise<HIDDevice[]> {
  if (!isWebHidSupported() || !navigator.hid) return [];
  const all = await navigator.hid.getDevices();
  const filters = getUniqueFilters(models);
  return all.filter((d) =>
    filters.some((f) => d.vendorId === f.vendorId && d.productId === f.productId)
  );
}

export async function requestXs75tDevices(
  models?: KeyboardModelDef[],
  allowAnyDevice = false
): Promise<HIDDevice[]> {
  if (!isWebHidSupported() || !navigator.hid) {
    throw new Error('当前浏览器不支持 WebHID，请使用 Chrome 或 Edge');
  }
  const selected = await navigator.hid.requestDevice({
    filters: allowAnyDevice ? [] : getUniqueFilters(models),
  });
  if (selected.length === 0) return [];
  // Merge with any previously authorized interfaces (important for USB dual-interface mode)
  const existing = await findAuthorizedDevices(models);
  const map = new Map<HIDDevice, true>();
  for (const d of [...existing, ...selected]) map.set(d, true);
  return Array.from(map.keys());
}

export const requestHelloGanssDevices = requestXs75tDevices;

export class WebHidXs75tTransport implements Xs75tTransport {
  private w24gDev: HIDDevice | null = null;
  private usbCtlDev: HIDDevice | null = null;
  private usbLcdDev: HIDDevice | null = null;
  private log: LogFn;
  private _status: DeviceStatus;
  private queue: Promise<unknown> = Promise.resolve();
  private streamSeq = 0;

  constructor(devices: HIDDevice[], log: LogFn) {
    this.log = log;
    for (const dev of devices) {
      const role = classifyDevice(dev);
      if (role.isUsbControl && !this.usbCtlDev) this.usbCtlDev = dev;
      if (role.isUsbLcd && !this.usbLcdDev) this.usbLcdDev = dev;
      if (role.is24g && !this.w24gDev) this.w24gDev = dev;
    }

    const mode = this.usbCtlDev ? 'usb' : this.w24gDev ? 'w24g' : 'disconnected';
    const primary = this.usbCtlDev ?? this.w24gDev ?? this.usbLcdDev;
    const productNames = Array.from(
      new Set(
        devices
          .map((d) => d.productName?.trim())
          .filter((n): n is string => Boolean(n))
      )
    );
    this._status = {
      mode,
      productName: primary?.productName || 'HelloGanss Keyboard',
      vendorId: primary?.vendorId,
      productId: primary?.productId,
      productNames,
      hasControl: !!(this.usbCtlDev || this.w24gDev),
      hasLcd: !!this.usbLcdDev || !!this.w24gDev,
      battery: null,
    };
  }

  get status(): DeviceStatus {
    return { ...this._status };
  }

  async open(): Promise<void> {
    const devs = [this.usbCtlDev, this.usbLcdDev, this.w24gDev].filter(
      (d): d is HIDDevice => d !== null
    );
    if (devs.length === 0) {
      throw new Error('未找到 XS75T 的供应商 HID 接口（请确认键盘为有线或 2.4G 模式，而非蓝牙模式）');
    }
    for (const d of devs) {
      if (!d.opened) {
        await d.open();
      }
    }
    this.log({
      dir: 'INFO',
      channel: this._status.mode === 'usb' ? 'USB-CTL' : '2.4G',
      note: `已打开设备: ${this._status.productName} (${this._status.mode === 'usb' ? `USB 有线 / LCD通道:${this.usbLcdDev ? '就绪' : '未授权'}` : '2.4G 无线'})`,
    });
  }

  private enqueue<T>(fn: () => Promise<T>): Promise<T> {
    const next = this.queue.then(fn, fn);
    this.queue = next.catch(() => {});
    return next;
  }

  private send24GAndWait(tx: Uint8Array, note: string, timeoutMs = 300): Promise<Uint8Array | null> {
    const dev = this.w24gDev;
    if (!dev || !dev.opened) return Promise.reject(new Error('2.4G 设备未打开'));

    return new Promise((resolve) => {
      let done = false;
      const timer = setTimeout(() => {
        if (done) return;
        done = true;
        dev.removeEventListener('inputreport', onReport);
        this.log({ dir: 'ERR', channel: '2.4G', note: `${note} 等待响应超时`, hex: toHex(tx, 16) });
        resolve(null);
      }, timeoutMs);

      const onReport = (ev: HIDInputReportEvent) => {
        if (done) return;
        const rx = new Uint8Array(ev.data.buffer, ev.data.byteOffset, ev.data.byteLength);
        if (rx[0] === tx[0] && rx[1] === tx[1] && rx[2] === tx[2]) {
          done = true;
          clearTimeout(timer);
          dev.removeEventListener('inputreport', onReport);
          this.log({ dir: 'RX', channel: '2.4G', note: `${note} ACK`, hex: toHex(rx, 12) });
          resolve(rx);
        }
      };

      dev.addEventListener('inputreport', onReport);
      this.log({ dir: 'TX', channel: '2.4G', note, hex: toHex(tx, 16) });
      dev.sendReport(0, toBufferSource(tx)).catch((err) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        dev.removeEventListener('inputreport', onReport);
        this.log({ dir: 'ERR', channel: '2.4G', note: `${note} 发送失败: ${String(err)}` });
        resolve(null);
      });
    });
  }

  private async sendUsbFeature(payload64: Uint8Array, waitAck: boolean, note: string): Promise<boolean> {
    const dev = this.usbCtlDev;
    if (!dev || !dev.opened) throw new Error('USB 控制接口未打开');

    await sleep(CMD_DELAY_MS);
    this.log({ dir: 'TX', channel: 'USB-CTL', note, hex: toHex(payload64, 16) });
    await dev.sendFeatureReport(0, toBufferSource(payload64));

    if (!waitAck) return true;
    await sleep(CMD_DELAY_MS);
    const dv = await dev.receiveFeatureReport(0);
    const ok = isUsbAckOk(dv);
    const rx = new Uint8Array(dv.buffer, dv.byteOffset, dv.byteLength);
    this.log({
      dir: ok ? 'RX' : 'ERR',
      channel: 'USB-CTL',
      note: `${note} ACK=${ok ? 'OK' : 'FAIL'}`,
      hex: toHex(rx, 12),
    });
    return ok;
  }

  private async sendUsbFeatureMulti(buf: Uint8Array, note: string): Promise<void> {
    const dev = this.usbCtlDev;
    if (!dev || !dev.opened) throw new Error('USB 控制接口未打开');
    const blocks = Math.ceil(buf.length / 64);
    for (let i = 0; i < blocks; i++) {
      const chunk = buf.subarray(i * 64, i * 64 + 64);
      const padded = chunk.length === 64 ? chunk : buildUsb64(chunk);
      let ok = false;
      for (let attempt = 0; attempt < 5 && !ok; attempt++) {
        try {
          await sleep(CMD_DELAY_MS);
          await dev.sendFeatureReport(0, toBufferSource(padded));
          ok = true;
        } catch {
          await sleep(CMD_DELAY_MS);
        }
      }
      if (!ok) throw new Error(`${note} 第 ${i + 1}/${blocks} 块写入失败`);
    }
    this.log({ dir: 'TX', channel: 'USB-CTL', note: `${note} (${blocks}×64B)` });
  }

  async ping(): Promise<boolean> {
    if (this._status.mode === 'w24g') {
      return this.enqueue(async () => {
        const rx = await this.send24GAndWait(build24GPacket([0x02]), 'Ping 握手');
        return rx !== null && rx[0] === 0x02;
      });
    }
    if (this._status.mode === 'usb') {
      return !!this.usbCtlDev?.opened;
    }
    return false;
  }

  async getBattery(): Promise<number | null> {
    if (this._status.mode !== 'w24g') return null;
    return this.enqueue(async () => {
      const rx = await this.send24GAndWait(build24GPacket([0x20, 0x01]), '查询电量');
      if (rx && rx[0] === 0x20 && rx[3] > 0) {
        const pct = Math.min(100, rx[3]);
        this._status.battery = pct;
        return pct;
      }
      return this._status.battery;
    });
  }

  async writeKeymap(fnLayer: boolean, actions: Map<number, KeyAction>): Promise<void> {
    return this.enqueue(async () => {
      const buf = buildKeymapBuffer(actions);
      const layerLabel = fnLayer ? 'Fn 层' : '标准层';
      if (this._status.mode === 'usb') {
        await this.sendUsbFeature(buildUsb64([0x04, 0x18]), true, `改键(${layerLabel}) Begin`);
        await this.sendUsbFeature(buildUsbCmdHeader(fnLayer ? 0x27 : 0x11, 0, 9), true, `改键(${layerLabel}) Header`);
        await this.sendUsbFeatureMulti(buf, `改键(${layerLabel}) Data`);
        await this.sendUsbFeature(buildUsb64([0x04, 0x02]), true, `改键(${layerLabel}) Commit`);
        await this.sendUsbFeature(buildUsb64([0x04, 0xf0]), false, `改键(${layerLabel}) End`);
      } else if (this._status.mode === 'w24g') {
        const packets = build24GKeymapPackets(fnLayer, buf);
        for (let i = 0; i < packets.length; i++) {
          await this.send24GAndWait(packets[i], `改键(${layerLabel}) ${i + 1}/21`);
          await sleep(W24G_CHUNK_DELAY_MS);
        }
      }
    });
  }

  async writeSingleKey(
    fnLayer: boolean,
    keyIndex: number,
    origCode: number,
    action: KeyAction
  ): Promise<void> {
    if (this._status.mode === 'w24g') {
      return this.enqueue(async () => {
        const tx = build24GSingleKeyPacket(fnLayer, keyIndex, origCode, action);
        await this.send24GAndWait(tx, `单键写入 #${keyIndex}`);
      });
    }
    throw new Error('USB 有线模式请使用整层写入');
  }

  async writeLighting(cfg: LightingConfig): Promise<void> {
    return this.enqueue(async () => {
      if (this._status.mode === 'usb') {
        await this.sendUsbFeature(buildUsb64([0x04, 0x18]), true, '灯效 Begin');
        await this.sendUsbFeature(buildUsbCmdHeader(0x13, 0, 1), true, '灯效 Header');
        await this.sendUsbFeature(buildLightingPayload64(cfg), false, '灯效 Data');
        await this.sendUsbFeature(buildUsb64([0x04, 0x02]), true, '灯效 Commit');
        await this.sendUsbFeature(buildUsb64([0x04, 0xf0]), false, '灯效 End');
      } else if (this._status.mode === 'w24g') {
        await this.send24GAndWait(build24GLightingPacket(cfg), '写入灯效模式');
      }
    });
  }

  async writeUserRgb(brightness: number, lightColors: Map<number, [number, number, number]>): Promise<void> {
    return this.enqueue(async () => {
      const rgbBuf = buildUserRgbBuffer(lightColors);
      if (this._status.mode === 'usb') {
        // Step 1: switch lighting mode to 0x80 (User RGB)
        await this.sendUsbFeature(buildUsb64([0x04, 0x18]), true, '自定义灯光模式 Begin');
        await this.sendUsbFeature(buildUsbCmdHeader(0x13, 0, 1), true, '自定义灯光模式 Header');
        await this.sendUsbFeature(buildUserRgbMode64(brightness), false, '自定义灯光模式 0x80');
        await this.sendUsbFeature(buildUsb64([0x04, 0x02]), true, '自定义灯光模式 Commit');
        await this.sendUsbFeature(buildUsb64([0x04, 0xf0]), false, '自定义灯光模式 End');
        // Step 2: write 576B color table
        await this.sendUsbFeature(buildUsb64([0x04, 0x18]), true, '自定义灯光数据 Begin');
        await this.sendUsbFeature(buildUsbCmdHeader(0x23, 0, 9), true, '自定义灯光数据 Header');
        await this.sendUsbFeatureMulti(rgbBuf, '自定义灯光 576B');
        await this.sendUsbFeature(buildUsb64([0x04, 0x02]), true, '自定义灯光数据 Commit');
        await this.sendUsbFeature(buildUsb64([0x04, 0xf0]), false, '自定义灯光数据 End');
      } else if (this._status.mode === 'w24g') {
        await this.send24GAndWait(build24GUserRgbModePacket(brightness), '切换自定义灯光模式 0x80');
        const packets = build24GUserRgbPackets(rgbBuf);
        for (let i = 0; i < packets.length; i++) {
          await this.send24GAndWait(packets[i], `自定义灯光 ${i + 1}/21`);
          await sleep(W24G_CHUNK_DELAY_MS);
        }
      }
    });
  }

  async writeMacros(macros: MacroDef[]): Promise<void> {
    return this.enqueue(async () => {
      if (this._status.mode === 'usb') {
        const { blocks, data, overflow } = buildUsbMacroPayload(macros);
        if (overflow) throw new Error('宏总大小超出键盘板载空间上限 (3584B)');
        await this.sendUsbFeature(buildUsb64([0x04, 0x19]), true, '宏 Begin');
        await this.sendUsbFeature(buildUsbCmdHeader(0x15, 0, blocks), true, `宏 Header (${blocks}块)`);
        await sleep(30);
        await this.sendUsbFeatureMulti(data, '宏 Data');
        await sleep(30);
        await this.sendUsbFeature(buildUsb64([0x04, 0x02]), true, '宏 Commit');
      } else if (this._status.mode === 'w24g') {
        const { packets, overflow } = build24GMacroPackets(macros);
        if (overflow) throw new Error('宏总大小超出键盘板载空间上限 (3584B)');
        for (let i = 0; i < packets.length; i++) {
          await this.send24GAndWait(packets[i], `写入宏 ${i + 1}/${packets.length}`);
          await sleep(W24G_CHUNK_DELAY_MS);
        }
      }
    });
  }

  async writeSystemSettings(cfg: SystemConfig): Promise<void> {
    return this.enqueue(async () => {
      if (this._status.mode === 'usb') {
        await this.sendUsbFeature(buildUsb64([0x04, 0x18]), true, '系统设置 Begin');
        await this.sendUsbFeature(buildUsbCmdHeader(0x17, 0x01, 1), true, '系统设置 Header');
        await this.sendUsbFeature(buildSystemSettingsPayload64(cfg), false, '系统设置 Data');
        await this.sendUsbFeature(buildUsb64([0x04, 0x02]), true, '系统设置 Commit');
      } else if (this._status.mode === 'w24g') {
        await this.send24GAndWait(build24GSystemSettingsPacket(cfg), '写入系统设置');
      }
    });
  }

  async syncTime(date = new Date(), slot = 1): Promise<void> {
    return this.enqueue(async () => {
      if (this._status.mode === 'usb') {
        await this.sendUsbFeature(buildUsb64([0x04, 0x18]), true, '同步时间 Begin');
        await this.sendUsbFeature(buildUsbCmdHeader(0x28, 0, 1), true, '同步时间 Header');
        await this.sendUsbFeature(buildTimeSyncPayload64(date, slot), true, '同步时间 Data');
        await this.sendUsbFeature(buildUsb64([0x04, 0x02]), true, '同步时间 Commit');
      } else if (this._status.mode === 'w24g') {
        await this.send24GAndWait(build24GTimeSyncPacket(date, slot), '同步屏幕时间');
      }
    });
  }

  async uploadLcd(
    frames: Array<{ rgba: Uint8ClampedArray; delayMs: number }>,
    slot = 1,
    onProgress?: (current: number, total: number) => void
  ): Promise<void> {
    if (frames.length === 0) throw new Error('没有可上传的图像帧');
    return this.enqueue(async () => {
      if (this._status.mode === 'usb') {
        if (!this.usbLcdDev || !this.usbLcdDev.opened) {
          throw new Error('未授权 USB 4096B 高带宽 LCD 接口，请再次点击“连接键盘”并选择对应的 XS75T 屏幕接口');
        }
        const { blob, chunks } = buildLcdBlob(frames, 4096);
        await this.sendUsbFeature(buildUsb64([0x04, 0x18]), true, 'LCD Begin');
        await this.sendUsbFeature(buildUsbCmdHeader(0x72, slot, chunks), true, `LCD Header (${chunks}×4KB)`);

        const lcdDev = this.usbLcdDev;
        for (let i = 0; i < chunks; i++) {
          const chunk = blob.subarray(i * 4096, i * 4096 + 4096);
          await new Promise<void>((resolve, reject) => {
            let done = false;
            const timer = setTimeout(() => {
              if (done) return;
              done = true;
              lcdDev.removeEventListener('inputreport', onRep);
              resolve();
            }, 300);
            const onRep = () => {
              if (done) return;
              done = true;
              clearTimeout(timer);
              lcdDev.removeEventListener('inputreport', onRep);
              resolve();
            };
            lcdDev.addEventListener('inputreport', onRep);
            lcdDev.sendReport(0, toBufferSource(chunk)).catch((err) => {
              if (done) return;
              done = true;
              clearTimeout(timer);
              lcdDev.removeEventListener('inputreport', onRep);
              reject(err);
            });
          });
          onProgress?.(i + 1, chunks);
        }
        this.log({ dir: 'TX', channel: 'USB-LCD', note: `已上传 ${chunks}×4KB LCD 数据` });
        await this.sendUsbFeature(buildUsb64([0x04, 0x02]), true, 'LCD Commit');
      } else if (this._status.mode === 'w24g') {
        const { blob, chunks } = buildLcdBlob(frames, 28);
        await this.send24GAndWait(build24GLcdStartPacket(chunks, slot), `LCD Start (${chunks}包)`);
        for (let i = 0; i < chunks; i++) {
          const tx = build24GLcdDataPacket(i, blob.subarray(i * 28, i * 28 + 28));
          await this.send24GAndWait(tx, `LCD ${i + 1}/${chunks}`, 200);
          await sleep(W24G_CHUNK_DELAY_MS);
          if (i % 10 === 0 || i === chunks - 1) {
            onProgress?.(i + 1, chunks);
          }
        }
      }
    });
  }

  private async sendUsbFeatureFast(payload64: Uint8Array, waitAck: boolean): Promise<boolean> {
    const dev = this.usbCtlDev;
    if (!dev || !dev.opened) return false;
    await sleep(5);
    await dev.sendFeatureReport(0, toBufferSource(payload64));
    if (!waitAck) return true;
    await sleep(5);
    const dv = await dev.receiveFeatureReport(0);
    return isUsbAckOk(dv);
  }

  private async sendUsbFeatureFastMulti(buf: Uint8Array): Promise<void> {
    const dev = this.usbCtlDev;
    if (!dev || !dev.opened) return;
    const blocks = Math.ceil(buf.length / 64);
    for (let i = 0; i < blocks; i++) {
      const chunk = buf.subarray(i * 64, i * 64 + 64);
      const padded = chunk.length === 64 ? chunk : buildUsb64(chunk);
      await dev.sendFeatureReport(0, toBufferSource(padded));
      await sleep(2);
    }
  }

  async sendMusic24G(
    foreMode: number,
    backMode: number,
    backBrightness: number,
    columns21: Uint8Array | number[]
  ): Promise<void> {
    if (this._status.mode !== 'w24g' || !this.w24gDev?.opened) return;
    const tx = build24GMusicPacket(foreMode, backMode, backBrightness, columns21);
    const seq = ++this.streamSeq;
    if (seq === 1 || seq % 60 === 0) {
      this.log({
        dir: 'TX',
        channel: '2.4G',
        note: `音乐律动帧 #${seq} (fore=${foreMode}, back=${backMode}, bri=${backBrightness})`,
        hex: toHex(tx, 16),
      });
    }
    try {
      await this.w24gDev.sendReport(0, toBufferSource(tx));
    } catch {
      // Drop frame on transient busy error
    }
  }

  async sendRealtimeRgbFrame(entries: Array<[number, number, number, number]>): Promise<void> {
    if (this._status.mode !== 'usb' || !this.usbCtlDev?.opened) return;
    const buf = buildUsbRealtimeRgbBuffer(entries);
    const seq = ++this.streamSeq;
    if (seq === 1 || seq % 60 === 0) {
      this.log({
        dir: 'TX',
        channel: 'USB-CTL',
        note: `实时RGB帧 #${seq} (${entries.length} 颗灯珠, 512B)`,
      });
    }
    await this.enqueue(async () => {
      const ok = await this.sendUsbFeatureFast(buildUsbCmdHeader(0x20, 0, 8), true);
      if (!ok) return;
      await this.sendUsbFeatureFastMulti(buf);
      await this.sendUsbFeatureFast(buildUsb64([0x04, 0x02]), false);
    });
  }

  async factoryReset(): Promise<void> {
    return this.enqueue(async () => {
      if (this._status.mode === 'w24g') {
        await this.send24GAndWait(build24GPacket([0x0f]), '恢复出厂设置');
      } else if (this._status.mode === 'usb') {
        // On wired USB, official driver resets defaults by writing clean keymap + default lighting + settings
        this.log({ dir: 'INFO', channel: 'USB-CTL', note: 'USB 模式下将通过写入默认配置完成重置' });
        await this.writeSystemSettings({
          disableAltTab: false,
          disableAltF4: false,
          disableWin: false,
          fnSwitch: 0,
          sleepTime: 2,
          keyRespondTime: 0,
        });
      }
    });
  }

  async disconnect(): Promise<void> {
    for (const d of [this.usbCtlDev, this.usbLcdDev, this.w24gDev]) {
      if (d && d.opened) {
        try {
          await d.close();
        } catch {
          // ignore close errors
        }
      }
    }
    this.log({ dir: 'INFO', channel: this._status.mode === 'usb' ? 'USB-CTL' : '2.4G', note: '已断开连接' });
    this._status.mode = 'disconnected';
  }
}
