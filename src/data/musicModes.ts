export interface MusicModeDef {
  id: number;
  name: string;
}

/** Exact 12 foreground modes from DeviceDriver.exe 0x41f1a8..0x41f550 */
export const MUSIC_FORE_MODES: MusicModeDef[] = [
  { id: 0, name: '绿色/黄色/红色' },
  { id: 1, name: '彩虹色' },
  { id: 2, name: '彩虹色反向' },
  { id: 3, name: '色谱' },
  { id: 4, name: '频谱循环' },
  { id: 5, name: '白色' },
  { id: 6, name: '红色' },
  { id: 7, name: '橙色' },
  { id: 8, name: '黄色' },
  { id: 9, name: '绿色' },
  { id: 10, name: '蓝色' },
  { id: 11, name: '屏光联动' },
];

/** Exact 12 background modes from DeviceDriver.exe 0x43b592..0x43b931 */
export const MUSIC_BACK_MODES: MusicModeDef[] = [
  { id: 0, name: '无' },
  { id: 1, name: '白色' },
  { id: 2, name: '红色' },
  { id: 3, name: '橙色' },
  { id: 4, name: '黄色' },
  { id: 5, name: '蓝色' },
  { id: 6, name: '绿色' },
  { id: 7, name: '绿色/黄色/红色' },
  { id: 8, name: '彩虹色' },
  { id: 9, name: '彩虹色反向' },
  { id: 10, name: '色谱' },
  { id: 11, name: '频谱循环' },
];

export interface RealtimeModeDef {
  id: number;
  name: string;
  nameEn: string;
  supportsColor: boolean;
}

/** Exact 9 software-driven realtime effects from language/2052.lan lines 370-378 */
export const REALTIME_LIGHT_MODES: RealtimeModeDef[] = [
  { id: 1, name: '静态恒亮', nameEn: 'Static', supportsColor: true },
  { id: 2, name: '繁星点点', nameEn: 'Starry', supportsColor: true },
  { id: 3, name: '漫天飞舞', nameEn: 'Scatter', supportsColor: true },
  { id: 4, name: '动态呼吸', nameEn: 'Breathing', supportsColor: true },
  { id: 5, name: '彩泉涌动', nameEn: 'Spring', supportsColor: true },
  { id: 6, name: '多彩纵横', nameEn: 'Matrix Wave', supportsColor: false },
  { id: 7, name: '随波逐流', nameEn: 'Flow Wave', supportsColor: false },
  { id: 8, name: '峰回路转', nameEn: 'Swirl', supportsColor: false },
  { id: 0, name: '关闭灯光', nameEn: 'Off', supportsColor: false },
];

export function hslToRgb(hDeg: number, s = 1, l = 0.5): [number, number, number] {
  const h = ((hDeg % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0, g = 0, b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return [
    Math.round((r + m) * 255),
    Math.round((g + m) * 255),
    Math.round((b + m) * 255),
  ];
}

export function scaleRgb(rgb: [number, number, number], factor: number): [number, number, number] {
  const f = Math.max(0, Math.min(1, factor));
  return [Math.round(rgb[0] * f), Math.round(rgb[1] * f), Math.round(rgb[2] * f)];
}

export function sampleSpectrumPalette(
  modeId: number,
  isBack: boolean,
  col: number,
  row: number,
  totalCols: number,
  totalRows: number,
  phase: number
): [number, number, number] {
  const u = col / Math.max(1, totalCols - 1);
  const v = (totalRows - 1 - row) / Math.max(1, totalRows - 1); // 0 bottom -> 1 top

  const key = isBack ? modeId : modeId;
  if (isBack) {
    switch (key) {
      case 0: return [0, 0, 0];
      case 1: return [255, 255, 255];
      case 2: return [255, 0, 0];
      case 3: return [255, 110, 0];
      case 4: return [255, 220, 0];
      case 5: return [0, 110, 255];
      case 6: return [0, 230, 80];
      case 7: return v < 0.4 ? [0, 255, 80] : v < 0.75 ? [255, 220, 0] : [255, 30, 30];
      case 8: return hslToRgb(u * 300 + phase * 60, 1, 0.5);
      case 9: return hslToRgb((1 - u) * 300 + phase * 60, 1, 0.5);
      case 10: return hslToRgb(u * 360, 1, 0.5);
      case 11: return hslToRgb(phase * 45, 1, 0.5);
      default: return [0, 0, 0];
    }
  } else {
    switch (key) {
      case 0: return v < 0.4 ? [0, 255, 80] : v < 0.75 ? [255, 220, 0] : [255, 30, 30];
      case 1: return hslToRgb(u * 300 + phase * 60, 1, 0.5);
      case 2: return hslToRgb((1 - u) * 300 + phase * 60, 1, 0.5);
      case 3: return hslToRgb(u * 360, 1, 0.5);
      case 4: return hslToRgb(phase * 50, 1, 0.5);
      case 5: return [255, 255, 255];
      case 6: return [255, 0, 0];
      case 7: return [255, 110, 0];
      case 8: return [255, 220, 0];
      case 9: return [0, 230, 80];
      case 10: return [0, 120, 255];
      case 11: return hslToRgb(u * 280 + phase * 40, 1, 0.55); // fallback if no screen video
      default: return [0, 255, 255];
    }
  }
}
