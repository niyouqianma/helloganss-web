import type { KeyboardModelDef, RectBox } from '../data/devices';
import type { KeyKind, Xs75tKeyDef } from '../data/xs75tLayout';
import { XS75T_PID, XS75T_VID } from '../hid/protocol';

const XML_ENTITY_MAP: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
};

function unescapeXml(value: string): string {
  return value.replace(/&(amp|lt|gt|quot|apos|#x[0-9a-fA-F]+|#[0-9]+);/g, (full, ent: string) => {
    if (ent in XML_ENTITY_MAP) return XML_ENTITY_MAP[ent];
    if (ent.startsWith('#x')) return String.fromCodePoint(parseInt(ent.slice(2), 16));
    if (ent.startsWith('#')) return String.fromCodePoint(parseInt(ent.slice(1), 10));
    return full;
  });
}

function parseAttributes(raw: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const attrRe = /([\w:-]+)\s*=\s*"([^"]*)"/g;
  let m: RegExpExecArray | null;
  while ((m = attrRe.exec(raw)) !== null) {
    attrs[m[1]] = unescapeXml(m[2]);
  }
  return attrs;
}

function getTagAttrs(xml: string, tagName: string): Record<string, string> {
  const re = new RegExp(`<${tagName}\\b([^>]*?)\\/?>`, 'i');
  const m = re.exec(xml);
  return m ? parseAttributes(m[1]) : {};
}

function parseIntAttr(attrs: Record<string, string>, key: string, fallback = 0): number {
  const raw = attrs[key];
  if (!raw) return fallback;
  const n = raw.toLowerCase().startsWith('0x') ? parseInt(raw, 16) : parseInt(raw, 10);
  return Number.isFinite(n) ? n : fallback;
}

function inferModelName(fileName?: string, imageAttr?: string): string {
  const source = (fileName || imageAttr || '').trim();
  if (!source) return 'CUSTOM';
  const base = source.split(/[/\\]/).pop() ?? source;
  const cleaned = base
    .replace(/\.(xml|png|jpg|jpeg)$/i, '')
    .replace(/-?(keyboard|layout)$/i, '')
    .trim();
  return cleaned ? cleaned.toUpperCase() : 'CUSTOM';
}

function classifyKeyKind(code: number, name: string, w: number, h: number): KeyKind {
  if (code === 0xd1 || code === 0xd2 || code === 0xd3 || /^vol\b/i.test(name)) {
    return 'knob';
  }
  if (
    w <= 18 &&
    h <= 18 &&
    /^(speed[-+]|brightness[-+]|enter)$/i.test(name.trim())
  ) {
    return 'joystick';
  }
  return 'key';
}

function inferTftMiniRect(keys: Xs75tKeyDef[]): RectBox | undefined {
  const row0 = keys
    .filter((k) => k.row === 0 && k.kind === 'key')
    .sort((a, b) => a.x - b.x);
  if (row0.length < 2) return undefined;
  const first = row0[0];
  const second = row0[1];
  const gapStart = first.x + first.w + 4;
  const gapWidth = second.x - gapStart - 4;
  if (gapWidth >= 32) {
    return {
      x: gapStart,
      y: first.y,
      w: Math.min(gapWidth, 48),
      h: first.h,
    };
  }
  return undefined;
}

/**
 * Parses an official HelloGanss `*-keyboard.xml` layout file into a runtime KeyboardModelDef.
 * Pure string-based parser so it works identically in Browser and Node/Vitest.
 */
export function parseHelloGanssLayoutXml(xmlText: string, fileName?: string): KeyboardModelDef {
  if (!xmlText || !xmlText.includes('<key')) {
    throw new Error('未在 XML 中找到任何 <key> 按键定义，请确认选择的是官方 layouts/*-keyboard.xml 文件');
  }

  const menuAttrs = getTagAttrs(xmlText, 'menu');
  const screenAttrs = getTagAttrs(xmlText, 'screen');
  const boardAttrs = getTagAttrs(xmlText, 'Keyboard');

  const keys: Xs75tKeyDef[] = [];
  const keyRe = /<key\b([^>]*?)\/?>/gi;
  let m: RegExpExecArray | null;
  while ((m = keyRe.exec(xmlText)) !== null) {
    const attrs = parseAttributes(m[1]);
    if (!attrs.code || !attrs.key_index) continue;

    const code = parseIntAttr(attrs, 'code', 0);
    const rawName = attrs.name ?? attrs.desc ?? '';
    const rawDesc = attrs.desc ?? rawName;
    const name = code === 0x30 && rawName === '}}' ? ']}' : rawName;
    const desc = code === 0x30 && rawDesc === '}}' ? ']}' : rawDesc;

    const [rowStr, colStr] = (attrs.row_col ?? '0#0').split('#');
    const row = parseInt(rowStr, 10) || 0;
    const col = parseInt(colStr, 10) || 0;

    const x = parseIntAttr(attrs, 'rect_left', 0);
    const y = parseIntAttr(attrs, 'rect_top', 0);
    const w = parseIntAttr(attrs, 'rect_width', 36);
    const h = parseIntAttr(attrs, 'rect_height', 35);
    const keyIndex = parseIntAttr(attrs, 'key_index', 0);
    const lightIndex = parseIntAttr(attrs, 'light_index', keyIndex);
    const fnDisable = attrs.fnlayer_disable === '1';

    keys.push({
      code,
      name,
      desc,
      keyIndex,
      lightIndex,
      row,
      col,
      x,
      y,
      w,
      h,
      fnDisable,
      kind: classifyKeyKind(code, name, w, h),
    });
  }

  if (keys.length === 0) {
    throw new Error('XML 解析结果为空：未识别到有效的 <key code="..." key_index="..."/> 节点');
  }

  const maxRight = Math.max(800, ...keys.map((k) => k.x + k.w + 12));
  const maxBottom = Math.max(300, ...keys.map((k) => k.y + k.h + 12));
  const width = parseIntAttr(boardAttrs, 'width', maxRight);
  const height = parseIntAttr(boardAttrs, 'height', maxBottom);
  const cols = parseIntAttr(boardAttrs, 'col_count', Math.max(1, ...keys.map((k) => k.col + 1)));
  const rows = parseIntAttr(boardAttrs, 'row_count', Math.max(1, ...keys.map((k) => k.row + 1)));

  const hasScreenAttr = menuAttrs.screen;
  const lcdWidth = parseIntAttr(screenAttrs, 'width', 240);
  const lcdHeight = parseIntAttr(screenAttrs, 'height', 135);
  const lcdEnabled = hasScreenAttr ? hasScreenAttr === '1' : Boolean(screenAttrs.width && screenAttrs.height);

  const modelName = inferModelName(fileName, boardAttrs.image);
  const slug = modelName.toLowerCase().replace(/[^a-z0-9_-]+/g, '-') || 'custom';
  const tftMini = lcdEnabled ? inferTftMiniRect(keys) : undefined;
  const hasKnob = keys.some((k) => k.kind === 'knob');
  const hasJoystick = keys.some((k) => k.kind === 'joystick');

  const subtitleParts = [`${keys.length} 键`, 'XML 动态生成'];
  if (lcdEnabled) subtitleParts.push(`${lcdWidth}×${lcdHeight} TFT`);
  if (hasKnob) subtitleParts.push('旋钮');
  if (hasJoystick) subtitleParts.push('五向摇杆');

  return {
    id: `custom-${slug}`,
    name: modelName,
    subtitle: subtitleParts.join(' · '),
    verified: false,
    source: 'custom-xml',
    vid: XS75T_VID,
    pid: XS75T_PID,
    productMatchNames: [modelName.toLowerCase()],
    board: { width, height, cols, rows },
    lcd: {
      enabled: lcdEnabled,
      width: lcdWidth,
      height: lcdHeight,
      headerLength: parseIntAttr(screenAttrs, 'gif_headlength', 256),
      maxFrames: parseIntAttr(screenAttrs, 'gif_maxframes', 108),
    },
    decor: tftMini ? { tftMini } : undefined,
    keys,
  };
}

export function exportModelJson(model: KeyboardModelDef): void {
  const blob = new Blob([JSON.stringify(model, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `helloganss-layout-${model.name.toLowerCase().replace(/[^a-z0-9_-]+/g, '-')}.json`;
  a.click();
  URL.revokeObjectURL(url);
}
