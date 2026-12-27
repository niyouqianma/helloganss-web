import type { KeyboardModelDef } from '../data/devices';
import { XS75T_LIGHT_DEFAULTS } from '../data/xs75tLayout';
import type { Xs75tProfile } from '../hid/types';

const LEGACY_STORAGE_KEY = 'helloganss_xs75t_profile_v1';
const PROFILE_KEY_PREFIX = 'helloganss_profile_v1_';
const CUSTOM_MODELS_KEY = 'helloganss_custom_models_v1';
const ACTIVE_MODEL_KEY = 'helloganss_active_model_v1';

function profileKey(modelId: string): string {
  return `${PROFILE_KEY_PREFIX}${modelId}`;
}

export function createDefaultProfile(): Xs75tProfile {
  return {
    version: 1,
    baseLayer: {},
    fnLayer: {},
    lighting: {
      mode: XS75T_LIGHT_DEFAULTS.defaultMode,
      color: '#22d3ee',
      brightness: XS75T_LIGHT_DEFAULTS.defaultBrightness,
      speed: XS75T_LIGHT_DEFAULTS.defaultSpeed,
      direction: 0,
      colorful: true,
    },
    userRgb: {
      brightness: 5,
      activePresetId: 'cyber',
      presets: [
        {
          id: 'cyber',
          name: '赛博青紫',
          brightness: 5,
          colors: buildCyberPreset(),
        },
        {
          id: 'fps',
          name: 'FPS 竞技区',
          brightness: 5,
          colors: {
            39: '#ef4444', 56: '#ef4444', 57: '#ef4444', 58: '#ef4444',
            101: '#22d3ee', 99: '#22d3ee', 100: '#22d3ee', 102: '#22d3ee',
            94: '#f59e0b', 73: '#f59e0b', 91: '#f59e0b',
            20: '#3b82f6', 21: '#3b82f6', 22: '#3b82f6', 23: '#3b82f6',
          },
        },
      ],
    },
    music: {
      activePresetId: 'music-default',
      presets: [
        {
          id: 'music-default',
          name: '新音乐灯效 1',
          foreMode: 3, // 色谱
          backMode: 0, // 无
          amplitude: 35,
          backBrightness: 100,
        },
      ],
    },
    realtimeLight: {
      mode: 7, // 随波逐流
      speed: 3,
      brightness: 5,
      color: '#22d3ee',
      colorful: true,
    },
    macros: [],
    system: {
      disableAltTab: false,
      disableAltF4: false,
      disableWin: false,
      fnSwitch: 0,
      sleepTime: 2,
      keyRespondTime: 0,
    },
  };
}

function buildCyberPreset(): Record<number, string> {
  const c: Record<number, string> = {};
  const accent = new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 37, 55, 73, 84, 85, 91, 92, 93, 95, 96, 98, 103, 117, 118, 119, 120, 121]);
  for (let i = 1; i <= 142; i++) {
    c[i] = accent.has(i) ? '#a855f7' : '#22d3ee';
  }
  return c;
}

export function loadProfile(modelId = 'xs75t'): Xs75tProfile {
  try {
    let raw = localStorage.getItem(profileKey(modelId));
    // Migrate legacy XS75T storage key automatically
    if (!raw && modelId === 'xs75t') {
      raw = localStorage.getItem(LEGACY_STORAGE_KEY);
    }
    if (!raw) return createDefaultProfile();
    const parsed = JSON.parse(raw) as Partial<Xs75tProfile>;
    if (parsed.version !== 1) return createDefaultProfile();
    const def = createDefaultProfile();
    return {
      version: 1,
      baseLayer: parsed.baseLayer ?? def.baseLayer,
      fnLayer: parsed.fnLayer ?? def.fnLayer,
      lighting: { ...def.lighting, ...(parsed.lighting ?? {}) },
      userRgb: parsed.userRgb ?? def.userRgb,
      music: parsed.music?.presets?.length ? parsed.music : def.music,
      realtimeLight: { ...def.realtimeLight, ...(parsed.realtimeLight ?? {}) },
      macros: Array.isArray(parsed.macros) ? parsed.macros : def.macros,
      system: { ...def.system, ...(parsed.system ?? {}) },
    };
  } catch {
    return createDefaultProfile();
  }
}

export function saveProfile(profile: Xs75tProfile, modelId = 'xs75t'): void {
  try {
    localStorage.setItem(profileKey(modelId), JSON.stringify(profile));
  } catch {
    // ignore quota errors
  }
}

export function loadCustomModels(): KeyboardModelDef[] {
  try {
    const raw = localStorage.getItem(CUSTOM_MODELS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (m): m is KeyboardModelDef =>
        !!m &&
        typeof m === 'object' &&
        typeof (m as KeyboardModelDef).id === 'string' &&
        typeof (m as KeyboardModelDef).name === 'string' &&
        Array.isArray((m as KeyboardModelDef).keys)
    );
  } catch {
    return [];
  }
}

export function saveCustomModels(models: KeyboardModelDef[]): void {
  try {
    localStorage.setItem(CUSTOM_MODELS_KEY, JSON.stringify(models));
  } catch {
    // ignore quota errors
  }
}

export function loadActiveModelId(): string {
  try {
    return localStorage.getItem(ACTIVE_MODEL_KEY) || 'xs75t';
  } catch {
    return 'xs75t';
  }
}

export function saveActiveModelId(id: string): void {
  try {
    localStorage.setItem(ACTIVE_MODEL_KEY, id);
  } catch {
    // ignore quota errors
  }
}

export function exportProfileJson(profile: Xs75tProfile, modelId = 'xs75t'): void {
  const blob = new Blob([JSON.stringify(profile, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `helloganss-${modelId}-profile-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export function importProfileFile(file: File): Promise<Xs75tProfile> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as Xs75tProfile;
        if (parsed.version !== 1) {
          reject(new Error('配置文件格式不受支持'));
          return;
        }
        resolve(parsed);
      } catch (e) {
        reject(new Error(`解析配置文件失败: ${String(e)}`));
      }
    };
    reader.onerror = () => reject(new Error('读取文件失败'));
    reader.readAsText(file);
  });
}
