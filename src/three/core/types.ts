/**
 * Three.js 场景契约（稳定接口，后续场景/UI agent 只实现这些接口，不修改本文件）。
 *
 * 约定：
 * - 一个「场景」（SceneDefinition）对应一个 3D 教学单元，导出为 SceneDefinition 对象。
 * - 场景自己负责 build(ctx) 返回 SceneInstance（root + update + dispose）。
 * - 引擎（core/engine.ts）负责 renderer / camera / 灯光 / OrbitControls / 拾取 / 高亮 /
 *   帧循环 / 暂停 / 标签投影 / dispose；场景无需自己处理这些。
 * - 所有参数变更通过引擎的 setParams(patch) 传入，update() 每帧读取 params。
 */
import type * as THREE from 'three';

/** 场景参数值（滑块 / 开关 / 下拉统一用这个联合） */
export type SceneParamValue = number | string | boolean;

/** 场景参数对象：key 与 SceneParamDef.key 对应 */
export type SceneParams = Record<string, SceneParamValue>;

/** 参数控件定义（ThreeViewport 按此自动生成控件） */
export interface SceneParamDef {
  key: string;
  kind: 'slider' | 'toggle' | 'select';
  label: string;
  description?: string;
  defaultValue: SceneParamValue;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  options?: { value: string; label: string }[];
}

/** 可点击 / 可标注的零件锚点 */
export interface SceneHotspot {
  id: string; // 与网格 userData.partId 一致
  labelJa: string;
  labelZh?: string;
  labelEn?: string;
  description?: string;
  position: [number, number, number]; // root 局部坐标锚点
  followPart?: boolean; // true 时取 userData.partId === id 的对象世界坐标
}

/** 引导步骤（分解 → 观察 → 动手） */
export interface SceneStep {
  id: string;
  label: string;
  captionJa?: string;
  captionZh: string;
  presetId?: string;
  params?: SceneParams; // 点击步骤时合并到当前参数
  highlight?: string[]; // 高亮/选中的 hotspot id
}

/** 相机预设 */
export interface CameraPreset {
  id: string;
  label: string;
  position: [number, number, number];
  target: [number, number, number];
}

/** build(ctx) 的参数 */
export interface SceneBuildContext {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  /** 当前场景定义的热点（供 Sculta 模型加载器自动绑定 followPart partId） */
  hotspots?: SceneHotspot[];
}

/** 场景实例：由场景的 build() 返回，引擎负责调用 update() 和 dispose() */
export interface SceneInstance {
  root: THREE.Object3D;
  update(dt: number, elapsed: number, params: SceneParams): void;
  dispose(): void;
}

/** 场景定义（3D 教学单元的完整契约） */
export interface SceneDefinition {
  id: string;
  titleJa: string;
  titleZh: string;
  camera: { position: [number, number, number]; target: [number, number, number]; fov?: number };
  presets: CameraPreset[];
  params: SceneParamDef[];
  hotspots: SceneHotspot[];
  steps: SceneStep[];
  build(ctx: SceneBuildContext): SceneInstance | Promise<SceneInstance>;
}

/* ------------------------------------------------------------------ */
/* 引擎内部使用 / ThreeViewport 回调用的辅助类型                        */
/* ------------------------------------------------------------------ */

/** 热点标签投影到视口的坐标（CSS 像素，相对 canvas 容器，已 clamp 在容器内） */
export interface LabelProjection {
  x: number;
  y: number;
  /** 是否在视口内（false 时隐藏标签） */
  visible: boolean;
  /** 归一化深度（-1..1，越小越近），用于 z-index 排序 */
  depth: number;
}

export type LabelProjectionMap = Record<string, LabelProjection>;
