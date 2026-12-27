import type { MouseActionOption } from '../data/keycodes';

export type TransportMode = 'disconnected' | 'w24g' | 'usb' | 'demo';

export type KeyAction =
  | { type: 'default' }
  | { type: 'disable' }
  | { type: 'key'; hidCode: number; modifiers: number }
  | { type: 'multikey'; code1: number; code2: number; code3: number }
  | { type: 'mouse'; mouseId: MouseActionOption['id'] }
  | { type: 'media'; usage16: number; label: string }
  | { type: 'winShortcut'; shortcutId: string }
  | { type: 'macro'; macroIndex: number; mode: 1 | 2 | 3; loopCount: number };

export interface LightingConfig {
  mode: number;
  color: string; // #rrggbb
  brightness: number; // 0..5
  speed: number; // 0..5
  direction: number; // 0 or 1
  colorful: boolean;
}

export interface UserRgbPreset {
  id: string;
  name: string;
  brightness: number; // 0..5
  /** lightIndex -> #rrggbb */
  colors: Record<number, string>;
}

export type MacroStep =
  | { kind: 'keyDown'; hidCode: number; label: string }
  | { kind: 'keyUp'; hidCode: number; label: string }
  | { kind: 'mouseDown'; button: 1 | 2 | 4 }
  | { kind: 'mouseUp'; button: 1 | 2 | 4 }
  | { kind: 'delay'; ms: number };

export interface MacroDef {
  id: string;
  name: string;
  steps: MacroStep[];
}

export interface SystemConfig {
  disableAltTab: boolean;
  disableAltF4: boolean;
  disableWin: boolean;
  fnSwitch: 0 | 1;
  sleepTime: 0 | 1 | 2 | 3;
  keyRespondTime: 0 | 1 | 2 | 3 | 4;
}

export interface LcdFrame {
  id: string;
  /** 240x135 RGBA ImageData bytes (240 * 135 * 4) — kept in memory, not serialized to localStorage */
  rgba: Uint8ClampedArray;
  delayMs: number;
  previewUrl: string;
}

export interface MusicPreset {
  id: string;
  name: string;
  foreMode: number; // 0..11
  backMode: number; // 0..11
  amplitude: number; // 1..100
  backBrightness: number; // 0..100
}

export interface RealtimeLightConfig {
  mode: number; // 0..8
  speed: number; // 1..5
  brightness: number; // 0..5
  color: string; // #rrggbb
  colorful: boolean;
}

export interface Xs75tProfile {
  version: 1;
  baseLayer: Record<number, KeyAction>;
  fnLayer: Record<number, KeyAction>;
  lighting: LightingConfig;
  userRgb: {
    brightness: number;
    activePresetId: string;
    presets: UserRgbPreset[];
  };
  music: {
    activePresetId: string;
    presets: MusicPreset[];
  };
  realtimeLight: RealtimeLightConfig;
  macros: MacroDef[];
  system: SystemConfig;
}

export interface HidLogEntry {
  id: number;
  ts: string;
  dir: 'TX' | 'RX' | 'INFO' | 'ERR';
  channel: '2.4G' | 'USB-CTL' | 'USB-LCD' | 'DEMO';
  note: string;
  hex?: string;
}

export interface DeviceStatus {
  mode: TransportMode;
  productName: string;
  vendorId?: number;
  productId?: number;
  productNames?: string[];
  hasControl: boolean;
  hasLcd: boolean;
  battery: number | null;
}

export interface Xs75tTransport {
  readonly status: DeviceStatus;
  ping(): Promise<boolean>;
  getBattery(): Promise<number | null>;
  writeKeymap(fnLayer: boolean, actions: Map<number, KeyAction>): Promise<void>;
  writeSingleKey(fnLayer: boolean, keyIndex: number, origCode: number, action: KeyAction): Promise<void>;
  writeLighting(cfg: LightingConfig): Promise<void>;
  writeUserRgb(brightness: number, lightColors: Map<number, [number, number, number]>): Promise<void>;
  writeMacros(macros: MacroDef[]): Promise<void>;
  writeSystemSettings(cfg: SystemConfig): Promise<void>;
  syncTime(date?: Date, slot?: number): Promise<void>;
  uploadLcd(
    frames: Array<{ rgba: Uint8ClampedArray; delayMs: number }>,
    slot?: number,
    onProgress?: (current: number, total: number) => void
  ): Promise<void>;
  sendMusic24G(
    foreMode: number,
    backMode: number,
    backBrightness: number,
    columns21: Uint8Array | number[]
  ): Promise<void>;
  sendRealtimeRgbFrame(entries: Array<[number, number, number, number]>): Promise<void>;
  factoryReset(): Promise<void>;
  disconnect(): Promise<void>;
}
