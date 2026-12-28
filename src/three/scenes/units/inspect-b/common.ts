/**
 * inspect-b 共享 helper：検測線 / 整備工位地面、聚焦标记与通用安全道具。
 * 只做程序化低模几何；材质由调用方（各场景 build 内）传入。
 */
import * as THREE from 'three';
import {
  createBoxMesh,
  createCylinderMesh,
  createGlowMaterial,
  createPlatform,
  createSphereMesh,
  createTorusMesh,
  type MaterialSet,
} from '../../../kit';

/** 数值平滑趋近（用于仪表读数 / 手臂动作） */
export function approach(current: number, target: number, k: number): number {
  return current + (target - current) * k;
}

/** 検査線 / 整備工位地面：地台 + 车道线 + 各工位垫板 */
export function createInspectionFloor(
  mats: MaterialSet,
  opts: {
    width: number;
    depth: number;
    stations?: number[];
    laneZ?: number;
    padWidth?: number;
    padDepth?: number;
  },
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'inspection-floor';
  group.add(createPlatform({ width: opts.width, depth: opts.depth, material: mats.floor, name: 'floor' }));

  const laneZ = opts.laneZ ?? 1.25;
  const laneLen = opts.width * 0.94;
  for (const z of [-laneZ, laneZ]) {
    group.add(createBoxMesh([laneLen, 0.012, 0.08], mats.steelDark, { position: [0, 0.014, z], name: 'lane' }));
  }

  const padW = opts.padWidth ?? 1.35;
  const padD = opts.padDepth ?? 1.45;
  for (const x of opts.stations ?? []) {
    group.add(createBoxMesh([padW, 0.026, padD], mats.plastic, { position: [x, 0.018, 0], name: 'station-pad' }));
  }
  return group;
}

/** 工位聚焦环（发光圆环，贴近地面） */
export function createFocusRing(color = 0xf5a524): THREE.Mesh {
  const mat = createGlowMaterial(color, 1.5, { opacity: 0.9, transparent: true });
  const ring = createTorusMesh(0.66, 0.028, mat, {
    rotation: [Math.PI / 2, 0, 0],
    radialSegments: 8,
    tubularSegments: 36,
  });
  ring.name = 'focus-ring';
  ring.position.y = 0.035;
  return ring;
}

/** 輪止め（三角垫块） */
export function createWheelChock(mats: MaterialSet): THREE.Group {
  const g = new THREE.Group();
  g.name = 'wheel-chock';
  g.add(createBoxMesh([0.34, 0.05, 0.26], mats.rubber, { position: [0, 0.025, 0] }));
  g.add(createBoxMesh([0.3, 0.05, 0.24], mats.rubber, { position: [0.05, 0.09, 0], rotation: [0, 0, 0.75] }));
  g.add(createBoxMesh([0.1, 0.03, 0.2], mats.warning, { position: [0.12, 0.13, 0], rotation: [0, 0, 0.75] }));
  return g;
}

/** 千斤顶（floor jack 示意：底座 + 立柱 + 托盘 + 手柄） */
export function createFloorJack(mats: MaterialSet): THREE.Group {
  const g = new THREE.Group();
  g.name = 'floor-jack';
  g.add(createBoxMesh([0.62, 0.07, 0.36], mats.steelDark, { position: [0, 0.035, 0] }));
  for (const x of [-0.24, 0.24]) {
    for (const z of [-0.19, 0.19]) {
      g.add(
        createCylinderMesh(0.045, 0.045, 0.04, mats.rubber, {
          position: [x, 0.045, z],
          rotation: [Math.PI / 2, 0, 0],
          radialSegments: 10,
        }),
      );
    }
  }
  g.add(createCylinderMesh(0.07, 0.08, 0.34, mats.steel, { position: [-0.08, 0.28, 0], radialSegments: 14 }));
  g.add(createBoxMesh([0.26, 0.05, 0.2], mats.steel, { position: [-0.08, 0.47, 0], name: 'jack-saddle' }));
  g.add(
    createCylinderMesh(0.025, 0.025, 0.62, mats.chrome, {
      position: [0.34, 0.42, 0],
      rotation: [0, 0, 0.9],
      radialSegments: 10,
    }),
  );
  g.add(
    createCylinderMesh(0.035, 0.035, 0.12, mats.rubber, {
      position: [0.58, 0.68, 0],
      rotation: [0, 0, 0.9],
      radialSegments: 10,
    }),
  );
  return g;
}

/** ウマ（支架：A 字架 + 顶部托座） */
export function createStand(mats: MaterialSet): THREE.Group {
  const g = new THREE.Group();
  g.name = 'jack-stand';
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      g.add(
        createBoxMesh([0.05, 0.56, 0.05], mats.steelDark, {
          position: [sx * 0.11, 0.27, sz * 0.12],
          rotation: [sz * 0.2, 0, sx * -0.2],
        }),
      );
    }
  }
  g.add(createBoxMesh([0.34, 0.06, 0.2], mats.steel, { position: [0, 0.57, 0], name: 'stand-saddle' }));
  g.add(createBoxMesh([0.3, 0.05, 0.16], mats.steelDark, { position: [0, 0.22, 0] }));
  return g;
}

/** 灭火器 */
export function createExtinguisher(mats: MaterialSet): THREE.Group {
  const g = new THREE.Group();
  g.name = 'fire-extinguisher';
  const red = new THREE.MeshStandardMaterial({ color: 0xb3261e, metalness: 0.25, roughness: 0.5 });
  g.add(createCylinderMesh(0.1, 0.1, 0.42, red, { position: [0, 0.21, 0], radialSegments: 18 }));
  g.add(createCylinderMesh(0.07, 0.09, 0.08, red, { position: [0, 0.46, 0], radialSegments: 18 }));
  g.add(createCylinderMesh(0.03, 0.03, 0.08, mats.steelDark, { position: [0, 0.53, 0], radialSegments: 10 }));
  g.add(createSphereMesh(0.035, mats.steelDark, { position: [0.02, 0.56, 0], segments: 10 }));
  g.add(
    createCylinderMesh(0.02, 0.02, 0.2, mats.rubber, {
      position: [0.11, 0.42, 0],
      rotation: [0, 0, -0.5],
      radialSegments: 8,
    }),
  );
  g.add(createBoxMesh([0.16, 0.04, 0.05], mats.steelDark, { position: [0.12, 0.55, 0] }));
  return g;
}
