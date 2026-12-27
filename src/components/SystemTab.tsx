import React from 'react';
import { AlertTriangle, Gauge, Moon, RotateCcw, Send, ShieldAlert } from 'lucide-react';
import { RESPOND_TIME_OPTIONS, SLEEP_TIME_OPTIONS } from '../data/keycodes';
import type { SystemConfig, TransportMode } from '../hid/types';

interface SystemTabProps {
  mode: TransportMode;
  config: SystemConfig;
  busy: boolean;
  onChange: (cfg: SystemConfig) => void;
  onApply: () => void;
  onFactoryReset: () => void;
}

export const SystemTab: React.FC<SystemTabProps> = ({
  mode,
  config,
  busy,
  onChange,
  onApply,
  onFactoryReset,
}) => {
  const [confirmReset, setConfirmReset] = React.useState(false);

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      {/* Toggles & Sleep */}
      <div className="space-y-4 rounded-xl border border-zinc-800 bg-zinc-900/75 p-5">
        <div className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
          <ShieldAlert className="h-4 w-4 text-cyan-400" />
          快捷键锁定与休眠
        </div>

        <div className="space-y-2.5">
          {(
            [
              ['disableWin', '禁用 Windows 键', '防止游戏时误触弹出开始菜单'],
              ['disableAltF4', '禁用 Alt + F4', '防止误关闭当前窗口'],
              ['disableAltTab', '禁用 Alt + Tab', '防止游戏时意外切出窗口'],
            ] as ['disableWin' | 'disableAltF4' | 'disableAltTab', string, string][]
          ).map(([key, title, desc]) => (
            <label
              key={key}
              className="flex cursor-pointer items-center justify-between rounded-lg border border-zinc-800 bg-zinc-950/70 px-3.5 py-3 transition hover:border-zinc-700"
            >
              <div>
                <div className="text-xs font-medium text-zinc-100">{title}</div>
                <div className="text-[11px] text-zinc-500">{desc}</div>
              </div>
              <input
                type="checkbox"
                checked={config[key]}
                onChange={(e) => onChange({ ...config, [key]: e.target.checked })}
                className="h-4 w-4 accent-cyan-400"
              />
            </label>
          ))}

          <label className="flex cursor-pointer items-center justify-between rounded-lg border border-zinc-800 bg-zinc-950/70 px-3.5 py-3 transition hover:border-zinc-700">
            <div>
              <div className="text-xs font-medium text-zinc-100">Fn 开关切换模式</div>
              <div className="text-[11px] text-zinc-500">开启后单击 Fn 即可锁定/切换组合层</div>
            </div>
            <input
              type="checkbox"
              checked={config.fnSwitch === 1}
              onChange={(e) => onChange({ ...config, fnSwitch: e.target.checked ? 1 : 0 })}
              className="h-4 w-4 accent-cyan-400"
            />
          </label>
        </div>

        <div className="pt-2">
          <div className="mb-2 flex items-center gap-1.5 text-xs font-medium text-zinc-300">
            <Moon className="h-3.5 w-3.5 text-violet-400" />
            无线自动休眠时间
          </div>
          <div className="grid grid-cols-4 gap-2">
            {SLEEP_TIME_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => onChange({ ...config, sleepTime: opt.value })}
                className={`rounded-lg border py-2 text-xs font-medium transition ${
                  config.sleepTime === opt.value
                    ? 'border-cyan-500 bg-cyan-500/15 text-cyan-200'
                    : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-700'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Latency / Debounce & Reset */}
      <div className="flex flex-col gap-4 rounded-xl border border-zinc-800 bg-zinc-900/75 p-5">
        <div className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
          <Gauge className="h-4 w-4 text-emerald-400" />
          按键响应时间（消抖延迟档位）
        </div>

        <div className="space-y-2">
          {RESPOND_TIME_OPTIONS.map((opt) => {
            const active = config.keyRespondTime === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => onChange({ ...config, keyRespondTime: opt.value })}
                className={`flex w-full items-center justify-between rounded-lg border px-3.5 py-2.5 text-left text-xs transition ${
                  active
                    ? 'border-cyan-500 bg-cyan-500/15 text-cyan-100'
                    : 'border-zinc-800 bg-zinc-950/70 text-zinc-300 hover:border-zinc-700'
                }`}
              >
                <span className="font-semibold">{opt.level}</span>
                <span className="flex gap-3 font-mono text-[11px] text-zinc-400">
                  <span>有线 {opt.wired}</span>
                  <span>2.4G {opt.w24g}</span>
                  <span>蓝牙 {opt.bt}</span>
                </span>
              </button>
            );
          })}
        </div>
        <p className="text-[11px] text-zinc-500">
          提示：因轴体差异，档位过低可能出现连击现象；如出现连击请适当调高档位。
        </p>

        <div className="mt-auto space-y-3 pt-2">
          <button
            type="button"
            disabled={mode === 'disconnected' || busy}
            onClick={onApply}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-cyan-500 py-2.5 text-xs font-semibold text-zinc-950 hover:bg-cyan-400 disabled:opacity-40"
          >
            <Send className="h-3.5 w-3.5" />
            应用系统设置到键盘
          </button>

          <div className="rounded-lg border border-rose-500/30 bg-rose-950/20 p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs text-rose-200">
                <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" />
                恢复出厂设置将清除键盘内自定义数据
              </div>
              {!confirmReset ? (
                <button
                  type="button"
                  disabled={mode === 'disconnected' || busy}
                  onClick={() => setConfirmReset(true)}
                  className="shrink-0 rounded-md border border-rose-500/50 px-2.5 py-1 text-xs font-medium text-rose-200 hover:bg-rose-500/20 disabled:opacity-40"
                >
                  恢复出厂
                </button>
              ) : (
                <div className="flex shrink-0 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="rounded-md border border-zinc-700 bg-zinc-900 px-2 py-1 text-xs text-zinc-300"
                  >
                    取消
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setConfirmReset(false);
                      onFactoryReset();
                    }}
                    className="flex items-center gap-1 rounded-md bg-rose-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-rose-500"
                  >
                    <RotateCcw className="h-3 w-3" />
                    确认重置
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
