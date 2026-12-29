/**
 * Three.js 渲染引擎（React 无关）。
 *
 * 职责：WebGLRenderer / PerspectiveCamera / 灯光 / OrbitControls / ResizeObserver /
 * 帧循环（页面隐藏、离屏、prefers-reduced-motion 时暂停或按需渲染）/ raycast 拾取 /
 * 悬停与选中高亮（首次克隆材质再改 emissive，避免污染共享材质）/ 相机预设缓动 /
 * 热点标签投影回调 / 完整 dispose。
 *
 * React 层（ThreeViewport）只持有本类实例，通过 setParams / setPreset /
 * setHighlight / setSelected / setLabelsVisible / setAutoRotate / resetCamera 驱动。
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { HIGHLIGHT_COLORS } from './materials';
import { disposeObject, resolvePartId } from './parts';
import type {
  CameraPreset,
  LabelProjectionMap,
  SceneDefinition,
  SceneInstance,
  SceneParams,
  SceneParamValue,
} from './types';

export interface SceneEngineOptions {
  canvas: HTMLCanvasElement;
  container: HTMLElement;
  definition: SceneDefinition;
  params?: SceneParams;
  /** 点击拾取（点击空白处传 null） */
  onSelect?: (id: string | null) => void;
  /** 悬停拾取（离开零件传 null） */
  onHover?: (id: string | null) => void;
  /** 每帧（仅在标签开启时）回调热点投影坐标（CSS 像素，容器局部） */
  onProjections?: (projections: LabelProjectionMap) => void;
  /** 结构 / 资源错误 */
  onError?: (message: string) => void;
}

interface CameraTween {
  fromPosition: THREE.Vector3;
  toPosition: THREE.Vector3;
  fromTarget: THREE.Vector3;
  toTarget: THREE.Vector3;
  start: number;
  duration: number;
}

const CAMERA_TWEEN_MS = 620;
const HOVER_EMISSIVE = 0.42;
const STEP_EMISSIVE = 0.55;
const SELECTED_EMISSIVE = 0.9;

/** 探测 WebGL 是否可用（不抛异常） */
export function isWebGLAvailable(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const ctx =
      canvas.getContext('webgl2') ??
      canvas.getContext('webgl') ??
      canvas.getContext('experimental-webgl');
    return Boolean(ctx);
  } catch {
    return false;
  }
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function vec3(t: [number, number, number]): THREE.Vector3 {
  return new THREE.Vector3(t[0], t[1], t[2]);
}

/** 场景参数默认值 */
export function defaultParamsOf(definition: SceneDefinition): SceneParams {
  const out: SceneParams = {};
  for (const def of definition.params) out[def.key] = def.defaultValue;
  return out;
}

export class SceneEngine {
  readonly definition: SceneDefinition;
  readonly renderer: THREE.WebGLRenderer;
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;
  readonly controls: OrbitControls;

  private readonly canvas: HTMLCanvasElement;
  private readonly container: HTMLElement;
  private instance: SceneInstance | null = null;
  private root: THREE.Object3D | null = null;
  private ready = false;
  private readonly readyPromise: Promise<void>;
  private resolveReady!: () => void;
  private rejectReady!: (reason: unknown) => void;
  private readonly lights: THREE.Light[] = [];

  private readonly onSelectCb?: (id: string | null) => void;
  private readonly onHoverCb?: (id: string | null) => void;
  private readonly onProjectionsCb?: (projections: LabelProjectionMap) => void;
  private readonly onErrorCb?: (message: string) => void;

  private params: SceneParams;
  private highlightIds: string[] = [];
  private hoveredId: string | null = null;
  private selectedId: string | null = null;
  private labelsVisible = true;
  private autoRotate = false;
  private reducedMotion = false;

  /** partId → 网格集合（用于高亮） */
  private partMeshes = new Map<string, THREE.Mesh[]>();
  /** partId（对象自身的 userData.partId）→ 对象集合（用于 followPart 标签） */
  private partAnchors = new Map<string, THREE.Object3D[]>();
  /** 可拾取网格 */
  private pickables: THREE.Mesh[] = [];

  private readonly meshOwnMaterials = new WeakMap<THREE.Mesh, THREE.Material[]>();
  private readonly originalEmissive = new WeakMap<THREE.Material, { color: number; intensity: number }>();

  private readonly raycaster = new THREE.Raycaster();
  private readonly pointerNdc = new THREE.Vector2();
  private readonly tmpWorld = new THREE.Vector3();
  private readonly tmpProjected = new THREE.Vector3();

  private readonly pointer = {
    x: 0,
    y: 0,
    inside: false,
    dirty: false,
    dragging: false,
    downX: 0,
    downY: 0,
    downTime: 0,
  };

  private rafId: number | null = null;
  private lastFrameTime = 0;
  private elapsed = 0;
  private width = 1;
  private height = 1;
  private offscreen = false;
  private documentHidden = false;
  private tween: CameraTween | null = null;

  private readonly resizeObserver: ResizeObserver | null = null;
  private readonly intersectionObserver: IntersectionObserver | null = null;
  private readonly motionQuery: MediaQueryList | null = null;
  private disposed = false;

  constructor(options: SceneEngineOptions) {
    this.canvas = options.canvas;
    this.container = options.container;
    this.definition = options.definition;
    this.onSelectCb = options.onSelect;
    this.onHoverCb = options.onHover;
    this.onProjectionsCb = options.onProjections;
    this.onErrorCb = options.onError;

    const initialParams = defaultParamsOf(options.definition);
    if (options.params) {
      for (const [key, value] of Object.entries(options.params)) {
        if (value !== undefined) initialParams[key] = value;
      }
    }
    this.params = initialParams;

    /* ---------------------------- renderer ---------------------------- */
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.setClearColor(0x0b0f15, 1);

    /* ----------------------------- scene ------------------------------ */
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0b0f15);

    /* ---------------------------- camera ------------------------------ */
    const cam = options.definition.camera;
    const { width, height } = this.measure();
    this.width = width;
    this.height = height;
    this.camera = new THREE.PerspectiveCamera(cam.fov ?? 45, width / height, 0.05, 300);
    this.camera.position.copy(vec3(cam.position));
    this.camera.lookAt(vec3(cam.target));
    this.renderer.setSize(width, height, false);

    /* ---------------------------- lights ------------------------------ */
    const hemi = new THREE.HemisphereLight(0x9fb6cc, 0x0b0f15, 1.5);
    const key = new THREE.DirectionalLight(0xffffff, 2.3);
    key.position.set(6, 9, 7);
    const fill = new THREE.DirectionalLight(0x58c4dc, 0.65);
    fill.position.set(-7, 3.5, -5);
    const rim = new THREE.DirectionalLight(0xf5a524, 0.45);
    rim.position.set(-4, 5, 6);
    this.lights.push(hemi, key, fill, rim);
    for (const light of this.lights) this.scene.add(light);

    this.readyPromise = new Promise<void>((resolve, reject) => {
      this.resolveReady = resolve;
      this.rejectReady = reject;
    });
    // 没有 await 时也不要产生未处理拒绝（真正的错误通过 onError 回调上报）
    void this.readyPromise.catch(() => {});

    /* --------------------------- instance ----------------------------- */
    let built: SceneInstance | Promise<SceneInstance>;
    try {
      built = options.definition.build({
        scene: this.scene,
        camera: this.camera,
        renderer: this.renderer,
        hotspots: options.definition.hotspots,
      });
    } catch (err) {
      // 构建失败时把已创建的 renderer 也释放掉，避免泄漏
      try {
        this.renderer.dispose();
      } catch {
        /* ignore */
      }
      throw err;
    }
    if (typeof (built as Promise<SceneInstance>)?.then === 'function') {
      void Promise.resolve(built)
        .then((instance) => {
          if (this.disposed) {
            this.disposeInstance(instance);
            return;
          }
          this.attachInstance(instance);
          this.resolveReady();
          this.refreshHighlights();
          this.resize();
          this.scheduleFrame();
        })
        .catch((err) => {
          if (this.disposed) return;
          console.warn('[three] scene load failed', err);
          const message = err instanceof Error ? err.message : '未知错误';
          this.onErrorCb?.(`3D 模型加载失败：${message}。正文与零件列表仍然可以阅读。`);
          this.rejectReady(err);
        });
    } else {
      this.attachInstance(built as SceneInstance);
      this.resolveReady();
    }

    /* --------------------------- controls ----------------------------- */
    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.target.copy(vec3(cam.target));
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.rotateSpeed = 0.85;
    this.controls.zoomSpeed = 0.9;
    this.controls.panSpeed = 0.8;
    this.controls.minDistance = 0.4;
    this.controls.maxDistance = 90;
    this.controls.autoRotateSpeed = 1.1;
    this.controls.update();

    /* ------------------------- observers/events ----------------------- */
    this.motionQuery =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;
    this.reducedMotion = Boolean(this.motionQuery?.matches);
    if (this.reducedMotion) this.controls.enableDamping = false;
    this.motionQuery?.addEventListener?.('change', this.onMotionChange);

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.resize());
      this.resizeObserver.observe(this.container);
    } else {
      this.resizeObserver = null;
    }

    if (typeof IntersectionObserver !== 'undefined') {
      this.intersectionObserver = new IntersectionObserver(
        (entries) => {
          const entry = entries[entries.length - 1];
          if (!entry) return;
          this.offscreen = !entry.isIntersecting;
          this.handlePauseChange();
        },
        { threshold: 0.01 },
      );
      this.intersectionObserver.observe(this.container);
    } else {
      this.intersectionObserver = null;
    }

    this.documentHidden = typeof document !== 'undefined' && document.visibilityState === 'hidden';
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    this.canvas.addEventListener('pointerdown', this.onPointerDown);
    this.canvas.addEventListener('pointermove', this.onPointerMove);
    this.canvas.addEventListener('pointerup', this.onPointerUp);
    this.canvas.addEventListener('pointerleave', this.onPointerLeave);
    this.canvas.addEventListener('webglcontextlost', this.onContextLost);
    this.controls.addEventListener('change', this.onControlsChange);
    this.canvas.style.cursor = 'grab';

    /* --------------------------- first frame -------------------------- */
    this.refreshHighlights();
    this.resize();
    this.scheduleFrame();
  }

  /* ------------------------------------------------------------------ */
  /* 公共 API                                                           */
  /* ------------------------------------------------------------------ */

  /** 场景模型是否已加载完成 */
  get isReady(): boolean {
    return this.ready;
  }

  /** 等待异步模型加载完成（同步场景立即 resolve） */
  whenReady(): Promise<void> {
    return this.readyPromise;
  }

  /** 合并参数（唯一的参数入口；不要每帧从 React 传新对象） */
  setParams(patch: Partial<SceneParams>): void {
    const next: SceneParams = { ...this.params };
    for (const [key, value] of Object.entries(patch)) {
      if (value !== undefined) next[key] = value;
    }
    this.params = next;
    this.requestRender();
  }

  setParam(key: string, value: SceneParamValue): void {
    this.params = { ...this.params, [key]: value };
    this.requestRender();
  }

  getParams(): SceneParams {
    return { ...this.params };
  }

  /** 引导步骤高亮（hotspot / partId 列表；传 [] 清除） */
  setHighlight(ids: string[]): void {
    const next = ids.filter((id) => typeof id === 'string' && id.length > 0);
    if (next.length === this.highlightIds.length && next.every((id, i) => id === this.highlightIds[i])) return;
    this.highlightIds = next;
    this.refreshHighlights();
    this.requestRender();
  }

  /** 选中零件（程序化选择，不触发 onSelect 回调） */
  setSelected(id: string | null): void {
    if (this.selectedId === id) return;
    this.selectedId = id;
    this.refreshHighlights();
    this.requestRender();
  }

  getSelected(): string | null {
    return this.selectedId;
  }

  /** 外部（标签悬停等）设置悬停零件 */
  setHoveredPart(id: string | null): void {
    if (this.hoveredId === id) return;
    this.hoveredId = id;
    this.refreshHighlights();
    this.requestRender();
  }

  setLabelsVisible(visible: boolean): void {
    if (this.labelsVisible === visible) return;
    this.labelsVisible = visible;
    this.requestRender();
  }

  setAutoRotate(enabled: boolean): void {
    this.autoRotate = enabled;
    this.controls.autoRotate = enabled && !this.reducedMotion;
    this.requestRender();
  }

  /** 切换到相机预设（缓动；reduced-motion 时立即跳转） */
  setPreset(id: string, immediate = false): boolean {
    const preset: CameraPreset | undefined = this.definition.presets.find((p) => p.id === id);
    if (!preset) return false;
    this.moveCamera(vec3(preset.position), vec3(preset.target), immediate);
    return true;
  }

  /** 重置到 definition.camera 的默认视角 */
  resetCamera(immediate = false): void {
    const cam = this.definition.camera;
    this.moveCamera(vec3(cam.position), vec3(cam.target), immediate);
  }

  /** 场景结构变化后可重新收集 partId（一般只在初始化时调用） */
  refreshParts(): void {
    this.rebuildParts();
    this.refreshHighlights();
    this.requestRender();
  }

  /** 当前已注册的 partId 列表（可键盘/无障碍列表用） */
  listPartIds(): string[] {
    return [...this.partMeshes.keys()].sort();
  }

  /** 手动触发尺寸同步（ResizeObserver 已自动处理） */
  resize(): void {
    if (this.disposed) return;
    const { width, height } = this.measure();
    if (width <= 0 || height <= 0) return;
    if (width === this.width && height === this.height) return;
    this.width = width;
    this.height = height;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.requestRender();
  }

  /** 完整销毁：raf、监听、controls、场景资源、renderer */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.resizeObserver?.disconnect();
    this.intersectionObserver?.disconnect();
    this.motionQuery?.removeEventListener?.('change', this.onMotionChange);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    this.canvas.removeEventListener('pointermove', this.onPointerMove);
    this.canvas.removeEventListener('pointerup', this.onPointerUp);
    this.canvas.removeEventListener('pointerleave', this.onPointerLeave);
    this.canvas.removeEventListener('webglcontextlost', this.onContextLost);
    this.controls.removeEventListener('change', this.onControlsChange);
    try {
      this.controls.dispose();
    } catch {
      /* ignore */
    }
    try {
      this.instance?.dispose();
    } catch (err) {
      console.warn('[three] scene dispose failed', err);
    }
    if (this.root) {
      try {
        disposeObject(this.root);
      } catch (err) {
        console.warn('[three] root dispose failed', err);
      }
      this.scene.remove(this.root);
    }
    this.instance = null;
    this.root = null;
    this.ready = false;
    for (const light of this.lights) this.scene.remove(light);
    this.lights.length = 0;
    this.scene.clear();
    this.partMeshes.clear();
    this.partAnchors.clear();
    this.pickables = [];
    try {
      this.renderer.renderLists.dispose();
    } catch {
      /* ignore */
    }
    this.renderer.dispose();
    this.canvas.style.cursor = '';
  }

  /* ------------------------------------------------------------------ */
  /* 内部：尺寸 / 帧循环                                                */
  /* ------------------------------------------------------------------ */

  private measure(): { width: number; height: number } {
    const rect = this.container.getBoundingClientRect();
    const width = Math.max(1, Math.round(rect.width));
    const height = Math.max(1, Math.round(rect.height));
    return { width, height };
  }

  /** 把 build 返回的实例接入场景 */
  private attachInstance(instance: SceneInstance): void {
    this.instance = instance;
    this.root = instance.root;
    this.root.updateMatrixWorld(true);
    this.scene.add(this.root);
    this.ready = true;
    this.rebuildParts();
  }

  private disposeInstance(instance: SceneInstance): void {
    try {
      instance.dispose();
    } catch (err) {
      console.warn('[three] late scene dispose failed', err);
    }
    try {
      disposeObject(instance.root);
    } catch (err) {
      console.warn('[three] late root dispose failed', err);
    }
  }

  private get paused(): boolean {
    return this.disposed || this.documentHidden || this.offscreen;
  }

  private get continuous(): boolean {
    return !this.paused && !this.reducedMotion;
  }

  private scheduleFrame(): void {
    if (this.disposed || this.rafId !== null) return;
    this.rafId = requestAnimationFrame(this.frame);
  }

  private requestRender(): void {
    if (this.disposed || this.paused) return;
    this.scheduleFrame();
  }

  private handlePauseChange(): void {
    if (this.paused) {
      if (this.rafId !== null) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
      return;
    }
    this.lastFrameTime = 0;
    this.scheduleFrame();
  }

  private frame = (now: number): void => {
    this.rafId = null;
    if (this.disposed || this.paused) return;

    const dt = this.lastFrameTime === 0 ? 0 : Math.min(0.05, Math.max(0, (now - this.lastFrameTime) / 1000));
    this.lastFrameTime = now;
    this.elapsed += dt;

    this.updateCameraTween(now);
    if (this.pointer.dirty && this.pointer.inside && !this.pointer.dragging) {
      this.pointer.dirty = false;
      this.updateHoverAt(this.pointer.x, this.pointer.y);
    }
    this.controls.update();
    if (this.ready && this.instance) {
      this.instance.update(dt, this.elapsed, this.params);
    }
    this.renderer.render(this.scene, this.camera);
    this.emitProjections();

    if (this.continuous || this.tween !== null) this.scheduleFrame();
  };

  /* ------------------------------------------------------------------ */
  /* 内部：相机                                                         */
  /* ------------------------------------------------------------------ */

  private moveCamera(position: THREE.Vector3, target: THREE.Vector3, immediate: boolean): void {
    if (immediate || this.reducedMotion) {
      this.tween = null;
      this.camera.position.copy(position);
      this.controls.target.copy(target);
      this.camera.lookAt(target);
      this.controls.enabled = true;
      this.controls.update();
      this.requestRender();
      return;
    }
    this.tween = {
      fromPosition: this.camera.position.clone(),
      toPosition: position,
      fromTarget: this.controls.target.clone(),
      toTarget: target,
      start: typeof performance !== 'undefined' ? performance.now() : Date.now(),
      duration: CAMERA_TWEEN_MS,
    };
    this.controls.enabled = false;
    this.requestRender();
  }

  private updateCameraTween(now: number): void {
    if (!this.tween) return;
    const t = Math.min(1, Math.max(0, (now - this.tween.start) / Math.max(1, this.tween.duration)));
    const e = easeInOutCubic(t);
    this.camera.position.lerpVectors(this.tween.fromPosition, this.tween.toPosition, e);
    this.controls.target.lerpVectors(this.tween.fromTarget, this.tween.toTarget, e);
    this.camera.lookAt(this.controls.target);
    if (t >= 1) {
      this.tween = null;
      this.controls.enabled = true;
      this.controls.update();
    }
  }

  /* ------------------------------------------------------------------ */
  /* 内部：零件收集 / 拾取 / 高亮                                        */
  /* ------------------------------------------------------------------ */

  private rebuildParts(): void {
    this.partMeshes = new Map();
    this.partAnchors = new Map();
    this.pickables = [];
    const root = this.root;
    if (!root) return;
    root.traverse((obj) => {
      const directId = obj.userData.partId;
      if (typeof directId === 'string' && directId.length > 0) {
        const list = this.partAnchors.get(directId) ?? [];
        list.push(obj);
        this.partAnchors.set(directId, list);
      }
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh) {
        const id = resolvePartId(mesh, root);
        if (!id) return;
        const list = this.partMeshes.get(id) ?? [];
        list.push(mesh);
        this.partMeshes.set(id, list);
        if (mesh.userData.noPick !== true) this.pickables.push(mesh);
      }
    });
  }

  /** 首次触碰某网格时克隆它的材质，之后只改克隆体（不污染共享材质） */
  private ensureOwnMaterials(mesh: THREE.Mesh): THREE.Material[] {
    const cached = this.meshOwnMaterials.get(mesh);
    if (cached) return cached;
    const raw = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const clones = raw.map((mat) => {
      const clone = mat.clone();
      const emissiveMat = clone as THREE.MeshStandardMaterial;
      if (emissiveMat.emissive) {
        this.originalEmissive.set(clone, {
          color: emissiveMat.emissive.getHex(),
          intensity: typeof emissiveMat.emissiveIntensity === 'number' ? emissiveMat.emissiveIntensity : 1,
        });
      }
      return clone;
    });
    mesh.material = Array.isArray(mesh.material) ? clones : clones[0];
    this.meshOwnMaterials.set(mesh, clones);
    return clones;
  }

  private applyEmissive(mesh: THREE.Mesh, colorHex: number | null, intensity: number): void {
    const materials = this.ensureOwnMaterials(mesh);
    for (const mat of materials) {
      const std = mat as THREE.MeshStandardMaterial;
      if (!std.emissive) continue;
      const original = this.originalEmissive.get(mat);
      if (!original) continue;
      if (colorHex === null) {
        std.emissive.setHex(original.color);
        std.emissiveIntensity = original.intensity;
      } else {
        std.emissive.setHex(colorHex);
        std.emissiveIntensity = intensity;
      }
    }
  }

  private refreshHighlights(): void {
    if (this.disposed || !this.ready) return;
    for (const [partId, meshes] of this.partMeshes) {
      let color: number | null = null;
      let intensity = 0;
      if (partId === this.selectedId) {
        color = HIGHLIGHT_COLORS.selected;
        intensity = SELECTED_EMISSIVE;
      } else if (this.highlightIds.includes(partId)) {
        color = HIGHLIGHT_COLORS.step;
        intensity = STEP_EMISSIVE;
      } else if (partId === this.hoveredId) {
        color = HIGHLIGHT_COLORS.hover;
        intensity = HOVER_EMISSIVE;
      }
      for (const mesh of meshes) this.applyEmissive(mesh, color, intensity);
    }
  }

  private pickAt(clientX: number, clientY: number): string | null {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    this.pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    if (!this.root) return null;
    const root = this.root;
    const hits = this.raycaster.intersectObjects(this.pickables, false);
    for (const hit of hits) {
      if (!this.isVisibleInTree(hit.object)) continue;
      const id = resolvePartId(hit.object, root);
      if (id) return id;
    }
    return null;
  }

  private isVisibleInTree(obj: THREE.Object3D): boolean {
    let current: THREE.Object3D | null = obj;
    while (current) {
      if (current.visible === false) return false;
      if (current === this.root) break;
      current = current.parent;
    }
    return true;
  }

  private updateHoverAt(clientX: number, clientY: number): void {
    const id = this.pickAt(clientX, clientY);
    if (id === this.hoveredId) return;
    this.hoveredId = id;
    this.canvas.style.cursor = id ? 'pointer' : 'grab';
    this.refreshHighlights();
    this.onHoverCb?.(id);
  }

  private select(id: string | null): void {
    this.selectedId = id;
    this.refreshHighlights();
    this.onSelectCb?.(id);
    this.requestRender();
  }

  /* ------------------------------------------------------------------ */
  /* 内部：标签投影                                                     */
  /* ------------------------------------------------------------------ */

  private emitProjections(): void {
    if (!this.onProjectionsCb || !this.labelsVisible || !this.ready || !this.root) return;
    const out: LabelProjectionMap = {};
    for (const hotspot of this.definition.hotspots) {
      const world = this.tmpWorld;
      const anchor =
        hotspot.followPart === true ? this.partAnchors.get(hotspot.id)?.[0] : undefined;
      if (anchor) {
        anchor.getWorldPosition(world);
      } else {
        world.set(hotspot.position[0], hotspot.position[1], hotspot.position[2]);
        this.root.localToWorld(world);
      }
      const projected = this.tmpProjected.copy(world).project(this.camera);
      const rawX = (projected.x * 0.5 + 0.5) * this.width;
      const rawY = (-projected.y * 0.5 + 0.5) * this.height;
      const inFront = projected.z > -1 && projected.z < 1;
      const within = rawX > 0 && rawX < this.width && rawY > 0 && rawY < this.height;
      out[hotspot.id] = {
        x: Math.min(this.width - 8, Math.max(8, rawX)),
        y: Math.min(this.height - 8, Math.max(8, rawY)),
        visible: inFront && within,
        depth: projected.z,
      };
    }
    this.onProjectionsCb(out);
  }

  /* ------------------------------------------------------------------ */
  /* 事件回调                                                           */
  /* ------------------------------------------------------------------ */

  private onVisibilityChange = (): void => {
    this.documentHidden = document.visibilityState === 'hidden';
    this.handlePauseChange();
  };

  private onMotionChange = (event: MediaQueryListEvent): void => {
    this.reducedMotion = event.matches;
    if (this.reducedMotion) {
      this.tween = null;
      this.controls.enabled = true;
      this.controls.enableDamping = false;
      this.controls.autoRotate = false;
    } else {
      this.controls.enableDamping = true;
      this.controls.autoRotate = this.autoRotate;
    }
    this.lastFrameTime = 0;
    this.requestRender();
  };

  private onContextLost = (event: Event): void => {
    event.preventDefault();
    this.onErrorCb?.('WebGL 渲染上下文丢失，请刷新页面或重新打开场景。');
  };

  private onControlsChange = (): void => {
    if (!this.continuous) this.requestRender();
  };

  private onPointerDown = (event: PointerEvent): void => {
    this.pointer.dragging = true;
    this.pointer.downX = event.clientX;
    this.pointer.downY = event.clientY;
    this.pointer.downTime = performance.now();
    this.canvas.style.cursor = 'grabbing';
  };

  private onPointerMove = (event: PointerEvent): void => {
    this.pointer.x = event.clientX;
    this.pointer.y = event.clientY;
    this.pointer.inside = true;
    this.pointer.dirty = true;
    if (this.pointer.dragging) {
      const moved = Math.hypot(event.clientX - this.pointer.downX, event.clientY - this.pointer.downY);
      if (moved > 5) this.setHoveredPart(null);
    } else {
      this.requestRender();
    }
  };

  private onPointerUp = (event: PointerEvent): void => {
    const wasDragging = this.pointer.dragging;
    this.pointer.dragging = false;
    this.canvas.style.cursor = this.hoveredId ? 'pointer' : 'grab';
    if (!wasDragging) return;
    const moved = Math.hypot(event.clientX - this.pointer.downX, event.clientY - this.pointer.downY);
    const elapsed = performance.now() - this.pointer.downTime;
    if (moved <= 6 && elapsed < 700) {
      const id = this.pickAt(event.clientX, event.clientY);
      this.select(id);
    }
  };

  private onPointerLeave = (): void => {
    this.pointer.inside = false;
    this.pointer.dirty = false;
    this.pointer.dragging = false;
    this.setHoveredPart(null);
    this.canvas.style.cursor = 'grab';
  };
}
