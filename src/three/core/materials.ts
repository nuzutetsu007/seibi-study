/**
 * 统一材质 / 显示辅助（低多边形工程剖面风格，全部 PBR，无贴图文件）。
 *
 * 用法（每个场景自己创建一套，dispose 时释放）：
 *   const mats = createMaterials();
 *   const mesh = createCylinderMesh(1, 1, 2, mats.steel);
 *   ...
 *   dispose() { disposeMaterials(mats); disposeObject(root); }
 */
import * as THREE from 'three';

/** 与 CSS token `--steel` / `--fluid-*` 对应的颜色表（0xRRGGBB） */
export const PALETTE = {
  steel: 0x9aa6b2,
  steelDark: 0x5c6672,
  darkMetal: 0x2b3440,
  castIron: 0x4a515b,
  aluminum: 0xc2cad3,
  chrome: 0xdfe6ee,
  rubber: 0x1b1f26,
  plastic: 0x2a3038,
  copper: 0xc07a3a,
  /** 透明外壳（剖开时显示内部） */
  glass: 0x8fd4e8,
  /** 剖面 / 半透明遮挡 */
  cutaway: 0x9fb4c8,
  /** 琥珀油（潤滑オイル） */
  oil: 0xf5a524,
  /** 冷却水（青色） */
  coolant: 0x4fb3e8,
  /** 燃油 */
  fuel: 0xe0b64a,
  /** 排气 */
  exhaust: 0x7a828c,
  /** 进气 */
  intakeAir: 0x8ad8ff,
  /** 高温 / 燃烧 */
  hot: 0xff6b3d,
  /** 火花 / 点火 */
  spark: 0xffe28a,
  /** 警告灯 */
  warning: 0xff4d4d,
  /** 车间地面 / 工作台 */
  floor: 0x141a22,
  bench: 0x1f2734,
} as const;

/** 高亮色（与 CSS token `--cyan` / `--amber` 一致） */
export const HIGHLIGHT_COLORS = {
  hover: 0x58c4dc,
  selected: 0xf5a524,
  step: 0xffb84d,
} as const;

export interface MaterialSet {
  steel: THREE.MeshStandardMaterial;
  steelDark: THREE.MeshStandardMaterial;
  darkMetal: THREE.MeshStandardMaterial;
  castIron: THREE.MeshStandardMaterial;
  aluminum: THREE.MeshStandardMaterial;
  chrome: THREE.MeshStandardMaterial;
  rubber: THREE.MeshStandardMaterial;
  plastic: THREE.MeshStandardMaterial;
  copper: THREE.MeshStandardMaterial;
  glass: THREE.MeshStandardMaterial;
  cutaway: THREE.MeshStandardMaterial;
  oil: THREE.MeshStandardMaterial;
  coolant: THREE.MeshStandardMaterial;
  fuel: THREE.MeshStandardMaterial;
  exhaust: THREE.MeshStandardMaterial;
  intakeAir: THREE.MeshStandardMaterial;
  hot: THREE.MeshStandardMaterial;
  spark: THREE.MeshStandardMaterial;
  warning: THREE.MeshStandardMaterial;
  floor: THREE.MeshStandardMaterial;
  bench: THREE.MeshStandardMaterial;
}

function metal(color: number, metalness: number, roughness: number): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, metalness, roughness });
}

function fluid(color: number, emissiveIntensity = 0.55): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    metalness: 0.1,
    roughness: 0.25,
    emissive: new THREE.Color(color),
    emissiveIntensity,
  });
}

/** 创建一套全新的材质（不要用模块级单例：每个场景自行创建并在 dispose 中释放）。 */
export function createMaterials(): MaterialSet {
  return {
    steel: metal(PALETTE.steel, 0.85, 0.35),
    steelDark: metal(PALETTE.steelDark, 0.8, 0.45),
    darkMetal: metal(PALETTE.darkMetal, 0.6, 0.55),
    castIron: metal(PALETTE.castIron, 0.5, 0.75),
    aluminum: metal(PALETTE.aluminum, 0.9, 0.28),
    chrome: metal(PALETTE.chrome, 0.95, 0.15),
    rubber: metal(PALETTE.rubber, 0.0, 0.95),
    plastic: metal(PALETTE.plastic, 0.15, 0.7),
    copper: metal(PALETTE.copper, 0.9, 0.35),
    glass: new THREE.MeshStandardMaterial({
      color: PALETTE.glass,
      metalness: 0.1,
      roughness: 0.08,
      transparent: true,
      opacity: 0.18,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    cutaway: new THREE.MeshStandardMaterial({
      color: PALETTE.cutaway,
      metalness: 0.2,
      roughness: 0.4,
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    oil: fluid(PALETTE.oil, 0.45),
    coolant: fluid(PALETTE.coolant, 0.4),
    fuel: fluid(PALETTE.fuel, 0.35),
    exhaust: new THREE.MeshStandardMaterial({
      color: PALETTE.exhaust,
      metalness: 0.0,
      roughness: 0.95,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    }),
    intakeAir: fluid(PALETTE.intakeAir, 0.35),
    hot: fluid(PALETTE.hot, 1.1),
    spark: fluid(PALETTE.spark, 1.8),
    warning: fluid(PALETTE.warning, 1.4),
    floor: metal(PALETTE.floor, 0.25, 0.85),
    bench: metal(PALETTE.bench, 0.4, 0.6),
  };
}

/** 自发光材质（火花、油流、发光管段等） */
export function createGlowMaterial(
  color: number,
  intensity = 1.4,
  opts: { opacity?: number; transparent?: boolean } = {},
): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    color,
    metalness: 0.1,
    roughness: 0.3,
    emissive: new THREE.Color(color),
    emissiveIntensity: intensity,
  });
  if (opts.transparent || opts.opacity !== undefined) {
    mat.transparent = true;
    mat.opacity = opts.opacity ?? 0.8;
    mat.depthWrite = false;
  }
  return mat;
}

/** 释放一套材质（MaterialSet 或材质数组） */
export function disposeMaterials(materials: MaterialSet | THREE.Material[]): void {
  const list: THREE.Material[] = Array.isArray(materials) ? materials : Object.values(materials);
  for (const mat of list) mat.dispose();
}

/** 遍历网格当前生效的材质（高亮克隆后 mesh.material 可能不是创建时的共享实例） */
export function forEachMaterial(
  mesh: THREE.Mesh,
  fn: (material: THREE.Material, index: number) => void,
): void {
  const raw = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  raw.forEach((mat, i) => fn(mat, i));
}
