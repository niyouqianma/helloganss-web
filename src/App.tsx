import React from 'react';
import {
  Activity,
  BookOpen,
  Keyboard,
  Monitor,
  Music,
  Palette,
  Settings,
  Sparkles,
  Workflow,
} from 'lucide-react';
import { Header } from './components/Header';
import { HidLogDrawer } from './components/HidLogDrawer';
import { KeyboardCanvas } from './components/KeyboardCanvas';
import { KeymapTab } from './components/KeymapTab';
import { LcdTab } from './components/LcdTab';
import { LightingTab } from './components/LightingTab';
import { MacroTab } from './components/MacroTab';
import { ManualTab } from './components/ManualTab';
import { MusicTab } from './components/MusicTab';
import { RealtimeLightTab } from './components/RealtimeLightTab';
import { SystemTab } from './components/SystemTab';
import { UserLightTab } from './components/UserLightTab';
import { BUILTIN_MODELS, detectModelFromDeviceInfo, type KeyboardModelDef } from './data/devices';
import { LIGHTING_MODE_MAP } from './data/lightingModes';
import type { Xs75tKeyDef } from './data/xs75tLayout';
import { MockXs75tTransport } from './hid/mockTransport';
import { hexToRgb } from './hid/protocol';
import {
  WebHidXs75tTransport,
  findAuthorizedDevices,
  isWebHidSupported,
  requestXs75tDevices,
} from './hid/transport';
import type {
  DeviceStatus,
  HidLogEntry,
  KeyAction,
  LcdFrame,
  Xs75tProfile,
  Xs75tTransport,
} from './hid/types';
import { computeBuiltInLightFrame, type KeyRipple } from './utils/lightingPreview';
import {
  createDefaultProfile,
  exportProfileJson,
  importProfileFile,
  loadActiveModelId,
  loadCustomModels,
  loadProfile,
  saveActiveModelId,
  saveCustomModels,
  saveProfile,
} from './utils/storage';
import { exportModelJson, parseHelloGanssLayoutXml } from './utils/xmlLayoutParser';

type TabId =
  | 'keymap'
  | 'lighting'
  | 'userRgb'
  | 'realtime'
  | 'music'
  | 'macros'
  | 'lcd'
  | 'system'
  | 'manual';

const TABS: Array<{ id: TabId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'keymap', label: '按键映射', icon: Keyboard },
  { id: 'lighting', label: '灯光模式', icon: Sparkles },
  { id: 'userRgb', label: '自定义灯光', icon: Palette },
  { id: 'realtime', label: '实时灯效', icon: Activity },
  { id: 'music', label: '音乐律动', icon: Music },
  { id: 'macros', label: '宏管理器', icon: Workflow },
  { id: 'lcd', label: 'TFT 彩屏', icon: Monitor },
  { id: 'system', label: '系统设置', icon: Settings },
  { id: 'manual', label: '按键说明书', icon: BookOpen },
];

const DISCONNECTED_STATUS: DeviceStatus = {
  mode: 'disconnected',
  productName: '',
  hasControl: false,
  hasLcd: false,
  battery: null,
};

export const App: React.FC = () => {
  const [tab, setTab] = React.useState<TabId>('keymap');
  const [fnLayer, setFnLayer] = React.useState(false);

  // Multi-model registry & active model selection
  const [customModels, setCustomModels] = React.useState<KeyboardModelDef[]>(() => loadCustomModels());
  const allModels = React.useMemo(() => [...BUILTIN_MODELS, ...customModels], [customModels]);
  const [activeModelId, setActiveModelId] = React.useState<string>(() => {
    const saved = loadActiveModelId();
    const initModels = [...BUILTIN_MODELS, ...loadCustomModels()];
    return initModels.some((m) => m.id === saved) ? saved : 'xs75t';
  });
  const activeModel = React.useMemo(
    () => allModels.find((m) => m.id === activeModelId) ?? BUILTIN_MODELS[0],
    [allModels, activeModelId]
  );
  const [autoDetectedModelId, setAutoDetectedModelId] = React.useState<string | null>(null);

  // Keep profile bound atomically to its modelId so switching never clobbers another model's config
  const [profileBundle, setProfileBundle] = React.useState<{ modelId: string; profile: Xs75tProfile }>(() => ({
    modelId: activeModel.id,
    profile: loadProfile(activeModel.id),
  }));
  const profile = profileBundle.profile;
  const setProfile = React.useCallback((updater: Xs75tProfile | ((prev: Xs75tProfile) => Xs75tProfile)) => {
    setProfileBundle((cur) => ({
      modelId: cur.modelId,
      profile: typeof updater === 'function' ? updater(cur.profile) : updater,
    }));
  }, []);

  const [frames, setFrames] = React.useState<LcdFrame[]>([]);
  const [status, setStatus] = React.useState<DeviceStatus>(DISCONNECTED_STATUS);
  const [busy, setBusy] = React.useState(false);
  const [toast, setToast] = React.useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [uploadProgress, setUploadProgress] = React.useState<{ current: number; total: number } | null>(null);
  const [logOpen, setLogOpen] = React.useState(false);
  const [logs, setLogs] = React.useState<HidLogEntry[]>([]);

  // Persistent keyboard stage state
  const [stageCollapsed, setStageCollapsed] = React.useState(false);
  const [selectedKeyIndex, setSelectedKeyIndex] = React.useState<number>(() => activeModel.keys[0]?.keyIndex ?? 1);
  const [brushColor, setBrushColor] = React.useState('#22d3ee');
  const [eraser, setEraser] = React.useState(false);
  const [lightingPreviewColors, setLightingPreviewColors] = React.useState<Record<number, string>>({});
  const [realtimePreviewColors, setRealtimePreviewColors] = React.useState<Record<number, string>>({});
  const [musicPreviewColors, setMusicPreviewColors] = React.useState<Record<number, string>>({});
  const [manualHoverKeys, setManualHoverKeys] = React.useState<number[]>([]);
  const [activeLcdPreviewUrl, setActiveLcdPreviewUrl] = React.useState<string | null>(null);

  const transportRef = React.useRef<Xs75tTransport | null>(null);
  const isPaintingRef = React.useRef(false);
  const lightingCfgRef = React.useRef(profile.lighting);
  lightingCfgRef.current = profile.lighting;
  const activeModelRef = React.useRef(activeModel);
  activeModelRef.current = activeModel;
  const allModelsRef = React.useRef(allModels);
  allModelsRef.current = allModels;
  const ripplesRef = React.useRef<KeyRipple[]>([]);
  const lightingStartRef = React.useRef<number>(performance.now());
  const logSeqRef = React.useRef(1);
  const webHidSupported = React.useMemo(() => isWebHidSupported(), []);

  const getTransport = React.useCallback(() => transportRef.current, []);

  // Persist custom models & active model selection
  React.useEffect(() => {
    saveCustomModels(customModels);
  }, [customModels]);

  React.useEffect(() => {
    saveActiveModelId(activeModelId);
  }, [activeModelId]);

  // Persist profile automatically to its bound modelId in localStorage
  React.useEffect(() => {
    saveProfile(profileBundle.profile, profileBundle.modelId);
  }, [profileBundle]);

  const switchModel = React.useCallback(
    (model: KeyboardModelDef, autoDetected = false) => {
      setActiveModelId(model.id);
      setProfileBundle({ modelId: model.id, profile: loadProfile(model.id) });
      setSelectedKeyIndex(model.keys[0]?.keyIndex ?? 1);
      setManualHoverKeys([]);
      ripplesRef.current = [];
      if (!autoDetected) setAutoDetectedModelId(null);
    },
    []
  );

  // Animate built-in 20 lighting modes whenever on lighting or lcd tab
  React.useEffect(() => {
    if (tab !== 'lighting' && tab !== 'lcd') return;
    let rafId = 0;
    const tick = (now: number) => {
      const timeSec = (now - lightingStartRef.current) / 1000;
      ripplesRef.current = ripplesRef.current.filter((r) => timeSec - r.timeSec < 2.4);
      setLightingPreviewColors(
        computeBuiltInLightFrame(lightingCfgRef.current, timeSec, ripplesRef.current, activeModelRef.current)
      );
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [tab]);

  // Keep LCD preview fallback synced when frames list clears/changes
  React.useEffect(() => {
    if (frames.length === 0) {
      setActiveLcdPreviewUrl(null);
    } else if (!activeLcdPreviewUrl) {
      setActiveLcdPreviewUrl(frames[0].previewUrl);
    }
  }, [frames, activeLcdPreviewUrl]);

  const handleClickRgbKey = React.useCallback((k: Xs75tKeyDef) => {
    const timeSec = (performance.now() - lightingStartRef.current) / 1000;
    ripplesRef.current = [
      ...ripplesRef.current.slice(-11),
      { col: k.col, row: k.row, lightIndex: k.lightIndex, timeSec },
    ];
  }, []);

  const pushLog = React.useCallback((entry: Omit<HidLogEntry, 'id' | 'ts'>) => {
    const id = logSeqRef.current++;
    const ts = new Date().toTimeString().slice(0, 8);
    setLogs((prev) => [...prev.slice(-199), { ...entry, id, ts }]);
  }, []);

  const showToast = React.useCallback((text: string, type: 'ok' | 'err' = 'ok') => {
    setToast({ text, type });
    setTimeout(() => {
      setToast((cur) => (cur?.text === text ? null : cur));
    }, 3200);
  }, []);

  const bindTransport = React.useCallback(
    async (t: Xs75tTransport) => {
      transportRef.current = t;
      setStatus(t.status);
      if (t.status.mode === 'w24g' || t.status.mode === 'usb') {
        const names = t.status.productNames?.length ? t.status.productNames : [t.status.productName];
        const detection = detectModelFromDeviceInfo(
          { vendorId: t.status.vendorId, productId: t.status.productId, productNames: names },
          allModelsRef.current
        );
        if (detection.confident && detection.model) {
          switchModel(detection.model, true);
          setAutoDetectedModelId(detection.model.id);
          pushLog({
            dir: 'INFO',
            channel: t.status.mode === 'usb' ? 'USB-CTL' : '2.4G',
            note: `已自动识别机型: ${detection.model.name} (${detection.reason})`,
          });
          showToast(`已自动识别机型：${detection.model.name}`);
        } else {
          setAutoDetectedModelId(null);
          if (t.status.mode === 'w24g') {
            showToast(`已连接 2.4G 接收器（当前布局：${activeModelRef.current.name}，可在顶部切换机型）`);
          }
        }
      } else {
        setAutoDetectedModelId(null);
      }

      if (t.status.mode === 'w24g' || t.status.mode === 'demo') {
        const ok = await t.ping();
        if (ok) {
          const bat = await t.getBattery();
          setStatus({ ...t.status, battery: bat });
        }
      }
    },
    [switchModel, pushLog, showToast]
  );

  // Auto-reconnect previously authorized WebHID devices
  React.useEffect(() => {
    if (!webHidSupported) return;
    let cancelled = false;
    findAuthorizedDevices(allModelsRef.current)
      .then(async (devs) => {
        if (cancelled || devs.length === 0) return;
        const t = new WebHidXs75tTransport(devs, pushLog);
        await t.open();
        if (!cancelled) await bindTransport(t);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [webHidSupported, pushLog, bindTransport]);

  const runAction = async (label: string, fn: (t: Xs75tTransport) => Promise<void>) => {
    const t = transportRef.current;
    if (!t) {
      showToast('请先连接键盘或进入演示模式', 'err');
      return;
    }
    setBusy(true);
    try {
      await fn(t);
      setStatus(t.status);
      showToast(`${label} 成功`);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      pushLog({ dir: 'ERR', channel: t.status.mode === 'usb' ? 'USB-CTL' : t.status.mode === 'w24g' ? '2.4G' : 'DEMO', note: `${label} 失败: ${msg}` });
      showToast(`${label} 失败: ${msg}`, 'err');
    } finally {
      setBusy(false);
    }
  };

  const handleConnect = async () => {
    setBusy(true);
    try {
      const devs = await requestXs75tDevices(allModelsRef.current);
      if (devs.length === 0) return;
      if (transportRef.current) await transportRef.current.disconnect();
      const t = new WebHidXs75tTransport(devs, pushLog);
      await t.open();
      await bindTransport(t);
      showToast(`键盘已连接（${activeModelRef.current.name}）`);
    } catch (e) {
      showToast(e instanceof Error ? e.message : String(e), 'err');
    } finally {
      setBusy(false);
    }
  };

  const handleImportXml = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = parseHelloGanssLayoutXml(text, file.name);
      setCustomModels((prev) => {
        const rest = prev.filter((m) => m.id !== parsed.id);
        return [...rest, parsed];
      });
      switchModel(parsed, false);
      showToast(`已从 XML 生成「${parsed.name}」布局（${parsed.keys.length} 键）`);
    } catch (e) {
      showToast(e instanceof Error ? e.message : String(e), 'err');
    }
  };

  const handleDeleteCustomModel = (id: string) => {
    setCustomModels((prev) => prev.filter((m) => m.id !== id));
    if (activeModelId === id) {
      switchModel(BUILTIN_MODELS[0], false);
    }
    showToast('已移除自定义 XML 机型');
  };

  const handleEnterDemo = async () => {
    if (transportRef.current) await transportRef.current.disconnect();
    const mock = new MockXs75tTransport(pushLog);
    await bindTransport(mock);
    showToast('已进入模拟演示模式');
  };

  const handleDisconnect = async () => {
    if (transportRef.current) {
      await transportRef.current.disconnect();
      transportRef.current = null;
    }
    setAutoDetectedModelId(null);
    setStatus(DISCONNECTED_STATUS);
  };

  const layerKey = fnLayer ? 'fnLayer' : 'baseLayer';
  const layerActions = profile[layerKey];
  const activePreset =
    profile.userRgb.presets.find((p) => p.id === profile.userRgb.activePresetId) ??
    profile.userRgb.presets[0];

  const handleSetKeyAction = (keyIndex: number, action: KeyAction) => {
    setProfile((prev) => {
      const copy = { ...prev[layerKey] };
      if (action.type === 'default') delete copy[keyIndex];
      else copy[keyIndex] = action;
      return { ...prev, [layerKey]: copy };
    });
  };

  const handleWriteLayer = () =>
    runAction(`写入${fnLayer ? 'Fn 层' : '标准层'}按键映射`, async (t) => {
      const map = new Map<number, KeyAction>();
      for (const [k, v] of Object.entries(layerActions)) map.set(Number(k), v);
      await t.writeKeymap(fnLayer, map);
    });

  const handleWriteSingleKey = (key: Xs75tKeyDef, action: KeyAction) =>
    runAction(`单键写入 ${key.name}`, (t) => t.writeSingleKey(fnLayer, key.keyIndex, key.code, action));

  const handleApplyUserRgb = () =>
    runAction('写入自定义逐键灯光', async (t) => {
      const map = new Map<number, [number, number, number]>();
      for (const [idx, hex] of Object.entries(activePreset?.colors ?? {})) {
        map.set(Number(idx), hexToRgb(hex));
      }
      await t.writeUserRgb(profile.userRgb.brightness, map);
    });

  const handleUploadLcd = () =>
    runAction('上传 TFT 彩屏图像', async (t) => {
      setUploadProgress({ current: 0, total: 1 });
      try {
        await t.uploadLcd(frames, 1, (cur, total) => setUploadProgress({ current: cur, total }));
      } finally {
        setUploadProgress(null);
      }
    });

  const handleFactoryReset = () =>
    runAction('恢复出厂设置', async (t) => {
      await t.factoryReset();
      setProfile(createDefaultProfile());
    });

  const handlePaintUserRgbKey = (k: Xs75tKeyDef) => {
    if (!activePreset) return;
    const nextColors = { ...activePreset.colors };
    nextColors[k.lightIndex] = eraser ? '#000000' : brushColor;
    setProfile((prev) => ({
      ...prev,
      userRgb: {
        ...prev.userRgb,
        presets: prev.userRgb.presets.map((p) =>
          p.id === activePreset.id ? { ...p, colors: nextColors } : p
        ),
      },
    }));
  };

  // Compute context-aware highlights for persistent keyboard stage
  const macroBoundKeys = React.useMemo(() => {
    const s = new Set<number>();
    for (const [k, a] of Object.entries(profile.baseLayer)) {
      if (a.type === 'macro') s.add(Number(k));
    }
    for (const [k, a] of Object.entries(profile.fnLayer)) {
      if (a.type === 'macro') s.add(Number(k));
    }
    return Array.from(s);
  }, [profile.baseLayer, profile.fnLayer]);

  const systemHighlightKeys = React.useMemo(() => {
    const s = new Set<number>();
    if (profile.system.disableWin) s.add(92);
    if (profile.system.disableAltF4) {
      s.add(93);
      s.add(5);
    }
    if (profile.system.disableAltTab) {
      s.add(93);
      s.add(37);
    }
    if (profile.system.fnSwitch === 1) s.add(96);
    return Array.from(s);
  }, [profile.system]);

  const stageProps = React.useMemo(() => {
    const lcdUrl = activeLcdPreviewUrl ?? frames[0]?.previewUrl ?? null;
    switch (tab) {
      case 'keymap':
        return {
          mode: 'keymap' as const,
          selectedKeyIndex,
          layerActions,
          accentColor: fnLayer ? '#a855f7' : '#22d3ee',
          lcdPreviewUrl: lcdUrl,
          stageBadge: fnLayer ? '按键映射 · Fn 组合层' : '按键映射 · 标准层',
          hintText: '点击任意按键、旋钮或摇杆进行映射',
        };
      case 'lighting': {
        const modeDef = LIGHTING_MODE_MAP.get(profile.lighting.mode);
        return {
          mode: 'rgb' as const,
          rgbColors: lightingPreviewColors,
          lcdPreviewUrl: lcdUrl,
          stageBadge: `内置灯效预览 · ${modeDef?.name ?? `模式 ${profile.lighting.mode}`}`,
          hintText: '点击任意按键可触发单点亮/涟漪等互动效果预览',
        };
      }
      case 'userRgb':
        return {
          mode: 'rgb' as const,
          rgbColors: activePreset?.colors ?? {},
          lcdPreviewUrl: lcdUrl,
          stageBadge: `自定义涂色 · ${activePreset?.name ?? '默认方案'}`,
          hintText: '点击或按住拖拽即可为键位涂色或擦除',
        };
      case 'realtime':
        return {
          mode: 'rgb' as const,
          rgbColors: realtimePreviewColors,
          lcdPreviewUrl: lcdUrl,
          stageBadge: '实时灯效预览',
          hintText: '网页实时逐帧动画预览，点击下方按钮可开启硬件推流',
        };
      case 'music':
        return {
          mode: 'rgb' as const,
          rgbColors: musicPreviewColors,
          lcdPreviewUrl: lcdUrl,
          stageBadge: '音乐律动预览',
          hintText: '支持共享系统音频、麦克风或内置节拍实时驱动灯效',
        };
      case 'macros':
        return {
          mode: 'keymap' as const,
          layerActions: profile.baseLayer,
          highlightKeyIndices: macroBoundKeys,
          lcdPreviewUrl: lcdUrl,
          stageBadge: `宏绑定键位 (${macroBoundKeys.length})`,
          hintText: '高亮按键表示已绑定宏，前往「按键映射」可绑定新键',
        };
      case 'lcd':
        return {
          mode: 'rgb' as const,
          rgbColors: lightingPreviewColors,
          lcdPreviewUrl: lcdUrl,
          stageBadge: `TFT 彩屏同步预览${frames.length > 1 ? ` · ${frames.length} 帧动画` : ''}`,
          hintText: '键盘左上角迷你屏幕会实时同步当前预览画面或动画',
        };
      case 'system':
        return {
          mode: 'keymap' as const,
          layerActions: profile.baseLayer,
          highlightKeyIndices: systemHighlightKeys,
          lcdPreviewUrl: lcdUrl,
          stageBadge: systemHighlightKeys.length > 0 ? '系统锁定键位高亮' : '系统设置',
          hintText: '已锁定/切换模式的按键会以琥珀色光环高亮显示',
        };
      case 'manual': {
        const validKeys = new Set(activeModel.keys.map((k) => k.keyIndex));
        const filteredHover = manualHoverKeys.filter((idx) => validKeys.has(idx));
        return {
          mode: 'keymap' as const,
          layerActions: profile.baseLayer,
          highlightKeyIndices: filteredHover,
          lcdPreviewUrl: lcdUrl,
          stageBadge: filteredHover.length > 0 ? '说明书组合键高亮' : '按键说明书对照',
          hintText: '鼠标悬停下方任意快捷键条目，即可在模拟键盘上高亮对应按键',
        };
      }
    }
  }, [
    tab,
    activeModel.keys,
    activeLcdPreviewUrl,
    frames,
    selectedKeyIndex,
    layerActions,
    fnLayer,
    profile.lighting.mode,
    profile.baseLayer,
    lightingPreviewColors,
    activePreset,
    realtimePreviewColors,
    musicPreviewColors,
    macroBoundKeys,
    systemHighlightKeys,
    manualHoverKeys,
  ]);

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      <Header
        status={status}
        models={allModels}
        activeModel={activeModel}
        autoDetectedModelId={autoDetectedModelId}
        webHidSupported={webHidSupported}
        busy={busy}
        logOpen={logOpen}
        logCount={logs.length}
        onSelectModel={(id) => {
          const found = allModels.find((m) => m.id === id);
          if (found) switchModel(found, false);
        }}
        onImportXml={(file) => void handleImportXml(file)}
        onExportModel={() => exportModelJson(activeModel)}
        onDeleteCustomModel={handleDeleteCustomModel}
        onConnect={() => void handleConnect()}
        onEnterDemo={() => void handleEnterDemo()}
        onDisconnect={() => void handleDisconnect()}
        onRefreshBattery={() => void runAction('刷新电量', async (t) => { await t.getBattery(); })}
        onSyncTime={() => void runAction('同步屏幕时间', (t) => t.syncTime(new Date(), 1))}
        onExport={() => exportProfileJson(profile, activeModel.id)}
        onImport={(file) => {
          importProfileFile(file)
            .then((p) => {
              setProfile(p);
              showToast('配置已导入');
            })
            .catch((e) => showToast(String(e), 'err'));
        }}
        onToggleLog={() => setLogOpen((o) => !o)}
      />

      <main className={`mx-auto max-w-[1440px] px-4 py-5 sm:px-6 ${logOpen ? 'pb-72' : 'pb-12'}`}>
        {/* Navigation tabs */}
        <nav className="mb-5 flex flex-wrap gap-1 rounded-xl border border-zinc-800/80 bg-zinc-900/60 p-1.5">
          {TABS.map(({ id, label, icon: Icon }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition sm:px-3 sm:py-2 ${
                  active
                    ? 'bg-zinc-800 text-cyan-300 shadow-sm ring-1 ring-cyan-500/30'
                    : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200'
                }`}
              >
                <Icon className="h-4 w-4" />
                {label}
              </button>
            );
          })}
        </nav>

        {/* Persistent interactive simulated keyboard stage across all tabs */}
        <div className="mb-5">
          <KeyboardCanvas
            model={activeModel}
            mode={stageProps.mode}
            selectedKeyIndex={stageProps.selectedKeyIndex}
            highlightKeyIndices={stageProps.highlightKeyIndices}
            layerActions={stageProps.layerActions}
            rgbColors={stageProps.rgbColors}
            macros={profile.macros}
            lcdPreviewUrl={stageProps.lcdPreviewUrl}
            accentColor={stageProps.accentColor}
            stageBadge={stageProps.stageBadge}
            hintText={stageProps.hintText}
            collapsed={stageCollapsed}
            onToggleCollapse={() => setStageCollapsed((c) => !c)}
            onSelectKey={(k) => {
              setSelectedKeyIndex(k.keyIndex);
              if (tab !== 'keymap' && tab !== 'system' && tab !== 'manual') {
                setTab('keymap');
              }
            }}
            onPaintKey={tab === 'userRgb' ? handlePaintUserRgbKey : undefined}
            onClickRgbKey={tab === 'lighting' || tab === 'lcd' ? handleClickRgbKey : undefined}
            isPaintingRef={tab === 'userRgb' ? isPaintingRef : undefined}
          />
        </div>

        {tab === 'keymap' && (
          <KeymapTab
            model={activeModel}
            mode={status.mode}
            fnLayer={fnLayer}
            layerActions={layerActions}
            macros={profile.macros}
            busy={busy}
            selectedKeyIndex={selectedKeyIndex}
            onChangeLayer={setFnLayer}
            onSetKeyAction={handleSetKeyAction}
            onResetLayer={() => setProfile((prev) => ({ ...prev, [layerKey]: {} }))}
            onWriteLayer={() => void handleWriteLayer()}
            onWriteSingleKey={(k, a) => void handleWriteSingleKey(k, a)}
          />
        )}

        {tab === 'lighting' && (
          <LightingTab
            mode={status.mode}
            config={profile.lighting}
            busy={busy}
            onChange={(lighting) => setProfile((prev) => ({ ...prev, lighting }))}
            onApply={() => void runAction('应用灯光模式', (t) => t.writeLighting(profile.lighting))}
          />
        )}

        {tab === 'userRgb' && (
          <UserLightTab
            model={activeModel}
            mode={status.mode}
            brightness={profile.userRgb.brightness}
            presets={profile.userRgb.presets}
            activePresetId={profile.userRgb.activePresetId}
            busy={busy}
            brushColor={brushColor}
            eraser={eraser}
            onChangeBrushColor={setBrushColor}
            onChangeEraser={setEraser}
            onChangeBrightness={(brightness) =>
              setProfile((prev) => ({ ...prev, userRgb: { ...prev.userRgb, brightness } }))
            }
            onSelectPreset={(activePresetId) =>
              setProfile((prev) => ({ ...prev, userRgb: { ...prev.userRgb, activePresetId } }))
            }
            onCreatePreset={(name) => {
              const id = `preset-${Date.now()}`;
              setProfile((prev) => ({
                ...prev,
                userRgb: {
                  ...prev.userRgb,
                  activePresetId: id,
                  presets: [
                    ...prev.userRgb.presets,
                    { id, name, brightness: prev.userRgb.brightness, colors: { ...(activePreset?.colors ?? {}) } },
                  ],
                },
              }));
            }}
            onDeletePreset={(id) =>
              setProfile((prev) => {
                const rest = prev.userRgb.presets.filter((p) => p.id !== id);
                if (rest.length === 0) return prev;
                return {
                  ...prev,
                  userRgb: {
                    ...prev.userRgb,
                    presets: rest,
                    activePresetId:
                      prev.userRgb.activePresetId === id ? rest[0].id : prev.userRgb.activePresetId,
                  },
                };
              })
            }
            onUpdateColors={(colors) =>
              setProfile((prev) => ({
                ...prev,
                userRgb: {
                  ...prev.userRgb,
                  presets: prev.userRgb.presets.map((p) =>
                    p.id === activePreset?.id ? { ...p, colors } : p
                  ),
                },
              }))
            }
            onApply={() => void handleApplyUserRgb()}
          />
        )}

        {tab === 'realtime' && (
          <RealtimeLightTab
            model={activeModel}
            mode={status.mode}
            config={profile.realtimeLight}
            getTransport={getTransport}
            onChange={(realtimeLight) => setProfile((prev) => ({ ...prev, realtimeLight }))}
            onPreviewColors={setRealtimePreviewColors}
          />
        )}

        {tab === 'music' && (
          <MusicTab
            model={activeModel}
            mode={status.mode}
            presets={profile.music.presets}
            activePresetId={profile.music.activePresetId}
            getTransport={getTransport}
            onChangePresets={(presets, activePresetId) =>
              setProfile((prev) => ({ ...prev, music: { presets, activePresetId } }))
            }
            onPreviewColors={setMusicPreviewColors}
          />
        )}

        {tab === 'macros' && (
          <MacroTab
            mode={status.mode}
            macros={profile.macros}
            busy={busy}
            onChange={(macros) => setProfile((prev) => ({ ...prev, macros }))}
            onApply={() => void runAction('写入宏定义', (t) => t.writeMacros(profile.macros))}
          />
        )}

        {tab === 'lcd' && (
          <LcdTab
            model={activeModel}
            mode={status.mode}
            hasLcdChannel={status.hasLcd}
            frames={frames}
            busy={busy}
            uploadProgress={uploadProgress}
            onChangeFrames={setFrames}
            onSyncTime={() => void runAction('同步屏幕时间', (t) => t.syncTime(new Date(), 1))}
            onUpload={() => void handleUploadLcd()}
            onOpenManual={() => setTab('manual')}
            onActivePreviewUrl={setActiveLcdPreviewUrl}
          />
        )}

        {tab === 'system' && (
          <SystemTab
            mode={status.mode}
            config={profile.system}
            busy={busy}
            onChange={(system) => setProfile((prev) => ({ ...prev, system }))}
            onApply={() => void runAction('应用系统设置', (t) => t.writeSystemSettings(profile.system))}
            onFactoryReset={() => void handleFactoryReset()}
          />
        )}

        {tab === 'manual' && <ManualTab onHoverKeys={setManualHoverKeys} />}
      </main>

      {/* Toast notification */}
      {toast && (
        <div
          className={`fixed right-5 bottom-5 z-50 rounded-xl border px-4 py-2.5 text-xs font-medium shadow-xl transition ${
            logOpen ? 'mb-60' : ''
          } ${
            toast.type === 'ok'
              ? 'border-emerald-500/40 bg-emerald-950/90 text-emerald-200'
              : 'border-rose-500/40 bg-rose-950/90 text-rose-200'
          }`}
        >
          {toast.text}
        </div>
      )}

      <HidLogDrawer
        open={logOpen}
        entries={logs}
        onClose={() => setLogOpen(false)}
        onClear={() => setLogs([])}
      />
    </div>
  );
};
