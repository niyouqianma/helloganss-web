import React from 'react';
import {
  ArrowDown,
  ArrowUp,
  Circle,
  Clock,
  Keyboard,
  MousePointerClick,
  Plus,
  Send,
  Square,
  Trash2,
} from 'lucide-react';
import { BROWSER_CODE_TO_HID, HID_CODE_TO_LABEL, HID_KEY_OPTIONS } from '../data/keycodes';
import { MACRO_MAX_BYTES, encodeMacroBuffer } from '../hid/protocol';
import type { MacroDef, MacroStep, TransportMode } from '../hid/types';

interface MacroTabProps {
  mode: TransportMode;
  macros: MacroDef[];
  busy: boolean;
  onChange: (macros: MacroDef[]) => void;
  onApply: () => void;
}

export const MacroTab: React.FC<MacroTabProps> = ({ mode, macros, busy, onChange, onApply }) => {
  const [selectedId, setSelectedId] = React.useState<string | null>(macros[0]?.id ?? null);
  const [recording, setRecording] = React.useState(false);
  const [useRealDelay, setUseRealDelay] = React.useState(true);
  const [defaultDelay, setDefaultDelay] = React.useState(50);
  const lastTsRef = React.useRef<number>(0);

  const [newKeyCode, setNewKeyCode] = React.useState(0x04);
  const [newMouseBtn, setNewMouseBtn] = React.useState<1 | 2 | 4>(1);
  const [newDelayMs, setNewDelayMs] = React.useState(50);

  const activeMacro = macros.find((m) => m.id === selectedId) ?? macros[0] ?? null;

  React.useEffect(() => {
    if (!activeMacro && macros.length > 0) {
      setSelectedId(macros[0].id);
    }
  }, [macros, activeMacro]);

  const { usedBytes, overflow } = React.useMemo(() => encodeMacroBuffer(macros), [macros]);
  const pct = Math.min(100, Math.round((usedBytes / MACRO_MAX_BYTES) * 100));

  const appendStep = React.useCallback(
    (step: MacroStep) => {
      if (!activeMacro) return;
      onChange(
        macros.map((m) => (m.id === activeMacro.id ? { ...m, steps: [...m.steps, step] } : m))
      );
    },
    [activeMacro, macros, onChange]
  );

  React.useEffect(() => {
    if (!recording || !activeMacro) return;
    lastTsRef.current = performance.now();

    const pushWithDelay = (step: MacroStep) => {
      const now = performance.now();
      const delta = Math.max(10, Math.round(now - lastTsRef.current));
      lastTsRef.current = now;
      const delayStep: MacroStep = { kind: 'delay', ms: useRealDelay ? delta : defaultDelay };
      onChange(
        macros.map((m) =>
          m.id === activeMacro.id
            ? {
                ...m,
                steps: m.steps.length === 0 ? [step] : [...m.steps, delayStep, step],
              }
            : m
        )
      );
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const hid = BROWSER_CODE_TO_HID[e.code];
      if (!hid) return;
      e.preventDefault();
      pushWithDelay({
        kind: 'keyDown',
        hidCode: hid,
        label: HID_CODE_TO_LABEL.get(hid) ?? e.code,
      });
    };
    const onKeyUp = (e: KeyboardEvent) => {
      const hid = BROWSER_CODE_TO_HID[e.code];
      if (!hid) return;
      e.preventDefault();
      pushWithDelay({
        kind: 'keyUp',
        hidCode: hid,
        label: HID_CODE_TO_LABEL.get(hid) ?? e.code,
      });
    };
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keyup', onKeyUp, true);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('keyup', onKeyUp, true);
    };
  }, [recording, activeMacro, macros, onChange, useRealDelay, defaultDelay]);

  const createMacro = () => {
    const id = `macro-${Date.now()}`;
    const next: MacroDef = { id, name: `宏 ${macros.length + 1}`, steps: [] };
    onChange([...macros, next]);
    setSelectedId(id);
  };

  const deleteMacro = (id: string) => {
    setRecording(false);
    const next = macros.filter((m) => m.id !== id);
    onChange(next);
    if (selectedId === id) setSelectedId(next[0]?.id ?? null);
  };

  const updateStep = (idx: number, step: MacroStep) => {
    if (!activeMacro) return;
    onChange(
      macros.map((m) =>
        m.id === activeMacro.id
          ? { ...m, steps: m.steps.map((s, i) => (i === idx ? step : s)) }
          : m
      )
    );
  };

  const removeStep = (idx: number) => {
    if (!activeMacro) return;
    onChange(
      macros.map((m) =>
        m.id === activeMacro.id ? { ...m, steps: m.steps.filter((_, i) => i !== idx) } : m
      )
    );
  };

  const moveStep = (idx: number, dir: -1 | 1) => {
    if (!activeMacro) return;
    const j = idx + dir;
    if (j < 0 || j >= activeMacro.steps.length) return;
    const copy = [...activeMacro.steps];
    [copy[idx], copy[j]] = [copy[j], copy[idx]];
    onChange(macros.map((m) => (m.id === activeMacro.id ? { ...m, steps: copy } : m)));
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[260px_1fr]">
      {/* Macro list */}
      <div className="flex flex-col gap-3 rounded-xl border border-zinc-800 bg-zinc-900/75 p-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-zinc-100">宏列表</h2>
          <button
            type="button"
            onClick={createMacro}
            className="flex items-center gap-1 rounded-lg bg-cyan-500/15 px-2.5 py-1 text-xs font-medium text-cyan-300 hover:bg-cyan-500/25"
          >
            <Plus className="h-3.5 w-3.5" />
            新建
          </button>
        </div>

        <div className="flex-1 space-y-1.5 overflow-y-auto">
          {macros.length === 0 ? (
            <div className="rounded-lg border border-dashed border-zinc-700 p-4 text-center text-xs text-zinc-500">
              暂无宏，点击「新建」开始录制
            </div>
          ) : (
            macros.map((m, i) => (
              <div
                key={m.id}
                onClick={() => {
                  setRecording(false);
                  setSelectedId(m.id);
                }}
                className={`flex cursor-pointer items-center justify-between rounded-lg border px-3 py-2 text-xs transition ${
                  activeMacro?.id === m.id
                    ? 'border-cyan-500/60 bg-cyan-500/15 text-cyan-100'
                    : 'border-zinc-800 bg-zinc-950/60 text-zinc-300 hover:border-zinc-700'
                }`}
              >
                <div className="truncate">
                  <span className="mr-1.5 font-mono text-[10px] text-zinc-500">#{i + 1}</span>
                  <span className="font-medium">{m.name}</span>
                  <span className="ml-2 text-[10px] text-zinc-500">{m.steps.length} 步</span>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    deleteMacro(m.id);
                  }}
                  className="text-zinc-500 hover:text-rose-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))
          )}
        </div>

        <div className="border-t border-zinc-800 pt-3">
          <div className="mb-1 flex justify-between text-[11px] text-zinc-400">
            <span>板载宏空间</span>
            <span className={`font-mono ${overflow ? 'text-rose-400' : 'text-cyan-300'}`}>
              {usedBytes} / {MACRO_MAX_BYTES} B ({pct}%)
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-800">
            <div
              className={`h-full transition-all ${overflow ? 'bg-rose-500' : 'bg-cyan-500'}`}
              style={{ width: `${pct}%` }}
            />
          </div>
          <button
            type="button"
            disabled={mode === 'disconnected' || busy || overflow}
            onClick={onApply}
            className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg bg-cyan-500 py-2 text-xs font-semibold text-zinc-950 hover:bg-cyan-400 disabled:opacity-40"
          >
            <Send className="h-3.5 w-3.5" />
            写入所有宏到键盘
          </button>
        </div>
      </div>

      {/* Macro editor */}
      <div className="rounded-xl border border-zinc-800 bg-zinc-900/75 p-4 sm:p-5">
        {!activeMacro ? (
          <div className="flex h-64 flex-col items-center justify-center gap-3 text-zinc-500">
            <Keyboard className="h-8 w-8 opacity-40" />
            <p className="text-xs">请在左侧选择或新建一个宏</p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 pb-3">
              <input
                type="text"
                value={activeMacro.name}
                onChange={(e) =>
                  onChange(
                    macros.map((m) =>
                      m.id === activeMacro.id ? { ...m, name: e.target.value } : m
                    )
                  )
                }
                className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-sm font-semibold text-zinc-100 outline-none focus:border-cyan-500"
              />

              <div className="flex flex-wrap items-center gap-2">
                <label className="flex items-center gap-1.5 text-xs text-zinc-300">
                  <input
                    type="checkbox"
                    checked={useRealDelay}
                    onChange={(e) => setUseRealDelay(e.target.checked)}
                    className="accent-cyan-400"
                  />
                  记录实际间隔
                </label>
                {!useRealDelay && (
                  <input
                    type="number"
                    min={10}
                    max={65535}
                    value={defaultDelay}
                    onChange={(e) => setDefaultDelay(Math.max(10, Number(e.target.value) || 50))}
                    className="w-20 rounded-lg border border-zinc-700 bg-zinc-950 px-2 py-1 font-mono text-xs text-zinc-100"
                  />
                )}
                <button
                  type="button"
                  onClick={() => setRecording((r) => !r)}
                  className={`flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                    recording
                      ? 'animate-pulse bg-rose-500 text-white'
                      : 'bg-emerald-500 text-zinc-950 hover:bg-emerald-400'
                  }`}
                >
                  {recording ? <Square className="h-3.5 w-3.5" /> : <Circle className="h-3.5 w-3.5" />}
                  {recording ? '停止录制' : '开始键盘录制'}
                </button>
              </div>
            </div>

            {/* Manual Insert Bar */}
            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-950/70 p-2.5 text-xs">
              <select
                value={newKeyCode}
                onChange={(e) => setNewKeyCode(Number(e.target.value))}
                className="rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-zinc-100"
              >
                {HID_KEY_OPTIONS.map((k) => (
                  <option key={k.code} value={k.code}>
                    {k.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() =>
                  appendStep({
                    kind: 'keyDown',
                    hidCode: newKeyCode,
                    label: HID_CODE_TO_LABEL.get(newKeyCode) ?? '',
                  })
                }
                className="rounded border border-zinc-700 bg-zinc-800 px-2 py-1 hover:border-cyan-500"
              >
                + 按下
              </button>
              <button
                type="button"
                onClick={() =>
                  appendStep({
                    kind: 'keyUp',
                    hidCode: newKeyCode,
                    label: HID_CODE_TO_LABEL.get(newKeyCode) ?? '',
                  })
                }
                className="rounded border border-zinc-700 bg-zinc-800 px-2 py-1 hover:border-cyan-500"
              >
                + 抬起
              </button>
              <span className="mx-1 text-zinc-700">|</span>
              <select
                value={newMouseBtn}
                onChange={(e) => setNewMouseBtn(Number(e.target.value) as 1 | 2 | 4)}
                className="rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-zinc-100"
              >
                <option value={1}>鼠标左键</option>
                <option value={2}>鼠标右键</option>
                <option value={4}>鼠标中键</option>
              </select>
              <button
                type="button"
                onClick={() => appendStep({ kind: 'mouseDown', button: newMouseBtn })}
                className="rounded border border-zinc-700 bg-zinc-800 px-2 py-1 hover:border-cyan-500"
              >
                + 鼠按
              </button>
              <button
                type="button"
                onClick={() => appendStep({ kind: 'mouseUp', button: newMouseBtn })}
                className="rounded border border-zinc-700 bg-zinc-800 px-2 py-1 hover:border-cyan-500"
              >
                + 鼠抬
              </button>
              <span className="mx-1 text-zinc-700">|</span>
              <input
                type="number"
                min={10}
                max={65535}
                value={newDelayMs}
                onChange={(e) => setNewDelayMs(Math.max(10, Number(e.target.value) || 10))}
                className="w-16 rounded border border-zinc-700 bg-zinc-900 px-2 py-1 font-mono text-zinc-100"
              />
              <button
                type="button"
                onClick={() => appendStep({ kind: 'delay', ms: newDelayMs })}
                className="rounded border border-zinc-700 bg-zinc-800 px-2 py-1 hover:border-cyan-500"
              >
                + 延时(ms)
              </button>
            </div>

            {/* Steps list */}
            <div className="max-h-[400px] space-y-1.5 overflow-y-auto pr-1">
              {activeMacro.steps.length === 0 ? (
                <div className="rounded-lg border border-dashed border-zinc-800 py-10 text-center text-xs text-zinc-500">
                  点击「开始键盘录制」或使用上方按钮手动插入动作
                </div>
              ) : (
                activeMacro.steps.map((s, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-950/80 px-3 py-1.5 text-xs"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="w-6 font-mono text-[10px] text-zinc-500">{idx + 1}</span>
                      {s.kind === 'keyDown' && (
                        <span className="flex items-center gap-1 text-emerald-300">
                          <Keyboard className="h-3.5 w-3.5" /> 按下 <strong>{s.label}</strong>
                        </span>
                      )}
                      {s.kind === 'keyUp' && (
                        <span className="flex items-center gap-1 text-sky-300">
                          <Keyboard className="h-3.5 w-3.5" /> 抬起 <strong>{s.label}</strong>
                        </span>
                      )}
                      {s.kind === 'mouseDown' && (
                        <span className="flex items-center gap-1 text-amber-300">
                          <MousePointerClick className="h-3.5 w-3.5" /> 鼠标按下 (btn {s.button})
                        </span>
                      )}
                      {s.kind === 'mouseUp' && (
                        <span className="flex items-center gap-1 text-violet-300">
                          <MousePointerClick className="h-3.5 w-3.5" /> 鼠标抬起 (btn {s.button})
                        </span>
                      )}
                      {s.kind === 'delay' && (
                        <span className="flex items-center gap-2 text-zinc-300">
                          <Clock className="h-3.5 w-3.5 text-zinc-500" />
                          延时
                          <input
                            type="number"
                            min={10}
                            max={65535}
                            value={s.ms}
                            onChange={(e) =>
                              updateStep(idx, {
                                kind: 'delay',
                                ms: Math.max(10, Math.min(65535, Number(e.target.value) || 10)),
                              })
                            }
                            className="w-20 rounded border border-zinc-700 bg-zinc-900 px-2 py-0.5 font-mono text-zinc-100"
                          />
                          ms
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => moveStep(idx, -1)}
                        className="rounded p-1 text-zinc-500 hover:bg-zinc-800 hover:text-zinc-200"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveStep(idx, 1)}
                        className="rounded p-1 text-zinc-500 hover:bg-zinc-800 hover:text-zinc-200"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeStep(idx)}
                        className="rounded p-1 text-zinc-500 hover:bg-zinc-800 hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
