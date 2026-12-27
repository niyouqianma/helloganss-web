import React from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { XS75T_MODEL, type KeyboardModelDef } from '../data/devices';
import type { Xs75tKeyDef } from '../data/xs75tLayout';
import type { KeyAction, MacroDef } from '../hid/types';
import { formatActionShort } from '../utils/keyDisplay';

interface KeyboardCanvasProps {
  model?: KeyboardModelDef;
  mode: 'keymap' | 'rgb';
  selectedKeyIndex?: number | null;
  highlightKeyIndices?: number[];
  layerActions?: Record<number, KeyAction>;
  rgbColors?: Record<number, string>;
  macros?: MacroDef[];
  lcdPreviewUrl?: string | null;
  accentColor?: string;
  stageBadge?: string;
  hintText?: string;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  onSelectKey?: (key: Xs75tKeyDef) => void;
  onPaintKey?: (key: Xs75tKeyDef) => void;
  onClickRgbKey?: (key: Xs75tKeyDef) => void;
  isPaintingRef?: React.MutableRefObject<boolean>;
}

const SHORT_NAMES: Record<string, string> = {
  Backspace: '⌫',
  CapsLock: 'Caps',
  Delete: 'Del',
  Shift_L: 'Shift',
  Shift_R: 'Shift',
  Ctrl_L: 'Ctrl',
  Ctrl_R: 'Ctrl',
  Alt_L: 'Alt',
  Alt_R: 'Alt',
  Win_L: 'Win',
  Space: '',
  'Vol -': '−',
  'Vol +': '+',
  'Vol Mute': '🔇',
  'Speed-': '‹',
  'Speed+': '›',
  'Brightness+': 'ˆ',
  'Brightness-': 'ˇ',
  Enter: 'Enter',
  '//': '/',
};

export const KeyboardCanvas: React.FC<KeyboardCanvasProps> = ({
  model = XS75T_MODEL,
  mode,
  selectedKeyIndex,
  highlightKeyIndices = [],
  layerActions = {},
  rgbColors = {},
  macros = [],
  lcdPreviewUrl,
  accentColor = '#22d3ee',
  stageBadge,
  hintText,
  collapsed = false,
  onToggleCollapse,
  onSelectKey,
  onPaintKey,
  onClickRgbKey,
  isPaintingRef,
}) => {
  const [clock, setClock] = React.useState(() => new Date());
  React.useEffect(() => {
    const id = setInterval(() => setClock(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const highlightSet = React.useMemo(() => new Set(highlightKeyIndices), [highlightKeyIndices]);

  const handleKeyPointerDown = (e: React.PointerEvent, k: Xs75tKeyDef) => {
    if (mode === 'rgb') {
      e.preventDefault();
      if (isPaintingRef) isPaintingRef.current = true;
      onPaintKey?.(k);
      onClickRgbKey?.(k);
    } else {
      onSelectKey?.(k);
    }
  };

  const handleKeyPointerEnter = (k: Xs75tKeyDef) => {
    if (mode === 'rgb' && isPaintingRef?.current) {
      onPaintKey?.(k);
    }
  };

  const timeStr = clock.toTimeString().slice(0, 8);
  const dateStr = `${clock.getMonth() + 1}/${clock.getDate()}`;

  return (
    <div
      className={`select-none rounded-2xl border border-zinc-800 bg-gradient-to-b from-zinc-900 to-zinc-950 shadow-2xl shadow-black/60 ${
        collapsed ? 'px-3 py-2.5 sm:px-4' : 'p-3 sm:p-4'
      }`}
      onPointerUp={() => {
        if (isPaintingRef) isPaintingRef.current = false;
      }}
      onPointerLeave={() => {
        if (isPaintingRef) isPaintingRef.current = false;
      }}
    >
      <div className={`${collapsed ? '' : 'mb-2'} flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-zinc-500`}>
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono tracking-wider uppercase text-zinc-400">
            {model.name} · {model.subtitle}
          </span>
          {model.source === 'custom-xml' ? (
            <span className="rounded border border-violet-500/40 bg-violet-500/15 px-1.5 py-0.5 text-[10px] font-medium text-violet-200">
              XML 动态生成
            </span>
          ) : model.verified ? (
            <span className="rounded border border-emerald-500/40 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-medium text-emerald-300">
              已实测
            </span>
          ) : (
            <span className="rounded border border-amber-500/40 bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-medium text-amber-300">
              待实测
            </span>
          )}
          {stageBadge && (
            <span className="rounded-md border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 text-[10px] font-medium text-cyan-300">
              {stageBadge}
            </span>
          )}
        </div>
        <div className="flex items-center gap-3">
          {!collapsed && (
            <span className="hidden sm:inline">
              {hintText ?? (mode === 'rgb' ? '点击或按住拖拽涂色灯珠' : '点击任意按键、旋钮或摇杆进行映射')}
            </span>
          )}
          {onToggleCollapse && (
            <button
              type="button"
              onClick={onToggleCollapse}
              className="flex items-center gap-1 rounded-md border border-zinc-700/80 bg-zinc-900 px-2 py-1 text-[11px] font-medium text-zinc-300 transition hover:border-cyan-500/50 hover:text-cyan-200"
            >
              {collapsed ? (
                <>
                  <ChevronDown className="h-3.5 w-3.5" />
                  展开模拟键盘
                </>
              ) : (
                <>
                  <ChevronUp className="h-3.5 w-3.5" />
                  收起模拟键盘
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {!collapsed && (
        /* Responsive aspect-ratio board container matching official coordinates */
        <div
          className="relative mx-auto w-full max-w-[1040px] overflow-hidden rounded-xl border border-zinc-800/90 bg-zinc-950/90 shadow-inner"
          style={{ aspectRatio: `${model.board.width} / ${model.board.height}` }}
        >
          {/* Subtle chassis grid & accent edge */}
          <div
            className="pointer-events-none absolute inset-0 opacity-20"
            style={{
              backgroundImage:
                'radial-gradient(circle at 1px 1px, rgba(113,113,122,0.5) 1px, transparent 0)',
              backgroundSize: '20px 20px',
            }}
          />

          {/* Visual Rotary Knob Ring (model-conditional) */}
          {model.decor?.knobRing && (
            <div
              className="pointer-events-none absolute rounded-full border-2 border-zinc-600/80 bg-gradient-to-br from-zinc-700 to-zinc-900 shadow-lg"
              style={{
                left: `${(model.decor.knobRing.x / model.board.width) * 100}%`,
                top: `${(model.decor.knobRing.y / model.board.height) * 100}%`,
                width: `${(model.decor.knobRing.w / model.board.width) * 100}%`,
                height: `${(model.decor.knobRing.h / model.board.height) * 100}%`,
              }}
            />
          )}

          {/* Dedicated decorative TFT mini-status screen (model-conditional) */}
          {model.lcd.enabled && model.decor?.tftMini && (
            <div
              className="pointer-events-none absolute flex items-center justify-center overflow-hidden rounded border border-zinc-700/80 bg-black/95 shadow-inner"
              style={{
                left: `${(model.decor.tftMini.x / model.board.width) * 100}%`,
                top: `${(model.decor.tftMini.y / model.board.height) * 100}%`,
                width: `${(model.decor.tftMini.w / model.board.width) * 100}%`,
                height: `${(model.decor.tftMini.h / model.board.height) * 100}%`,
              }}
            >
              {lcdPreviewUrl ? (
                <img src={lcdPreviewUrl} alt="TFT" className="h-full w-full object-cover" />
              ) : (
                <div className="flex flex-col items-center justify-center leading-none text-cyan-300">
                  <span className="font-mono text-[clamp(6px,0.75vw,10px)] font-bold">{timeStr.slice(0, 5)}</span>
                  <span className="font-mono text-[clamp(5px,0.55vw,8px)] text-zinc-400">{dateStr}</span>
                </div>
              )}
            </div>
          )}

          {/* Visual 5-Way Joystick Ring (model-conditional) */}
          {model.decor?.joystickRing && (
            <div
              className="pointer-events-none absolute rounded-full border border-zinc-700 bg-zinc-900/90 shadow-inner"
              style={{
                left: `${(model.decor.joystickRing.x / model.board.width) * 100}%`,
                top: `${(model.decor.joystickRing.y / model.board.height) * 100}%`,
                width: `${(model.decor.joystickRing.w / model.board.width) * 100}%`,
                height: `${(model.decor.joystickRing.h / model.board.height) * 100}%`,
              }}
            />
          )}

          {/* Render all keys for the active keyboard model */}
          {model.keys.map((k) => {
            const action = layerActions[k.keyIndex];
            const isModified = !!action && action.type !== 'default';
            const isDisabled = action?.type === 'disable';
            const isSelected = selectedKeyIndex === k.keyIndex;
            const isHighlighted = highlightSet.has(k.keyIndex);
            const mappedText = mode === 'keymap' ? formatActionShort(action, macros) : '';
            const ledHex = rgbColors[k.lightIndex] || '#000000';
            const ledOn = mode === 'rgb' && ledHex !== '#000000';
            const isTiny = k.kind === 'knob' || k.kind === 'joystick';

            const label =
              k.kind === 'joystick' && k.name === 'Enter'
                ? '●'
                : SHORT_NAMES[k.name] !== undefined
                  ? SHORT_NAMES[k.name]
                  : k.name;

            const style: React.CSSProperties = {
              left: `${(k.x / model.board.width) * 100}%`,
              top: `${(k.y / model.board.height) * 100}%`,
              width: `${(k.w / model.board.width) * 100}%`,
              height: `${(k.h / model.board.height) * 100}%`,
            };

            if (isHighlighted) {
              style.borderColor = '#fbbf24';
              style.boxShadow = '0 0 0 2px rgba(251,191,36,0.55), 0 0 16px rgba(245,158,11,0.45)';
              style.backgroundColor = mode === 'rgb' && ledOn ? `${ledHex}44` : 'rgba(245,158,11,0.22)';
            } else if (mode === 'rgb') {
              style.borderColor = ledOn ? ledHex : 'rgba(63,63,70,0.9)';
              style.boxShadow = ledOn ? `0 0 12px ${ledHex}66, inset 0 0 8px ${ledHex}33` : undefined;
              style.backgroundColor = ledOn ? `${ledHex}26` : 'rgba(24,24,27,0.95)';
            } else if (isSelected) {
              style.borderColor = accentColor;
              style.boxShadow = `0 0 0 2px ${accentColor}55, 0 0 14px ${accentColor}33`;
            }

            return (
              <button
                key={k.keyIndex}
                type="button"
                style={style}
                title={`${k.desc} (keyIndex=${k.keyIndex}, light=${k.lightIndex})${mappedText ? ` → ${mappedText}` : ''}`}
                onPointerDown={(e) => handleKeyPointerDown(e, k)}
                onPointerEnter={() => handleKeyPointerEnter(k)}
                className={`keycap-transition absolute flex flex-col items-center justify-center overflow-hidden border text-center leading-tight active:scale-95 ${
                  isTiny ? 'rounded-full' : 'rounded-md'
                } ${
                  isHighlighted
                    ? 'z-10 text-amber-100 ring-1 ring-amber-400/60'
                    : mode === 'rgb'
                      ? 'text-zinc-200 hover:brightness-125'
                      : isSelected
                        ? 'z-10 bg-zinc-800 text-white'
                        : isDisabled
                          ? 'border-rose-500/50 bg-rose-950/40 text-rose-300'
                          : isModified
                            ? 'border-cyan-500/60 bg-cyan-950/45 text-cyan-100 hover:bg-cyan-900/50'
                            : 'border-zinc-700/80 bg-zinc-800/85 text-zinc-200 hover:border-zinc-500 hover:bg-zinc-700/85'
                }`}
              >
                <span
                  className={`truncate px-0.5 font-medium ${
                    isTiny ? 'text-[clamp(6px,0.7vw,10px)]' : 'text-[clamp(6px,0.85vw,12px)]'
                  }`}
                >
                  {label}
                </span>
                {mappedText && !isTiny && (
                  <span className="max-w-full truncate px-0.5 text-[clamp(5px,0.6vw,9px)] font-semibold text-cyan-300">
                    {mappedText}
                  </span>
                )}
                {mappedText && isTiny && (
                  <span className="absolute -top-0.5 -right-0.5 h-1.5 w-1.5 rounded-full bg-cyan-400" />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
