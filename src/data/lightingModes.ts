export interface LightingModeDef {
  id: number;
  name: string;
  nameEn: string;
  /** Capability bitmask from DeviceDriver.exe 0x42b680:
   * 0x01 brightness, 0x02 speed, 0x04 lr-direction, 0x08 ud-direction, 0x10 color, 0x20 colorful
   */
  cap: number;
}

export const LIGHT_CAP = {
  BRIGHTNESS: 0x01,
  SPEED: 0x02,
  DIR_LR: 0x04,
  DIR_UD: 0x08,
  COLOR: 0x10,
  COLORFUL: 0x20,
} as const;

export const LIGHTING_MODES: LightingModeDef[] = [
  { id: 1, name: '静态恒亮', nameEn: 'Static', cap: 0x31 },
  { id: 2, name: '单点亮', nameEn: 'Single On', cap: 0x33 },
  { id: 3, name: '单熄灭', nameEn: 'Single Off', cap: 0x33 },
  { id: 4, name: '繁星点点', nameEn: 'Starry', cap: 0x33 },
  { id: 5, name: '漫天飞雪', nameEn: 'Snowfall', cap: 0x33 },
  { id: 6, name: '百花争艳', nameEn: 'Bloom', cap: 0x03 },
  { id: 7, name: '动态呼吸', nameEn: 'Breathing', cap: 0x33 },
  { id: 8, name: '光谱循环', nameEn: 'Spectrum', cap: 0x03 },
  { id: 9, name: '彩泉涌动', nameEn: 'Spring', cap: 0x33 },
  { id: 10, name: '多彩纵横', nameEn: 'Matrix Wave', cap: 0x3b },
  { id: 11, name: '随波逐流', nameEn: 'Flow Wave', cap: 0x37 },
  { id: 12, name: '峰回路转', nameEn: 'Swirl', cap: 0x37 },
  { id: 13, name: '一触即发', nameEn: 'Trigger', cap: 0x33 },
  { id: 14, name: '一石二鸟', nameEn: 'Dual Ripple', cap: 0x33 },
  { id: 15, name: '涟漪扩散', nameEn: 'Ripple', cap: 0x33 },
  { id: 16, name: '川流不息', nameEn: 'Stream', cap: 0x37 },
  { id: 17, name: '重峦叠嶂', nameEn: 'Mountains', cap: 0x33 },
  { id: 18, name: '斜风细雨', nameEn: 'Diagonal Rain', cap: 0x37 },
  { id: 19, name: '来回穿梭', nameEn: 'Shuttle', cap: 0x33 },
  { id: 0, name: '关闭背光', nameEn: 'Off', cap: 0x00 },
];

export const LIGHTING_MODE_MAP = new Map(LIGHTING_MODES.map((m) => [m.id, m]));

export const DEFAULT_COLOR_SWATCHES = [
  '#22d3ee', // Cyan
  '#3b82f6', // Blue
  '#8b5cf6', // Violet
  '#ec4899', // Pink
  '#ef4444', // Red
  '#f97316', // Orange
  '#eab308', // Yellow
  '#22c55e', // Green
  '#14b8a6', // Teal
  '#ffffff', // White
];

export const USER_RGB_PRESETS: Record<string, { label: string; color: string; desc: string }> = {
  white: { label: '纯净白光', color: '#ffffff', desc: '全键纯白' },
  cyber: { label: '赛博青紫', color: '#22d3ee', desc: '主键青 / 功能紫' },
  fps: { label: 'FPS 竞技区', color: '#ef4444', desc: 'WASD / 方向 / 数字' },
  off: { label: '全部熄灭', color: '#000000', desc: '清空所有灯珠' },
};
