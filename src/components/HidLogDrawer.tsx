import React from 'react';
import { Trash2, X } from 'lucide-react';
import type { HidLogEntry } from '../hid/types';

interface HidLogDrawerProps {
  open: boolean;
  entries: HidLogEntry[];
  onClose: () => void;
  onClear: () => void;
}

export const HidLogDrawer: React.FC<HidLogDrawerProps> = ({ open, entries, onClose, onClear }) => {
  const endRef = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    if (open) endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [entries.length, open]);

  if (!open) return null;

  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-zinc-800 bg-zinc-950/95 shadow-2xl shadow-black backdrop-blur-md">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between border-b border-zinc-800/80 px-4 py-2">
        <span className="font-mono text-xs font-semibold text-cyan-300">
          HID 报文调试日志（共 {entries.length} 条）
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onClear}
            className="flex items-center gap-1 rounded px-2 py-1 text-[11px] text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
          >
            <Trash2 className="h-3 w-3" />
            清空
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="mx-auto max-h-56 max-w-[1440px] overflow-y-auto px-4 py-2 font-mono text-[11px]">
        {entries.length === 0 ? (
          <div className="py-6 text-center text-zinc-500">暂无报文记录</div>
        ) : (
          entries.map((e) => (
            <div key={e.id} className="flex flex-wrap items-baseline gap-2 border-b border-zinc-900 py-1">
              <span className="text-zinc-600">{e.ts}</span>
              <span
                className={`rounded px-1 text-[10px] font-semibold ${
                  e.dir === 'TX'
                    ? 'bg-cyan-500/15 text-cyan-300'
                    : e.dir === 'RX'
                      ? 'bg-emerald-500/15 text-emerald-300'
                      : e.dir === 'ERR'
                        ? 'bg-rose-500/15 text-rose-300'
                        : 'bg-zinc-800 text-zinc-300'
                }`}
              >
                {e.dir}
              </span>
              <span className="text-zinc-500">[{e.channel}]</span>
              <span className="text-zinc-200">{e.note}</span>
              {e.hex && <span className="break-all text-zinc-500">{e.hex}</span>}
            </div>
          ))
        )}
        <div ref={endRef} />
      </div>
    </div>
  );
};
