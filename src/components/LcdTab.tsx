import React from 'react';
import {
  BookOpen,
  Brush,
  Clock,
  Copy,
  Eraser,
  FolderOpen,
  Grid,
  ImagePlus,
  Pause,
  Play,
  Plus,
  Save,
  Sparkles,
  Trash2,
  Undo2,
  Upload,
} from 'lucide-react';
import type { KeyboardModelDef } from '../data/devices';
import { LCD_FRAME_BYTES, LCD_HEADER_SIZE } from '../hid/protocol';
import type { LcdFrame, TransportMode } from '../hid/types';
import {
  deleteGalleryItem,
  listGalleryItems,
  saveGalleryItem,
  type LcdGalleryItem,
} from '../utils/lcdGalleryDb';
import {
  createSampleCardFrame,
  decodeFileToLcdFrames,
  type FitMode,
  type TextOverlay,
} from '../utils/lcdMedia';

interface LcdTabProps {
  model: KeyboardModelDef;
  mode: TransportMode;
  hasLcdChannel: boolean;
  frames: LcdFrame[];
  busy: boolean;
  uploadProgress: { current: number; total: number } | null;
  onChangeFrames: (frames: LcdFrame[]) => void;
  onSyncTime: () => void;
  onUpload: () => void;
  onOpenManual?: () => void;
  onActivePreviewUrl?: (url: string | null) => void;
}

export const LcdTab: React.FC<LcdTabProps> = ({
  model,
  mode,
  hasLcdChannel,
  frames,
  busy,
  uploadProgress,
  onChangeFrames,
  onSyncTime,
  onUpload,
  onOpenManual,
  onActivePreviewUrl,
}) => {
  const W = model.lcd.width;
  const H = model.lcd.height;
  const maxFrames = model.lcd.maxFrames;

  const createBlankFrame = (bgHex = '#000000'): LcdFrame => {
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, W, H);
    return {
      id: `blank-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      rgba: ctx.getImageData(0, 0, W, H).data,
      delayMs: 100,
      previewUrl: c.toDataURL('image/png'),
    };
  };

  const [fitMode, setFitMode] = React.useState<FitMode>('cover');
  const [bgColor, setBgColor] = React.useState('#000000');
  const [overlay, setOverlay] = React.useState<TextOverlay>({
    enabled: false,
    text: 'XS75T',
    color: '#ffffff',
    fontSize: 22,
    x: 120,
    y: 108,
  });
  const [playing, setPlaying] = React.useState(true);
  const [curFrame, setCurFrame] = React.useState(0);
  const [batchDelay, setBatchDelay] = React.useState(100);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const fileRef = React.useRef<HTMLInputElement>(null);

  // Local multi-item gallery (IndexedDB)
  const [gallery, setGallery] = React.useState<LcdGalleryItem[]>([]);
  const [galleryName, setGalleryName] = React.useState('');
  const [activeGalleryId, setActiveGalleryId] = React.useState<string | null>(null);

  React.useEffect(() => {
    void listGalleryItems().then(setGallery);
  }, []);

  // Pixel brush editor state
  const [brushOpen, setBrushOpen] = React.useState(false);
  const [brushTool, setBrushTool] = React.useState<'pen' | 'eraser'>('pen');
  const [brushColor, setBrushColor] = React.useState('#22d3ee');
  const [brushSize, setBrushSize] = React.useState(4);
  const [showGrid, setShowGrid] = React.useState(false);
  const [undoData, setUndoData] = React.useState<Uint8ClampedArray | null>(null);
  const editCanvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const drawingRef = React.useRef(false);
  const lastPtRef = React.useRef<{ x: number; y: number } | null>(null);

  // Playback timer (paused while brush editor is open)
  React.useEffect(() => {
    if (!playing || brushOpen || frames.length <= 1) return;
    const idx = curFrame % frames.length;
    const delay = Math.max(20, frames[idx]?.delayMs ?? 100);
    const id = setTimeout(() => {
      setCurFrame((c) => (c + 1) % frames.length);
    }, delay);
    return () => clearTimeout(id);
  }, [playing, brushOpen, frames, curFrame]);

  const activeIdx = frames.length > 0 ? curFrame % frames.length : 0;
  const activeFrame = frames[activeIdx];

  React.useEffect(() => {
    onActivePreviewUrl?.(activeFrame?.previewUrl ?? null);
  }, [activeFrame?.previewUrl, onActivePreviewUrl]);

  // Hydrate brush canvas when opened or active frame changes
  React.useEffect(() => {
    if (!brushOpen || !activeFrame || !editCanvasRef.current) return;
    const ctx = editCanvasRef.current.getContext('2d');
    if (!ctx) return;
    ctx.putImageData(new ImageData(new Uint8ClampedArray(activeFrame.rgba), W, H), 0, 0);
  }, [brushOpen, activeFrame?.id]);

  const handleFiles = async (file: File) => {
    setErrorMsg(null);
    try {
      const decoded = await decodeFileToLcdFrames(file, fitMode, bgColor, overlay);
      onChangeFrames(decoded);
      setCurFrame(0);
      setPlaying(true);
      setGalleryName(file.name.replace(/\.[^.]+$/, ''));
      setActiveGalleryId(null);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : String(e));
    }
  };

  const handleSaveGallery = async () => {
    if (frames.length === 0) return;
    const id = activeGalleryId ?? `lcd-${Date.now()}`;
    const name = galleryName.trim() || `屏幕图集 ${gallery.length + 1}`;
    const item: LcdGalleryItem = {
      id,
      name,
      updatedAt: Date.now(),
      frames,
    };
    await saveGalleryItem(item);
    setActiveGalleryId(id);
    setGallery(await listGalleryItems());
  };

  const handleDeleteGallery = async (id: string) => {
    await deleteGalleryItem(id);
    if (activeGalleryId === id) setActiveGalleryId(null);
    setGallery(await listGalleryItems());
  };

  const commitBrushCanvas = () => {
    const canvas = editCanvasRef.current;
    if (!canvas || !activeFrame) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const img = ctx.getImageData(0, 0, W, H);
    const previewUrl = canvas.toDataURL('image/png');
    onChangeFrames(
      frames.map((f, i) => (i === activeIdx ? { ...f, rgba: img.data, previewUrl } : f))
    );
  };

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * W,
      y: ((e.clientY - rect.top) / rect.height) * H,
    };
  };

  const strokeTo = (pt: { x: number; y: number }) => {
    const ctx = editCanvasRef.current?.getContext('2d');
    if (!ctx) return;
    ctx.strokeStyle = brushTool === 'eraser' ? bgColor : brushColor;
    ctx.fillStyle = ctx.strokeStyle;
    ctx.lineWidth = brushSize;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const prev = lastPtRef.current;
    if (prev) {
      ctx.beginPath();
      ctx.moveTo(prev.x, prev.y);
      ctx.lineTo(pt.x, pt.y);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, brushSize / 2, 0, Math.PI * 2);
      ctx.fill();
    }
    lastPtRef.current = pt;
  };

  const duplicateActiveFrame = () => {
    if (!activeFrame || frames.length >= maxFrames) return;
    const copy: LcdFrame = {
      id: `dup-${Date.now()}`,
      rgba: new Uint8ClampedArray(activeFrame.rgba),
      delayMs: activeFrame.delayMs,
      previewUrl: activeFrame.previewUrl,
    };
    const next = [...frames.slice(0, activeIdx + 1), copy, ...frames.slice(activeIdx + 1)];
    onChangeFrames(next);
    setCurFrame(activeIdx + 1);
  };

  const addBlankFrame = () => {
    if (frames.length >= maxFrames) return;
    const blank = createBlankFrame(bgColor);
    onChangeFrames([...frames, blank]);
    setCurFrame(frames.length);
  };

  const rawBytes = LCD_HEADER_SIZE + frames.length * LCD_FRAME_BYTES;
  const pct = uploadProgress
    ? Math.round((uploadProgress.current / Math.max(1, uploadProgress.total)) * 100)
    : 0;

  return (
    <div className="space-y-5">
      {!model.lcd.enabled && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
          当前机型 <strong>{model.name}</strong> 的布局 XML 声明不包含 TFT 彩屏（<code>menu screen=&quot;0&quot;</code>），如需传图请先切换至带屏幕机型。仍可尝试右侧「同步电脑时间」。
        </div>
      )}
      {/* Compact screen shortcut strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-800 bg-zinc-900/60 px-4 py-2.5 text-[11px] text-zinc-300">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="font-semibold text-cyan-300">屏幕快捷键：</span>
          <span><kbd className="rounded border border-zinc-700 bg-zinc-800 px-1 py-0.5 font-mono text-[10px]">FN+ESC</kbd> 开关屏</span>
          <span><kbd className="rounded border border-zinc-700 bg-zinc-800 px-1 py-0.5 font-mono text-[10px]">FN+,&lt;</kbd> 左移</span>
          <span><kbd className="rounded border border-zinc-700 bg-zinc-800 px-1 py-0.5 font-mono text-[10px]">FN+.&gt;</kbd> 右移</span>
          <span><kbd className="rounded border border-zinc-700 bg-zinc-800 px-1 py-0.5 font-mono text-[10px]">FN+右Shift</kbd> 确认</span>
          <span><kbd className="rounded border border-zinc-700 bg-zinc-800 px-1 py-0.5 font-mono text-[10px]">FN+M</kbd> 长按3秒切时钟/APM</span>
        </div>
        {onOpenManual && (
          <button
            type="button"
            onClick={onOpenManual}
            className="flex items-center gap-1 rounded-md border border-zinc-700 bg-zinc-950 px-2 py-1 text-[11px] text-cyan-300 hover:border-cyan-500/60"
          >
            <BookOpen className="h-3 w-3" />
            完整说明书
          </button>
        )}
      </div>

      {/* Main layout: Gallery | Preview+Editor | Upload options */}
      <div className="grid gap-5 xl:grid-cols-[220px_1fr_320px]">
        {/* Local Multi-Item Gallery (IndexedDB) */}
        <div className="flex flex-col gap-3 rounded-xl border border-zinc-800 bg-zinc-900/75 p-4">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-1.5 text-xs font-semibold text-zinc-100">
              <FolderOpen className="h-3.5 w-3.5 text-cyan-400" />
              本地图库 ({gallery.length})
            </h3>
            <button
              type="button"
              onClick={() => {
                onChangeFrames([createBlankFrame(bgColor)]);
                setActiveGalleryId(null);
                setGalleryName('');
                setCurFrame(0);
              }}
              className="rounded border border-zinc-700 bg-zinc-950 px-2 py-0.5 text-[10px] text-zinc-300 hover:border-cyan-500"
            >
              新建空白
            </button>
          </div>

          <div className="flex gap-1.5">
            <input
              type="text"
              value={galleryName}
              onChange={(e) => setGalleryName(e.target.value)}
              placeholder="输入名称保存"
              className="min-w-0 flex-1 rounded border border-zinc-700 bg-zinc-950 px-2 py-1 text-[11px] text-zinc-100 outline-none focus:border-cyan-500"
            />
            <button
              type="button"
              disabled={frames.length === 0}
              onClick={() => void handleSaveGallery()}
              className="flex shrink-0 items-center gap-1 rounded bg-cyan-500/20 px-2 py-1 text-[11px] font-medium text-cyan-200 hover:bg-cyan-500/30 disabled:opacity-40"
              title="保存到本地图库"
            >
              <Save className="h-3 w-3" />
              存
            </button>
          </div>

          <div className="max-h-72 space-y-1.5 overflow-y-auto pr-0.5">
            {gallery.length === 0 ? (
              <div className="rounded-lg border border-dashed border-zinc-800 p-4 text-center text-[11px] text-zinc-500">
                暂无保存的图集
              </div>
            ) : (
              gallery.map((item) => (
                <div
                  key={item.id}
                  onClick={() => {
                    onChangeFrames(item.frames);
                    setActiveGalleryId(item.id);
                    setGalleryName(item.name);
                    setCurFrame(0);
                    setBrushOpen(false);
                  }}
                  className={`flex cursor-pointer items-center gap-2 rounded-lg border p-1.5 text-xs transition ${
                    activeGalleryId === item.id
                      ? 'border-cyan-500 bg-cyan-500/15'
                      : 'border-zinc-800 bg-zinc-950/70 hover:border-zinc-600'
                  }`}
                >
                  {item.frames[0] && (
                    <img
                      src={item.frames[0].previewUrl}
                      alt={item.name}
                      className="h-8 w-12 shrink-0 rounded object-cover"
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[11px] font-medium text-zinc-200">{item.name}</div>
                    <div className="text-[10px] text-zinc-500">{item.frames.length} 帧</div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      void handleDeleteGallery(item.id);
                    }}
                    className="p-1 text-zinc-500 hover:text-rose-400"
                    title="删除图集"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Preview + dropzone + brush editor */}
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/75 p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-zinc-100">
                1.14 寸 TFT 彩屏（{W}×{H} RGB565）
              </h2>
              <p className="text-xs text-zinc-400">
                支持 PNG / JPG / WebP / GIF（最多 {maxFrames} 帧）与像素画笔逐帧编辑
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const sample = createSampleCardFrame('XS75T', new Date().toLocaleTimeString('zh-CN'));
                  onChangeFrames([sample]);
                  setCurFrame(0);
                }}
                className="flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-300 hover:border-cyan-500/60"
              >
                <Sparkles className="h-3.5 w-3.5 text-cyan-400" />
                生成测试图
              </button>
              <button
                type="button"
                disabled={mode === 'disconnected' || busy}
                onClick={onSyncTime}
                className="flex items-center gap-1.5 rounded-lg border border-cyan-500/50 bg-cyan-500/15 px-3 py-1.5 text-xs font-medium text-cyan-200 hover:bg-cyan-500/25 disabled:opacity-40"
              >
                <Clock className="h-3.5 w-3.5" />
                同步电脑时间
              </button>
            </div>
          </div>

          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const f = e.dataTransfer.files?.[0];
              if (f) void handleFiles(f);
            }}
            className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-zinc-700 bg-zinc-950/90 p-5 transition hover:border-cyan-500/50"
          >
            {activeFrame ? (
              <div className="flex w-full flex-col items-center gap-3">
                {brushOpen ? (
                  <div className="w-full space-y-2.5">
                    <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => setBrushTool('pen')}
                        className={`flex items-center gap-1 rounded border px-2 py-1 ${
                          brushTool === 'pen' ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200' : 'border-zinc-700 text-zinc-300'
                        }`}
                      >
                        <Brush className="h-3 w-3" /> 画笔
                      </button>
                      <button
                        type="button"
                        onClick={() => setBrushTool('eraser')}
                        className={`flex items-center gap-1 rounded border px-2 py-1 ${
                          brushTool === 'eraser' ? 'border-rose-400 bg-rose-500/20 text-rose-200' : 'border-zinc-700 text-zinc-300'
                        }`}
                      >
                        <Eraser className="h-3 w-3" /> 橡皮
                      </button>
                      <input
                        type="color"
                        value={brushColor}
                        onChange={(e) => {
                          setBrushColor(e.target.value);
                          setBrushTool('pen');
                        }}
                        className="h-6 w-8 rounded border border-zinc-700 bg-zinc-900"
                      />
                      <select
                        value={brushSize}
                        onChange={(e) => setBrushSize(Number(e.target.value))}
                        className="rounded border border-zinc-700 bg-zinc-900 px-1.5 py-1 text-[11px] text-zinc-200"
                      >
                        <option value={2}>细 (2px)</option>
                        <option value={4}>中 (4px)</option>
                        <option value={8}>粗 (8px)</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => setShowGrid((g) => !g)}
                        className={`flex items-center gap-1 rounded border px-2 py-1 ${
                          showGrid ? 'border-cyan-400 text-cyan-200' : 'border-zinc-700 text-zinc-400'
                        }`}
                      >
                        <Grid className="h-3 w-3" /> 栅格
                      </button>
                      <button
                        type="button"
                        disabled={!undoData}
                        onClick={() => {
                          if (!undoData || !editCanvasRef.current) return;
                          const ctx = editCanvasRef.current.getContext('2d');
                          ctx?.putImageData(new ImageData(new Uint8ClampedArray(undoData), W, H), 0, 0);
                          commitBrushCanvas();
                          setUndoData(null);
                        }}
                        className="flex items-center gap-1 rounded border border-zinc-700 px-2 py-1 text-zinc-300 disabled:opacity-40"
                      >
                        <Undo2 className="h-3 w-3" /> 撤销
                      </button>
                    </div>

                    <div className="relative mx-auto w-fit overflow-hidden rounded-lg border-2 border-cyan-500/60 bg-black">
                      <canvas
                        ref={editCanvasRef}
                        width={W}
                        height={H}
                        onPointerDown={(e) => {
                          e.currentTarget.setPointerCapture(e.pointerId);
                          setUndoData(new Uint8ClampedArray(activeFrame.rgba));
                          drawingRef.current = true;
                          lastPtRef.current = null;
                          strokeTo(getCanvasPoint(e));
                        }}
                        onPointerMove={(e) => {
                          if (!drawingRef.current) return;
                          strokeTo(getCanvasPoint(e));
                        }}
                        onPointerUp={() => {
                          if (!drawingRef.current) return;
                          drawingRef.current = false;
                          lastPtRef.current = null;
                          commitBrushCanvas();
                        }}
                        style={{ width: 400, height: 225, imageRendering: 'pixelated', touchAction: 'none' }}
                        className="block max-w-full cursor-crosshair"
                      />
                      {showGrid && (
                        <div
                          className="pointer-events-none absolute inset-0 opacity-25"
                          style={{
                            backgroundImage:
                              'linear-gradient(to right, #fff 1px, transparent 1px), linear-gradient(to bottom, #fff 1px, transparent 1px)',
                            backgroundSize: '20px 20px',
                          }}
                        />
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="overflow-hidden rounded-lg border-2 border-zinc-700 bg-black shadow-2xl shadow-cyan-950/50">
                    <img
                      src={activeFrame.previewUrl}
                      alt="LCD Preview"
                      style={{ width: 360, height: 202.5, imageRendering: 'pixelated' }}
                      className="block max-w-full object-contain"
                    />
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
                  {frames.length > 1 && !brushOpen && (
                    <button
                      type="button"
                      onClick={() => setPlaying((p) => !p)}
                      className="flex items-center gap-1 rounded-md border border-zinc-700 bg-zinc-900 px-2.5 py-1 text-zinc-200 hover:border-cyan-500"
                    >
                      {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                      {playing ? '暂停' : '播放'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setBrushOpen((b) => !b)}
                    className={`flex items-center gap-1 rounded-md border px-2.5 py-1 ${
                      brushOpen
                        ? 'border-cyan-500 bg-cyan-500/20 text-cyan-200'
                        : 'border-zinc-700 bg-zinc-900 text-zinc-200 hover:border-cyan-500'
                    }`}
                  >
                    <Brush className="h-3.5 w-3.5" />
                    {brushOpen ? '完成编辑' : '画笔编辑'}
                  </button>
                  <span className="font-mono text-zinc-400">
                    帧 {activeIdx + 1}/{frames.length} · {(rawBytes / 1024).toFixed(1)} KB
                  </span>
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="flex items-center gap-1 rounded-md border border-zinc-700 bg-zinc-900 px-2.5 py-1 text-cyan-300 hover:border-cyan-500"
                  >
                    <ImagePlus className="h-3.5 w-3.5" />
                    更换图片/GIF
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="flex flex-col items-center gap-2 py-8 text-zinc-400 hover:text-cyan-300"
              >
                <ImagePlus className="h-10 w-10 opacity-60" />
                <span className="text-sm font-medium">拖入图片 / GIF 动图，或点击选择文件</span>
                <span className="text-xs text-zinc-500">自动缩放裁剪至 240×135 RGB565</span>
              </button>
            )}
            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleFiles(f);
                e.target.value = '';
              }}
            />
          </div>

          {errorMsg && (
            <div className="mt-3 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
              {errorMsg}
            </div>
          )}

          {mode === 'w24g' && (
            <div className="mt-3 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
              提示：官方驱动仅在 USB 有线模式下开放屏幕传图（4096B 高速通道）。2.4G 模式下推荐仅使用「同步时间」。
            </div>
          )}
          {mode === 'usb' && !hasLcdChannel && (
            <div className="mt-3 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
              尚未授权 USB 4096B 屏幕通道，请点击右上角「授权屏幕接口」再上传。
            </div>
          )}
        </div>

        {/* Encoding settings */}
        <div className="flex flex-col gap-4 rounded-xl border border-zinc-800 bg-zinc-900/75 p-5">
          <h3 className="text-sm font-semibold text-zinc-100">导入与上传选项</h3>

          <div>
            <div className="mb-1.5 text-xs text-zinc-400">裁剪适配模式（导入新图时生效）</div>
            <div className="grid grid-cols-3 gap-1.5 text-xs">
              {(
                [
                  ['cover', '填充裁剪'],
                  ['contain', '完整留边'],
                  ['stretch', '拉伸填满'],
                ] as [FitMode, string][]
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setFitMode(id)}
                  className={`rounded-lg border py-1.5 font-medium ${
                    fitMode === id
                      ? 'border-cyan-500 bg-cyan-500/15 text-cyan-200'
                      : 'border-zinc-800 bg-zinc-950 text-zinc-400'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <label className="flex items-center justify-between text-xs text-zinc-300">
            背景填充颜色
            <input
              type="color"
              value={bgColor}
              onChange={(e) => setBgColor(e.target.value)}
              className="h-7 w-10 cursor-pointer rounded border border-zinc-700 bg-zinc-950"
            />
          </label>

          <div className="space-y-2 rounded-lg border border-zinc-800 bg-zinc-950/60 p-3">
            <label className="flex items-center justify-between text-xs text-zinc-200">
              <span>叠加文字水印（导入时绘制）</span>
              <input
                type="checkbox"
                checked={overlay.enabled}
                onChange={(e) => setOverlay({ ...overlay, enabled: e.target.checked })}
                className="accent-cyan-400"
              />
            </label>
            {overlay.enabled && (
              <div className="space-y-2 pt-1 text-xs">
                <input
                  type="text"
                  value={overlay.text}
                  onChange={(e) => setOverlay({ ...overlay, text: e.target.value })}
                  placeholder="输入叠加文字"
                  className="w-full rounded border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-zinc-100"
                />
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={overlay.color}
                    onChange={(e) => setOverlay({ ...overlay, color: e.target.value })}
                    className="h-7 w-9 rounded border border-zinc-700 bg-zinc-900"
                  />
                  <span className="text-zinc-400">字号</span>
                  <input
                    type="number"
                    min={10}
                    max={48}
                    value={overlay.fontSize}
                    onChange={(e) => setOverlay({ ...overlay, fontSize: Number(e.target.value) || 20 })}
                    className="w-16 rounded border border-zinc-700 bg-zinc-900 px-2 py-1 font-mono text-zinc-100"
                  />
                  <span className="text-zinc-400">Y</span>
                  <input
                    type="number"
                    min={10}
                    max={130}
                    value={overlay.y}
                    onChange={(e) => setOverlay({ ...overlay, y: Number(e.target.value) || 100 })}
                    className="w-16 rounded border border-zinc-700 bg-zinc-900 px-2 py-1 font-mono text-zinc-100"
                  />
                </div>
              </div>
            )}
          </div>

          {uploadProgress && (
            <div className="space-y-1">
              <div className="flex justify-between text-xs text-zinc-300">
                <span>正在写入键盘屏幕…</span>
                <span className="font-mono text-cyan-300">
                  {pct}% ({uploadProgress.current}/{uploadProgress.total})
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-zinc-800">
                <div className="h-full bg-cyan-500 transition-all" style={{ width: `${pct}%` }} />
              </div>
            </div>
          )}

          <div className="mt-auto">
            <button
              type="button"
              disabled={mode === 'disconnected' || busy || frames.length === 0}
              onClick={onUpload}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-cyan-500 py-2.5 text-xs font-semibold text-zinc-950 shadow-sm shadow-cyan-500/20 hover:bg-cyan-400 disabled:opacity-40"
            >
              <Upload className="h-4 w-4" />
              上传到键盘 TFT 屏幕
            </button>
          </div>
        </div>
      </div>

      {/* Frame timeline */}
      {frames.length > 0 && (
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/75 p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h3 className="text-xs font-semibold text-zinc-300">
                帧序列编辑器（共 {frames.length} 帧）
              </h3>
              <button
                type="button"
                onClick={addBlankFrame}
                className="flex items-center gap-1 rounded border border-zinc-700 bg-zinc-950 px-2 py-1 text-[11px] text-zinc-300 hover:border-cyan-500"
              >
                <Plus className="h-3 w-3" /> 空白帧
              </button>
              <button
                type="button"
                onClick={duplicateActiveFrame}
                className="flex items-center gap-1 rounded border border-zinc-700 bg-zinc-950 px-2 py-1 text-[11px] text-zinc-300 hover:border-cyan-500"
              >
                <Copy className="h-3 w-3" /> 复制当前帧
              </button>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <span className="text-zinc-400">统一延时</span>
              <input
                type="number"
                min={20}
                max={500}
                value={batchDelay}
                onChange={(e) => setBatchDelay(Math.max(20, Math.min(500, Number(e.target.value) || 100)))}
                className="w-16 rounded border border-zinc-700 bg-zinc-950 px-2 py-1 font-mono text-zinc-100"
              />
              <span className="text-zinc-500">ms</span>
              <button
                type="button"
                onClick={() => onChangeFrames(frames.map((f) => ({ ...f, delayMs: batchDelay })))}
                className="rounded border border-zinc-700 bg-zinc-800 px-2.5 py-1 text-zinc-200 hover:border-cyan-500"
              >
                应用全部
              </button>
              <button
                type="button"
                onClick={() => onChangeFrames([])}
                className="rounded border border-rose-500/40 bg-rose-950/30 px-2.5 py-1 text-rose-200 hover:bg-rose-950/50"
              >
                清空
              </button>
            </div>
          </div>

          <div className="flex gap-2 overflow-x-auto pb-2">
            {frames.map((f, idx) => (
              <div
                key={f.id}
                onClick={() => setCurFrame(idx)}
                className={`flex shrink-0 cursor-pointer flex-col gap-1 rounded-lg border p-1.5 transition ${
                  activeIdx === idx
                    ? 'border-cyan-400 bg-cyan-500/10'
                    : 'border-zinc-800 bg-zinc-950 hover:border-zinc-600'
                }`}
              >
                <img
                  src={f.previewUrl}
                  alt={`frame-${idx}`}
                  className="h-14 w-24 rounded object-cover"
                />
                <div className="flex items-center justify-between gap-1 text-[10px]">
                  <span className="font-mono text-zinc-500">#{idx + 1}</span>
                  <input
                    type="number"
                    min={20}
                    max={500}
                    value={f.delayMs}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) => {
                      const v = Math.max(20, Math.min(500, Number(e.target.value) || 20));
                      onChangeFrames(frames.map((it, i) => (i === idx ? { ...it, delayMs: v } : it)));
                    }}
                    className="w-12 rounded border border-zinc-800 bg-zinc-900 px-1 text-center font-mono text-zinc-200"
                  />
                  {frames.length > 1 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onChangeFrames(frames.filter((_, i) => i !== idx));
                      }}
                      className="text-zinc-500 hover:text-rose-400"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
