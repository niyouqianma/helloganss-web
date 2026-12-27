import React from 'react';
import { Eraser, PaintBucket, Plus, Send, Sun, Trash2 } from 'lucide-react';
import { computeZonesForKeys, type KeyboardModelDef } from '../data/devices';
import { DEFAULT_COLOR_SWATCHES } from '../data/lightingModes';
import type { TransportMode, UserRgbPreset } from '../hid/types';

interface UserLightTabProps {
  model: KeyboardModelDef;
  mode: TransportMode;
  brightness: number;
  presets: UserRgbPreset[];
  activePresetId: string;
  busy: boolean;
  brushColor: string;
  eraser: boolean;
  onChangeBrushColor: (hex: string) => void;
  onChangeEraser: (v: boolean) => void;
  onChangeBrightness: (b: number) => void;
  onSelectPreset: (id: string) => void;
  onCreatePreset: (name: string) => void;
  onDeletePreset: (id: string) => void;
  onUpdateColors: (colors: Record<number, string>) => void;
  onApply: () => void;
}

export const UserLightTab: React.FC<UserLightTabProps> = ({
  model,
  mode,
  brightness,
  presets,
  activePresetId,
  busy,
  brushColor,
  eraser,
  onChangeBrushColor,
  onChangeEraser,
  onChangeBrightness,
  onSelectPreset,
  onCreatePreset,
  onDeletePreset,
  onUpdateColors,
  onApply,
}) => {
  const [newName, setNewName] = React.useState('');
  const zones = React.useMemo(() => computeZonesForKeys(model.keys), [model.keys]);

  const activePreset = presets.find((p) => p.id === activePresetId) ?? presets[0];
  const colors = activePreset?.colors ?? {};

  const paintZone = (indices: readonly number[], hex: string) => {
    const next = { ...colors };
    for (const idx of indices) next[idx] = hex;
    onUpdateColors(next);
  };

  const paintAll = (hex: string) => {
    const next: Record<number, string> = {};
    for (const k of model.keys) next[k.lightIndex] = hex;
    onUpdateColors(next);
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-zinc-900/75 px-4 py-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <input
              type="color"
              value={brushColor}
              onChange={(e) => {
                onChangeBrushColor(e.target.value);
                onChangeEraser(false);
              }}
              className="h-8 w-10 cursor-pointer rounded border border-zinc-700 bg-zinc-950"
            />
            <div className="flex flex-wrap gap-1">
              {DEFAULT_COLOR_SWATCHES.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => {
                    onChangeBrushColor(hex);
                    onChangeEraser(false);
                  }}
                  style={{ backgroundColor: hex }}
                  className={`h-5 w-5 rounded border ${
                    !eraser && brushColor.toLowerCase() === hex.toLowerCase()
                      ? 'scale-110 border-white ring-2 ring-cyan-400/50'
                      : 'border-zinc-700'
                  }`}
                />
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => onChangeEraser(!eraser)}
            className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
              eraser
                ? 'border-rose-500 bg-rose-500/20 text-rose-200'
                : 'border-zinc-700 bg-zinc-950 text-zinc-300'
            }`}
          >
            <Eraser className="h-3.5 w-3.5" />
            橡皮擦
          </button>

          <button
            type="button"
            onClick={() => paintAll(brushColor)}
            className="flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-300 hover:border-cyan-500/50"
          >
            <PaintBucket className="h-3.5 w-3.5" />
            填充全键
          </button>
        </div>

        <div className="flex items-center gap-3">
          <label className="flex items-center gap-2 text-xs text-zinc-300">
            <Sun className="h-3.5 w-3.5 text-amber-400" />
            <input
              type="range"
              min={0}
              max={5}
              value={brightness}
              onChange={(e) => onChangeBrightness(Number(e.target.value))}
              className="studio-slider w-24"
            />
            <span className="font-mono text-cyan-300">{brightness}/5</span>
          </label>
          <button
            type="button"
            disabled={mode === 'disconnected' || busy}
            onClick={onApply}
            className="flex items-center gap-1.5 rounded-lg bg-cyan-500 px-4 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-cyan-400 disabled:opacity-40"
          >
            <Send className="h-3.5 w-3.5" />
            写入自定义灯光
          </button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {/* Quick Zones */}
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/75 p-4">
          <h3 className="mb-3 text-xs font-semibold text-zinc-300">快速分区填色（使用当前画笔颜色）</h3>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => paintZone(zones.wasd, brushColor)}
              className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs text-zinc-200 hover:border-cyan-500/60"
            >
              WASD
            </button>
            <button
              type="button"
              onClick={() => paintZone(zones.arrows, brushColor)}
              className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs text-zinc-200 hover:border-cyan-500/60"
            >
              方向键
            </button>
            <button
              type="button"
              onClick={() => paintZone(zones.numbers, brushColor)}
              className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs text-zinc-200 hover:border-cyan-500/60"
            >
              数字区 1–0
            </button>
            <button
              type="button"
              onClick={() => paintZone(zones.fnRow, brushColor)}
              className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs text-zinc-200 hover:border-cyan-500/60"
            >
              F1–F12
            </button>
            {zones.numpad.length > 0 && (
              <button
                type="button"
                onClick={() => paintZone(zones.numpad, brushColor)}
                className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs text-zinc-200 hover:border-cyan-500/60"
              >
                数字小键盘
              </button>
            )}
            <button
              type="button"
              onClick={() => paintZone(zones.modifiers, brushColor)}
              className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs text-zinc-200 hover:border-cyan-500/60"
            >
              功能修饰键
            </button>
            <button
              type="button"
              onClick={() => paintAll('#000000')}
              className="rounded-lg border border-rose-500/40 bg-rose-950/30 px-3 py-1.5 text-xs text-rose-200 hover:bg-rose-950/60"
            >
              全部熄灭
            </button>
          </div>
        </div>

        {/* Presets */}
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/75 p-4">
          <h3 className="mb-3 text-xs font-semibold text-zinc-300">本地灯光方案（保存在浏览器）</h3>
          <div className="mb-3 flex flex-wrap gap-2">
            {presets.map((p) => (
              <div
                key={p.id}
                className={`flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs ${
                  p.id === activePreset?.id
                    ? 'border-cyan-500 bg-cyan-500/15 text-cyan-200'
                    : 'border-zinc-800 bg-zinc-950 text-zinc-300'
                }`}
              >
                <button type="button" onClick={() => onSelectPreset(p.id)}>
                  {p.name}
                </button>
                {presets.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onDeletePreset(p.id)}
                    className="ml-1 text-zinc-500 hover:text-rose-400"
                    title="删除方案"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                )}
              </div>
            ))}
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="新建方案名称"
              className="flex-1 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs text-zinc-100 outline-none focus:border-cyan-500"
            />
            <button
              type="button"
              onClick={() => {
                if (!newName.trim()) return;
                onCreatePreset(newName.trim());
                setNewName('');
              }}
              className="flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-xs text-zinc-100 hover:border-cyan-500"
            >
              <Plus className="h-3.5 w-3.5" />
              保存
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
