import React from 'react';
import {
  Activity,
  Mic,
  MonitorUp,
  Pencil,
  Play,
  Plus,
  Square,
  Trash2,
} from 'lucide-react';
import type { KeyboardModelDef } from '../data/devices';
import {
  MUSIC_BACK_MODES,
  MUSIC_FORE_MODES,
  sampleSpectrumPalette,
  scaleRgb,
} from '../data/musicModes';
import { rgbToHex } from '../hid/protocol';
import type { MusicPreset, TransportMode, Xs75tTransport } from '../hid/types';

type AudioSource = 'demo' | 'display' | 'mic';

interface MusicTabProps {
  model: KeyboardModelDef;
  mode: TransportMode;
  presets: MusicPreset[];
  activePresetId: string;
  getTransport: () => Xs75tTransport | null;
  onChangePresets: (presets: MusicPreset[], activeId: string) => void;
  onPreviewColors: (colors: Record<number, string>) => void;
}

export const MusicTab: React.FC<MusicTabProps> = ({
  model,
  mode,
  presets,
  activePresetId,
  getTransport,
  onChangePresets,
  onPreviewColors,
}) => {
  const activePreset = presets.find((p) => p.id === activePresetId) ?? presets[0];
  const [source, setSource] = React.useState<AudioSource>('demo');
  const [running, setRunning] = React.useState(false);
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [editingName, setEditingName] = React.useState('');
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [levelPct, setLevelPct] = React.useState(0);

  const presetRef = React.useRef(activePreset);
  presetRef.current = activePreset;
  const modelRef = React.useRef(model);
  modelRef.current = model;
  const onPreviewRef = React.useRef(onPreviewColors);
  onPreviewRef.current = onPreviewColors;

  const audioCtxRef = React.useRef<AudioContext | null>(null);
  const analyserRef = React.useRef<AnalyserNode | null>(null);
  const streamRef = React.useRef<MediaStream | null>(null);
  const videoRef = React.useRef<HTMLVideoElement | null>(null);
  const sampleCanvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const rafRef = React.useRef<number>(0);
  const lastSendRef = React.useRef<number>(0);

  const stop = React.useCallback(() => {
    setRunning(false);
    setLevelPct(0);
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    analyserRef.current = null;
    if (videoRef.current) {
      videoRef.current.srcObject = null;
      videoRef.current = null;
    }
  }, []);

  React.useEffect(() => {
    return () => stop();
  }, [stop]);

  // Idle spectrum preview when not actively streaming audio
  React.useEffect(() => {
    if (running) return;
    const startMs = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const p = presetRef.current;
      const t = (now - startMs) / 1000;
      const cols21 = new Uint8Array(21);
      for (let c = 0; c < 21; c++) {
        const w =
          Math.abs(Math.sin(t * 2.1 + c * 0.4)) * 0.5 +
          Math.abs(Math.cos(t * 1.4 - c * 0.3)) * 0.3;
        const norm = Math.min(1, w * (0.35 + p.amplitude / 160));
        cols21[c] = Math.round(norm * 6);
      }

      const m = modelRef.current;
      const nextColors: Record<number, string> = {};
      const backScale = p.backBrightness / 100;
      for (const k of m.keys) {
        const colIdx = Math.min(20, Math.max(0, k.col));
        const colHeight = cols21[colIdx];
        const rowFromBottom = m.board.rows - 1 - k.row;
        let rgb: [number, number, number];
        if (rowFromBottom < colHeight) {
          rgb = sampleSpectrumPalette(p.foreMode, false, k.col, k.row, m.board.cols, m.board.rows, t);
        } else {
          const bg = sampleSpectrumPalette(p.backMode, true, k.col, k.row, m.board.cols, m.board.rows, t);
          rgb = scaleRgb(bg, backScale);
        }
        nextColors[k.lightIndex] = rgbToHex(rgb[0], rgb[1], rgb[2]);
      }
      onPreviewRef.current(nextColors);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [running]);

  const start = async () => {
    setErrorMsg(null);
    stop();

    try {
      if (source === 'display') {
        const stream = await navigator.mediaDevices.getDisplayMedia({
          video: true,
          audio: true,
        });
        streamRef.current = stream;

        // Attach video for Ambilight (屏光联动) sampling
        const video = document.createElement('video');
        video.muted = true;
        video.playsInline = true;
        video.srcObject = stream;
        await video.play().catch(() => {});
        videoRef.current = video;

        const audioTracks = stream.getAudioTracks();
        if (audioTracks.length > 0) {
          const ctx = new AudioContext();
          const srcNode = ctx.createMediaStreamSource(new MediaStream(audioTracks));
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 256;
          analyser.smoothingTimeConstant = 0.72;
          srcNode.connect(analyser);
          audioCtxRef.current = ctx;
          analyserRef.current = analyser;
        } else if (presetRef.current.foreMode !== 11) {
          setErrorMsg('未捕获到音频轨道（请在弹窗中勾选「共享系统音频/标签页音频」），将仅驱动屏光联动画面。');
        }

        // Stop gracefully if user ends screen sharing from browser bar
        stream.getVideoTracks()[0]?.addEventListener('ended', () => stop());
      } else if (source === 'mic') {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        streamRef.current = stream;
        const ctx = new AudioContext();
        const srcNode = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        analyser.smoothingTimeConstant = 0.72;
        srcNode.connect(analyser);
        audioCtxRef.current = ctx;
        analyserRef.current = analyser;
      }

      if (!sampleCanvasRef.current) {
        const c = document.createElement('canvas');
        c.width = modelRef.current.board.cols;
        c.height = modelRef.current.board.rows;
        sampleCanvasRef.current = c;
      }

      setRunning(true);
      const bins = new Uint8Array(128);
      const startTime = performance.now();

      const tick = (now: number) => {
        const p = presetRef.current;
        const t = (now - startTime) / 1000;
        const ampScale = Math.max(0.1, p.amplitude / 30);
        const cols21 = new Uint8Array(21);

        if (source === 'demo') {
          let sum = 0;
          for (let c = 0; c < 21; c++) {
            const w =
              Math.abs(Math.sin(t * 3.1 + c * 0.42)) * 0.55 +
              Math.abs(Math.sin(t * 5.7 - c * 0.25)) * 0.35 +
              Math.abs(Math.cos(t * 1.9 + c * 0.6)) * 0.25;
            const norm = Math.min(1, w * (0.45 + p.amplitude / 120));
            cols21[c] = Math.round(norm * 6);
            sum += norm;
          }
          setLevelPct(Math.round((sum / 21) * 100));
        } else if (analyserRef.current) {
          analyserRef.current.getByteFrequencyData(bins);
          let sum = 0;
          for (let c = 0; c < 21; c++) {
            const idx = Math.min(bins.length - 1, Math.floor((c / 21) * 48) + 1);
            const avg = (bins[idx] + (bins[Math.min(bins.length - 1, idx + 1)] ?? 0)) / 510;
            const norm = Math.min(1, avg * ampScale * 1.4);
            cols21[c] = Math.round(norm * 6);
            sum += norm;
          }
          setLevelPct(Math.round((sum / 21) * 100));
        }

        // Optional screen sampling for foreMode === 11 (屏光联动)
        const m = modelRef.current;
        let screenPixels: Uint8ClampedArray | null = null;
        if (p.foreMode === 11 && videoRef.current && videoRef.current.readyState >= 2 && sampleCanvasRef.current) {
          sampleCanvasRef.current.width = m.board.cols;
          sampleCanvasRef.current.height = m.board.rows;
          const sctx = sampleCanvasRef.current.getContext('2d', { willReadFrequently: true });
          if (sctx) {
            sctx.drawImage(videoRef.current, 0, 0, m.board.cols, m.board.rows);
            screenPixels = sctx.getImageData(0, 0, m.board.cols, m.board.rows).data;
          }
        }

        const nextColors: Record<number, string> = {};
        const entries: Array<[number, number, number, number]> = [];
        const backScale = p.backBrightness / 100;

        for (const k of m.keys) {
          const colIdx = Math.min(20, Math.max(0, k.col));
          const colHeight = cols21[colIdx]; // 0..6
          const rowFromBottom = m.board.rows - 1 - k.row; // 0 bottom .. 5 top
          let rgb: [number, number, number];

          if (p.foreMode === 11 && screenPixels) {
            const px = (k.row * m.board.cols + k.col) * 4;
            rgb = [screenPixels[px], screenPixels[px + 1], screenPixels[px + 2]];
          } else if (rowFromBottom < colHeight) {
            rgb = sampleSpectrumPalette(p.foreMode, false, k.col, k.row, m.board.cols, m.board.rows, t);
          } else {
            const bg = sampleSpectrumPalette(p.backMode, true, k.col, k.row, m.board.cols, m.board.rows, t);
            rgb = scaleRgb(bg, backScale);
          }
          nextColors[k.lightIndex] = rgbToHex(rgb[0], rgb[1], rgb[2]);
          entries.push([k.lightIndex, rgb[0], rgb[1], rgb[2]]);
        }

        onPreviewRef.current(nextColors);

        // Throttle hardware sends to ~20 FPS
        const transport = getTransport();
        if (transport && now - lastSendRef.current >= 50) {
          lastSendRef.current = now;
          if (transport.status.mode === 'w24g') {
            void transport.sendMusic24G(p.foreMode, p.backMode, p.backBrightness, cols21);
          } else if (transport.status.mode === 'usb') {
            void transport.sendRealtimeRgbFrame(entries);
          } else if (transport.status.mode === 'demo') {
            void transport.sendMusic24G(p.foreMode, p.backMode, p.backBrightness, cols21);
          }
        }

        rafRef.current = requestAnimationFrame(tick);
      };

      rafRef.current = requestAnimationFrame(tick);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : '启动音频/屏幕捕获失败');
      stop();
    }
  };

  const updateActive = (patch: Partial<MusicPreset>) => {
    onChangePresets(
      presets.map((p) => (p.id === activePreset.id ? { ...p, ...patch } : p)),
      activePreset.id
    );
  };

  const createPreset = () => {
    const id = `music-${Date.now()}`;
    const next: MusicPreset = {
      id,
      name: `新音乐灯效 ${presets.length + 1}`,
      foreMode: 3,
      backMode: 0,
      amplitude: 35,
      backBrightness: 100,
    };
    onChangePresets([...presets, next], id);
  };

  const deletePreset = (id: string) => {
    if (presets.length <= 1) return;
    const rest = presets.filter((p) => p.id !== id);
    onChangePresets(rest, activePreset.id === id ? rest[0].id : activePreset.id);
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[240px_1fr]">
      {/* Left Preset Sidebar (matching official UI) */}
      <div className="flex flex-col gap-3 rounded-xl border border-zinc-800 bg-zinc-900/75 p-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-zinc-100">音乐律动方案</h2>
          <button
            type="button"
            onClick={createPreset}
            className="flex items-center gap-1 rounded-lg bg-cyan-500/15 px-2.5 py-1 text-xs font-medium text-cyan-300 hover:bg-cyan-500/25"
          >
            <Plus className="h-3.5 w-3.5" />
            新建
          </button>
        </div>

        <div className="space-y-1.5">
          {presets.map((p) => {
            const active = p.id === activePreset.id;
            const isEditing = editingId === p.id;
            return (
              <div
                key={p.id}
                onClick={() => !isEditing && onChangePresets(presets, p.id)}
                className={`flex cursor-pointer items-center justify-between rounded-lg border px-3 py-2 text-xs transition ${
                  active
                    ? 'border-orange-500/70 bg-orange-500/15 text-orange-100'
                    : 'border-zinc-800 bg-zinc-950/70 text-zinc-300 hover:border-zinc-700'
                }`}
              >
                {isEditing ? (
                  <input
                    autoFocus
                    value={editingName}
                    onChange={(e) => setEditingName(e.target.value)}
                    onBlur={() => {
                      if (editingName.trim()) {
                        onChangePresets(
                          presets.map((x) => (x.id === p.id ? { ...x, name: editingName.trim() } : x)),
                          activePreset.id
                        );
                      }
                      setEditingId(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                    }}
                    className="w-full rounded bg-zinc-900 px-1.5 py-0.5 text-zinc-100 outline-none"
                  />
                ) : (
                  <>
                    <span className="truncate font-medium">{p.name}</span>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditingId(p.id);
                          setEditingName(p.name);
                        }}
                        className="text-zinc-500 hover:text-zinc-200"
                        title="重命名"
                      >
                        <Pencil className="h-3 w-3" />
                      </button>
                      {presets.length > 1 && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            deletePreset(p.id);
                          }}
                          className="text-zinc-500 hover:text-rose-400"
                          title="删除"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>

        <div className="mt-auto rounded-lg border border-zinc-800 bg-zinc-950/70 p-3 text-[11px] leading-relaxed text-zinc-400">
          提示：需要保持当前网页打开以持续驱动律动。选择「屏光联动」并共享屏幕画面时，键盘灯珠会实时跟随屏幕色彩变化。
        </div>
      </div>

      {/* Main area */}
      <div className="space-y-4">
        {/* Source & Start Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-zinc-900/75 px-4 py-3">
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <button
              type="button"
              disabled={running}
              onClick={() => setSource('display')}
              className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-medium disabled:opacity-50 ${
                source === 'display'
                  ? 'border-cyan-500 bg-cyan-500/15 text-cyan-200'
                  : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <MonitorUp className="h-3.5 w-3.5" />
              共享系统/标签页音频
            </button>
            <button
              type="button"
              disabled={running}
              onClick={() => setSource('mic')}
              className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-medium disabled:opacity-50 ${
                source === 'mic'
                  ? 'border-cyan-500 bg-cyan-500/15 text-cyan-200'
                  : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Mic className="h-3.5 w-3.5" />
              麦克风收音
            </button>
            <button
              type="button"
              disabled={running}
              onClick={() => setSource('demo')}
              className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-medium disabled:opacity-50 ${
                source === 'demo'
                  ? 'border-amber-500 bg-amber-500/15 text-amber-200'
                  : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Activity className="h-3.5 w-3.5" />
              内置节拍演示
            </button>
          </div>

          <div className="flex items-center gap-3">
            {running && (
              <div className="flex items-center gap-2 text-xs">
                <div className="h-2 w-20 overflow-hidden rounded-full bg-zinc-800">
                  <div className="h-full bg-emerald-400 transition-all duration-75" style={{ width: `${levelPct}%` }} />
                </div>
                <span className="font-mono text-[11px] text-emerald-300">{levelPct}%</span>
              </div>
            )}
            <button
              type="button"
              onClick={() => (running ? stop() : void start())}
              className={`flex items-center gap-1.5 rounded-lg px-4 py-1.5 text-xs font-semibold transition ${
                running
                  ? 'bg-rose-500 text-white hover:bg-rose-400'
                  : 'bg-cyan-500 text-zinc-950 hover:bg-cyan-400'
              }`}
            >
              {running ? <Square className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              {running ? '停止律动' : mode === 'disconnected' ? '预览律动' : '开始律动'}
            </button>
          </div>
        </div>

        {errorMsg && (
          <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
            {errorMsg}
          </div>
        )}

        {/* Exact 4 Official Controls */}
        <div className="grid gap-4 rounded-xl border border-zinc-800 bg-zinc-900/75 p-5 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-300">显示模式</label>
            <select
              value={activePreset.foreMode}
              onChange={(e) => updateActive({ foreMode: Number(e.target.value) })}
              className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 outline-none focus:border-cyan-500"
            >
              {MUSIC_FORE_MODES.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-300">背景灯光显示模式</label>
            <select
              value={activePreset.backMode}
              onChange={(e) => updateActive({ backMode: Number(e.target.value) })}
              className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 outline-none focus:border-cyan-500"
            >
              {MUSIC_BACK_MODES.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <span className="text-zinc-300">振幅</span>
              <span className="font-mono text-orange-300">{activePreset.amplitude}%</span>
            </div>
            <input
              type="range"
              min={1}
              max={100}
              value={activePreset.amplitude}
              onChange={(e) => updateActive({ amplitude: Number(e.target.value) })}
              className="studio-slider w-full"
            />
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <span className="text-zinc-300">背景亮度</span>
              <span className="font-mono text-orange-300">{activePreset.backBrightness}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={activePreset.backBrightness}
              onChange={(e) => updateActive({ backBrightness: Number(e.target.value) })}
              className="studio-slider w-full"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
