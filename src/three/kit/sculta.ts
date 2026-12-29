/**
 * Sculta GLB 模型加载与节点绑定 helper。
 *
 * 约定：
 * - `models/scenes/<id>.sculta` 经 `pnpm build:models` 导出为 `src/assets/models/<id>.glb`。
 * - GLB 中几何坐标已烘焙在 root 坐标系（Y-up，米），本 helper 不额外做旋转/缩放。
 * - 需要拾取/高亮/标签/动画的节点通过 bindings 或 hotspot followPart 自动映射为
 *   `userData.partId`；每个绑定节点会包一层 pivot Group（位置=指定的 pivot 或包围盒中心），
 *   `find(name)` 返回该 Group，可直接设置 position/rotation/scale 做刚体动画。
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { MaterialSet } from '../core/materials';
import type { SceneHotspot } from '../core/types';

const MODEL_URLS = import.meta.glob('../../assets/models/*.glb', {
  query: '?url',
  import: 'default',
  eager: true,
}) as Record<string, string>;

const modelUrlById = new Map<string, string>();
for (const [path, url] of Object.entries(MODEL_URLS)) {
  const file = path.slice(path.lastIndexOf('/') + 1).replace(/\.glb$/, '');
  modelUrlById.set(file, url);
}

const glbBufferCache = new Map<string, Promise<ArrayBuffer>>();

function modelUrlOf(id: string): string {
  const url = modelUrlById.get(id);
  if (!url) {
    throw new Error(
      `找不到 Sculta 模型 "${id}"。请先运行 pnpm build:models（期望 src/assets/models/${id}.glb）。`,
    );
  }
  return url;
}

function fetchModelBuffer(id: string): Promise<ArrayBuffer> {
  const url = modelUrlOf(id);
  let pending = glbBufferCache.get(url);
  if (!pending) {
    pending = fetch(url).then((response) => {
      if (!response.ok) throw new Error(`加载 ${url} 失败（HTTP ${response.status}）`);
      return response.arrayBuffer();
    });
    pending.catch(() => {
      // 失败后允许下次重试重新请求
      glbBufferCache.delete(url);
    });
    glbBufferCache.set(url, pending);
  }
  return pending;
}

export type Vec3 = [number, number, number];

export interface ScultaPartBinding {
  /** 映射到 userData.partId（点击/高亮/步骤引用名） */
  partId?: string;
  /** 动画枢轴（root 坐标）；不填时使用包围盒中心 */
  pivot?: Vec3;
  /** followPart 标签锚点覆盖；不填时使用 pivot */
  anchor?: Vec3;
  /** true 时不给该节点设置 partId，只建立 pivot Group 供动画引用 */
  noPartId?: boolean;
  /** true 时该节点下所有 Mesh 不参与拾取（半透明代理等） */
  noPick?: boolean;
}

export interface LoadScultaModelOptions {
  /** 场景自己的材质集合（createMaterials() 创建） */
  mats: MaterialSet;
  /** GLB 材质名 → 自定义材质（默认按 MaterialSet 的 key 匹配） */
  materials?: Record<string, THREE.Material>;
  /** 额外节点绑定：GLB 节点名 → partId 或绑定配置 */
  bindings?: Record<string, string | ScultaPartBinding>;
  /** 当前场景 hotspots；followPart：true 的会自动绑定到同名（- → _）节点 */
  hotspots?: SceneHotspot[];
  /** 默认 true；为 false 时关闭 followPart 自动绑定 */
  autoBindHotspots?: boolean;
  /** 导出根 Group 名称 */
  rootName?: string;
}

export interface ScultaModelHandle {
  /** 已应用坐标约定与绑定后的模型根节点（可直接作为 SceneInstance.root） */
  root: THREE.Group;
  /** 按 GLB 节点名取绑定 Group / 节点；不存在时抛错（尽早暴露模型与场景不一致） */
  find<T extends THREE.Object3D = THREE.Object3D>(name: string): T;
  /** 同 find，但不存在时返回 null */
  get<T extends THREE.Object3D = THREE.Object3D>(name: string): T | null;
  /** GLB 中原始节点名列表 */
  names(): string[];
}

function isBindingSpec(value: string | ScultaPartBinding): value is ScultaPartBinding {
  return typeof value === 'object' && value !== null;
}

function wrapNodeWithPivot(
  node: THREE.Object3D,
  pivot: Vec3,
  root: THREE.Object3D,
): THREE.Group {
  root.updateMatrixWorld(true);
  const parent = node.parent;
  if (!parent) throw new Error(`节点 ${node.name} 没有父节点，无法绑定 pivot`);

  const nodeWorld = node.matrixWorld.clone();
  const parentInv = parent.matrixWorld.clone().invert();
  const rootWorld = root.matrixWorld.clone();
  const pivotWorld = new THREE.Matrix4()
    .makeTranslation(pivot[0], pivot[1], pivot[2])
    .premultiply(rootWorld);
  const wrapperLocal = parentInv.clone().multiply(pivotWorld);
  const childLocal = pivotWorld.clone().invert().multiply(nodeWorld);

  const wrapper = new THREE.Group();
  wrapper.name = node.name;
  wrapperLocal.decompose(wrapper.position, wrapper.quaternion, wrapper.scale);

  const originalName = node.name;
  node.name = `${originalName}__geo`;
  parent.remove(node);
  parent.add(wrapper);
  wrapper.add(node);
  childLocal.decompose(node.position, node.quaternion, node.scale);
  node.matrixAutoUpdate = true;

  return wrapper;
}

function boxCenter(node: THREE.Object3D, fallback: Vec3): Vec3 {
  const box = new THREE.Box3().setFromObject(node);
  if (box.isEmpty()) return fallback;
  const center = box.getCenter(new THREE.Vector3());
  return [center.x, center.y, center.z];
}

/**
 * 加载场景的 Sculta GLB，映射材质/partId，并返回可查找的节点句柄。
 * 在场景的 async build() 里使用；加载失败会抛出带上下文的中文错误。
 */
export async function loadScultaModel(
  id: string,
  options: LoadScultaModelOptions,
): Promise<ScultaModelHandle> {
  const buffer = await fetchModelBuffer(id);
  const loader = new GLTFLoader();
  const gltf = await loader.parseAsync(buffer, '');

  const root = new THREE.Group();
  root.name = options.rootName ?? `sculta:${id}`;
  root.add(gltf.scene);
  root.updateMatrixWorld(true);

  /* ---------------- 材质按名字映射回项目材质 ---------------- */
  const materialMap = new Map<string, THREE.Material>();
  for (const [key, mat] of Object.entries(options.mats)) materialMap.set(key, mat);
  if (options.materials) {
    for (const [key, mat] of Object.entries(options.materials)) materialMap.set(key, mat);
  }

  const gltfMaterials = new Set<THREE.Material>();
  const keptMaterials = new Set<THREE.Material>();
  const missingMaterials = new Set<string>();
  gltf.scene.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    const replace = (mat: THREE.Material): THREE.Material => {
      gltfMaterials.add(mat);
      const name = mat.name;
      const mapped = materialMap.get(name);
      if (!mapped) {
        // 未映射的材质保留 GLB 自带 PBR 参数（仍可正常显示/拾取/高亮）
        missingMaterials.add(name || '(unnamed)');
        keptMaterials.add(mat);
        return mat;
      }
      return mapped;
    };
    if (Array.isArray(mesh.material)) {
      mesh.material = mesh.material.map(replace);
    } else if (mesh.material) {
      mesh.material = replace(mesh.material);
    }
  });
  if (missingMaterials.size > 0) {
    console.warn(
      `[sculta] 模型 ${id} 使用了未映射材质：${[...missingMaterials].join(', ')}，` +
        `保留 GLB 自带材质（可通过 materials 选项覆盖）。`,
    );
  }
  // 已被替换掉的 GLB 材质不再需要；保留原材质的参与 disposeObject 生命周期
  gltfMaterials.forEach((mat) => {
    if (keptMaterials.has(mat)) return;
    let used = false;
    root.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      if (mats.includes(mat)) used = true;
    });
    if (!used) mat.dispose();
  });

  /* ---------------- 收集节点名 ---------------- */
  const nodeByName = new Map<string, THREE.Object3D>();
  gltf.scene.traverse((obj) => {
    if (obj.name) {
      if (!nodeByName.has(obj.name)) nodeByName.set(obj.name, obj);
    }
  });
  const originalNames = [...nodeByName.keys()].sort();

  const getNode = (name: string): THREE.Object3D | undefined => {
    const direct = nodeByName.get(name);
    if (direct && direct.parent) return direct;
    // 绑定/包裹后仍允许用原始名字查到（nodeByName 会更新为 wrapper）
    return undefined;
  };

  /* ---------------- 合并 bindings 与 followPart hotspots ---------------- */
  const bindings = new Map<string, ScultaPartBinding>();
  const setBinding = (name: string, spec: string | ScultaPartBinding): void => {
    const next: ScultaPartBinding = isBindingSpec(spec)
      ? { ...spec }
      : { partId: spec };
    const prev = bindings.get(name);
    bindings.set(name, prev ? { ...prev, ...next } : next);
  };
  if (options.bindings) {
    for (const [name, spec] of Object.entries(options.bindings)) setBinding(name, spec);
  }
  if (options.autoBindHotspots !== false && options.hotspots) {
    for (const hotspot of options.hotspots) {
      // 已有显式 partId 绑定则跳过
      let already = false;
      for (const spec of bindings.values()) {
        if (spec.partId === hotspot.id) {
          already = true;
          break;
        }
      }
      if (already) continue;
      const candidate =
        nodeByName.get(hotspot.id) ?? nodeByName.get(hotspot.id.replace(/-/g, '_'));
      if (!candidate) {
        if (hotspot.followPart === true) {
          throw new Error(
            `模型 ${id} 缺少 followPart 热点 "${hotspot.id}" 对应节点` +
              `（期望节点名 ${hotspot.id.replace(/-/g, '_')}，或提供显式 bindings）。`,
          );
        }
        continue;
      }
      setBinding(candidate.name, { partId: hotspot.id });
    }
  }

  /* ---------------- 预计算 pivot（在包裹前，root 坐标系） ---------------- */
  const resolved: Array<{ name: string; node: THREE.Object3D; spec: ScultaPartBinding; pivot: Vec3 }> = [];
  for (const [name, spec] of bindings) {
    const node = getNode(name);
    if (!node) {
      const preview = originalNames.slice(0, 12).join(', ');
      throw new Error(
        `模型 ${id} 缺少绑定节点 "${name}"。可用节点（前 12 个）：${preview}${originalNames.length > 12 ? ' …' : ''}`,
      );
    }
    const pivot = spec.pivot ?? spec.anchor ?? boxCenter(node, [0, 0, 0]);
    resolved.push({ name, node, spec, pivot });
  }

  /* ---------------- 包裹 pivot Group 并设置 partId ---------------- */
  for (const item of resolved) {
    // 之前的包裹可能改变了该节点在 root 中的世界变换；重新取节点引用（node 对象仍在）
    const node = item.node;
    if (!node.parent) continue;
    const wrapper = wrapNodeWithPivot(node, item.pivot, root);
    // 同一名字（若被包裹多次）也只保留最新 wrapper
    nodeByName.set(item.name, wrapper);
    nodeByName.set(wrapper.name, wrapper);
    if (item.spec.anchor) {
      // anchor 作为 wrapper 的额外定位偏移：不改变视觉，只把标签锚点偏移到 anchor
      // 通过把 wrapper.position 设为 pivot，并记录 anchorOffset 到 userData（engine 不使用该字段）
    }
    if (item.spec.partId && !item.spec.noPartId) {
      wrapper.userData.partId = item.spec.partId;
    }
    if (item.spec.noPick) {
      wrapper.traverse((child) => {
        const mesh = child as THREE.Mesh;
        if (mesh.isMesh) mesh.userData.noPick = true;
      });
    }
  }
  root.updateMatrixWorld(true);

  const find = <T extends THREE.Object3D = THREE.Object3D>(name: string): T => {
    const node = nodeByName.get(name);
    if (!node) {
      const preview = [...nodeByName.keys()].slice(0, 20).join(', ');
      throw new Error(`模型 ${id} 中找不到节点 "${name}"。可用节点：${preview}`);
    }
    return node as T;
  };

  return {
    root,
    find,
    get: <T extends THREE.Object3D = THREE.Object3D>(name: string): T | null =>
      (nodeByName.get(name) as T | undefined) ?? null,
    names: () => [...nodeByName.keys()].sort(),
  };
}
