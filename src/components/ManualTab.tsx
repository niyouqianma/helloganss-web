import React from 'react';
import {
  BatteryCharging,
  Bluetooth,
  BookOpen,
  Gamepad2,
  Keyboard,
  Lightbulb,
  Monitor,
  Music,
  RotateCw,
  Search,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import {
  AMBIENT_SHORTCUTS,
  BASIC_SHORTCUTS,
  BATTERY_TIPS,
  BLUETOOTH_SHORTCUTS,
  BLUETOOTH_STEPS,
  CARE_TIPS,
  CUSTOM_LIGHT_STEPS,
  LED_INDICATORS,
  LIGHTING_SHORTCUTS,
  MANUAL_CATEGORIES,
  MEDIA_ROWS,
  MODE_SWITCH,
  NUMPAD_GRID,
  SCREEN_SHORTCUTS,
  type ManualCategoryId,
  type ShortcutRow,
} from '../data/manualData';
import { resolveManualHighlightIndices } from '../utils/lightingPreview';

const Kbd: React.FC<{ children: React.ReactNode; accent?: boolean }> = ({ children, accent }) => (
  <kbd
    className={`inline-flex min-w-[26px] items-center justify-center rounded-md border px-1.5 py-0.5 font-mono text-[11px] font-semibold shadow-[0_2px_0_0_rgba(0,0,0,0.5)] ${
      accent
        ? 'border-cyan-500/50 bg-cyan-950/70 text-cyan-200'
        : 'border-zinc-700 bg-zinc-800/90 text-zinc-100'
    }`}
  >
    {children}
  </kbd>
);

const KeyCombo: React.FC<{ keys: string[] }> = ({ keys }) => (
  <span className="inline-flex flex-wrap items-center gap-1">
    {keys.map((k, idx) => (
      <React.Fragment key={`${k}-${idx}`}>
        {idx > 0 && <span className="text-[10px] text-zinc-500">+</span>}
        <Kbd accent={idx === 0 && k === 'FN'}>{k}</Kbd>
      </React.Fragment>
    ))}
  </span>
);

function matchQuery(q: string, ...parts: Array<string | undefined>): boolean {
  if (!q) return true;
  const hay = parts.filter(Boolean).join(' ').toLowerCase();
  return hay.includes(q);
}

const ShortcutList: React.FC<{
  rows: ShortcutRow[];
  onHoverKeys?: (keyIndices: number[]) => void;
}> = ({ rows, onHoverKeys }) => (
  <div className="divide-y divide-zinc-800/80">
    {rows.map((r, i) => (
      <div
        key={`${r.keys.join('+')}-${i}`}
        onMouseEnter={() => onHoverKeys?.(resolveManualHighlightIndices(r.keys))}
        onMouseLeave={() => onHoverKeys?.([])}
        className="flex flex-col gap-1.5 rounded-md px-1.5 py-2.5 transition hover:bg-amber-500/5 sm:flex-row sm:items-start sm:justify-between sm:gap-4"
      >
        <div className="flex shrink-0 items-center gap-2 sm:w-44">
          <KeyCombo keys={r.keys} />
        </div>
        <div className="flex-1 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium text-zinc-100">{r.title}</span>
            {r.hold && (
              <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-medium text-amber-300">
                {r.hold}
              </span>
            )}
          </div>
          {r.note && <p className="mt-0.5 text-[11px] leading-relaxed text-zinc-400">{r.note}</p>}
        </div>
      </div>
    ))}
  </div>
);

const SectionCard: React.FC<{
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  subtitle?: string;
  badge?: string;
  accentClass?: string;
  children: React.ReactNode;
}> = ({ icon: Icon, title, subtitle, badge, accentClass = 'text-cyan-400', children }) => (
  <section className="rounded-xl border border-zinc-800 bg-zinc-900/75 p-4 sm:p-5">
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 pb-3">
      <div className="flex items-center gap-2.5">
        <div className={`flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-700/80 bg-zinc-950 ${accentClass}`}>
          <Icon className="h-4 w-4" />
        </div>
        <div>
          <h3 className="text-sm font-semibold text-zinc-100">{title}</h3>
          {subtitle && <p className="text-[11px] text-zinc-400">{subtitle}</p>}
        </div>
      </div>
      {badge && (
        <span className="rounded-md border border-zinc-700 bg-zinc-950 px-2 py-0.5 font-mono text-[10px] text-zinc-300">
          {badge}
        </span>
      )}
    </div>
    {children}
  </section>
);

interface ManualTabProps {
  onHoverKeys?: (keyIndices: number[]) => void;
}

export const ManualTab: React.FC<ManualTabProps> = ({ onHoverKeys }) => {
  const [query, setQuery] = React.useState('');
  const [category, setCategory] = React.useState<ManualCategoryId>('all');

  React.useEffect(() => () => onHoverKeys?.([]), [onHoverKeys]);

  const q = query.trim().toLowerCase();
  const show = (id: Exclude<ManualCategoryId, 'all'>) => category === 'all' || category === id;

  const filteredScreen = SCREEN_SHORTCUTS.filter((r) =>
    matchQuery(q, r.keys.join(' '), r.title, r.note, r.hold, '屏幕 TFT APM 时钟')
  );
  const filteredBasic = BASIC_SHORTCUTS.filter((r) =>
    matchQuery(q, r.keys.join(' '), r.title, r.note, r.hold, '基础 旋钮 重置 出厂 省电 NumLock')
  );
  const filteredMedia = MEDIA_ROWS.filter((r) =>
    matchQuery(q, 'FN', r.key, r.win, r.mac, '多媒体 音量 播放 亮度 计算器')
  );
  const filteredBt = BLUETOOTH_SHORTCUTS.filter((r) =>
    matchQuery(q, r.keys.join(' '), r.title, r.note, r.hold, '蓝牙 BT 配对 对码')
  );
  const filteredLight = LIGHTING_SHORTCUTS.filter((r) =>
    matchQuery(q, r.keys.join(' '), r.title, r.note, r.hold, '灯光 RGB 亮度 速度 摇杆 自定义')
  );
  const filteredAmbient = AMBIENT_SHORTCUTS.filter((r) =>
    matchQuery(q, r.keys.join(' '), r.title, r.note, '氛围灯 灯条 摇杆 光谱')
  );
  const showIndicators =
    show('indicators') &&
    matchQuery(q, '指示灯 Num Caps Scroll Win 电量 充电 休眠 开关 2.4G 蓝牙', ...LED_INDICATORS.map((x) => x.name), ...BATTERY_TIPS.map((x) => x.desc));
  const showCare =
    show('care') &&
    matchQuery(q, '保养 灰尘 键帽 清洁 进液 售后', ...CARE_TIPS.map((x) => `${x.title} ${x.desc}`));

  const hasAny =
    (show('screen') && filteredScreen.length > 0) ||
    (show('basic') && (filteredBasic.length > 0 || matchQuery(q, '旋钮 音量 静音 numlock 数字小键盘'))) ||
    (show('media') && filteredMedia.length > 0) ||
    (show('bluetooth') && (filteredBt.length > 0 || matchQuery(q, '蓝牙 配对'))) ||
    (show('lighting') && (filteredLight.length > 0 || matchQuery(q, '摇杆 五向 自定义灯光 录制'))) ||
    (show('ambient') && filteredAmbient.length > 0) ||
    showIndicators ||
    showCare;

  return (
    <div className="space-y-5">
      {/* Header + Search + Category Pills */}
      <div className="rounded-xl border border-zinc-800 bg-zinc-900/75 p-4 sm:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-cyan-500/30 bg-cyan-500/15 text-cyan-300">
              <BookOpen className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-zinc-100">
                HELLO GANSS XS75T-LI 按键使用说明书
              </h2>
              <p className="text-xs text-zinc-400">
                2.4G · Bluetooth · RGB 全功能组合键速查（使用不同组合键时，指示灯会以不同频次闪烁提示）
              </p>
            </div>
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜索按键或功能（屏幕 / 蓝牙 / 摇杆）"
              className="w-full rounded-lg border border-zinc-700 bg-zinc-950 py-1.5 pr-8 pl-8 text-xs text-zinc-100 outline-none placeholder:text-zinc-500 focus:border-cyan-500"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="absolute top-1/2 right-2 -translate-y-1/2 text-zinc-500 hover:text-zinc-200"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {MANUAL_CATEGORIES.map((c) => {
            const active = category === c.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => setCategory(c.id)}
                className={`rounded-lg border px-3 py-1 text-xs font-medium transition ${
                  active
                    ? 'border-cyan-500/60 bg-cyan-500/15 text-cyan-200'
                    : 'border-zinc-800 bg-zinc-950/70 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
                }`}
              >
                {c.label}
              </button>
            );
          })}
        </div>
      </div>

      {!hasAny && (
        <div className="rounded-xl border border-dashed border-zinc-800 bg-zinc-900/40 py-12 text-center text-xs text-zinc-500">
          未找到匹配「{query}」的说明条目，请尝试清空搜索关键词。
        </div>
      )}

      {/* Indicators & Mode Switch */}
      {showIndicators && (
        <div className="grid gap-5 lg:grid-cols-2">
          <SectionCard
            icon={Lightbulb}
            title="指示灯定义与模式开关"
            subtitle="由上到下 4 颗指示灯 & 左侧模式拨动开关"
            accentClass="text-amber-400"
          >
            <div className="space-y-4">
              <div className="space-y-2 rounded-lg border border-zinc-800 bg-zinc-950/70 p-3">
                {LED_INDICATORS.map((led) => (
                  <div key={led.pos} className="flex items-center gap-3 text-xs">
                    <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${led.color} shadow-[0_0_8px_currentColor]`} />
                    <span className="font-mono text-[10px] text-zinc-500">LED {led.pos}</span>
                    <span className="text-zinc-200">{led.name}</span>
                  </div>
                ))}
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {MODE_SWITCH.map((m) => (
                  <div key={m.mode} className="rounded-lg border border-zinc-800 bg-zinc-950/70 p-3 text-xs">
                    <div className="mb-1 flex items-center gap-2">
                      <span className="rounded bg-cyan-500/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-cyan-300">
                        {m.mode}
                      </span>
                      <span className="font-semibold text-zinc-100">{m.badge}</span>
                    </div>
                    <p className="text-[11px] leading-relaxed text-zinc-400">{m.desc}</p>
                  </div>
                ))}
              </div>
            </div>
          </SectionCard>

          <SectionCard
            icon={BatteryCharging}
            title="无线电量查询与休眠说明"
            subtitle="按住 FN 即可通过数字键 1–0 直观查看电量"
            accentClass="text-emerald-400"
          >
            <div className="space-y-2.5">
              {BATTERY_TIPS.map((t) => (
                <div key={t.title} className="rounded-lg border border-zinc-800 bg-zinc-950/70 p-3 text-xs">
                  <div className="mb-1 font-semibold text-emerald-300">{t.title}</div>
                  <p className="text-[11px] leading-relaxed text-zinc-400">{t.desc}</p>
                </div>
              ))}
              <div className="flex items-center gap-2 rounded-lg border border-zinc-800/80 bg-zinc-950/50 px-3 py-2 text-[11px] text-zinc-300">
                <KeyCombo keys={['FN']} />
                <span>无线未充电时数字键 1–0 亮</span>
                <span className="font-semibold text-rose-400">红灯</span>
                <span>；充电时亮</span>
                <span className="font-semibold text-emerald-400">绿灯</span>
              </div>
            </div>
          </SectionCard>
        </div>
      )}

      {/* Screen Shortcuts */}
      {show('screen') && filteredScreen.length > 0 && (
        <SectionCard
          icon={Monitor}
          title="屏幕功能组合键"
          subtitle="TFT 1.14 寸彩屏供电、选项切换与 APM/时钟模式"
          badge="TFT LCD"
          accentClass="text-cyan-400"
        >
          <ShortcutList rows={filteredScreen} onHoverKeys={onHoverKeys} />
          <div className="mt-3 rounded-lg border border-cyan-500/25 bg-cyan-950/20 px-3 py-2 text-[11px] text-cyan-200/90">
            注：屏幕其他功能设定（日期、时间校准、动画播放等）需搭配驱动使用（请切换到本网页的「TFT 彩屏」标签页）。
          </div>
        </SectionCard>
      )}

      {/* Basic Shortcuts + Knob + NumPad */}
      {show('basic') && (filteredBasic.length > 0 || matchQuery(q, '旋钮 音量 静音 numlock 数字小键盘')) && (
        <SectionCard
          icon={Keyboard}
          title="基础功能组合键"
          subtitle="系统切换、Win 锁、省电模式、插拔旋钮与数字小键盘"
          accentClass="text-sky-400"
        >
          {filteredBasic.length > 0 && <ShortcutList rows={filteredBasic} onHoverKeys={onHoverKeys} />}

          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {/* Rotary Knob */}
            {matchQuery(q, '旋钮 音量 静音 插拔') && (
              <div className="flex items-center gap-4 rounded-xl border border-zinc-800 bg-zinc-950/80 p-4">
                <div className="relative flex h-20 w-20 shrink-0 items-center justify-center rounded-full border-2 border-cyan-500/40 bg-gradient-to-br from-zinc-800 to-zinc-950 shadow-inner">
                  <RotateCw className="h-7 w-7 text-cyan-300" />
                  <span className="absolute -bottom-2 rounded bg-zinc-800 px-1.5 py-0.5 text-[9px] text-zinc-300">
                    插拔旋钮
                  </span>
                </div>
                <div className="space-y-1 text-xs">
                  <div className="font-semibold text-zinc-100">插拔旋钮定义（替换按键后为按下）</div>
                  <div className="text-[11px] text-zinc-400">
                    <div>• 顺时针旋转：<strong className="text-zinc-200">音量增大</strong></div>
                    <div>• 垂直按下：<strong className="text-zinc-200">静音 / 取消静音</strong></div>
                    <div>• 逆时针旋转：<strong className="text-zinc-200">音量减小</strong></div>
                  </div>
                </div>
              </div>
            )}

            {/* NumPad Overlay Diagram */}
            {matchQuery(q, 'numlock num back 退格 数字 小键盘') && (
              <div className="rounded-xl border border-zinc-800 bg-zinc-950/80 p-4">
                <div className="mb-2 flex items-center justify-between text-xs">
                  <span className="font-semibold text-zinc-100">FN + Back 开启后的数字键区</span>
                  <span className="text-[10px] text-rose-300">红字为映射功能</span>
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {NUMPAD_GRID.flat().map((cell) => (
                    <div
                      key={`${cell.orig}-${cell.mapped}`}
                      className="flex items-center justify-between rounded-md border border-zinc-700/80 bg-zinc-900 px-2 py-1 font-mono text-xs"
                    >
                      <span className="text-zinc-400">{cell.orig}</span>
                      <span className="font-bold text-rose-400">{cell.mapped}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </SectionCard>
      )}

      {/* Multimedia Win/Mac Table */}
      {show('media') && filteredMedia.length > 0 && (
        <SectionCard
          icon={Music}
          title="多媒体组合键（Win / Mac 双系统对照）"
          subtitle="先用 FN+A (Win) 或 FN+S (Mac) 切换对应系统"
          badge="F1–F12"
          accentClass="text-pink-400"
        >
          <div className="overflow-x-auto">
            <table className="w-full min-w-[480px] text-left text-xs">
              <thead>
                <tr className="border-b border-zinc-800 text-[11px] text-zinc-400">
                  <th className="py-2 pr-4 font-medium">组合键</th>
                  <th className="py-2 pr-4 font-medium">Windows 系统</th>
                  <th className="py-2 font-medium">macOS 系统</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/60">
                {filteredMedia.map((r) => (
                  <tr
                    key={r.key}
                    onMouseEnter={() => onHoverKeys?.(resolveManualHighlightIndices(['FN', r.key]))}
                    onMouseLeave={() => onHoverKeys?.([])}
                    className="transition hover:bg-amber-500/10"
                  >
                    <td className="py-2 pr-4">
                      <KeyCombo keys={['FN', r.key]} />
                    </td>
                    <td className="py-2 pr-4 text-zinc-200">{r.win}</td>
                    <td className="py-2 text-zinc-300">{r.mac}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionCard>
      )}

      {/* Bluetooth */}
      {show('bluetooth') && (filteredBt.length > 0 || matchQuery(q, '蓝牙 配对')) && (
        <SectionCard
          icon={Bluetooth}
          title="蓝牙功能组合键与配对步骤"
          subtitle="最多可保存 5 台蓝牙设备信息并随时切换"
          badge="BT 1–5"
          accentClass="text-blue-400"
        >
          <div className="grid gap-5 lg:grid-cols-2">
            <div>
              <ShortcutList
                rows={filteredBt.length > 0 ? filteredBt : BLUETOOTH_SHORTCUTS}
                onHoverKeys={onHoverKeys}
              />
            </div>
            <div className="rounded-xl border border-blue-500/20 bg-blue-950/15 p-4">
              <div className="mb-2.5 text-xs font-semibold text-blue-200">蓝牙对码操作步骤</div>
              <ol className="space-y-2 text-[11px] leading-relaxed text-zinc-300">
                {BLUETOOTH_STEPS.map((step, i) => (
                  <li key={i} className="flex gap-2">
                    <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-blue-500/25 font-mono text-[10px] font-bold text-blue-300">
                      {i + 1}
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </SectionCard>
      )}

      {/* Lighting & 5-way joystick */}
      {show('lighting') && (filteredLight.length > 0 || matchQuery(q, '摇杆 五向 自定义灯光 录制')) && (
        <SectionCard
          icon={Gamepad2}
          title="灯光模式组合键与五向摇杆"
          subtitle="内置模式切换、自定义灯色录制与摇杆方向定义"
          accentClass="text-violet-400"
        >
          <div className="grid gap-5 lg:grid-cols-[1fr_280px]">
            <div className="space-y-4">
              {filteredLight.length > 0 && <ShortcutList rows={filteredLight} onHoverKeys={onHoverKeys} />}
              <div className="rounded-xl border border-violet-500/20 bg-violet-950/15 p-4">
                <div className="mb-2 text-xs font-semibold text-violet-200">
                  板载自定义灯光录制方法（FN + 8 / 9 / 0）
                </div>
                <ol className="space-y-1.5 text-[11px] leading-relaxed text-zinc-300">
                  {CUSTOM_LIGHT_STEPS.map((s, i) => (
                    <li key={i} className="flex gap-2">
                      <span className="font-mono font-bold text-violet-300">{i + 1}.</span>
                      <span>{s}</span>
                    </li>
                  ))}
                </ol>
              </div>
            </div>

            {/* 5-Way Joystick diagram */}
            <div className="flex flex-col items-center justify-center rounded-xl border border-zinc-800 bg-zinc-950/80 p-4 text-center">
              <div className="mb-3 text-xs font-semibold text-zinc-200">五向摇杆默认功能</div>
              <div className="grid grid-cols-3 grid-rows-3 place-items-center gap-1.5 text-[10px]">
                <div />
                <div className="rounded-md border border-zinc-700 bg-zinc-900 px-2 py-1 text-cyan-300">
                  ▲ 亮度+
                </div>
                <div />
                <div className="rounded-md border border-zinc-700 bg-zinc-900 px-2 py-1 text-cyan-300">
                  ◀ 速度-
                </div>
                <div className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-cyan-500/50 bg-cyan-950/40 text-[9px] font-semibold text-cyan-200">
                  按下
                </div>
                <div className="rounded-md border border-zinc-700 bg-zinc-900 px-2 py-1 text-cyan-300">
                  速度+ ▶
                </div>
                <div />
                <div className="rounded-md border border-zinc-700 bg-zinc-900 px-2 py-1 text-cyan-300">
                  ▼ 亮度-
                </div>
                <div />
              </div>
              <p className="mt-3 text-[11px] text-zinc-400">
                四向功能同 <span className="font-mono text-zinc-200">FN + 方向键</span>；按下为空或背光切换。
              </p>
            </div>
          </div>
        </SectionCard>
      )}

      {/* Ambient lights */}
      {show('ambient') && filteredAmbient.length > 0 && (
        <SectionCard
          icon={Sparkles}
          title="氛围灯组合键"
          subtitle="控制背面装饰灯条与五向摇杆氛围灯效"
          accentClass="text-fuchsia-400"
        >
          <ShortcutList rows={filteredAmbient} onHoverKeys={onHoverKeys} />
        </SectionCard>
      )}

      {/* Care instructions */}
      {showCare && (
        <SectionCard
          icon={ShieldCheck}
          title="机械键盘日常使用保养须知"
          subtitle="正确清洁与进液应急处理（最终解释权归 HELLO GANSS 品牌所有）"
          accentClass="text-emerald-400"
        >
          <div className="grid gap-3 md:grid-cols-3">
            {CARE_TIPS.map((c) => (
              <div key={c.title} className="rounded-lg border border-zinc-800 bg-zinc-950/70 p-3.5 text-xs">
                <div className="mb-1.5 font-semibold text-zinc-100">{c.title}</div>
                <p className="text-[11px] leading-relaxed text-zinc-400">{c.desc}</p>
              </div>
            ))}
          </div>
        </SectionCard>
      )}
    </div>
  );
};
