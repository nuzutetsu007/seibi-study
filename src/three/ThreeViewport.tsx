/**
 * React 议装容器（稳定契约，后续场景 / 页面 agent 只传 SceneDefinition，不修改本文件）。
 *
 * <ThreeViewport definition={sceneDefinition} className="..." onSelectHotspot={(id) => ...} />
 *
 * 内部：canvas + 顶部浮层（标题、工具条）+ 画布外侧的选中零件说明卡 + 下方参数 / 引导步骤面板。
 * 标签不显示在模型上；仅在选中零件后渲染该零件的卡片文案（未选中不挂载）。
 * 负责：引擎生命周期（挂载 / 卸载销毁）、参数状态、步骤、选中与高亮、WebGL 降级提示。
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SceneEngine, defaultParamsOf, isWebGLAvailable } from './core/engine';
import type {
  SceneDefinition,
  SceneParamDef,
  SceneParamValue,
  SceneParams,
  SceneStep,
} from './core/types';

/** 与 CSS 断点一致：≤999px 视为窄屏（手机 / 小平板），面板默认折叠 */
const NARROW_VIEWPORT_QUERY = '(max-width: 999px)';

function matchesNarrowViewport(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia(NARROW_VIEWPORT_QUERY).matches
  );
}

export interface ThreeViewportProps {
  definition: SceneDefinition;
  className?: string;
  onSelectHotspot?: (id: string | null) => void;
}

function formatNumber(value: number): string {
  if (Number.isInteger(value)) return String(value);
  return value.toFixed(1);
}

interface ParamControlProps {
  def: SceneParamDef;
  value: SceneParamValue;
  onChange: (value: SceneParamValue) => void;
}

function ParamControl({ def, value, onChange }: ParamControlProps) {
  if (def.kind === 'slider') {
    const min = def.min ?? 0;
    const max = def.max ?? 100;
    const step = def.step ?? 1;
    const num = typeof value === 'number' ? value : Number(value);
    const safe = Number.isFinite(num) ? num : min;
    return (
      <label className="tv-param" title={def.description}>
        <span className="tv-param-head">
          <span className="tv-param-label">{def.label}</span>
          <span className="tv-param-value mono">
            {formatNumber(safe)}
            {def.unit ? ` ${def.unit}` : ''}
          </span>
        </span>
        {def.description && <span className="tv-param-desc">{def.description}</span>}
        <input
          className="tv-range"
          type="range"
          min={min}
          max={max}
          step={step}
          value={safe}
          aria-label={def.label}
          onChange={(event) => onChange(Number(event.target.value))}
        />
      </label>
    );
  }

  if (def.kind === 'toggle') {
    const on = Boolean(value);
    return (
      <div className="tv-param tv-param-row" title={def.description}>
        <span className="tv-param-text">
          <span className="tv-param-label">{def.label}</span>
          {def.description && <span className="tv-param-desc">{def.description}</span>}
        </span>
        <button
          type="button"
          role="switch"
          aria-checked={on}
          aria-label={def.label}
          className="switch"
          onClick={() => onChange(!on)}
        />
      </div>
    );
  }

  const options = def.options ?? [];
  const current = String(value);
  return (
    <label className="tv-param" title={def.description}>
      <span className="tv-param-head">
        <span className="tv-param-label">{def.label}</span>
      </span>
      {def.description && <span className="tv-param-desc">{def.description}</span>}
      <select
        className="input tv-select"
        value={current}
        aria-label={def.label}
        onChange={(event) => onChange(event.target.value)}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function ThreeViewport({ definition, className, onSelectHotspot }: ThreeViewportProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<SceneEngine | null>(null);
  const onSelectRef = useRef<ThreeViewportProps['onSelectHotspot']>(onSelectHotspot);
  onSelectRef.current = onSelectHotspot;

  const initialParams = useMemo(() => defaultParamsOf(definition), [definition]);
  const [params, setParams] = useState<SceneParams>(initialParams);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [activeStepId, setActiveStepId] = useState<string | null>(null);
  const [autoRotate, setAutoRotate] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [loadNonce, setLoadNonce] = useState<number>(0);
  /* 窄屏（≤999px）下默认折叠操作与引导步骤面板，桌面端保持完全展开 */
  const [isNarrow, setIsNarrow] = useState<boolean>(() => matchesNarrowViewport());
  const [panelOpen, setPanelOpen] = useState<boolean>(() => !matchesNarrowViewport());

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia(NARROW_VIEWPORT_QUERY);
    const handleChange = (): void => {
      setIsNarrow(mq.matches);
      setPanelOpen(!mq.matches);
    };
    handleChange();
    mq.addEventListener('change', handleChange);
    return () => mq.removeEventListener('change', handleChange);
  }, []);

  const hotspotById = useMemo(
    () => Object.fromEntries(definition.hotspots.map((h) => [h.id, h])),
    [definition],
  );
  const activeStep: SceneStep | undefined = useMemo(
    () => definition.steps.find((s) => s.id === activeStepId),
    [definition, activeStepId],
  );

  /* ---------------- 引擎生命周期（definition 变化时重建） ---------------- */
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    setError(null);
    setLoading(true);
    if (!isWebGLAvailable()) {
      setLoading(false);
      setError('当前环境不支持 WebGL，3D 视图无法显示。正文与零件列表仍然可以阅读。');
      return;
    }

    let engine: SceneEngine;
    try {
      engine = new SceneEngine({
        canvas,
        container,
        definition,
        params: defaultParamsOf(definition),
        onSelect: (id) => {
          setSelectedId(id);
          onSelectRef.current?.(id);
        },
        onHover: (id) => setHoveredId(id),
        onError: (message) => setError(message),
      });
    } catch (err) {
      console.warn('[ThreeViewport] 3D 引擎初始化失败', err);
      setLoading(false);
      setError(
        `3D 视图初始化失败：${err instanceof Error ? err.message : '未知错误'}。正文与零件列表仍然可以阅读。`,
      );
      return;
    }

    engineRef.current = engine;
    let cancelled = false;
    if (engine.isReady) {
      setLoading(false);
    } else {
      engine
        .whenReady()
        .then(() => {
          if (!cancelled) setLoading(false);
        })
        .catch(() => {
          if (!cancelled) setLoading(false);
        });
    }
    return () => {
      cancelled = true;
      engineRef.current = null;
      engine.dispose();
    };
  }, [definition, loadNonce]);

  /* ---------------- definition 切换：重置本地状态 ---------------- */
  useEffect(() => {
    setParams(defaultParamsOf(definition));
    setSelectedId(null);
    setHoveredId(null);
    setActiveStepId(null);
    setAutoRotate(false);
  }, [definition]);

  /* ---------------- 参数 → 引擎 ---------------- */
  useEffect(() => {
    engineRef.current?.setParams(params);
  }, [params]);

  useEffect(() => {
    engineRef.current?.setSelected(selectedId);
  }, [selectedId]);

  useEffect(() => {
    engineRef.current?.setAutoRotate(autoRotate);
  }, [autoRotate]);

  /* ---------------- 交互 ---------------- */
  const updateParam = useCallback((key: string, value: SceneParamValue) => {
    setParams((prev) => (prev[key] === value ? prev : { ...prev, [key]: value }));
  }, []);

  const selectFromLabel = useCallback((id: string) => {
    setSelectedId(id);
    engineRef.current?.setSelected(id);
    onSelectRef.current?.(id);
  }, []);

  const clearSelection = useCallback(() => {
    setSelectedId(null);
    engineRef.current?.setSelected(null);
    onSelectRef.current?.(null);
  }, []);

  const applyStep = useCallback((step: SceneStep) => {
    setActiveStepId(step.id);
    if (step.params) {
      setParams((prev) => ({ ...prev, ...(step.params ?? {}) }));
    }
    engineRef.current?.setHighlight(step.highlight ?? []);
    if (step.presetId) engineRef.current?.setPreset(step.presetId);
  }, []);

  const resetView = useCallback(() => {
    engineRef.current?.resetCamera();
  }, []);

  const selectedHotspot = selectedId ? hotspotById[selectedId] : undefined;
  const showControls = error === null && !loading;

  return (
    <div className={`tv${className ? ` ${className}` : ''}`}>
      <div className="tv-stage" ref={containerRef}>
        <canvas ref={canvasRef} className="tv-canvas" aria-label={`${definition.titleZh} 3D 场景`} />

        {loading && !error && (
          <div className="tv-loading" role="status" aria-live="polite">
            <span className="tv-loading-dot" aria-hidden="true" />
            <span>正在加载 3D 模型…</span>
          </div>
        )}

        {/* 顶部浮层：标题 + 工具条 */}
        <div className="tv-hud tv-hud-top">
          <div className="tv-title">
            <span className="tv-title-ja" lang="ja">
              {definition.titleJa}
            </span>
            <span className="tv-title-zh">{definition.titleZh}</span>
          </div>
          {showControls && (
            <div className="tv-tools" role="toolbar" aria-label="3D 视图工具">
              <button type="button" className="tv-tool" onClick={resetView}>
                重置视角
              </button>
              <button
                type="button"
                className="tv-tool"
                aria-pressed={autoRotate}
                onClick={() => setAutoRotate((v) => !v)}
              >
                自动旋转
              </button>
            </div>
          )}
        </div>

        {/* WebGL 不可用 / 初始化失败：友好提示 + 零件列表 */}
        {error && (
          <div className="tv-fallback" role="alert">
            <div className="tv-fallback-title">3D 视图不可用</div>
            <p className="tv-fallback-text">{error}</p>
            <button
              type="button"
              className="btn"
              onClick={() => setLoadNonce((n) => n + 1)}
            >
              重新加载
            </button>
            {definition.hotspots.length > 0 && (
              <ul className="tv-fallback-list">
                {definition.hotspots.map((hotspot) => (
                  <li key={hotspot.id}>
                    <button
                      type="button"
                      className="chip chip-cyan"
                      onClick={() => selectFromLabel(hotspot.id)}
                    >
                      <span lang="ja">{hotspot.labelJa}</span>
                      {hotspot.labelZh && <span className="faint">· {hotspot.labelZh}</span>}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      {/* 选中零件说明卡：未选中时不挂载，选中后才渲染该零件文案 */}
      {showControls && selectedHotspot && (
        <section className="tv-part-card" role="status" aria-live="polite">
          <div className="tv-part-card-head">
            <span className="tv-part-card-ja" lang="ja">
              {selectedHotspot.labelJa}
            </span>
            <button
              type="button"
              className="tv-part-card-close"
              aria-label="关闭零件说明"
              onClick={clearSelection}
            >
              ✕
            </button>
          </div>
          {(selectedHotspot.labelZh || selectedHotspot.labelEn) && (
            <div className="tv-part-card-sub">
              {selectedHotspot.labelZh && <span>{selectedHotspot.labelZh}</span>}
              {selectedHotspot.labelEn && (
                <span className="tv-part-card-en">{selectedHotspot.labelEn}</span>
              )}
            </div>
          )}
          {selectedHotspot.description && (
            <p className="tv-part-card-desc">{selectedHotspot.description}</p>
          )}
        </section>
      )}

      {/* 控制面板：参数 + 引导步骤 */}
      {showControls && (definition.params.length > 0 || definition.steps.length > 0) && (
        <div className={`tv-panel${isNarrow && !panelOpen ? ' tv-panel-collapsed' : ''}`}>
          <button
            type="button"
            className="tv-panel-toggle"
            aria-expanded={panelOpen}
            onClick={() => setPanelOpen((open) => !open)}
          >
            <span>操作与引导步骤</span>
            <span className="tv-panel-toggle-icon" aria-hidden="true">
              {panelOpen ? '▴' : '▾'}
            </span>
          </button>
          {definition.params.length > 0 && (
            <div className="tv-panel-block">
              <div className="tv-panel-title">操作</div>
              <div className="tv-params">
                {definition.params.map((def) => (
                  <ParamControl
                    key={def.key}
                    def={def}
                    value={params[def.key] ?? def.defaultValue}
                    onChange={(value) => updateParam(def.key, value)}
                  />
                ))}
              </div>
            </div>
          )}

          {definition.steps.length > 0 && (
            <div className="tv-panel-block">
              <div className="tv-panel-title">引导步骤</div>
              <div className="tv-steps">
                {definition.steps.map((step, index) => (
                  <button
                    key={step.id}
                    type="button"
                    className="tv-step"
                    aria-pressed={activeStepId === step.id}
                    onClick={() => applyStep(step)}
                  >
                    <span className="tv-step-no mono">{index + 1}</span>
                    <span className="tv-step-label">{step.label}</span>
                  </button>
                ))}
              </div>
              {activeStep && (
                <div className="tv-caption">
                  <p className="tv-caption-zh">{activeStep.captionZh}</p>
                  {activeStep.captionJa && (
                    <p className="tv-caption-ja" lang="ja">
                      {activeStep.captionJa}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default ThreeViewport;
