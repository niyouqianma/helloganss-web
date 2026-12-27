import React from 'react';
import { Play, Radio, Square, Sun, Zap } from 'lucide-react';
import type { KeyboardModelDef } from '../data/devices';
import { DEFAULT_COLOR_SWATCHES } from '../data/lightingModes';
import { REALTIME_LIGHT_MODES, hslToRgb, scaleRgb } from '../data/musicModes';
import { hexToRgb, rgbToHex } from '../hid/protocol';
import type { RealtimeLightConfig, TransportMode, Xs75tTransport } from '../hid/types';

interface RealtimeLightTabProps {
  model: KeyboardModelDef;
  mode: TransportMode;
  config: RealtimeLightConfig;
  getTransport: () => Xs75tTransport | null;
  onChange: (cfg: RealtimeLightConfig) => void;
  onPreviewColors: (colors: Record<number, string>) => void;
}

export const RealtimeLightTab: React.FC<RealtimeLightTabProps> = ({
  model,
  mode,
  config,
  getTransport,
  onChange,
  onPreviewColors,
}) => {
  const [running, setRunning] = React.useState(false);
  const cfgRef = React.useRef(config);
  cfgRef.current = config;
  const modelRef = React.useRef(model);
  modelRef.current = model;
  const runningRef = React.useRef(running);
  runningRef.current = running;
  const onPreviewRef = React.useRef(onPreviewColors);
  onPreviewRef.current = onPreviewColors;
  const lastSendRef = React.useRef(0);

  // Auto-animate preview on the persistent top keyboard; stream to hardware only when running
  React.useEffect(() => {
    const startMs = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const c = cfgRef.current;
      const m = modelRef.current;
      const spd = 0.4 + c.speed * 0.45;
      const t = ((now - startMs) / 1000) * spd;
      const bri = c.brightness / 5;
      const baseRgb = hexToRgb(c.color);

      const nextColors: Record<number, string> = {};
      const entries: Array<[number, number, number, number]> = [];

      for (const k of m.keys) {
        const u = k.col / Math.max(1, m.board.cols - 1);
        const v = k.row / Math.max(1, m.board.rows - 1);
        const dx = u - 0.5;
        const dy = v - 0.5;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const angle = Math.atan2(dy, dx);

        let rgb: [number, number, number] = [0, 0, 0];
        switch (c.mode) {
          case 0: // 关闭灯光
            rgb = [0, 0, 0];
            break;
          case 1: // 静态恒亮
            rgb = c.colorful ? hslToRgb(u * 360, 1, 0.5) : baseRgb;
            break;
          case 2: { // 繁星点点
            const twinkle = Math.pow(Math.max(0, Math.sin(t * 2.5 + k.lightIndex * 1.7)), 6);
            rgb = scaleRgb(c.colorful ? hslToRgb(k.lightIndex * 37 + t * 40, 1, 0.55) : baseRgb, twinkle);
            break;
          }
          case 3: { // 漫天飞舞
            const flutter = 0.5 + 0.5 * Math.sin(t * 3 + k.col * 1.3 - k.row * 2.1);
            rgb = scaleRgb(c.colorful ? hslToRgb(t * 60 + k.col * 28 + k.row * 40, 1, 0.55) : baseRgb, flutter);
            break;
          }
          case 4: { // 动态呼吸
            const pulse = 0.1 + 0.9 * (0.5 + 0.5 * Math.sin(t * 2.2));
            rgb = scaleRgb(c.colorful ? hslToRgb(t * 35, 1, 0.5) : baseRgb, pulse);
            break;
          }
          case 5: { // 彩泉涌动
            const ring = 0.5 + 0.5 * Math.sin(dist * 16 - t * 4.5);
            rgb = scaleRgb(c.colorful ? hslToRgb(dist * 320 - t * 90, 1, 0.52) : baseRgb, ring);
            break;
          }
          case 6: { // 多彩纵横
            rgb = hslToRgb((u + v) * 240 + t * 90, 1, 0.5);
            break;
          }
          case 7: { // 随波逐流
            rgb = hslToRgb(u * 320 - t * 100, 1, 0.5);
            break;
          }
          case 8: { // 峰回路转
            rgb = hslToRgb(((angle + Math.PI) / (Math.PI * 2)) * 360 + t * 120, 1, 0.5);
            break;
          }
        }

        const out = scaleRgb(rgb, bri);
        nextColors[k.lightIndex] = rgbToHex(out[0], out[1], out[2]);
        entries.push([k.lightIndex, out[0], out[1], out[2]]);
      }

      onPreviewRef.current(nextColors);

      if (runningRef.current) {
        const transport = getTransport();
        if (transport && now - lastSendRef.current >= 50) {
          lastSendRef.current = now;
          if (transport.status.mode === 'usb' || transport.status.mode === 'demo') {
            void transport.sendRealtimeRgbFrame(entries);
          }
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [getTransport]);

  const activeDef = REALTIME_LIGHT_MODES.find((m) => m.id === config.mode);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-zinc-900/75 px-4 py-3">
        <div className="flex items-center gap-2 text-xs text-zinc-300">
          <Radio className={`h-4 w-4 ${running ? 'animate-pulse text-emerald-400' : 'text-cyan-400'}`} />
          <span>
            实时灯效（9 种软件逐帧驱动模式）
            {mode === 'w24g' && (
              <span className="ml-2 text-amber-300">· 2.4G 模式仅支持网页预览，实时下发需插 USB 有线</span>
            )}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setRunning((r) => !r)}
          className={`flex items-center gap-1.5 rounded-lg px-4 py-1.5 text-xs font-semibold transition ${
            running ? 'bg-rose-500 text-white hover:bg-rose-400' : 'bg-cyan-500 text-zinc-950 hover:bg-cyan-400'
          }`}
        >
          {running ? <Square className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          {running ? '停止实时推流' : mode === 'usb' ? '启动 USB 实时灯效' : '开始硬件推流 (演示/USB)'}
        </button>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
        <div className="grid grid-cols-3 gap-2.5 rounded-xl border border-zinc-800 bg-zinc-900/75 p-4">
          {REALTIME_LIGHT_MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => onChange({ ...config, mode: m.id })}
              className={`flex flex-col items-start rounded-xl border p-3 text-left transition ${
                config.mode === m.id
                  ? 'border-cyan-400 bg-cyan-500/15 text-cyan-100'
                  : 'border-zinc-800 bg-zinc-950/70 text-zinc-300 hover:border-zinc-600'
              }`}
            >
              <span className="text-xs font-semibold">{m.name}</span>
              <span className="text-[10px] text-zinc-500">{m.nameEn}</span>
            </button>
          ))}
        </div>

        <div className="space-y-4 rounded-xl border border-zinc-800 bg-zinc-900/75 p-5">
          <div>
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <span className="flex items-center gap-1.5 text-zinc-300">
                <Sun className="h-3.5 w-3.5 text-amber-400" /> 亮度
              </span>
              <span className="font-mono text-cyan-300">{config.brightness} / 5</span>
            </div>
            <input
              type="range"
              min={0}
              max={5}
              value={config.brightness}
              onChange={(e) => onChange({ ...config, brightness: Number(e.target.value) })}
              className="studio-slider w-full"
            />
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <span className="flex items-center gap-1.5 text-zinc-300">
                <Zap className="h-3.5 w-3.5 text-cyan-400" /> 速度
              </span>
              <span className="font-mono text-cyan-300">{config.speed} / 5</span>
            </div>
            <input
              type="range"
              min={1}
              max={5}
              value={config.speed}
              onChange={(e) => onChange({ ...config, speed: Number(e.target.value) })}
              className="studio-slider w-full"
            />
          </div>

          {activeDef?.supportsColor && (
            <>
              <label className="flex cursor-pointer items-center justify-between rounded-lg border border-zinc-800 bg-zinc-950/70 px-3 py-2 text-xs">
                <span className="text-zinc-200">多彩渐变</span>
                <input
                  type="checkbox"
                  checked={config.colorful}
                  onChange={(e) => onChange({ ...config, colorful: e.target.checked })}
                  className="accent-cyan-400"
                />
              </label>

              <div className={config.colorful ? 'opacity-50' : ''}>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={config.color}
                    onChange={(e) => onChange({ ...config, color: e.target.value, colorful: false })}
                    className="h-8 w-10 rounded border border-zinc-700 bg-zinc-950"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {DEFAULT_COLOR_SWATCHES.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => onChange({ ...config, color: hex, colorful: false })}
                        style={{ backgroundColor: hex }}
                        className="h-5 w-5 rounded border border-zinc-700"
                      />
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
