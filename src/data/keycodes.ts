export interface HidKeyOption {
  code: number;
  label: string;
  group: 'alpha' | 'number' | 'function' | 'modifier' | 'nav' | 'punctuation' | 'numpad';
}

export const HID_MODIFIERS = [
  { bit: 0x01, label: 'LCtrl', fullLabel: '左 Ctrl', hidCode: 0xe0 },
  { bit: 0x02, label: 'LShift', fullLabel: '左 Shift', hidCode: 0xe1 },
  { bit: 0x04, label: 'LAlt', fullLabel: '左 Alt', hidCode: 0xe2 },
  { bit: 0x08, label: 'LWin', fullLabel: '左 Win', hidCode: 0xe3 },
  { bit: 0x10, label: 'RCtrl', fullLabel: '右 Ctrl', hidCode: 0xe4 },
  { bit: 0x20, label: 'RShift', fullLabel: '右 Shift', hidCode: 0xe5 },
  { bit: 0x40, label: 'RAlt', fullLabel: '右 Alt', hidCode: 0xe6 },
  { bit: 0x80, label: 'RWin', fullLabel: '右 Win', hidCode: 0xe7 },
] as const;

export const HID_KEY_OPTIONS: HidKeyOption[] = [
  // Letters
  ...Array.from({ length: 26 }, (_, i) => ({
    code: 0x04 + i,
    label: String.fromCharCode(65 + i),
    group: 'alpha' as const,
  })),
  // Numbers
  { code: 0x1e, label: '1 !', group: 'number' },
  { code: 0x1f, label: '2 @', group: 'number' },
  { code: 0x20, label: '3 #', group: 'number' },
  { code: 0x21, label: '4 $', group: 'number' },
  { code: 0x22, label: '5 %', group: 'number' },
  { code: 0x23, label: '6 ^', group: 'number' },
  { code: 0x24, label: '7 &', group: 'number' },
  { code: 0x25, label: '8 *', group: 'number' },
  { code: 0x26, label: '9 (', group: 'number' },
  { code: 0x27, label: '0 )', group: 'number' },
  // Function keys
  ...Array.from({ length: 12 }, (_, i) => ({
    code: 0x3a + i,
    label: `F${i + 1}`,
    group: 'function' as const,
  })),
  // Punctuation / editing
  { code: 0x28, label: 'Enter', group: 'punctuation' },
  { code: 0x29, label: 'Esc', group: 'punctuation' },
  { code: 0x2a, label: 'Backspace', group: 'punctuation' },
  { code: 0x2b, label: 'Tab', group: 'punctuation' },
  { code: 0x2c, label: 'Space', group: 'punctuation' },
  { code: 0x2d, label: '- _', group: 'punctuation' },
  { code: 0x2e, label: '= +', group: 'punctuation' },
  { code: 0x2f, label: '[ {', group: 'punctuation' },
  { code: 0x30, label: '] }', group: 'punctuation' },
  { code: 0x31, label: '\\ |', group: 'punctuation' },
  { code: 0x33, label: '; :', group: 'punctuation' },
  { code: 0x34, label: '\' "', group: 'punctuation' },
  { code: 0x35, label: '` ~', group: 'punctuation' },
  { code: 0x36, label: ', <', group: 'punctuation' },
  { code: 0x37, label: '. >', group: 'punctuation' },
  { code: 0x38, label: '/ ?', group: 'punctuation' },
  { code: 0x39, label: 'CapsLock', group: 'punctuation' },
  // Navigation
  { code: 0x46, label: 'PrintScr', group: 'nav' },
  { code: 0x47, label: 'ScrollLock', group: 'nav' },
  { code: 0x48, label: 'Pause', group: 'nav' },
  { code: 0x49, label: 'Insert', group: 'nav' },
  { code: 0x4a, label: 'Home', group: 'nav' },
  { code: 0x4b, label: 'PgUp', group: 'nav' },
  { code: 0x4c, label: 'Delete', group: 'nav' },
  { code: 0x4d, label: 'End', group: 'nav' },
  { code: 0x4e, label: 'PgDn', group: 'nav' },
  { code: 0x4f, label: '→ Right', group: 'nav' },
  { code: 0x50, label: '← Left', group: 'nav' },
  { code: 0x51, label: '↓ Down', group: 'nav' },
  { code: 0x52, label: '↑ Up', group: 'nav' },
  // Numpad
  { code: 0x53, label: 'NumLock', group: 'numpad' },
  { code: 0x54, label: 'Num /', group: 'numpad' },
  { code: 0x55, label: 'Num *', group: 'numpad' },
  { code: 0x56, label: 'Num -', group: 'numpad' },
  { code: 0x57, label: 'Num +', group: 'numpad' },
  { code: 0x58, label: 'Num Enter', group: 'numpad' },
  { code: 0x59, label: 'Num 1', group: 'numpad' },
  { code: 0x5a, label: 'Num 2', group: 'numpad' },
  { code: 0x5b, label: 'Num 3', group: 'numpad' },
  { code: 0x5c, label: 'Num 4', group: 'numpad' },
  { code: 0x5d, label: 'Num 5', group: 'numpad' },
  { code: 0x5e, label: 'Num 6', group: 'numpad' },
  { code: 0x5f, label: 'Num 7', group: 'numpad' },
  { code: 0x60, label: 'Num 8', group: 'numpad' },
  { code: 0x61, label: 'Num 9', group: 'numpad' },
  { code: 0x62, label: 'Num 0', group: 'numpad' },
  { code: 0x63, label: 'Num .', group: 'numpad' },
  // Modifiers
  { code: 0xe0, label: 'Ctrl_L', group: 'modifier' },
  { code: 0xe1, label: 'Shift_L', group: 'modifier' },
  { code: 0xe2, label: 'Alt_L', group: 'modifier' },
  { code: 0xe3, label: 'Win_L', group: 'modifier' },
  { code: 0xe4, label: 'Ctrl_R', group: 'modifier' },
  { code: 0xe5, label: 'Shift_R', group: 'modifier' },
  { code: 0xe6, label: 'Alt_R', group: 'modifier' },
  { code: 0xe7, label: 'Win_R', group: 'modifier' },
];

export const HID_CODE_TO_LABEL = new Map(HID_KEY_OPTIONS.map((k) => [k.code, k.label]));

/** Browser KeyboardEvent.code -> USB HID Keyboard Usage ID */
export const BROWSER_CODE_TO_HID: Record<string, number> = {
  KeyA: 0x04, KeyB: 0x05, KeyC: 0x06, KeyD: 0x07, KeyE: 0x08, KeyF: 0x09,
  KeyG: 0x0a, KeyH: 0x0b, KeyI: 0x0c, KeyJ: 0x0d, KeyK: 0x0e, KeyL: 0x0f,
  KeyM: 0x10, KeyN: 0x11, KeyO: 0x12, KeyP: 0x13, KeyQ: 0x14, KeyR: 0x15,
  KeyS: 0x16, KeyT: 0x17, KeyU: 0x18, KeyV: 0x19, KeyW: 0x1a, KeyX: 0x1b,
  KeyY: 0x1c, KeyZ: 0x1d,
  Digit1: 0x1e, Digit2: 0x1f, Digit3: 0x20, Digit4: 0x21, Digit5: 0x22,
  Digit6: 0x23, Digit7: 0x24, Digit8: 0x25, Digit9: 0x26, Digit0: 0x27,
  Enter: 0x28, Escape: 0x29, Backspace: 0x2a, Tab: 0x2b, Space: 0x2c,
  Minus: 0x2d, Equal: 0x2e, BracketLeft: 0x2f, BracketRight: 0x30,
  Backslash: 0x31, Semicolon: 0x33, Quote: 0x34, Backquote: 0x35,
  Comma: 0x36, Period: 0x37, Slash: 0x38, CapsLock: 0x39,
  F1: 0x3a, F2: 0x3b, F3: 0x3c, F4: 0x3d, F5: 0x3e, F6: 0x3f,
  F7: 0x40, F8: 0x41, F9: 0x42, F10: 0x43, F11: 0x44, F12: 0x45,
  PrintScreen: 0x46, ScrollLock: 0x47, Pause: 0x48,
  Insert: 0x49, Home: 0x4a, PageUp: 0x4b, Delete: 0x4c, End: 0x4d, PageDown: 0x4e,
  ArrowRight: 0x4f, ArrowLeft: 0x50, ArrowDown: 0x51, ArrowUp: 0x52,
  NumLock: 0x53, NumpadDivide: 0x54, NumpadMultiply: 0x55, NumpadSubtract: 0x56,
  NumpadAdd: 0x57, NumpadEnter: 0x58, Numpad1: 0x59, Numpad2: 0x5a,
  Numpad3: 0x5b, Numpad4: 0x5c, Numpad5: 0x5d, Numpad6: 0x5e,
  Numpad7: 0x5f, Numpad8: 0x60, Numpad9: 0x61, Numpad0: 0x62, NumpadDecimal: 0x63,
  ControlLeft: 0xe0, ShiftLeft: 0xe1, AltLeft: 0xe2, MetaLeft: 0xe3,
  ControlRight: 0xe4, ShiftRight: 0xe5, AltRight: 0xe6, MetaRight: 0xe7,
};

export interface MouseActionOption {
  id:
    | 'left'
    | 'middle'
    | 'right'
    | 'double'
    | 'wheelUp'
    | 'wheelDown'
    | 'btn4'
    | 'btn5';
  label: string;
  bytes: [number, number, number, number];
}

export const MOUSE_ACTIONS: MouseActionOption[] = [
  { id: 'left', label: '左键单击', bytes: [0x01, 0x01, 0x01, 0x00] },
  { id: 'middle', label: '中键单击', bytes: [0x01, 0x01, 0x04, 0x00] },
  { id: 'right', label: '右键单击', bytes: [0x01, 0x01, 0x02, 0x00] },
  { id: 'double', label: '左键双击', bytes: [0x01, 0x01, 0x03, 0x00] },
  { id: 'wheelUp', label: '向上滚动', bytes: [0x01, 0x03, 0x01, 0x00] },
  { id: 'wheelDown', label: '向下滚动', bytes: [0x01, 0x03, 0xff, 0x00] },
  { id: 'btn4', label: '鼠标侧键 4 (后退)', bytes: [0x01, 0x01, 0x08, 0x00] },
  { id: 'btn5', label: '鼠标侧键 5 (前进)', bytes: [0x01, 0x01, 0x10, 0x00] },
];

export interface MediaActionOption {
  usage16: number;
  label: string;
}

/** Consumer control usages from DeviceDriver.exe 0x418406 & 0x419470 */
export const MEDIA_ACTIONS: MediaActionOption[] = [
  { usage16: 0x00cd, label: '播放 / 暂停' },
  { usage16: 0x00b7, label: '停止播放' },
  { usage16: 0x00b6, label: '上一首' },
  { usage16: 0x00b5, label: '下一首' },
  { usage16: 0x00e9, label: '音量 +' },
  { usage16: 0x00ea, label: '音量 -' },
  { usage16: 0x00e2, label: '静音' },
  { usage16: 0x0194, label: '我的电脑' },
  { usage16: 0x0192, label: '计算器' },
  { usage16: 0x018a, label: '邮箱' },
  { usage16: 0x0183, label: '媒体播放器' },
  { usage16: 0x0223, label: '浏览器主页' },
  { usage16: 0x0227, label: '网页 - 刷新' },
  { usage16: 0x0226, label: '网页 - 停止' },
  { usage16: 0x0224, label: '网页 - 后退' },
  { usage16: 0x0225, label: '网页 - 前进' },
  { usage16: 0x022a, label: '网页 - 收藏' },
  { usage16: 0x0221, label: '网页 - 搜索' },
];

export interface WinShortcutOption {
  id: string;
  label: string;
  bytes: [number, number, number, number];
}

/** Windows shortcuts from DeviceDriver.exe 0x418472 */
export const WIN_SHORTCUTS: WinShortcutOption[] = [
  { id: 'desktop', label: '显示桌面 (Win+D)', bytes: [0x02, 0x08, 0x07, 0x00] },
  { id: 'explorer', label: '资源管理器 (Win+E)', bytes: [0x02, 0x08, 0x08, 0x00] },
  { id: 'lock', label: '锁定电脑 (Win+L)', bytes: [0x02, 0x08, 0x0f, 0x00] },
  { id: 'close', label: '关闭窗口 (Ctrl+W)', bytes: [0x02, 0x01, 0x1a, 0x00] },
  { id: 'switch', label: '切换窗口 (Alt+Tab)', bytes: [0x02, 0x04, 0x2b, 0x00] },
  { id: 'copy', label: '复制 (Ctrl+C)', bytes: [0x02, 0x01, 0x06, 0x00] },
  { id: 'paste', label: '粘贴 (Ctrl+V)', bytes: [0x02, 0x01, 0x19, 0x00] },
  { id: 'cut', label: '剪切 (Ctrl+X)', bytes: [0x02, 0x01, 0x1b, 0x00] },
];

export const SLEEP_TIME_OPTIONS = [
  { value: 0 as const, label: '不休眠' },
  { value: 1 as const, label: '1 分钟' },
  { value: 2 as const, label: '5 分钟' },
  { value: 3 as const, label: '30 分钟' },
];

/** Exact debounce latency descriptions from language/2052.lan lines 600-624 */
export const RESPOND_TIME_OPTIONS = [
  { value: 0 as const, level: '1 档', wired: '2–3 ms', w24g: '5–6 ms', bt: '12–13 ms' },
  { value: 1 as const, level: '2 档', wired: '5–6 ms', w24g: '7–9 ms', bt: '15–16 ms' },
  { value: 2 as const, level: '3 档', wired: '8–9 ms', w24g: '10–12 ms', bt: '18–19 ms' },
  { value: 3 as const, level: '4 档', wired: '13–14 ms', w24g: '15–17 ms', bt: '23–24 ms' },
  { value: 4 as const, level: '5 档', wired: '17–18 ms', w24g: '19–21 ms', bt: '27–28 ms' },
];
