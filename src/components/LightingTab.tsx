import React from 'react';
import { ArrowLeft, ArrowRight, ArrowDown, ArrowUp, Palette, Send, Sun, Zap } from 'lucide-react';
import {
  DEFAULT_COLOR_SWATCHES,
  LIGHTING_MODES,
  LIGHTING_MODE_MAP,
  LIGHT_CAP,
} from '../data/lightingModes';
import type { LightingConfig, TransportMode } from '../hid/types';

interface LightingTabProps {
  mode: TransportMode;
  config: LightingConfig;
  busy: boolean;
  onChange: (cfg: LightingConfig) => void;
  onApply: () => void;
}

export const LightingTab: React.FC<LightingTabProps> = ({
  mode,
  config,
  busy,
  onChange,
  onApply,
}) => {
  const def = LIGHTING_MODE_MAP.get(config.mode);
  const cap = def?.cap ?? 0;
  const hasBri = (cap & LIGHT_CAP.BRIGHTNESS) !== 0;
  const hasSpd = (cap & LIGHT_CAP.SPEED) !== 0;
  const hasLr = (cap & LIGHT_CAP.DIR_LR) !== 0;
  const hasUd = (cap & LIGHT_CAP.DIR_UD) !== 0;
  const hasColor = (cap & LIGHT_CAP.COLOR) !== 0;
  const hasColorful = (cap & LIGHT_CAP.COLORFUL) !== 0;

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
      {/* Mode Grid */}
      <div className="rounded-xl border border-zinc-800 bg-zinc-900/75 p-4 sm:p-5">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-zinc-100">内置灯光模式（20 种）</h2>
            <p className="text-xs text-zinc-400">选择后调节右侧参数并点击应用到键盘</p>
          </div>
          <span className="rounded-md bg-zinc-800 px-2 py-0.5 font-mono text-[11px] text-cyan-300">
            Mode #{config.mode}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 md:grid-cols-5">
          {LIGHTING_MODES.map((m) => {
            const active = m.id === config.mode;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => onChange({ ...config, mode: m.id })}
                className={`group flex flex-col items-start rounded-xl border p-3 text-left transition ${
                  active
                    ? 'border-cyan-400 bg-cyan-500/15 text-cyan-100 shadow-lg shadow-cyan-950/50'
                    : 'border-zinc-800 bg-zinc-950/70 text-zinc-300 hover:border-zinc-600 hover:bg-zinc-900'
                }`}
              >
                <span className="mb-1 flex w-full items-center justify-between">
                  <span
                    className={`h-2 w-2 rounded-full ${
                      m.id === 0
                        ? 'bg-zinc-600'
                        : active
                          ? 'bg-cyan-400 shadow-[0_0_8px_#22d3ee]'
                          : 'bg-zinc-500 group-hover:bg-cyan-400/70'
                    }`}
                  />
                  <span className="font-mono text-[10px] text-zinc-500">{m.id}</span>
                </span>
                <span className="text-xs font-semibold">{m.name}</span>
                <span className="text-[10px] text-zinc-500">{m.nameEn}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Controls Panel */}
      <div className="flex flex-col gap-4 rounded-xl border border-zinc-800 bg-zinc-900/75 p-5">
        <div>
          <h3 className="text-sm font-semibold text-zinc-100">{def?.name ?? '灯光参数'}</h3>
          <p className="text-xs text-zinc-400">{def?.nameEn}</p>
        </div>

        {config.mode === 0 ? (
          <div className="rounded-lg border border-zinc-800 bg-zinc-950/70 p-4 text-xs text-zinc-400">
            关闭全部背光灯珠（节省无线续航）。
          </div>
        ) : (
          <div className="space-y-4">
            {hasBri && (
              <div>
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1.5 text-zinc-300">
                    <Sun className="h-3.5 w-3.5 text-amber-400" />
                    灯光亮度
                  </span>
                  <span className="font-mono text-cyan-300">{config.brightness} / 5</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={5}
                  step={1}
                  value={config.brightness}
                  onChange={(e) => onChange({ ...config, brightness: Number(e.target.value) })}
                  className="studio-slider w-full"
                />
              </div>
            )}

            {hasSpd && (
              <div>
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1.5 text-zinc-300">
                    <Zap className="h-3.5 w-3.5 text-cyan-400" />
                    动画速度
                  </span>
                  <span className="font-mono text-cyan-300">{config.speed} / 5</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={5}
                  step={1}
                  value={config.speed}
                  onChange={(e) => onChange({ ...config, speed: Number(e.target.value) })}
                  className="studio-slider w-full"
                />
              </div>
            )}

            {(hasLr || hasUd) && (
              <div>
                <div className="mb-1.5 text-xs text-zinc-300">流动方向</div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => onChange({ ...config, direction: 0 })}
                    className={`flex items-center justify-center gap-1.5 rounded-lg border py-2 text-xs font-medium ${
                      config.direction === 0
                        ? 'border-cyan-500 bg-cyan-500/15 text-cyan-200'
                        : 'border-zinc-800 bg-zinc-950 text-zinc-400'
                    }`}
                  >
                    {hasUd ? <ArrowUp className="h-3.5 w-3.5" /> : <ArrowLeft className="h-3.5 w-3.5" />}
                    {hasUd ? '向上' : '向左'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onChange({ ...config, direction: 1 })}
                    className={`flex items-center justify-center gap-1.5 rounded-lg border py-2 text-xs font-medium ${
                      config.direction === 1
                        ? 'border-cyan-500 bg-cyan-500/15 text-cyan-200'
                        : 'border-zinc-800 bg-zinc-950 text-zinc-400'
                    }`}
                  >
                    {hasUd ? <ArrowDown className="h-3.5 w-3.5" /> : <ArrowRight className="h-3.5 w-3.5" />}
                    {hasUd ? '向下' : '向右'}
                  </button>
                </div>
              </div>
            )}

            {hasColorful && (
              <label className="flex cursor-pointer items-center justify-between rounded-lg border border-zinc-800 bg-zinc-950/70 px-3 py-2.5 text-xs">
                <span className="text-zinc-200">多彩幻彩循环</span>
                <input
                  type="checkbox"
                  checked={config.colorful}
                  onChange={(e) => onChange({ ...config, colorful: e.target.checked })}
                  className="h-4 w-4 accent-cyan-400"
                />
              </label>
            )}

            {hasColor && (
              <div className={config.colorful ? 'opacity-50' : ''}>
                <div className="mb-2 flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1.5 text-zinc-300">
                    <Palette className="h-3.5 w-3.5 text-pink-400" />
                    单色颜色
                  </span>
                  <span className="font-mono uppercase text-zinc-400">{config.color}</span>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={config.color}
                    onChange={(e) => onChange({ ...config, color: e.target.value, colorful: false })}
                    className="h-9 w-12 cursor-pointer rounded border border-zinc-700 bg-zinc-950"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {DEFAULT_COLOR_SWATCHES.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => onChange({ ...config, color: hex, colorful: false })}
                        style={{ backgroundColor: hex }}
                        className={`h-6 w-6 rounded-md border transition ${
                          config.color.toLowerCase() === hex.toLowerCase() && !config.colorful
                            ? 'scale-110 border-white ring-2 ring-cyan-400/50'
                            : 'border-zinc-700'
                        }`}
                      />
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        <div className="mt-auto pt-2">
          <button
            type="button"
            disabled={mode === 'disconnected' || busy}
            onClick={onApply}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-cyan-500 py-2.5 text-xs font-semibold text-zinc-950 shadow-sm shadow-cyan-500/20 hover:bg-cyan-400 disabled:opacity-40"
          >
            <Send className="h-3.5 w-3.5" />
            应用灯效到键盘
          </button>
        </div>
      </div>
    </div>
  );
};
