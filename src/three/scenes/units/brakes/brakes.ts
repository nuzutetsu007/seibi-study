/**
 * 制动器基础总成（盘式 / 鼓式）。
 * 拆分「旋转件」与「固定件」：spin 组自转，卡钳 / 制动蹄保持静止，
 * `setBrake(t)` 让制动片（或制动蹄）贴合摩擦面，`setGlow(v)` 驱动摩擦发热示意。
 */
import * as THREE from 'three';
import {
  createBoxMesh,
  createCylinderMesh,
  createGlowMaterial,
  PALETTE,
  type MaterialSet,
} from '../../../kit';

/* ------------------------------------------------------------------ */
/* 盘式制动                                                            */
/* ------------------------------------------------------------------ */

export interface BrakeDiscAssemblyOptions {
  radius?: number;
  thickness?: number;
  /** 卡钳所在角度（rad） */
  caliperAngle?: number;
}

export interface BrakeDiscAssemblyHandle {
  group: THREE.Group;
  /** 随车轮旋转的制动盘 */
  spin: THREE.Group;
  /** 固定卡钳 */
  caliper: THREE.Group;
  /** 两侧制动片 */
  pads: THREE.Mesh[];
  /** 摩擦发热示意面 */
  heat: THREE.Mesh[];
  /** t = 0..1（夹紧量） */
  setBrake(t: number): void;
}

export function createBrakeDiscAssembly(
  mats: MaterialSet,
  opts: BrakeDiscAssemblyOptions = {},
): BrakeDiscAssemblyHandle {
  const radius = opts.radius ?? 0.42;
  const thickness = opts.thickness ?? 0.06;
  const angle = opts.caliperAngle ?? Math.PI / 4;

  const group = new THREE.Group();
  group.name = 'disc-assembly';

  // 旋转部分：制动盘 + 轮毂 + 记号（便于看出自转）
  const spin = new THREE.Group();
  spin.name = 'disc-spin';
  spin.add(
    createCylinderMesh(radius, radius, thickness, mats.aluminum, {
      rotation: [Math.PI / 2, 0, 0],
      radialSegments: 24,
      name: 'rotor',
    }),
  );
  spin.add(
    createCylinderMesh(radius * 0.42, radius * 0.42, thickness * 2.2, mats.steelDark, {
      rotation: [Math.PI / 2, 0, 0],
      radialSegments: 16,
      name: 'hat',
    }),
  );
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.3;
    spin.add(
      createBoxMesh([0.055, 0.055, thickness + 0.01], mats.steelDark, {
        position: [Math.cos(a) * radius * 0.74, Math.sin(a) * radius * 0.74, 0],
        rotation: [0, 0, a],
        name: 'vent',
      }),
    );
  }
  group.add(spin);

  // 摩擦发热示意（位于制动盘两侧面，只在施加制动时发光）
  const heatMat = createGlowMaterial(PALETTE.hot, 0.05, { opacity: 0.5, transparent: true });
  const heatDiscs: THREE.Mesh[] = [];
  for (const side of [-1, 1]) {
    const heat = createCylinderMesh(radius * 0.96, radius * 0.96, 0.006, heatMat, {
      position: [0, 0, side * (thickness / 2 + 0.005)],
      rotation: [Math.PI / 2, 0, 0],
      radialSegments: 24,
      name: 'heat',
    });
    heatDiscs.push(heat);
    group.add(heat);
  }

  // 固定卡钳（沿径向布置，跨在制动盘两侧）
  const caliper = new THREE.Group();
  caliper.name = 'caliper';
  caliper.position.set(
    Math.cos(angle) * radius * 0.8,
    Math.sin(angle) * radius * 0.8,
    0,
  );
  caliper.rotation.z = angle + Math.PI / 2;
  caliper.add(
    createBoxMesh([radius * 0.42, radius * 0.34, thickness * 2.7], mats.copper, {
      name: 'caliper-body',
    }),
  );
  group.add(caliper);

  // 两侧制动片（在卡钳内，沿 ±Z 贴合 / 退开）
  const padGap = thickness / 2 + 0.014;
  const pads: THREE.Mesh[] = [];
  const padOffset = radius * 0.86;
  for (const side of [-1, 1]) {
    const pad = createBoxMesh([radius * 0.34, radius * 0.24, 0.024], mats.castIron, {
      name: 'brake-pad',
    });
    pad.position.set(
      Math.cos(angle) * padOffset - Math.sin(angle) * 0,
      Math.sin(angle) * padOffset,
      side * padGap,
    );
    pad.rotation.z = angle + Math.PI / 2;
    pads.push(pad);
    group.add(pad);
  }

  const setBrake = (t: number): void => {
    const v = Math.min(1, Math.max(0, Number.isFinite(t) ? t : 0));
    const gap = (1 - v) * 0.028;
    pads[0].position.z = -(padGap + gap);
    pads[1].position.z = padGap + gap;
  };
  setBrake(0);

  return { group, spin, caliper, pads, heat: heatDiscs, setBrake };
}

/* ------------------------------------------------------------------ */
/* 鼓式制动                                                            */
/* ------------------------------------------------------------------ */

export interface BrakeDrumAssemblyOptions {
  radius?: number;
  depth?: number;
}

export interface BrakeDrumAssemblyHandle {
  group: THREE.Group;
  /** 随车轮旋转的制动鼓（半透明，可看到内部制动蹄） */
  spin: THREE.Group;
  /** 制动蹄（左 / 右） */
  shoes: THREE.Mesh[];
  /** 轮缸 */
  cylinder: THREE.Group;
  /** 摩擦发热示意面 */
  heat: THREE.Mesh[];
  /** t = 0..1（制动蹄张开量） */
  setBrake(t: number): void;
}

export function createBrakeDrumAssembly(
  mats: MaterialSet,
  opts: BrakeDrumAssemblyOptions = {},
): BrakeDrumAssemblyHandle {
  const radius = opts.radius ?? 0.42;
  const depth = opts.depth ?? 0.24;

  const group = new THREE.Group();
  group.name = 'drum-assembly';

  // 旋转部分：制动鼓（半透明剖面）+ 转动记号
  const spin = new THREE.Group();
  spin.name = 'drum-spin';
  spin.add(
    createCylinderMesh(radius, radius * 1.02, depth, mats.cutaway, {
      rotation: [Math.PI / 2, 0, 0],
      radialSegments: 24,
      openEnded: true,
      name: 'drum',
    }),
  );
  spin.add(
    createBoxMesh([0.06, 0.06, depth * 0.9], mats.steelDark, {
      position: [radius * 0.92, 0, 0],
      name: 'drum-mark',
    }),
  );
  group.add(spin);

  // 背板
  group.add(
    createCylinderMesh(radius, radius, 0.03, mats.castIron, {
      position: [0, 0, -depth / 2],
      rotation: [Math.PI / 2, 0, 0],
      radialSegments: 24,
      name: 'backplate',
    }),
  );

  // 摩擦发热示意（贴在制动鼓内表面）
  const heatMat = createGlowMaterial(PALETTE.hot, 0.05, { opacity: 0.4, transparent: true });
  const heat = createCylinderMesh(radius * 0.97, radius * 0.97, depth * 0.72, heatMat, {
    rotation: [Math.PI / 2, 0, 0],
    radialSegments: 24,
    openEnded: true,
    name: 'heat',
  });
  group.add(heat);

  // 制动蹄（含摩擦衬片 lining），沿 ±X 张开
  const shoes: THREE.Mesh[] = [];
  for (const side of [-1, 1]) {
    const shoe = createBoxMesh([radius * 0.3, radius * 1.12, depth * 0.56], mats.steelDark, {
      position: [side * radius * 0.6, 0, 0.015],
      name: 'brake-shoe',
    });
    // 摩擦衬片贴在制动蹄外侧
    const lining = createBoxMesh([radius * 0.075, radius * 1.02, depth * 0.5], mats.copper, {
      position: [side * radius * 0.16, 0, 0],
      name: 'lining',
    });
    shoe.add(lining);
    shoes.push(shoe);
    group.add(shoe);
  }

  // 轮缸（位于上方，两活塞向左右推出制动蹄）
  const cylinder = new THREE.Group();
  cylinder.name = 'wheel-cylinder';
  cylinder.position.set(0, radius * 0.74, 0.01);
  cylinder.add(
    createCylinderMesh(radius * 0.14, radius * 0.14, radius * 0.5, mats.steelDark, {
      rotation: [0, 0, Math.PI / 2],
      radialSegments: 16,
      name: 'body',
    }),
  );
  const pistA = createCylinderMesh(radius * 0.09, radius * 0.09, radius * 0.16, mats.chrome, {
    position: [-radius * 0.32, 0, 0],
    rotation: [0, 0, Math.PI / 2],
    radialSegments: 12,
    name: 'piston-a',
  });
  const pistB = createCylinderMesh(radius * 0.09, radius * 0.09, radius * 0.16, mats.chrome, {
    position: [radius * 0.32, 0, 0],
    rotation: [0, 0, Math.PI / 2],
    radialSegments: 12,
    name: 'piston-b',
  });
  cylinder.add(pistA, pistB);
  group.add(cylinder);

  const setBrake = (t: number): void => {
    const v = Math.min(1, Math.max(0, Number.isFinite(t) ? t : 0));
    const out = v * radius * 0.075;
    shoes[0].position.x = -radius * 0.6 - out;
    shoes[1].position.x = radius * 0.6 + out;
    pistA.position.x = -radius * 0.32 - out * 0.5;
    pistB.position.x = radius * 0.32 + out * 0.5;
  };
  setBrake(0);

  return { group, spin, shoes, cylinder, heat: [heat], setBrake };
}
