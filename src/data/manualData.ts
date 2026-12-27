export type ManualCategoryId =
  | 'all'
  | 'screen'
  | 'basic'
  | 'media'
  | 'bluetooth'
  | 'lighting'
  | 'ambient'
  | 'indicators'
  | 'care';

export interface ManualCategory {
  id: ManualCategoryId;
  label: string;
}

export interface ShortcutRow {
  keys: string[];
  title: string;
  note?: string;
  hold?: string;
}

export interface MediaRow {
  key: string;
  win: string;
  mac: string;
}

export interface NumPadCell {
  orig: string;
  mapped: string;
  active: boolean;
}

export const MANUAL_CATEGORIES: ManualCategory[] = [
  { id: 'all', label: '全部' },
  { id: 'screen', label: '屏幕功能' },
  { id: 'basic', label: '基础功能' },
  { id: 'media', label: '多媒体' },
  { id: 'bluetooth', label: '蓝牙配对' },
  { id: 'lighting', label: '灯光与摇杆' },
  { id: 'ambient', label: '氛围灯' },
  { id: 'indicators', label: '指示灯与电量' },
  { id: 'care', label: '保养须知' },
];

export const LED_INDICATORS = [
  { pos: 1, name: 'Num Lock 数字键盘指示灯', color: 'bg-cyan-400' },
  { pos: 2, name: 'Caps Lock 大小写指示灯', color: 'bg-emerald-400' },
  { pos: 3, name: 'Scroll Lock 滚动锁定指示灯', color: 'bg-violet-400' },
  { pos: 4, name: 'Win Lock 锁定指示灯 / 低电量提示灯', color: 'bg-amber-400' },
];

export const MODE_SWITCH = [
  {
    mode: '2.4G',
    badge: '有线 / 2.4G',
    desc: '开关拨到 2.4G，将键盘背面的接收器插入电脑即可使用（插线即为有线 USB 模式）。',
  },
  {
    mode: 'BT',
    badge: '蓝牙',
    desc: '开关拨到蓝牙，按下下方蓝牙组合键即可在最多 5 台设备之间配对与切换。',
  },
];

export const MEDIA_ROWS: MediaRow[] = [
  { key: 'F1', win: '我的电脑', mac: '屏幕亮度 -' },
  { key: 'F2', win: '浏览器', mac: '屏幕亮度 +' },
  { key: 'F3', win: '电子邮件', mac: '调度中心 (Mission Control)' },
  { key: 'F4', win: '播放器', mac: '启动台 (Launchpad)' },
  { key: 'F5', win: '上一曲', mac: '—' },
  { key: 'F6', win: '下一曲', mac: '—' },
  { key: 'F7', win: '播放 / 暂停', mac: '上一曲' },
  { key: 'F8', win: '停止', mac: '播放 / 暂停' },
  { key: 'F9', win: '音量增大', mac: '下一曲' },
  { key: 'F10', win: '音量减小', mac: '静音' },
  { key: 'F11', win: '静音', mac: '音量减小' },
  { key: 'F12', win: '计算器', mac: '音量增大' },
];

export const SCREEN_SHORTCUTS: ShortcutRow[] = [
  { keys: ['FN', 'ESC'], title: '屏幕供电开关', note: '开启或关闭 TFT 屏幕电源' },
  { keys: ['FN', ', <'], title: '屏幕选项左移一格' },
  { keys: ['FN', '. >'], title: '屏幕选项右移一格' },
  { keys: ['FN', '右 Shift'], title: '屏幕选项确认', note: '需使用右侧 SHIFT 键' },
  {
    keys: ['FN', 'M'],
    title: 'APM 计数显示模式 / 时钟显示模式切换',
    hold: '长按 3 秒',
    note: '短按为 APM 计数归零。APM 模式下会从第一个按键按下后记录 1 分钟内的按键敲击次数。',
  },
];

export const BASIC_SHORTCUTS: ShortcutRow[] = [
  { keys: ['FN', 'Caps'], title: 'Caps 与左侧 Ctrl 键位置对调', hold: '长按 3 秒' },
  { keys: ['FN', '左 Win'], title: '锁定 / 解锁 Win 键' },
  { keys: ['FN', 'A'], title: '切换至 Windows 系统支持（默认）', hold: '长按 3 秒' },
  { keys: ['FN', 'S'], title: '切换至 macOS 系统支持', hold: '长按 3 秒' },
  {
    keys: ['FN', 'Tab'],
    title: '屏蔽或打开驱动自定义按键指令',
    note: '若改键看似无效，请先按一次检查是否被屏蔽',
  },
  { keys: ['FN', 'Del'], title: '等同于 Insert (Ins)' },
  { keys: ['FN', 'PgUp'], title: '等同于 Home' },
  { keys: ['FN', 'PgDn'], title: '等同于 End' },
  {
    keys: ['FN', 'N'],
    title: '极致省电模式开关',
    hold: '长按 3 秒',
    note: '关闭背光、屏幕等所有耗电功能，只保留键盘基本打字功能；会限制键盘性能，如影响正常使用请关闭。',
  },
  {
    keys: ['FN', 'Back'],
    title: 'Num Lock 数字键盘功能开关（默认关闭）',
    note: '开启后右侧主键盘区域变为数字小键盘功能（见下方键位图）。',
  },
  {
    keys: ['FN', '空格'],
    title: '恢复键盘出厂设置',
    hold: '长按',
    note: '不包含驱动内保存的自定义设定。',
  },
];

/** Visual 4x4 grid from the official manual's FN+Back NumLock diagram */
export const NUMPAD_GRID: NumPadCell[][] = [
  [
    { orig: '7', mapped: '7', active: true },
    { orig: '8', mapped: '8', active: true },
    { orig: '9', mapped: '9', active: true },
    { orig: '0', mapped: '/', active: true },
  ],
  [
    { orig: 'U', mapped: '4', active: true },
    { orig: 'I', mapped: '5', active: true },
    { orig: 'O', mapped: '6', active: true },
    { orig: 'P', mapped: '*', active: true },
  ],
  [
    { orig: 'J', mapped: '1', active: true },
    { orig: 'K', mapped: '2', active: true },
    { orig: 'L', mapped: '3', active: true },
    { orig: ';', mapped: '-', active: true },
  ],
  [
    { orig: 'M', mapped: '0', active: true },
    { orig: ',', mapped: '00', active: true },
    { orig: '.', mapped: '.', active: true },
    { orig: '/', mapped: '+', active: true },
  ],
];

export const BLUETOOTH_SHORTCUTS: ShortcutRow[] = [
  { keys: ['FN', 'Q'], title: '切换到蓝牙设备 1' },
  { keys: ['FN', 'W'], title: '切换到蓝牙设备 2' },
  { keys: ['FN', 'E'], title: '切换到蓝牙设备 3' },
  { keys: ['FN', 'R'], title: '切换到蓝牙设备 4' },
  { keys: ['FN', 'T'], title: '切换到蓝牙设备 5' },
  { keys: ['FN', 'P'], title: '进行蓝牙对码', hold: '长按', note: '指示灯持续闪烁表示进入配对状态' },
];

export const BLUETOOTH_STEPS = [
  '先确认键盘左侧开关拨到「蓝牙」模式下。',
  '按住 FN 然后按一下 Q / W / E / R / T 选择设备槽位（如 Q 对应蓝牙设备 1，指示灯短暂闪烁）。',
  '按住 FN + P 键进入蓝牙对码模式（指示灯持续闪烁）。',
  '在电脑 / 平板等设备上搜索蓝牙键盘并点击配对（可能需要数秒），配对成功后指示灯自动熄灭即可使用。最多可保存 5 台设备。',
];

export const LIGHTING_SHORTCUTS: ShortcutRow[] = [
  { keys: ['FN', '1~7'], title: '多种灯光模式切换', note: '注：FN + 7 为背光颜色切换' },
  { keys: ['FN', '8~0'], title: '三组自定义灯光模式切换', note: '长按 3 秒可进入自定义灯色录制' },
  { keys: ['FN', '↓'], title: '正面灯光亮度降低' },
  { keys: ['FN', '↑'], title: '正面灯光亮度增加' },
  { keys: ['FN', '←'], title: '正面灯光速度减慢' },
  { keys: ['FN', '→'], title: '正面灯光速度加快' },
];

export const CUSTOM_LIGHT_STEPS = [
  '使用 FN + 8 / 9 / 0 任意键切换到目标自定义组（如第 8 组）。',
  '长按 FN + 8 / 9 / 0 组合键 3 秒进入灯光录制模式（键盘指示灯开始闪烁），然后逐键点击需要录制灯光的按键。',
  '设置完毕后再次长按 FN + 8 / 9 / 0 组合键 3 秒，指示灯停止闪烁即保存退出。下次使用 FN + 对应键即可直接调出。',
];

export const AMBIENT_SHORTCUTS: ShortcutRow[] = [
  {
    keys: ['FN', '~ `'],
    title: '键盘背面装饰灯条模式循环切换',
    note: '位于 ESC 键下方；支持流光 / 单色 / 关闭',
  },
  {
    keys: ['FN', 'Enter'],
    title: '五向摇杆灯光模式循环切换',
    note: '旋转 / 光谱 / 单色',
  },
  { keys: ['FN', '] }'], title: '五向摇杆灯光速度循环切换' },
  { keys: ['FN', '\\ |'], title: '五向摇杆灯光亮度循环切换' },
];

export const BATTERY_TIPS = [
  {
    title: '无线电量查看',
    desc: '按住 FN 键，数字键（1 到 0）亮红色灯光表示当前电池电量，松开恢复。充电状态下按住 FN 键，数字键亮绿色灯光。电量查询请尽量在无线模式下进行。',
  },
  {
    title: '低电量保护',
    desc: '电池电量低至临界点时，键盘会自动关闭背光来维持键盘的基本功能。',
  },
  {
    title: '自动休眠与唤醒',
    desc: '在无线模式下，键盘在一定时间内无操作会自动进入睡眠状态以节省电量（具体时间可在「系统设置」中调整），敲击任意按键即可唤醒。',
  },
];

export const CARE_TIPS = [
  {
    title: '1. 灰尘注意事项',
    desc: '避免烟灰等大量灰尘进入键盘内部。灰尘或细小毛屑的最佳清理方式是拔掉键帽后使用吸尘器、毛刷和吹气球处理。千万不要在未拔键帽的情况下翻转键盘拍打，否则会把更多灰尘带进轴体内部造成轴体损坏。',
  },
  {
    title: '2. 键帽清洁方法',
    desc: '切忌把整块清洁泥直接用力按压到键帽上。正确做法是使用轻微力度清理表面灰尘，然后拔下键帽，取一小块清洁泥搓成小球，滚压轴体空隙处的灰尘并粘净。',
  },
  {
    title: '3. 键盘进液处理',
    desc: '任何种类的液体落入键盘内部，请迅速断开电源，并使用吹风机冷风或烤箱（冷风）烘干，约 2 小时左右快速干燥（避免热风口近距离吹到键帽，高温会引起变形）。如清水以外的液体侵入或烘干后出现异常，请联系售后处理。',
  },
];
