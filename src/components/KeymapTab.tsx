import React from 'react';
import { Keyboard, RotateCcw, Save, Send, Sparkles } from 'lucide-react';
import {
  BROWSER_CODE_TO_HID,
  HID_KEY_OPTIONS,
  HID_MODIFIERS,
  MEDIA_ACTIONS,
  MOUSE_ACTIONS,
  WIN_SHORTCUTS,
} from '../data/keycodes';
import type { KeyboardModelDef } from '../data/devices';
import type { Xs75tKeyDef } from '../data/xs75tLayout';
import type { KeyAction, MacroDef, TransportMode } from '../hid/types';
import { formatActionShort } from '../utils/keyDisplay';

interface KeymapTabProps {
  model: KeyboardModelDef;
  mode: TransportMode;
  fnLayer: boolean;
  layerActions: Record<number, KeyAction>;
  macros: MacroDef[];
  busy: boolean;
  selectedKeyIndex: number;
  onChangeLayer: (fn: boolean) => void;
  onSetKeyAction: (keyIndex: number, action: KeyAction) => void;
  onResetLayer: () => void;
  onWriteLayer: () => void;
  onWriteSingleKey: (key: Xs75tKeyDef, action: KeyAction) => void;
}

type EditorTab = 'default' | 'disable' | 'key' | 'multikey' | 'mouse' | 'media' | 'winShortcut' | 'macro';

export const KeymapTab: React.FC<KeymapTabProps> = ({
  model,
  mode,
  fnLayer,
  layerActions,
  macros,
  busy,
  selectedKeyIndex,
  onChangeLayer,
  onSetKeyAction,
  onResetLayer,
  onWriteLayer,
  onWriteSingleKey,
}) => {
  const [capturing, setCapturing] = React.useState(false);

  const selectedKey = model.keys.find((k) => k.keyIndex === selectedKeyIndex) ?? model.keys[0];
  const currentAction: KeyAction = layerActions[selectedKeyIndex] ?? { type: 'default' };
  const [editorTab, setEditorTab] = React.useState<EditorTab>(currentAction.type);

  // Sync editor sub-tab when selecting another key
  React.useEffect(() => {
    const a = layerActions[selectedKeyIndex] ?? { type: 'default' };
    setEditorTab(a.type);
    setCapturing(false);
  }, [selectedKeyIndex, fnLayer]);

  const [keyCode, setKeyCode] = React.useState<number>(0x04);
  const [keyMods, setKeyMods] = React.useState<number>(0);
  const [mk1, setMk1] = React.useState<number>(0x04);
  const [mk2, setMk2] = React.useState<number>(0);
  const [mk3, setMk3] = React.useState<number>(0);
  const [mouseId, setMouseId] = React.useState<typeof MOUSE_ACTIONS[number]['id']>('left');
  const [mediaUsage, setMediaUsage] = React.useState<number>(0x00cd);
  const [winId, setWinId] = React.useState<string>('desktop');
  const [macroIdx, setMacroIdx] = React.useState<number>(0);
  const [macroMode, setMacroMode] = React.useState<1 | 2 | 3>(1);
  const [macroLoops, setMacroLoops] = React.useState<number>(1);

  React.useEffect(() => {
    if (currentAction.type === 'key') {
      setKeyCode(currentAction.hidCode);
      setKeyMods(currentAction.modifiers);
    } else if (currentAction.type === 'multikey') {
      setMk1(currentAction.code1);
      setMk2(currentAction.code2);
      setMk3(currentAction.code3);
    } else if (currentAction.type === 'mouse') {
      setMouseId(currentAction.mouseId);
    } else if (currentAction.type === 'media') {
      setMediaUsage(currentAction.usage16);
    } else if (currentAction.type === 'winShortcut') {
      setWinId(currentAction.shortcutId);
    } else if (currentAction.type === 'macro') {
      setMacroIdx(currentAction.macroIndex);
      setMacroMode(currentAction.mode);
      setMacroLoops(currentAction.loopCount);
    }
  }, [selectedKeyIndex, fnLayer]);

  React.useEffect(() => {
    if (!capturing) return;
    const onKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const hid = BROWSER_CODE_TO_HID[e.code];
      if (!hid) return;
      let mod = 0;
      if (e.ctrlKey && hid !== 0xe0 && hid !== 0xe4) mod |= 0x01;
      if (e.shiftKey && hid !== 0xe1 && hid !== 0xe5) mod |= 0x02;
      if (e.altKey && hid !== 0xe2 && hid !== 0xe6) mod |= 0x04;
      if (e.metaKey && hid !== 0xe3 && hid !== 0xe7) mod |= 0x08;
      setKeyCode(hid);
      setKeyMods(mod);
      setCapturing(false);
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [capturing]);

  const buildDraftAction = (): KeyAction => {
    switch (editorTab) {
      case 'default':
        return { type: 'default' };
      case 'disable':
        return { type: 'disable' };
      case 'key':
        return { type: 'key', hidCode: keyCode, modifiers: keyMods };
      case 'multikey':
        return { type: 'multikey', code1: mk1, code2: mk2, code3: mk3 };
      case 'mouse':
        return { type: 'mouse', mouseId };
      case 'media': {
        const found = MEDIA_ACTIONS.find((m) => m.usage16 === mediaUsage);
        return { type: 'media', usage16: mediaUsage, label: found?.label ?? '' };
      }
      case 'winShortcut':
        return { type: 'winShortcut', shortcutId: winId };
      case 'macro':
        return { type: 'macro', macroIndex: macroIdx, mode: macroMode, loopCount: macroLoops };
    }
  };

  const modifiedCount = Object.values(layerActions).filter((a) => a.type !== 'default').length;
  const connected = mode !== 'disconnected';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-zinc-900/70 px-4 py-3">
        <div className="flex items-center gap-2">
          <div className="flex rounded-lg border border-zinc-700 bg-zinc-950 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => onChangeLayer(false)}
              className={`rounded-md px-3 py-1.5 font-medium transition ${
                !fnLayer ? 'bg-cyan-500 text-zinc-950' : 'text-zinc-400 hover:text-zinc-100'
              }`}
            >
              标准层 (Base)
            </button>
            <button
              type="button"
              onClick={() => onChangeLayer(true)}
              className={`rounded-md px-3 py-1.5 font-medium transition ${
                fnLayer ? 'bg-violet-500 text-white' : 'text-zinc-400 hover:text-zinc-100'
              }`}
            >
              Fn 组合层
            </button>
          </div>
          <span className="text-xs text-zinc-400">
            已修改 <strong className="font-mono text-cyan-300">{modifiedCount}</strong> 个键
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onResetLayer}
            className="flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs text-zinc-300 hover:border-zinc-500"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            恢复本层默认
          </button>
          <button
            type="button"
            onClick={onWriteLayer}
            disabled={!connected || busy}
            className="flex items-center gap-1.5 rounded-lg bg-cyan-500 px-4 py-1.5 text-xs font-semibold text-zinc-950 shadow-sm shadow-cyan-500/20 hover:bg-cyan-400 disabled:opacity-40"
          >
            <Send className="h-3.5 w-3.5" />
            写入整层到键盘
          </button>
        </div>
      </div>

      {selectedKey && (
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/75 p-4 sm:p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 pb-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 min-w-[44px] items-center justify-center rounded-lg border border-cyan-500/50 bg-cyan-950/50 px-2 font-mono text-sm font-bold text-cyan-200">
                {selectedKey.name}
              </div>
              <div>
                <h3 className="text-sm font-semibold text-zinc-100">
                  编辑 {fnLayer ? 'Fn + ' : ''}{selectedKey.desc}
                  <span className="ml-2 rounded bg-zinc-800 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">
                    {selectedKey.kind === 'knob' ? '旋钮' : selectedKey.kind === 'joystick' ? '五向摇杆' : '按键'} · idx #{selectedKey.keyIndex}
                  </span>
                </h3>
                <p className="text-xs text-zinc-400">
                  当前映射：{formatActionShort(currentAction, macros) || '默认原始功能'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const draft = buildDraftAction();
                  onSetKeyAction(selectedKey.keyIndex, draft);
                }}
                className="flex items-center gap-1.5 rounded-lg border border-cyan-500/50 bg-cyan-500/15 px-3 py-1.5 text-xs font-medium text-cyan-200 hover:bg-cyan-500/25"
              >
                <Save className="h-3.5 w-3.5" />
                保存到草稿
              </button>
              {(mode === 'w24g' || mode === 'demo') && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    const draft = buildDraftAction();
                    onSetKeyAction(selectedKey.keyIndex, draft);
                    onWriteSingleKey(selectedKey, draft);
                  }}
                  className="flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-40"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  立即单键写入 (2.4G)
                </button>
              )}
            </div>
          </div>

          <div className="mb-4 flex flex-wrap gap-1.5">
            {(
              [
                ['default', '默认功能'],
                ['disable', '禁用按键'],
                ['key', '单键 / 组合键'],
                ['multikey', '多键同时触发'],
                ['mouse', '鼠标功能'],
                ['media', '多媒体 / 浏览器'],
                ['winShortcut', 'Windows 快捷'],
                ['macro', '绑定宏'],
              ] as [EditorTab, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setEditorTab(id)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                  editorTab === id
                    ? 'border-cyan-500/60 bg-cyan-500/15 text-cyan-200'
                    : 'border-zinc-800 bg-zinc-950/70 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {editorTab === 'default' && (
            <p className="text-xs text-zinc-400">
              恢复该按键为出厂默认功能（编码 <code className="font-mono text-zinc-300">00 00 00 00</code>）。
            </p>
          )}

          {editorTab === 'disable' && (
            <p className="text-xs text-rose-300">
              禁用此按键，按下后不产生任何输入（编码 <code className="font-mono">05 03 00 00</code>）。
            </p>
          )}

          {editorTab === 'key' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => setCapturing((c) => !c)}
                  className={`flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-medium transition ${
                    capturing
                      ? 'animate-pulse border-amber-400 bg-amber-500/20 text-amber-200'
                      : 'border-zinc-700 bg-zinc-950 text-zinc-200 hover:border-cyan-500/60'
                  }`}
                >
                  <Keyboard className="h-4 w-4" />
                  {capturing ? '请按下任意键盘按键或组合键…' : '实时按键捕获'}
                </button>

                <select
                  value={keyCode}
                  onChange={(e) => setKeyCode(Number(e.target.value))}
                  className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 outline-none focus:border-cyan-500"
                >
                  {HID_KEY_OPTIONS.map((opt) => (
                    <option key={opt.code} value={opt.code}>
                      {opt.label} (0x{opt.code.toString(16).toUpperCase().padStart(2, '0')})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div className="mb-1.5 text-xs text-zinc-400">修饰键（可多选组成组合键）：</div>
                <div className="flex flex-wrap gap-1.5">
                  {HID_MODIFIERS.map((m) => {
                    const active = (keyMods & m.bit) !== 0;
                    return (
                      <button
                        key={m.bit}
                        type="button"
                        onClick={() => setKeyMods((prev) => prev ^ m.bit)}
                        className={`rounded-md border px-2.5 py-1 text-xs font-medium transition ${
                          active
                            ? 'border-cyan-500 bg-cyan-500/20 text-cyan-200'
                            : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-700'
                        }`}
                      >
                        {m.fullLabel}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {editorTab === 'multikey' && (
            <div className="space-y-3">
              <p className="text-xs text-zinc-400">
                同时发送最多 3 个按键键码（编码 <code className="font-mono text-zinc-300">07 c1 c2 c3</code>），选 0 表示空。
              </p>
              <div className="grid gap-3 sm:grid-cols-3">
                {[
                  { label: '按键 1', val: mk1, set: setMk1 },
                  { label: '按键 2', val: mk2, set: setMk2 },
                  { label: '按键 3', val: mk3, set: setMk3 },
                ].map(({ label, val, set }) => (
                  <label key={label} className="block text-xs text-zinc-300">
                    <span className="mb-1 block">{label}</span>
                    <select
                      value={val}
                      onChange={(e) => set(Number(e.target.value))}
                      className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-zinc-100"
                    >
                      <option value={0}>无 (0x00)</option>
                      {HID_KEY_OPTIONS.map((opt) => (
                        <option key={opt.code} value={opt.code}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </label>
                ))}
              </div>
            </div>
          )}

          {editorTab === 'mouse' && (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {MOUSE_ACTIONS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMouseId(m.id)}
                  className={`rounded-lg border px-3 py-2 text-xs font-medium transition ${
                    mouseId === m.id
                      ? 'border-cyan-500 bg-cyan-500/15 text-cyan-200'
                      : 'border-zinc-800 bg-zinc-950 text-zinc-300 hover:border-zinc-700'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          )}

          {editorTab === 'media' && (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-6">
              {MEDIA_ACTIONS.map((m) => (
                <button
                  key={m.usage16}
                  type="button"
                  onClick={() => setMediaUsage(m.usage16)}
                  className={`rounded-lg border px-2.5 py-2 text-xs font-medium transition ${
                    mediaUsage === m.usage16
                      ? 'border-cyan-500 bg-cyan-500/15 text-cyan-200'
                      : 'border-zinc-800 bg-zinc-950 text-zinc-300 hover:border-zinc-700'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          )}

          {editorTab === 'winShortcut' && (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {WIN_SHORTCUTS.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setWinId(s.id)}
                  className={`rounded-lg border px-3 py-2 text-xs font-medium transition ${
                    winId === s.id
                      ? 'border-cyan-500 bg-cyan-500/15 text-cyan-200'
                      : 'border-zinc-800 bg-zinc-950 text-zinc-300 hover:border-zinc-700'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          )}

          {editorTab === 'macro' && (
            <div className="space-y-3">
              {macros.length === 0 ? (
                <p className="text-xs text-amber-300">
                  还没有创建任何宏，请先到「宏管理器」标签页新建并写入宏。
                </p>
              ) : (
                <div className="flex flex-wrap items-center gap-3">
                  <select
                    value={macroIdx}
                    onChange={(e) => setMacroIdx(Number(e.target.value))}
                    className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-zinc-100"
                  >
                    {macros.map((m, i) => (
                      <option key={m.id} value={i}>
                        #{i + 1} · {m.name} ({m.steps.length} 步)
                      </option>
                    ))}
                  </select>
                  <select
                    value={macroMode}
                    onChange={(e) => setMacroMode(Number(e.target.value) as 1 | 2 | 3)}
                    className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-zinc-100"
                  >
                    <option value={1}>播放指定次数</option>
                    <option value={2}>再次按下停止</option>
                    <option value={3}>松开按键停止</option>
                  </select>
                  {macroMode === 1 && (
                    <label className="flex items-center gap-2 text-xs text-zinc-300">
                      循环次数
                      <input
                        type="number"
                        min={1}
                        max={255}
                        value={macroLoops}
                        onChange={(e) =>
                          setMacroLoops(Math.max(1, Math.min(255, Number(e.target.value) || 1)))
                        }
                        className="w-20 rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 font-mono text-xs text-zinc-100"
                      />
                    </label>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
