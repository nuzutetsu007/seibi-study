/**
 * React 议装容器（稳定契约，后续场景 / 页面 agent 只传 SceneDefinition，不修改本文件）。
 *
 * <ThreeViewport definition={sceneDefinition} className="..." onSelectHotspot={(id) => ...} />
 *
 * 内部：canvas + DOM 浮层（标题、工具条、热点标签、零件说明卡）+ 下方参数 / 引导步骤面板。
 * 负责：引擎生命周期（挂载 / 卸载销毁）、参数状态、步骤、选中与高亮、WebGL 降级提示。
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SceneEngine, defaultParamsOf, isWebGLAvailable } from './core/engine';
import { estimateLabelSize, layoutLabels, type LabelRequest, type Rect } from './core/labelLayout';
import type {
  LabelProjectionMap,
  SceneDefinition,
  SceneHotspot,
  SceneParamDef,
  SceneParamValue,
  SceneParams,
  SceneStep,
} from './core/types';

/** 量一次 DOM 标签 / 障碍后的缓存（舞台尺寸、字号、选中项变化时失效） */
interface LabelMetrics {
  key: string;
  width: number;
  height: number;
  sizes: Map<string, { width: number; height: number }>;
  obstacles: Rect[];
  /** 实测：标签底边到锚点的距离（CSS 写在 .tv-label 的 transform 里，实际含 inline 基线偏移） */
  anchorGap: number;
}

const LABEL_MARGIN = 6;
/** 兜底：无法测量 DOM 时按 CSS `calc(-100% - 10px)` 估算的标签底边到锚点距离 */
const LABEL_ANCHOR_GAP_FALLBACK = 10;

/** 与 CSS 断点一致：≤999px 视为窄屏（手机 / 小平板），面板默认折叠 */
const NARROW_VIEWPORT_QUERY = '(max-width: 999px)';

function matchesNarrowViewport(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia(NARROW_VIEWPORT_QUERY).matches
  );
}

function metricsKey(width: number, height: number, selectedId: string | null): string {
  const fontSize =
    typeof document !== 'undefined' ? (document.documentElement.dataset.fontSize ?? '') : '';
  return `${width}x${height}|${fontSize}|${selectedId ?? ''}`;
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
  const labelRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const onSelectRef = useRef<ThreeViewportProps['onSelectHotspot']>(onSelectHotspot);
  onSelectRef.current = onSelectHotspot;

  /* ---------------- 自动标签避让用的 refs（不触发 React 重渲染） ---------------- */
  const definitionRef = useRef(definition);
  definitionRef.current = definition;
  const projectionsRef = useRef<LabelProjectionMap | null>(null);
  const metricsRef = useRef<LabelMetrics | null>(null);
  const stageSizeRef = useRef({ width: 0, height: 0 });
  const layoutRafRef = useRef<number | null>(null);
  const selectedIdRef = useRef<string | null>(null);

  const initialParams = useMemo(() => defaultParamsOf(definition), [definition]);
  const [params, setParams] = useState<SceneParams>(initialParams);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [activeStepId, setActiveStepId] = useState<string | null>(null);
  const [labelsVisible, setLabelsVisible] = useState(true);
  const [autoRotate, setAutoRotate] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [loadNonce, setLoadNonce] = useState<number>(0);
  /* 窄屏（≤999px）下默认折叠操作与引导步骤面板，桌面端保持完全展开 */
  const [isNarrow, setIsNarrow] = useState<boolean>(() => matchesNarrowViewport());
  const [panelOpen, setPanelOpen] = useState<boolean>(() => !matchesNarrowViewport());
  selectedIdRef.current = selectedId;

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

  /* ---------------- 标签投影：直接改 DOM，不触发 React 重渲染 ---------------- */

  /** 量 DOM 标签宽高 + HUD 障碍矩形（只在缓存失效时调用，读一次布局） */
  const measureLabelMetrics = useCallback(
    (hotspots: SceneHotspot[], width: number, height: number, key: string): LabelMetrics => {
      const container = containerRef.current;
      const sizes = new Map<string, { width: number; height: number }>();
      const obstacles: Rect[] = [];
      let anchorGap = LABEL_ANCHOR_GAP_FALLBACK;
      let gapMeasured = false;
      let stageRect: DOMRect | null = null;
      try {
        stageRect = container ? container.getBoundingClientRect() : null;
      } catch {
        stageRect = null;
      }
      for (const hotspot of hotspots) {
        const anchorEl = labelRefs.current.get(hotspot.id);
        const labelEl = anchorEl?.firstElementChild as HTMLElement | null;
        let size: { width: number; height: number } | null = null;
        if (labelEl && typeof labelEl.getBoundingClientRect === 'function') {
          const r = labelEl.getBoundingClientRect();
          // display:none / 尚未排版时宽高为 0 → 走估算
          if (r.width > 1 && r.height > 1) {
            size = { width: r.width, height: r.height };
            // 实测标签底边相对锚点原点的偏移（含 inline 基线偏移，不能只看 CSS 的 10px）
            if (!gapMeasured && anchorEl && typeof anchorEl.getBoundingClientRect === 'function') {
              const ar = anchorEl.getBoundingClientRect();
              const measured = ar.top - r.bottom;
              if (Number.isFinite(measured) && measured >= -2 && measured <= 48) {
                anchorGap = measured;
                gapMeasured = true;
              }
            }
          }
        }
        sizes.set(hotspot.id, size ?? estimateLabelSize(hotspot.labelJa));
      }
      if (container && stageRect) {
        const pushRect = (selector: string): void => {
          const el = container.querySelector(selector);
          if (!el || typeof el.getBoundingClientRect !== 'function') return;
          const r = el.getBoundingClientRect();
          if (r.width <= 1 || r.height <= 1) return;
          obstacles.push({
            x1: r.left - stageRect.left,
            y1: r.top - stageRect.top,
            x2: r.right - stageRect.left,
            y2: r.bottom - stageRect.top,
          });
        };
        pushRect('.tv-title');
        pushRect('.tv-tools');
        pushRect('.tv-detail');
      }
      return { key, width, height, sizes, obstacles, anchorGap };
    },
    [],
  );

  /** 布局一帧：读缓存的尺寸 → 计算避让 → 直接写 DOM style（无 setState） */
  const runLabelLayout = useCallback(() => {
    const map = labelRefs.current;
    const projections = projectionsRef.current;
    if (!projections || map.size === 0) return;
    const hotspots = definitionRef.current.hotspots;

    // 自愈：极少数情况下 ResizeObserver 回调滞后（例如仅窗口尺寸变化、页面按需渲染时），
    // 这里直接读一次容器尺寸（布局未变脏时几乎零成本），尺寸变化则让尺寸缓存失效。
    const container = containerRef.current;
    if (container && typeof container.getBoundingClientRect === 'function') {
      const rect = container.getBoundingClientRect();
      const w = Math.round(rect.width);
      const h = Math.round(rect.height);
      if (w > 1 && h > 1 && (w !== stageSizeRef.current.width || h !== stageSizeRef.current.height)) {
        stageSizeRef.current = { width: w, height: h };
        metricsRef.current = null;
      }
    }

    const stage = stageSizeRef.current;
    const width = stage.width > 1 ? stage.width : 0;
    const height = stage.height > 1 ? stage.height : 0;

    let placed: ReturnType<typeof layoutLabels> | null = null;
    if (width > 1 && height > 1) {
      const key = metricsKey(width, height, selectedIdRef.current);
      let metrics = metricsRef.current;
      if (!metrics || metrics.key !== key) {
        metrics = measureLabelMetrics(hotspots, width, height, key);
        metricsRef.current = metrics;
      }
      const items: LabelRequest[] = [];
      for (const hotspot of hotspots) {
        const proj = projections[hotspot.id];
        if (!proj || !proj.visible) continue;
        const size = metrics.sizes.get(hotspot.id) ?? estimateLabelSize(hotspot.labelJa);
        items.push({
          id: hotspot.id,
          x: proj.x,
          y: proj.y,
          width: size.width,
          height: size.height,
          depth: proj.depth,
        });
      }
      placed = layoutLabels(items, {
        canvasWidth: width,
        canvasHeight: height,
        margin: LABEL_MARGIN,
        anchorGap: metrics.anchorGap,
        obstacles: metrics.obstacles,
      });
    }

    for (const [id, proj] of Object.entries(projections)) {
      const el = map.get(id);
      if (!el) continue;
      const pos = placed?.get(id);
      if (!proj.visible || !pos) {
        el.style.visibility = 'hidden';
        continue;
      }
      el.style.transform = `translate3d(${pos.anchorX.toFixed(1)}px, ${pos.anchorY.toFixed(1)}px, 0)`;
      el.style.visibility = 'visible';
      el.style.zIndex = String(Math.max(1, Math.round((1 - proj.depth) * 100)));
    }
  }, [measureLabelMetrics]);

  /** 合并到下一帧统一布局（同一帧多次投影只算一次） */
  const scheduleLabelLayout = useCallback(() => {
    if (layoutRafRef.current !== null) return;
    if (typeof requestAnimationFrame !== 'function') {
      runLabelLayout();
      return;
    }
    layoutRafRef.current = requestAnimationFrame(() => {
      layoutRafRef.current = null;
      runLabelLayout();
    });
  }, [runLabelLayout]);

  const applyProjections = useCallback(
    (projections: LabelProjectionMap) => {
      projectionsRef.current = projections;
      scheduleLabelLayout();
    },
    [scheduleLabelLayout],
  );

  const setLabelRef = useCallback((id: string, el: HTMLDivElement | null) => {
    if (el) labelRefs.current.set(id, el);
    else labelRefs.current.delete(id);
  }, []);

  /* ---------------- 舞台尺寸变化 → 标签尺寸缓存失效 ---------------- */
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const sync = (): void => {
      const r = container.getBoundingClientRect();
      const width = Math.round(r.width);
      const height = Math.round(r.height);
      if (width === stageSizeRef.current.width && height === stageSizeRef.current.height) return;
      stageSizeRef.current = { width, height };
      metricsRef.current = null;
      scheduleLabelLayout();
    };
    sync();
    // 窗口 resize 兜底（ResizeObserver 回调偶有滞后）
    if (typeof window !== 'undefined') {
      window.addEventListener('resize', sync);
      window.addEventListener('orientationchange', sync);
    }
    if (typeof ResizeObserver === 'undefined') {
      return () => {
        if (typeof window !== 'undefined') {
          window.removeEventListener('resize', sync);
          window.removeEventListener('orientationchange', sync);
        }
      };
    }
    const observer = new ResizeObserver(sync);
    observer.observe(container);
    return () => {
      observer.disconnect();
      if (typeof window !== 'undefined') {
        window.removeEventListener('resize', sync);
        window.removeEventListener('orientationchange', sync);
      }
    };
  }, [definition, scheduleLabelLayout]);

  /* ---------------- 选中变化：说明卡障碍需要重算 ---------------- */
  useEffect(() => {
    if (projectionsRef.current) scheduleLabelLayout();
  }, [selectedId, labelsVisible, scheduleLabelLayout]);

  useEffect(() => {
    return () => {
      if (layoutRafRef.current !== null) {
        cancelAnimationFrame(layoutRafRef.current);
        layoutRafRef.current = null;
      }
    };
  }, []);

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
        onProjections: applyProjections,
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
      labelRefs.current.clear();
      projectionsRef.current = null;
      metricsRef.current = null;
    };
  }, [definition, applyProjections, loadNonce]);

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
    engineRef.current?.setLabelsVisible(labelsVisible);
  }, [labelsVisible]);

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
                aria-pressed={labelsVisible}
                onClick={() => setLabelsVisible((v) => !v)}
              >
                标签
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

        {/* 热点标签（投影到屏幕） */}
        {showControls && (
          <div className="tv-labels" data-show={labelsVisible ? 'true' : 'false'}>
            {definition.hotspots.map((hotspot) => (
              <div
                key={hotspot.id}
                className="tv-label-anchor"
                ref={(el) => setLabelRef(hotspot.id, el)}
              >
                <button
                  type="button"
                  className={`tv-label${selectedId === hotspot.id ? ' is-selected' : ''}${
                    hoveredId === hotspot.id ? ' is-hovered' : ''
                  }`}
                  onClick={() => selectFromLabel(hotspot.id)}
                  onPointerEnter={() => engineRef.current?.setHoveredPart(hotspot.id)}
                  onPointerLeave={() => engineRef.current?.setHoveredPart(null)}
                >
                  <span className="tv-label-dot" aria-hidden="true" />
                  <span className="tv-label-text" lang="ja">
                    {hotspot.labelJa}
                  </span>
                </button>
              </div>
            ))}
          </div>
        )}

        {/* 选中零件说明卡 */}
        {showControls && selectedHotspot && (
          <div className="tv-detail" role="status">
            <div className="tv-detail-head">
              <span className="tv-detail-ja" lang="ja">
                {selectedHotspot.labelJa}
              </span>
              <button
                type="button"
                className="tv-detail-close"
                aria-label="关闭零件说明"
                onClick={clearSelection}
              >
                ✕
              </button>
            </div>
            {(selectedHotspot.labelZh || selectedHotspot.labelEn) && (
              <div className="tv-detail-sub">
                {selectedHotspot.labelZh && <span>{selectedHotspot.labelZh}</span>}
                {selectedHotspot.labelEn && <span className="tv-detail-en">{selectedHotspot.labelEn}</span>}
              </div>
            )}
            {selectedHotspot.description && (
              <p className="tv-detail-desc">{selectedHotspot.description}</p>
            )}
          </div>
        )}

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
