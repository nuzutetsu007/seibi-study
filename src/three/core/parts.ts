/**
 * 共享几何 / 零件构建 helper（通用工具，不含任何章节模型）。
 *
 * 约定：
 * - 给需要拾取 / 标注的零件打 `userData.partId`（用 setPartId 会把整个子树打上同一个 id）。
 * - 场景内所有 geometry / material 在 instance.dispose() 里通过 disposeObject(root) 递归释放。
 */
import * as THREE from 'three';

export type Vec3Tuple = [number, number, number];

export interface MeshOpts {
  name?: string;
  /** 位置（局部坐标） */
  position?: Vec3Tuple;
  /** 欧拉角（弧度） */
  rotation?: Vec3Tuple;
  /** 缩放 */
  scale?: Vec3Tuple;
  /** 投射阴影（默认 false，引擎不开阴影贴图） */
  castShadow?: boolean;
}

function applyMeshOpts(mesh: THREE.Mesh, opts?: MeshOpts): THREE.Mesh {
  if (!opts) return mesh;
  if (opts.name) mesh.name = opts.name;
  if (opts.position) mesh.position.set(...opts.position);
  if (opts.rotation) mesh.rotation.set(...opts.rotation);
  if (opts.scale) mesh.scale.set(...opts.scale);
  if (opts.castShadow) mesh.castShadow = true;
  return mesh;
}

/** 长方体 */
export function createBoxMesh(
  size: Vec3Tuple,
  material: THREE.Material,
  opts?: MeshOpts,
): THREE.Mesh {
  const geometry = new THREE.BoxGeometry(size[0], size[1], size[2]);
  return applyMeshOpts(new THREE.Mesh(geometry, material), opts);
}

/** 圆柱 / 圆台（radiusTop / radiusBottom / height） */
export function createCylinderMesh(
  radiusTop: number,
  radiusBottom: number,
  height: number,
  material: THREE.Material,
  opts?: MeshOpts & { radialSegments?: number; openEnded?: boolean },
): THREE.Mesh {
  const geometry = new THREE.CylinderGeometry(
    radiusTop,
    radiusBottom,
    height,
    opts?.radialSegments ?? 24,
    1,
    opts?.openEnded ?? false,
  );
  return applyMeshOpts(new THREE.Mesh(geometry, material), opts);
}

/** 球体 */
export function createSphereMesh(
  radius: number,
  material: THREE.Material,
  opts?: MeshOpts & { segments?: number; hemisphere?: boolean },
): THREE.Mesh {
  const geometry = opts?.hemisphere
    ? new THREE.SphereGeometry(radius, opts.segments ?? 20, 12, 0, Math.PI * 2, 0, Math.PI / 2)
    : new THREE.SphereGeometry(radius, opts?.segments ?? 20, opts?.segments ?? 16);
  return applyMeshOpts(new THREE.Mesh(geometry, material), opts);
}

/** 圆环 / 垫圈 */
export function createTorusMesh(
  radius: number,
  tube: number,
  material: THREE.Material,
  opts?: MeshOpts & { radialSegments?: number; tubularSegments?: number; arc?: number },
): THREE.Mesh {
  const geometry = new THREE.TorusGeometry(
    radius,
    tube,
    opts?.radialSegments ?? 12,
    opts?.tubularSegments ?? 28,
    opts?.arc ?? Math.PI * 2,
  );
  return applyMeshOpts(new THREE.Mesh(geometry, material), opts);
}

/** 由点列创建 Catmull-Rom 曲线（油路 / 水流 / 进气路径等） */
export function createCurve(
  points: (Vec3Tuple | THREE.Vector3)[],
  closed = false,
  tension = 0.5,
): THREE.CatmullRomCurve3 {
  const vecs = points.map((p) =>
    p instanceof THREE.Vector3 ? p.clone() : new THREE.Vector3(p[0], p[1], p[2]),
  );
  return new THREE.CatmullRomCurve3(vecs, closed, 'catmullrom', tension);
}

/** 沿点列生成管状几何（路径可视化、软管、油道） */
export function createTubeMesh(
  points: (Vec3Tuple | THREE.Vector3)[] | THREE.CatmullRomCurve3,
  radius: number,
  material: THREE.Material,
  opts?: MeshOpts & {
    tubularSegments?: number;
    radialSegments?: number;
    closed?: boolean;
    tension?: number;
  },
): THREE.Mesh {
  const curve =
    points instanceof THREE.CatmullRomCurve3
      ? points
      : createCurve(points, opts?.closed ?? false, opts?.tension ?? 0.5);
  const geometry = new THREE.TubeGeometry(
    curve,
    opts?.tubularSegments ?? 64,
    radius,
    opts?.radialSegments ?? 8,
    opts?.closed ?? false,
  );
  return applyMeshOpts(new THREE.Mesh(geometry, material), opts);
}

/** 螺旋弹簧（气门弹簧等） */
export function createSpringMesh(
  radius: number,
  length: number,
  turns: number,
  wireRadius: number,
  material: THREE.Material,
  opts?: MeshOpts & { segmentsPerTurn?: number },
): THREE.Mesh {
  const segs = opts?.segmentsPerTurn ?? 16;
  const total = Math.max(8, Math.round(turns * segs));
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= total; i++) {
    const t = i / total;
    const angle = t * turns * Math.PI * 2;
    pts.push(new THREE.Vector3(Math.cos(angle) * radius, (t - 0.5) * length, Math.sin(angle) * radius));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const geometry = new THREE.TubeGeometry(curve, total, wireRadius, 6, false);
  return applyMeshOpts(new THREE.Mesh(geometry, material), opts);
}

/** 齿轮 / 齿盘几何（挤出轮廓，无贴图） */
export function createGearGeometry(
  teeth: number,
  outerRadius: number,
  toothDepth: number,
  thickness: number,
  holeRadius = 0,
): THREE.ExtrudeGeometry {
  const rootRadius = Math.max(0.01, outerRadius - toothDepth);
  const shape = new THREE.Shape();
  const step = (Math.PI * 2) / teeth;
  for (let i = 0; i < teeth; i++) {
    const a0 = i * step;
    const a1 = a0 + step * 0.25;
    const a2 = a0 + step * 0.5;
    const a3 = a0 + step * 0.75;
    const pts: [number, number][] = [
      [Math.cos(a0) * rootRadius, Math.sin(a0) * rootRadius],
      [Math.cos(a1) * outerRadius, Math.sin(a1) * outerRadius],
      [Math.cos(a2) * outerRadius, Math.sin(a2) * outerRadius],
      [Math.cos(a3) * rootRadius, Math.sin(a3) * rootRadius],
    ];
    pts.forEach(([x, y], idx) => {
      if (i === 0 && idx === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    });
  }
  shape.closePath();
  if (holeRadius > 0) {
    const hole = new THREE.Path();
    hole.absarc(0, 0, holeRadius, 0, Math.PI * 2, true);
    shape.holes.push(hole);
  }
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: false,
    curveSegments: 12,
  });
  geometry.translate(0, 0, -thickness / 2);
  return geometry;
}

/** 齿轮网格（默认挤出方向为 Z 轴；需要轴向 Y 时自行旋转） */
export function createGearMesh(
  teeth: number,
  outerRadius: number,
  toothDepth: number,
  thickness: number,
  material: THREE.Material,
  opts?: MeshOpts & { holeRadius?: number },
): THREE.Mesh {
  const geometry = createGearGeometry(teeth, outerRadius, toothDepth, thickness, opts?.holeRadius ?? 0);
  return applyMeshOpts(new THREE.Mesh(geometry, material), opts);
}

/**
 * 沿曲线 / 路径流动的粒子（Points）。返回 Points 对象，`userData.curve` 为对应曲线。
 * 粒子位置由场景在 update() 里按 progress 写入，例如：
 *   const pos = particles.geometry.getAttribute('position') as THREE.BufferAttribute;
 */
export function createParticlePoints(
  count: number,
  color: number,
  size = 0.06,
  opts?: { opacity?: number; transparent?: boolean },
): THREE.Points {
  const positions = new Float32Array(count * 3);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const material = new THREE.PointsMaterial({
    color,
    size,
    sizeAttenuation: true,
    transparent: opts?.opacity !== undefined || opts?.transparent === true,
    opacity: opts?.opacity ?? 1,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  return points;
}

/** 把 partId 打到对象及其整个子树上（后续拾取 / 标注 / followPart 用） */
export function setPartId<T extends THREE.Object3D>(obj: T, partId: string): T {
  obj.traverse((child) => {
    child.userData.partId = partId;
  });
  return obj;
}

/** 沿祖先链找 partId（与引擎拾取逻辑一致） */
export function resolvePartId(obj: THREE.Object3D | null, stopAt?: THREE.Object3D): string | null {
  let current: THREE.Object3D | null = obj;
  while (current) {
    const id = current.userData.partId;
    if (typeof id === 'string' && id.length > 0) return id;
    if (current === stopAt) break;
    current = current.parent;
  }
  return null;
}

/** 找第一个 partId 完全匹配的对象（任意类型） */
export function findPart(root: THREE.Object3D, partId: string): THREE.Object3D | undefined {
  let found: THREE.Object3D | undefined;
  root.traverse((child) => {
    if (!found && child.userData.partId === partId) found = child;
  });
  return found;
}

/** 找所有 partId 完全匹配的对象 */
export function findParts(root: THREE.Object3D, partId: string): THREE.Object3D[] {
  const out: THREE.Object3D[] = [];
  root.traverse((child) => {
    if (child.userData.partId === partId) out.push(child);
  });
  return out;
}

/** 递归释放 geometry / material（去重；材质数组也支持） */
export function disposeObject(root: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  root.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.geometry) geometries.add(mesh.geometry);
    const mat = mesh.material as THREE.Material | THREE.Material[] | undefined;
    if (Array.isArray(mat)) mat.forEach((m) => materials.add(m));
    else if (mat) materials.add(mat);
  });
  geometries.forEach((g) => g.dispose());
  materials.forEach((m) => m.dispose());
  root.clear();
}
