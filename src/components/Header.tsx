import React from 'react';
import {
  BatteryCharging,
  CheckCircle2,
  Clock,
  Cpu,
  Download,
  FileCode2,
  FlaskConical,
  Keyboard,
  Plug,
  RefreshCw,
  Terminal,
  Trash2,
  Upload,
  Wifi,
} from 'lucide-react';
import type { KeyboardModelDef } from '../data/devices';
import type { DeviceStatus } from '../hid/types';

interface HeaderProps {
  status: DeviceStatus;
  models: KeyboardModelDef[];
  activeModel: KeyboardModelDef;
  autoDetectedModelId: string | null;
  webHidSupported: boolean;
  busy: boolean;
  logOpen: boolean;
  logCount: number;
  onSelectModel: (id: string) => void;
  onImportXml: (file: File) => void;
  onExportModel: () => void;
  onDeleteCustomModel: (id: string) => void;
  onConnect: () => void;
  onEnterDemo: () => void;
  onDisconnect: () => void;
  onRefreshBattery: () => void;
  onSyncTime: () => void;
  onExport: () => void;
  onImport: (file: File) => void;
  onToggleLog: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  status,
  models,
  activeModel,
  autoDetectedModelId,
  webHidSupported,
  busy,
  logOpen,
  logCount,
  onSelectModel,
  onImportXml,
  onExportModel,
  onDeleteCustomModel,
  onConnect,
  onEnterDemo,
  onDisconnect,
  onRefreshBattery,
  onSyncTime,
  onExport,
  onImport,
  onToggleLog,
}) => {
  const fileRef = React.useRef<HTMLInputElement>(null);
  const xmlRef = React.useRef<HTMLInputElement>(null);
  const connected = status.mode !== 'disconnected';
  const isAuto = connected && autoDetectedModelId === activeModel.id;

  return (
    <header className="sticky top-0 z-30 border-b border-zinc-800/80 bg-zinc-950/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-cyan-500/30 bg-gradient-to-br from-cyan-500/20 to-violet-500/20 text-cyan-300 shadow-lg shadow-cyan-950/40">
            <Keyboard className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base font-bold tracking-tight text-zinc-100">
                HELLOGANSS
              </h1>
              <span className="rounded-md border border-zinc-700 bg-zinc-900 px-1.5 py-0.5 font-mono text-[10px] font-medium text-cyan-400">
                WebHID
              </span>
            </div>
            <p className="text-xs text-zinc-400">开源网页版驱动 · 免安装直连板载闪存 · 多机型自动识别与 XML 布局扩展</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Mode badge */}
          {connected && (
            <div className="flex items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-900/90 px-2.5 py-1.5 text-xs">
              {status.mode === 'w24g' && <Wifi className="h-3.5 w-3.5 text-emerald-400" />}
              {status.mode === 'usb' && <Plug className="h-3.5 w-3.5 text-cyan-400" />}
              {status.mode === 'demo' && <span className="h-2 w-2 rounded-full bg-amber-400" />}
              <span className="font-medium text-zinc-200">
                {status.mode === 'w24g' && '2.4G 无线'}
                {status.mode === 'usb' && 'USB 有线'}
                {status.mode === 'demo' && '模拟演示模式'}
              </span>
              {status.battery !== null && (
                <button
                  type="button"
                  onClick={onRefreshBattery}
                  disabled={busy}
                  title="点击刷新电量"
                  className="ml-1 flex items-center gap-1 rounded bg-zinc-800 px-1.5 py-0.5 font-mono text-[11px] text-emerald-300 hover:bg-zinc-700"
                >
                  <BatteryCharging className="h-3 w-3" />
                  {status.battery}%
                  <RefreshCw className="h-2.5 w-2.5 opacity-60" />
                </button>
              )}
            </div>
          )}

          {connected && (
            <button
              type="button"
              onClick={onSyncTime}
              disabled={busy}
              className="flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-cyan-500/60 hover:text-cyan-200 disabled:opacity-50"
            >
              <Clock className="h-3.5 w-3.5 text-cyan-400" />
              同步时间
            </button>
          )}

          <button
            type="button"
            onClick={onExport}
            className="flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-300 transition hover:border-zinc-700 hover:text-zinc-100"
            title="导出 JSON 配置"
          >
            <Download className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">导出</span>
          </button>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-300 transition hover:border-zinc-700 hover:text-zinc-100"
            title="导入 JSON 配置"
          >
            <Upload className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">导入</span>
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onImport(f);
              e.target.value = '';
            }}
          />

          <button
            type="button"
            onClick={onToggleLog}
            className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
              logOpen
                ? 'border-cyan-500/60 bg-cyan-500/15 text-cyan-200'
                : 'border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-700'
            }`}
          >
            <Terminal className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">HID 日志</span>
            {logCount > 0 && (
              <span className="rounded bg-zinc-800 px-1 font-mono text-[10px] text-zinc-400">
                {logCount}
              </span>
            )}
          </button>

          {!connected ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onEnterDemo}
                className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-amber-500/50 hover:text-amber-200"
              >
                演示模式
              </button>
              <button
                type="button"
                onClick={onConnect}
                disabled={!webHidSupported || busy}
                className="rounded-lg bg-cyan-500 px-3.5 py-1.5 text-xs font-semibold text-zinc-950 shadow-sm shadow-cyan-500/20 transition hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-40"
              >
                连接键盘
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-1.5">
              {status.mode === 'usb' && !status.hasLcd && (
                <button
                  type="button"
                  onClick={onConnect}
                  disabled={busy}
                  className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-2.5 py-1.5 text-xs font-medium text-amber-200 hover:bg-amber-500/20"
                >
                  授权屏幕接口
                </button>
              )}
              <button
                type="button"
                onClick={onDisconnect}
                disabled={busy}
                className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-rose-500/60 hover:text-rose-200"
              >
                断开连接
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Model switcher & XML layout importer bar */}
      <div className="border-t border-zinc-800/60 bg-zinc-900/50">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2 px-4 py-1.5 sm:px-6">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="flex items-center gap-1 text-zinc-400">
              <Cpu className="h-3.5 w-3.5 text-cyan-400" />
              机型布局
            </span>
            <select
              aria-label="选择键盘型号"
              value={activeModel.id}
              onChange={(e) => onSelectModel(e.target.value)}
              className="rounded-md border border-zinc-700 bg-zinc-950 px-2.5 py-1 text-xs font-medium text-zinc-100 outline-none transition hover:border-zinc-500 focus:border-cyan-500"
            >
              {models.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}（{m.keys.length} 键 ·{' '}
                  {m.source === 'custom-xml' ? 'XML自定义' : m.verified ? '已实测' : '待实测'}）
                </option>
              ))}
            </select>

            {isAuto && (
              <span className="rounded-md border border-cyan-500/40 bg-cyan-500/15 px-1.5 py-0.5 text-[10px] font-medium text-cyan-200">
                已自动识别
              </span>
            )}
            {activeModel.source === 'custom-xml' ? (
              <span className="flex items-center gap-1 rounded-md border border-violet-500/40 bg-violet-500/15 px-1.5 py-0.5 text-[10px] font-medium text-violet-200">
                <FileCode2 className="h-3 w-3" />
                XML 动态生成
              </span>
            ) : activeModel.verified ? (
              <span className="flex items-center gap-1 rounded-md border border-emerald-500/40 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-medium text-emerald-300">
                <CheckCircle2 className="h-3 w-3" />
                已真机实测
              </span>
            ) : (
              <span className="flex items-center gap-1 rounded-md border border-amber-500/40 bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-medium text-amber-300">
                <FlaskConical className="h-3 w-3" />
                待真机实测
              </span>
            )}
            <span className="hidden text-[11px] text-zinc-500 md:inline">
              {activeModel.keys.length} 个可配置单元
              {status.mode === 'w24g' && !isAuto ? ' · 2.4G 接收器共享 VID/PID，可手动切换' : ''}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <button
              type="button"
              onClick={() => xmlRef.current?.click()}
              className="flex items-center gap-1 rounded-md border border-zinc-700 bg-zinc-950 px-2.5 py-1 text-[11px] font-medium text-cyan-300 transition hover:border-cyan-500/60 hover:bg-cyan-500/10"
              title="导入官方驱动 layouts/*-keyboard.xml 动态生成任意同系列键盘布局"
            >
              <FileCode2 className="h-3.5 w-3.5" />
              导入 XML 布局
            </button>
            <input
              ref={xmlRef}
              type="file"
              accept=".xml,text/xml,application/xml"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) onImportXml(f);
                e.target.value = '';
              }}
            />
            {activeModel.source === 'custom-xml' && (
              <>
                <button
                  type="button"
                  onClick={onExportModel}
                  className="flex items-center gap-1 rounded-md border border-zinc-700 bg-zinc-950 px-2 py-1 text-[11px] text-zinc-300 transition hover:border-cyan-500/50 hover:text-cyan-200"
                  title="导出布局 JSON 便于提交 GitHub Issue 贡献新机型"
                >
                  <Download className="h-3 w-3" />
                  导出布局JSON
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteCustomModel(activeModel.id)}
                  className="flex items-center gap-1 rounded-md border border-rose-500/30 bg-rose-950/20 px-2 py-1 text-[11px] text-rose-300 transition hover:bg-rose-950/50"
                  title="移除此自定义 XML 机型"
                >
                  <Trash2 className="h-3 w-3" />
                  移除
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {!webHidSupported && (
        <div className="border-t border-amber-500/30 bg-amber-500/10 px-4 py-1.5 text-center text-xs text-amber-200">
          当前浏览器不支持 WebHID API，请使用 <strong>Chrome</strong> 或 <strong>Edge</strong> 浏览器以连接真实键盘；你仍可使用「演示模式」完整预览界面。
        </div>
      )}
    </header>
  );
};
