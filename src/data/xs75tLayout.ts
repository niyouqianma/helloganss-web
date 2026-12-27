export type KeyKind = 'key' | 'knob' | 'joystick';

export interface Xs75tKeyDef {
  code: number;
  name: string;
  desc: string;
  keyIndex: number;
  lightIndex: number;
  row: number;
  col: number;
  x: number;
  y: number;
  w: number;
  h: number;
  fnDisable: boolean;
  kind: KeyKind;
}

export const XS75T_BOARD = {
  width: 800,
  height: 300,
  cols: 22,
  rows: 6,
} as const;

export const XS75T_LCD = {
  width: 240,
  height: 135,
  headerLength: 256,
  maxFrames: 108,
  gifCount: 1,
} as const;

export const XS75T_LIGHT_DEFAULTS = {
  defaultMode: 11,
  defaultBrightness: 5,
  defaultSpeed: 3,
  brightnessMax: 5,
  speedMax: 5,
} as const;

/** Transcribed verbatim from official helloganss Driver layouts/xs75t-keyboard.xml */
export const XS75T_KEYS: Xs75tKeyDef[] = [
  { code: 0x29, name: "Esc", desc: "Esc", keyIndex: 1, lightIndex: 1, row: 0, col: 0, x: 39, y: 11, w: 39, h: 36, fnDisable: false, kind: 'key' },
  { code: 0x3a, name: "F1", desc: "F1", keyIndex: 2, lightIndex: 2, row: 0, col: 1, x: 129, y: 11, w: 39, h: 36, fnDisable: false, kind: 'key' },
  { code: 0x3b, name: "F2", desc: "F2", keyIndex: 3, lightIndex: 3, row: 0, col: 2, x: 174, y: 11, w: 39, h: 36, fnDisable: false, kind: 'key' },
  { code: 0x3c, name: "F3", desc: "F3", keyIndex: 4, lightIndex: 4, row: 0, col: 3, x: 219, y: 11, w: 39, h: 36, fnDisable: false, kind: 'key' },
  { code: 0x3d, name: "F4", desc: "F4", keyIndex: 5, lightIndex: 5, row: 0, col: 5, x: 264, y: 11, w: 39, h: 36, fnDisable: false, kind: 'key' },
  { code: 0x3e, name: "F5", desc: "F5", keyIndex: 6, lightIndex: 6, row: 0, col: 6, x: 330, y: 11, w: 39, h: 36, fnDisable: false, kind: 'key' },
  { code: 0x3f, name: "F6", desc: "F6", keyIndex: 7, lightIndex: 7, row: 0, col: 7, x: 375, y: 11, w: 39, h: 36, fnDisable: false, kind: 'key' },
  { code: 0x40, name: "F7", desc: "F7", keyIndex: 8, lightIndex: 8, row: 0, col: 8, x: 420, y: 11, w: 39, h: 36, fnDisable: false, kind: 'key' },
  { code: 0x41, name: "F8", desc: "F8", keyIndex: 9, lightIndex: 9, row: 0, col: 9, x: 465, y: 11, w: 39, h: 36, fnDisable: false, kind: 'key' },
  { code: 0x42, name: "F9", desc: "F9", keyIndex: 10, lightIndex: 10, row: 0, col: 10, x: 531, y: 11, w: 39, h: 36, fnDisable: false, kind: 'key' },
  { code: 0x43, name: "F10", desc: "F10", keyIndex: 11, lightIndex: 11, row: 0, col: 11, x: 576, y: 11, w: 39, h: 36, fnDisable: false, kind: 'key' },
  { code: 0x44, name: "F11", desc: "F11", keyIndex: 12, lightIndex: 12, row: 0, col: 12, x: 621, y: 11, w: 39, h: 36, fnDisable: false, kind: 'key' },
  { code: 0x45, name: "F12", desc: "F12", keyIndex: 13, lightIndex: 13, row: 0, col: 13, x: 666, y: 11, w: 39, h: 36, fnDisable: false, kind: 'key' },
  { code: 0xD1, name: "Vol -", desc: "Vol -", keyIndex: 14, lightIndex: 14, row: 0, col: 15, x: 710, y: 25, w: 13, h: 13, fnDisable: false, kind: 'knob' },
  { code: 0xD2, name: "Vol +", desc: "Vol +", keyIndex: 15, lightIndex: 15, row: 0, col: 14, x: 751, y: 25, w: 13, h: 13, fnDisable: false, kind: 'knob' },
  { code: 0xD3, name: "Vol Mute", desc: "Vol Mute", keyIndex: 16, lightIndex: 16, row: 0, col: 16, x: 730, y: 23, w: 13, h: 13, fnDisable: false, kind: 'knob' },
  { code: 0x35, name: "~`", desc: "~`", keyIndex: 19, lightIndex: 19, row: 1, col: 0, x: 39, y: 65, w: 39, h: 36, fnDisable: false, kind: 'key' },
  { code: 0x1e, name: "!1", desc: "!1", keyIndex: 20, lightIndex: 20, row: 1, col: 1, x: 84, y: 65, w: 39, h: 36, fnDisable: false, kind: 'key' },
  { code: 0x1f, name: "@2", desc: "@2", keyIndex: 21, lightIndex: 21, row: 1, col: 2, x: 129, y: 65, w: 39, h: 36, fnDisable: false, kind: 'key' },
  { code: 0x20, name: "#3", desc: "#3", keyIndex: 22, lightIndex: 22, row: 1, col: 3, x: 174, y: 65, w: 39, h: 36, fnDisable: false, kind: 'key' },
  { code: 0x21, name: "$4", desc: "$4", keyIndex: 23, lightIndex: 23, row: 1, col: 4, x: 219, y: 65, w: 39, h: 36, fnDisable: false, kind: 'key' },
  { code: 0x22, name: "%5", desc: "%5", keyIndex: 24, lightIndex: 24, row: 1, col: 5, x: 264, y: 65, w: 39, h: 36, fnDisable: false, kind: 'key' },
  { code: 0x23, name: "^6", desc: "^6", keyIndex: 25, lightIndex: 25, row: 1, col: 6, x: 309, y: 65, w: 39, h: 36, fnDisable: false, kind: 'key' },
  { code: 0x24, name: "&7", desc: "&7", keyIndex: 26, lightIndex: 26, row: 1, col: 7, x: 354, y: 65, w: 39, h: 36, fnDisable: false, kind: 'key' },
  { code: 0x25, name: "*8", desc: "*8", keyIndex: 27, lightIndex: 27, row: 1, col: 8, x: 398, y: 65, w: 39, h: 36, fnDisable: false, kind: 'key' },
  { code: 0x26, name: "(9", desc: "(9", keyIndex: 28, lightIndex: 28, row: 1, col: 9, x: 443, y: 65, w: 39, h: 36, fnDisable: false, kind: 'key' },
  { code: 0x27, name: ")0", desc: ")0", keyIndex: 29, lightIndex: 29, row: 1, col: 10, x: 488, y: 65, w: 39, h: 36, fnDisable: false, kind: 'key' },
  { code: 0x2d, name: "_-", desc: "_-", keyIndex: 30, lightIndex: 30, row: 1, col: 11, x: 532, y: 65, w: 39, h: 36, fnDisable: false, kind: 'key' },
  { code: 0x2e, name: "+=", desc: "+=", keyIndex: 31, lightIndex: 31, row: 1, col: 12, x: 577, y: 65, w: 39, h: 36, fnDisable: false, kind: 'key' },
  { code: 0x2a, name: "Backspace", desc: "Backspace", keyIndex: 103, lightIndex: 103, row: 1, col: 14, x: 622, y: 65, w: 85, h: 36, fnDisable: false, kind: 'key' },
  { code: 0x4c, name: "Delete", desc: "Delete", keyIndex: 119, lightIndex: 119, row: 1, col: 15, x: 718, y: 65, w: 39, h: 36, fnDisable: false, kind: 'key' },
  { code: 0x2b, name: "Tab", desc: "Tab", keyIndex: 37, lightIndex: 37, row: 2, col: 0, x: 39, y: 106, w: 62, h: 36, fnDisable: false, kind: 'key' },
  { code: 0x14, name: "Q", desc: "Q", keyIndex: 38, lightIndex: 38, row: 2, col: 1, x: 107, y: 106, w: 39, h: 36, fnDisable: false, kind: 'key' },
  { code: 0x1a, name: "W", desc: "W", keyIndex: 39, lightIndex: 39, row: 2, col: 2, x: 152, y: 106, w: 39, h: 36, fnDisable: false, kind: 'key' },
  { code: 0x8, name: "E", desc: "E", keyIndex: 40, lightIndex: 40, row: 2, col: 3, x: 197, y: 106, w: 39, h: 36, fnDisable: false, kind: 'key' },
  { code: 0x15, name: "R", desc: "R", keyIndex: 41, lightIndex: 41, row: 2, col: 4, x: 242, y: 106, w: 39, h: 36, fnDisable: false, kind: 'key' },
  { code: 0x17, name: "T", desc: "T", keyIndex: 42, lightIndex: 42, row: 2, col: 5, x: 286, y: 106, w: 39, h: 36, fnDisable: false, kind: 'key' },
  { code: 0x1c, name: "Y", desc: "Y", keyIndex: 43, lightIndex: 43, row: 2, col: 6, x: 331, y: 106, w: 39, h: 36, fnDisable: false, kind: 'key' },
  { code: 0x18, name: "U", desc: "U", keyIndex: 44, lightIndex: 44, row: 2, col: 7, x: 376, y: 106, w: 39, h: 36, fnDisable: false, kind: 'key' },
  { code: 0xc, name: "I", desc: "I", keyIndex: 45, lightIndex: 45, row: 2, col: 8, x: 420, y: 106, w: 39, h: 36, fnDisable: false, kind: 'key' },
  { code: 0x12, name: "O", desc: "O", keyIndex: 46, lightIndex: 46, row: 2, col: 9, x: 465, y: 106, w: 39, h: 36, fnDisable: false, kind: 'key' },
  { code: 0x13, name: "P", desc: "P", keyIndex: 47, lightIndex: 47, row: 2, col: 10, x: 510, y: 106, w: 39, h: 36, fnDisable: false, kind: 'key' },
  { code: 0x2f, name: "{[", desc: "{[", keyIndex: 48, lightIndex: 48, row: 2, col: 11, x: 554, y: 106, w: 39, h: 36, fnDisable: false, kind: 'key' },
  { code: 0x30, name: "]}", desc: "]}", keyIndex: 49, lightIndex: 49, row: 2, col: 12, x: 599, y: 106, w: 39, h: 36, fnDisable: false, kind: 'key' },
  { code: 0x31, name: "|\\", desc: "|\\", keyIndex: 67, lightIndex: 67, row: 2, col: 14, x: 644, y: 106, w: 63, h: 36, fnDisable: false, kind: 'key' },
  { code: 0x4b, name: "PgUp", desc: "PgUp", keyIndex: 118, lightIndex: 118, row: 2, col: 15, x: 718, y: 106, w: 39, h: 36, fnDisable: false, kind: 'key' },
  { code: 0x39, name: "CapsLock", desc: "CapsLock", keyIndex: 55, lightIndex: 55, row: 3, col: 0, x: 39, y: 147, w: 73, h: 36, fnDisable: false, kind: 'key' },
  { code: 0x4, name: "A", desc: "A", keyIndex: 56, lightIndex: 56, row: 3, col: 2, x: 118, y: 147, w: 39, h: 36, fnDisable: false, kind: 'key' },
  { code: 0x16, name: "S", desc: "S", keyIndex: 57, lightIndex: 57, row: 3, col: 3, x: 163, y: 147, w: 39, h: 36, fnDisable: false, kind: 'key' },
  { code: 0x7, name: "D", desc: "D", keyIndex: 58, lightIndex: 58, row: 3, col: 4, x: 208, y: 147, w: 39, h: 36, fnDisable: false, kind: 'key' },
  { code: 0x9, name: "F", desc: "F", keyIndex: 59, lightIndex: 59, row: 3, col: 5, x: 253, y: 147, w: 39, h: 36, fnDisable: false, kind: 'key' },
  { code: 0xa, name: "G", desc: "G", keyIndex: 60, lightIndex: 60, row: 3, col: 6, x: 298, y: 147, w: 39, h: 36, fnDisable: false, kind: 'key' },
  { code: 0xb, name: "H", desc: "H", keyIndex: 61, lightIndex: 61, row: 3, col: 7, x: 342, y: 147, w: 39, h: 36, fnDisable: false, kind: 'key' },
  { code: 0xd, name: "J", desc: "J", keyIndex: 62, lightIndex: 62, row: 3, col: 8, x: 387, y: 147, w: 39, h: 36, fnDisable: false, kind: 'key' },
  { code: 0xe, name: "K", desc: "K", keyIndex: 63, lightIndex: 63, row: 3, col: 9, x: 432, y: 147, w: 39, h: 36, fnDisable: false, kind: 'key' },
  { code: 0xf, name: "L", desc: "L", keyIndex: 64, lightIndex: 64, row: 3, col: 10, x: 476, y: 147, w: 39, h: 36, fnDisable: false, kind: 'key' },
  { code: 0x33, name: ":;", desc: ":;", keyIndex: 65, lightIndex: 65, row: 3, col: 11, x: 521, y: 147, w: 39, h: 36, fnDisable: false, kind: 'key' },
  { code: 0x34, name: "\"'", desc: "\"'", keyIndex: 66, lightIndex: 66, row: 3, col: 12, x: 566, y: 147, w: 39, h: 36, fnDisable: false, kind: 'key' },
  { code: 0x28, name: "Enter", desc: "Enter", keyIndex: 85, lightIndex: 85, row: 3, col: 14, x: 611, y: 147, w: 96, h: 36, fnDisable: false, kind: 'key' },
  { code: 0x4e, name: "PgDn", desc: "PgDn", keyIndex: 121, lightIndex: 121, row: 3, col: 15, x: 718, y: 147, w: 39, h: 36, fnDisable: false, kind: 'key' },
  { code: 0xe1, name: "Shift_L", desc: "Shift_L", keyIndex: 73, lightIndex: 73, row: 4, col: 0, x: 39, y: 188, w: 95, h: 36, fnDisable: false, kind: 'key' },
  { code: 0x1d, name: "Z", desc: "Z", keyIndex: 74, lightIndex: 74, row: 4, col: 2, x: 140, y: 188, w: 39, h: 36, fnDisable: false, kind: 'key' },
  { code: 0x1b, name: "X", desc: "X", keyIndex: 75, lightIndex: 75, row: 4, col: 3, x: 185, y: 188, w: 39, h: 36, fnDisable: false, kind: 'key' },
  { code: 0x6, name: "C", desc: "C", keyIndex: 76, lightIndex: 76, row: 4, col: 4, x: 230, y: 188, w: 39, h: 36, fnDisable: false, kind: 'key' },
  { code: 0x19, name: "V", desc: "V", keyIndex: 77, lightIndex: 77, row: 4, col: 5, x: 275, y: 188, w: 39, h: 36, fnDisable: false, kind: 'key' },
  { code: 0x5, name: "B", desc: "B", keyIndex: 78, lightIndex: 78, row: 4, col: 6, x: 320, y: 188, w: 39, h: 36, fnDisable: false, kind: 'key' },
  { code: 0x11, name: "N", desc: "N", keyIndex: 79, lightIndex: 79, row: 4, col: 7, x: 364, y: 188, w: 39, h: 36, fnDisable: false, kind: 'key' },
  { code: 0x10, name: "M", desc: "M", keyIndex: 80, lightIndex: 80, row: 4, col: 8, x: 409, y: 188, w: 39, h: 36, fnDisable: false, kind: 'key' },
  { code: 0x36, name: ",<", desc: ",<", keyIndex: 81, lightIndex: 81, row: 4, col: 9, x: 454, y: 188, w: 39, h: 36, fnDisable: false, kind: 'key' },
  { code: 0x37, name: ".>", desc: ".>", keyIndex: 82, lightIndex: 82, row: 4, col: 10, x: 499, y: 188, w: 39, h: 36, fnDisable: false, kind: 'key' },
  { code: 0x38, name: "/?", desc: "/?", keyIndex: 83, lightIndex: 83, row: 4, col: 11, x: 543, y: 188, w: 39, h: 36, fnDisable: false, kind: 'key' },
  { code: 0xe5, name: "Shift_R", desc: "Shift_R", keyIndex: 84, lightIndex: 84, row: 4, col: 14, x: 588, y: 188, w: 73, h: 36, fnDisable: false, kind: 'key' },
  { code: 0x52, name: "↑", desc: "↑", keyIndex: 101, lightIndex: 101, row: 4, col: 16, x: 673, y: 195, w: 39, h: 36, fnDisable: false, kind: 'key' },
  { code: 0x59, name: "Speed-", desc: "Speed-", keyIndex: 86, lightIndex: 86, row: 4, col: 17, x: 720, y: 204, w: 13, h: 13, fnDisable: false, kind: 'joystick' },
  { code: 0x5a, name: "Brightness+", desc: "Brightness+", keyIndex: 87, lightIndex: 87, row: 4, col: 18, x: 737, y: 189, w: 13, h: 13, fnDisable: false, kind: 'joystick' },
  { code: 0x5b, name: "Speed+", desc: "Speed+", keyIndex: 88, lightIndex: 88, row: 4, col: 19, x: 753, y: 204, w: 13, h: 13, fnDisable: false, kind: 'joystick' },
  { code: 0x63, name: "Brightness-", desc: "Brightness-", keyIndex: 105, lightIndex: 105, row: 4, col: 20, x: 737, y: 220, w: 13, h: 13, fnDisable: false, kind: 'joystick' },
  { code: 0x58, name: "Enter", desc: "Enter", keyIndex: 106, lightIndex: 106, row: 4, col: 21, x: 737, y: 205, w: 13, h: 13, fnDisable: false, kind: 'joystick' },
  { code: 0xe0, name: "Ctrl_L", desc: "Ctrl_L", keyIndex: 91, lightIndex: 91, row: 5, col: 0, x: 39, y: 230, w: 51, h: 36, fnDisable: false, kind: 'key' },
  { code: 0xe3, name: "Win_L", desc: "Win_L", keyIndex: 92, lightIndex: 92, row: 5, col: 1, x: 96, y: 230, w: 51, h: 36, fnDisable: false, kind: 'key' },
  { code: 0xe2, name: "Alt_L", desc: "Alt_L", keyIndex: 93, lightIndex: 93, row: 5, col: 3, x: 152, y: 230, w: 51, h: 36, fnDisable: false, kind: 'key' },
  { code: 0x2c, name: "Space", desc: "Space", keyIndex: 94, lightIndex: 94, row: 5, col: 6, x: 208, y: 230, w: 274, h: 36, fnDisable: false, kind: 'key' },
  { code: 0xe6, name: "Alt_R", desc: "Alt_R", keyIndex: 95, lightIndex: 95, row: 5, col: 10, x: 487, y: 230, w: 39, h: 36, fnDisable: false, kind: 'key' },
  { code: 0xAF, name: "Fn", desc: "Fn", keyIndex: 96, lightIndex: 96, row: 5, col: 12, x: 532, y: 230, w: 39, h: 36, fnDisable: false, kind: 'key' },
  { code: 0xE4, name: "Ctrl_R", desc: "Ctrl_R", keyIndex: 98, lightIndex: 98, row: 5, col: 14, x: 576, y: 230, w: 39, h: 36, fnDisable: false, kind: 'key' },
  { code: 0x50, name: "←", desc: "←", keyIndex: 99, lightIndex: 99, row: 5, col: 15, x: 628, y: 236, w: 39, h: 36, fnDisable: false, kind: 'key' },
  { code: 0x51, name: "↓", desc: "↓", keyIndex: 100, lightIndex: 100, row: 5, col: 16, x: 673, y: 236, w: 39, h: 36, fnDisable: false, kind: 'key' },
  { code: 0x4f, name: "→", desc: "→", keyIndex: 102, lightIndex: 102, row: 5, col: 17, x: 718, y: 236, w: 39, h: 36, fnDisable: false, kind: 'key' },
];

export const XS75T_KEY_BY_INDEX = new Map(XS75T_KEYS.map((k) => [k.keyIndex, k]));

export const XS75T_ZONES = {
  wasd: [39, 56, 57, 58],
  arrows: [101, 99, 100, 102],
  numbers: [20, 21, 22, 23, 24, 25, 26, 27, 28, 29],
  fnRow: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13],
  modifiers: [55, 73, 84, 91, 92, 93, 95, 96, 98, 103, 85, 37, 1],
} as const;
