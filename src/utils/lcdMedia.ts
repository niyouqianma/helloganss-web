import { decompressFrames, parseGIF } from 'gifuct-js';
import { XS75T_LCD } from '../data/xs75tLayout';
import type { LcdFrame } from '../hid/types';

export type FitMode = 'contain' | 'cover' | 'stretch';

export interface TextOverlay {
  enabled: boolean;
  text: string;
  color: string;
  fontSize: number;
  x: number; // 0..240
  y: number; // 0..135
}

const W = XS75T_LCD.width; // 240
const H = XS75T_LCD.height; // 135

function drawImageFitted(
  ctx: CanvasRenderingContext2D,
  source: CanvasImageSource,
  srcW: number,
  srcH: number,
  fit: FitMode,
  bgColor: string
) {
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, W, H);
  if (fit === 'stretch') {
    ctx.drawImage(source, 0, 0, W, H);
    return;
  }
  const scale = fit === 'cover' ? Math.max(W / srcW, H / srcH) : Math.min(W / srcW, H / srcH);
  const dw = srcW * scale;
  const dh = srcH * scale;
  const dx = (W - dw) / 2;
  const dy = (H - dh) / 2;
  ctx.drawImage(source, dx, dy, dw, dh);
}

function drawOverlay(ctx: CanvasRenderingContext2D, overlay?: TextOverlay) {
  if (!overlay?.enabled || !overlay.text.trim()) return;
  ctx.save();
  ctx.font = `bold ${overlay.fontSize}px "Microsoft YaHei", "PingFang SC", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(0,0,0,0.75)';
  ctx.strokeText(overlay.text, overlay.x, overlay.y);
  ctx.fillStyle = overlay.color;
  ctx.fillText(overlay.text, overlay.x, overlay.y);
  ctx.restore();
}

export async function decodeFileToLcdFrames(
  file: File,
  fit: FitMode,
  bgColor: string,
  overlay?: TextOverlay
): Promise<LcdFrame[]> {
  const isGif = file.type === 'image/gif' || file.name.toLowerCase().endsWith('.gif');
  if (isGif) {
    const ab = await file.arrayBuffer();
    const gif = parseGIF(ab);
    const rawFrames = decompressFrames(gif, true);
    if (!rawFrames.length) throw new Error('未能从 GIF 中解码出任何帧');

    const fullW = gif.lsd.width;
    const fullH = gif.lsd.height;
    const compCanvas = document.createElement('canvas');
    compCanvas.width = fullW;
    compCanvas.height = fullH;
    const compCtx = compCanvas.getContext('2d')!;

    const outCanvas = document.createElement('canvas');
    outCanvas.width = W;
    outCanvas.height = H;
    const outCtx = outCanvas.getContext('2d')!;

    const patchCanvas = document.createElement('canvas');
    const patchCtx = patchCanvas.getContext('2d')!;

    const limit = Math.min(rawFrames.length, XS75T_LCD.maxFrames);
    const result: LcdFrame[] = [];
    let prevData: ImageData | null = null;

    for (let i = 0; i < limit; i++) {
      const f = rawFrames[i];
      if (f.disposalType === 3) {
        prevData = compCtx.getImageData(0, 0, fullW, fullH);
      }

      patchCanvas.width = f.dims.width;
      patchCanvas.height = f.dims.height;
      const imgData = new ImageData(new Uint8ClampedArray(f.patch), f.dims.width, f.dims.height);
      patchCtx.putImageData(imgData, 0, 0);
      compCtx.drawImage(patchCanvas, f.dims.left, f.dims.top);

      drawImageFitted(outCtx, compCanvas, fullW, fullH, fit, bgColor);
      drawOverlay(outCtx, overlay);

      const finalData = outCtx.getImageData(0, 0, W, H);
      result.push({
        id: `${Date.now()}-${i}`,
        rgba: finalData.data,
        delayMs: Math.max(20, f.delay || 100),
        previewUrl: outCanvas.toDataURL('image/png'),
      });

      if (f.disposalType === 2) {
        compCtx.clearRect(f.dims.left, f.dims.top, f.dims.width, f.dims.height);
      } else if (f.disposalType === 3 && prevData) {
        compCtx.putImageData(prevData, 0, 0);
      }
    }
    return result;
  }

  // Static image (PNG / JPG / WebP)
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('图片解码失败'));
      el.src = url;
    });
    const outCanvas = document.createElement('canvas');
    outCanvas.width = W;
    outCanvas.height = H;
    const outCtx = outCanvas.getContext('2d')!;
    drawImageFitted(outCtx, img, img.naturalWidth || img.width, img.naturalHeight || img.height, fit, bgColor);
    drawOverlay(outCtx, overlay);
    const data = outCtx.getImageData(0, 0, W, H);
    return [
      {
        id: `${Date.now()}-0`,
        rgba: data.data,
        delayMs: 100,
        previewUrl: outCanvas.toDataURL('image/png'),
      },
    ];
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function createSampleCardFrame(title = 'XS75T', subtitle = 'WebHID Ready'): LcdFrame {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, '#0f172a');
  grad.addColorStop(0.5, '#164e63');
  grad.addColorStop(1, '#3b0764');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = 'rgba(34,211,238,0.45)';
  ctx.lineWidth = 2;
  ctx.strokeRect(8, 8, W - 16, H - 16);

  ctx.fillStyle = '#22d3ee';
  ctx.font = 'bold 34px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, W / 2, H / 2 - 12);

  ctx.fillStyle = '#e4e4e7';
  ctx.font = '14px "Inter", "Microsoft YaHei", sans-serif';
  ctx.fillText(subtitle, W / 2, H / 2 + 24);

  return {
    id: `sample-${Date.now()}`,
    rgba: ctx.getImageData(0, 0, W, H).data,
    delayMs: 100,
    previewUrl: c.toDataURL('image/png'),
  };
}
