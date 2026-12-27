import { HID_CODE_TO_LABEL, HID_MODIFIERS, MEDIA_ACTIONS, MOUSE_ACTIONS, WIN_SHORTCUTS } from '../data/keycodes';
import type { KeyAction, MacroDef } from '../hid/types';

export function formatActionShort(action: KeyAction | undefined, macros: MacroDef[] = []): string {
  if (!action || action.type === 'default') return '';
  switch (action.type) {
    case 'disable':
      return '禁用';
    case 'key': {
      const mods = HID_MODIFIERS.filter((m) => (action.modifiers & m.bit) !== 0).map((m) => m.label.replace(/^L|^R/, ''));
      const key = HID_CODE_TO_LABEL.get(action.hidCode) ?? `0x${action.hidCode.toString(16)}`;
      return [...mods, key].join('+');
    }
    case 'multikey': {
      const parts = [action.code1, action.code2, action.code3]
        .filter((c) => c > 0)
        .map((c) => HID_CODE_TO_LABEL.get(c) ?? `0x${c.toString(16)}`);
      return parts.join('+');
    }
    case 'mouse':
      return MOUSE_ACTIONS.find((m) => m.id === action.mouseId)?.label ?? '鼠标';
    case 'media':
      return (
        action.label ||
        MEDIA_ACTIONS.find((m) => m.usage16 === action.usage16)?.label ||
        `0x${action.usage16.toString(16)}`
      );
    case 'winShortcut':
      return WIN_SHORTCUTS.find((s) => s.id === action.shortcutId)?.label.split(' ')[0] ?? '快捷';
    case 'macro': {
      const m = macros[action.macroIndex];
      return m ? `宏:${m.name}` : `宏#${action.macroIndex + 1}`;
    }
  }
}

export function formatModifiers(mask: number): string {
  return HID_MODIFIERS.filter((m) => (mask & m.bit) !== 0)
    .map((m) => m.label)
    .join(' + ');
}
