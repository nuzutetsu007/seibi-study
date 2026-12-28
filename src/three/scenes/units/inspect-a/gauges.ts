/**
 * 測定具（inspect-a / inspect-03）共享件：游标卡尺、厚薄规、百分表、内径量表
 * 以及被测量对象（轴 + V 形块、活塞、气缸体）。千分尺直接用 kit 的 createMicrometer。
 * 所有件都返回 group + setter，便于用场景参数驱动读数/开合/摆动。
 */
import * as THREE from 'three';
import { clamp, createBoxMesh, createCylinderMesh, createTorusMesh, type MaterialSet } from '../../../kit';

function faceMaterial(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color: 0xe8eef5, metalness: 0.1, roughness: 0.65 });
}

/* ------------------------------------------------------------------ */
/* ノギス（游标卡尺）：本尺 + 可动副尺（バーニヤ）+ 外径/内径爪 + 深度尺         */
/* ------------------------------------------------------------------ */
export interface CaliperHandle {
  group: THREE.Group;
  /** 0..1 开口量（0 = 闭合） */
  setOpen(t: number): void;
}

export function createCaliper(mats: MaterialSet, opts: { length?: number } = {}): CaliperHandle {
  const len = opts.length ?? 0.66;
  const group = new THREE.Group();
  group.name = 'vernier-caliper';

  // 本尺（主尺）
  group.add(createBoxMesh([len, 0.03, 0.065], mats.chrome, { name: 'main-scale' }));
  // 固定爪（外径：向下 / 内径：向上）
  group.add(
    createBoxMesh([0.05, 0.2, 0.06], mats.chrome, {
      position: [-len / 2 + 0.025, -0.11, 0],
      name: 'fixed-jaw-od',
    }),
  );
  group.add(
    createBoxMesh([0.06, 0.05, 0.06], mats.chrome, {
      position: [-len / 2 + 0.06, -0.19, 0],
      name: 'fixed-jaw-od-tip',
    }),
  );
  group.add(
    createBoxMesh([0.045, 0.1, 0.055], mats.chrome, {
      position: [-len / 2 + 0.025, 0.06, 0],
      name: 'fixed-jaw-id',
    }),
  );
  // 深度尺（本尺右端）
  group.add(
    createBoxMesh([0.34, 0.018, 0.022], mats.chrome, {
      position: [len / 2 + 0.04, 0, 0],
      name: 'depth-rod',
    }),
  );

  // 滑块：副尺 + 可动爪
  const slider = new THREE.Group();
  slider.name = 'slider';
  slider.add(createBoxMesh([0.2, 0.042, 0.08], mats.steelDark, { position: [0.07, 0, 0], name: 'vernier' }));
  slider.add(
    createBoxMesh([0.05, 0.2, 0.06], mats.chrome, {
      position: [0.005, -0.11, 0],
      name: 'moving-jaw-od',
    }),
  );
  slider.add(
    createBoxMesh([0.06, 0.05, 0.06], mats.chrome, {
      position: [-0.03, -0.19, 0],
      name: 'moving-jaw-od-tip',
    }),
  );
  slider.add(
    createBoxMesh([0.045, 0.1, 0.055], mats.chrome, {
      position: [0.005, 0.06, 0],
      name: 'moving-jaw-id',
    }),
  );
  group.add(slider);

  const closedX = -len / 2 + 0.07;
  const travel = 0.3;
  const setOpen = (t: number): void => {
    slider.position.x = closedX + clamp(t, 0, 1) * travel;
  };
  setOpen(0);

  return { group, setOpen };
}

/* ------------------------------------------------------------------ */
/* シックネス・ゲージ（厚薄规）：多片薄板呈扇形，可选中某一片                    */
/* ------------------------------------------------------------------ */
export interface FeelerHandle {
  group: THREE.Group;
  /** 选中第 index 片（其余保持扇形收拢） */
  setBlade(index: number): void;
}

export function createFeelerGauge(mats: MaterialSet, bladeCount = 6): FeelerHandle {
  const group = new THREE.Group();
  group.name = 'thickness-gauge';
  // 外壳（手柄）
  group.add(createBoxMesh([0.18, 0.05, 0.12], mats.steelDark, { position: [-0.1, 0.025, 0], name: 'case' }));
  group.add(
    createCylinderMesh(0.022, 0.022, 0.09, mats.chrome, {
      position: [-0.06, 0.04, 0],
      radialSegments: 10,
      name: 'pivot',
    }),
  );
  const pivot = new THREE.Group();
  pivot.name = 'blade-fan';
  group.add(pivot);
  const blades: THREE.Group[] = [];
  for (let i = 0; i < bladeCount; i++) {
    const blade = new THREE.Group();
    blade.position.set(-0.06, 0.04, (i - (bladeCount - 1) / 2) * 0.014);
    blade.add(
      createBoxMesh([0.26, 0.012, 0.05], mats.chrome, { position: [0.15, 0, 0], name: 'blade' }),
    );
    pivot.add(blade);
    blades.push(blade);
  }
  const setBlade = (index: number): void => {
    for (let i = 0; i < blades.length; i++) {
      const blade = blades[i];
      if (!blade) continue;
      blade.rotation.y = i === index ? 0 : (i - (blades.length - 1) / 2) * 0.22;
    }
  };
  setBlade(0);
  return { group, setBlade };
}

/* ------------------------------------------------------------------ */
/* ダイヤル・ゲージ（百分表）+ 磁力表座                                      */
/* ------------------------------------------------------------------ */
export interface DialHandle {
  group: THREE.Group;
  /** 0..1 指针偏摆 */
  setValue(t: number): void;
}

export function createDialGauge(mats: MaterialSet, opts: { radius?: number } = {}): DialHandle {
  const R = opts.radius ?? 0.13;
  const group = new THREE.Group();
  group.name = 'dial-gauge';

  // 磁力表座 + 立柱 + 横臂
  group.add(
    createCylinderMesh(0.11, 0.12, 0.07, mats.darkMetal, {
      position: [0, -0.545, 0],
      radialSegments: 16,
      name: 'mag-base',
    }),
  );
  group.add(createBoxMesh([0.07, 0.07, 0.07], mats.steel, { position: [0, -0.48, 0], name: 'mag-switch' }));
  group.add(
    createCylinderMesh(0.016, 0.016, 0.5, mats.chrome, {
      position: [0, -0.26, 0],
      radialSegments: 10,
      name: 'stand-post',
    }),
  );
  group.add(createBoxMesh([0.3, 0.03, 0.03], mats.steelDark, { position: [0.15, 0, 0], name: 'arm' }));

  // 表头（组原点就在表头高度；测头底部约在本组 y ≈ -0.40）
  const head = new THREE.Group();
  head.name = 'dial-head';
  head.position.set(0.32, 0, 0);
  head.add(
    createCylinderMesh(R, R, 0.05, mats.aluminum, {
      rotation: [Math.PI / 2, 0, 0],
      radialSegments: 20,
      name: 'dial-case',
    }),
  );
  head.add(
    createCylinderMesh(R * 0.88, R * 0.88, 0.012, faceMaterial(), {
      position: [0, 0, 0.03],
      rotation: [Math.PI / 2, 0, 0],
      radialSegments: 20,
      name: 'dial-face',
    }),
  );
  const needle = new THREE.Group();
  needle.name = 'needle';
  needle.position.set(0, 0, 0.04);
  needle.add(createBoxMesh([0.012, R * 0.8, 0.008], mats.warning, { position: [0, R * 0.36, 0], name: 'needle-blade' }));
  head.add(needle);
  // 测杆 + 测头
  head.add(
    createCylinderMesh(0.016, 0.016, 0.24, mats.chrome, {
      position: [0, -R - 0.1, 0],
      radialSegments: 10,
      name: 'stem',
    }),
  );
  head.add(
    createCylinderMesh(0.026, 0.026, 0.06, mats.steel, {
      position: [0, -R - 0.24, 0],
      radialSegments: 10,
      name: 'plunger',
    }),
  );
  group.add(head);

  const setValue = (t: number): void => {
    needle.rotation.z = -0.85 + clamp(t, 0, 1) * 1.7;
  };
  setValue(0);
  return { group, setValue };
}

/* ------------------------------------------------------------------ */
/* シリンダ・ゲージ（内径量表）：表头 + 杆 + 十字测头                           */
/* ------------------------------------------------------------------ */
export interface CylinderGaugeHandle {
  group: THREE.Group;
  /** 0..1 内径读数（指针偏摆 + 测头张开） */
  setValue(t: number): void;
}

export function createCylinderGauge(mats: MaterialSet): CylinderGaugeHandle {
  const group = new THREE.Group();
  group.name = 'cylinder-gauge';
  const R = 0.1;
  // 表头（朝 +Z）
  group.add(
    createCylinderMesh(R, R, 0.05, mats.aluminum, {
      position: [0, 0, 0],
      rotation: [Math.PI / 2, 0, 0],
      radialSegments: 18,
      name: 'dial-case',
    }),
  );
  group.add(
    createCylinderMesh(R * 0.88, R * 0.88, 0.012, faceMaterial(), {
      position: [0, 0, 0.03],
      rotation: [Math.PI / 2, 0, 0],
      radialSegments: 18,
      name: 'dial-face',
    }),
  );
  const needle = new THREE.Group();
  needle.position.set(0, 0, 0.04);
  needle.add(createBoxMesh([0.01, R * 0.8, 0.008], mats.warning, { position: [0, R * 0.36, 0], name: 'needle-blade' }));
  group.add(needle);

  // 杆 + 十字测头
  group.add(
    createCylinderMesh(0.016, 0.016, 0.5, mats.chrome, { position: [0, -0.3, 0], radialSegments: 10, name: 'rod' }),
  );
  group.add(createBoxMesh([0.16, 0.06, 0.06], mats.steelDark, { position: [0, -0.56, 0], name: 'crosshead' }));
  const plungerL = createCylinderMesh(0.016, 0.016, 0.07, mats.steel, {
    position: [-0.11, -0.56, 0],
    rotation: [0, 0, Math.PI / 2],
    radialSegments: 10,
    name: 'plunger',
  });
  const plungerR = createCylinderMesh(0.016, 0.016, 0.07, mats.steel, {
    position: [0.11, -0.56, 0],
    rotation: [0, 0, Math.PI / 2],
    radialSegments: 10,
    name: 'plunger',
  });
  group.add(plungerL, plungerR);

  const setValue = (t: number): void => {
    const v = clamp(t, 0, 1);
    needle.rotation.z = -0.85 + v * 1.7;
    const spread = 0.1 + v * 0.03;
    plungerL.position.x = -spread;
    plungerR.position.x = spread;
  };
  setValue(0);
  return { group, setValue };
}

/* ------------------------------------------------------------------ */
/* 被测量对象：轴 + V 形块（百分表测跳动）                                   */
/* ------------------------------------------------------------------ */
export interface ShaftOnBlocksHandle {
  group: THREE.Group;
  /** 轴转角（弧度）；轴心略有偏心，用来表现「振れ」 */
  setAngle(rad: number): void;
}

export function createShaftOnBlocks(mats: MaterialSet): ShaftOnBlocksHandle {
  const group = new THREE.Group();
  group.name = 'shaft-on-blocks';
  for (const sx of [-1, 1]) {
    group.add(
      createBoxMesh([0.16, 0.14, 0.24], mats.castIron, {
        position: [sx * 0.3, 0.07, 0],
        name: 'v-block',
      }),
    );
  }
  const shaftGroup = new THREE.Group();
  shaftGroup.name = 'shaft-spin';
  shaftGroup.position.set(0, 0.16, 0);
  shaftGroup.add(
    createCylinderMesh(0.045, 0.045, 0.66, mats.chrome, {
      position: [0, 0.012, 0],
      rotation: [0, 0, Math.PI / 2],
      radialSegments: 16,
      name: 'shaft',
    }),
  );
  shaftGroup.add(
    createCylinderMesh(0.062, 0.062, 0.05, mats.steelDark, {
      position: [0.33, 0.012, 0],
      rotation: [0, 0, Math.PI / 2],
      radialSegments: 16,
      name: 'shaft-collar',
    }),
  );
  group.add(shaftGroup);

  return {
    group,
    setAngle: (rad: number): void => {
      shaftGroup.rotation.x = rad;
    },
  };
}

/* ------------------------------------------------------------------ */
/* 被测量对象：活塞（千分尺测外径）                                          */
/* ------------------------------------------------------------------ */
export function createPiston(mats: MaterialSet): THREE.Group {
  const group = new THREE.Group();
  group.name = 'piston';
  group.add(
    createCylinderMesh(0.1, 0.1, 0.16, mats.aluminum, {
      position: [0, 0.08, 0],
      radialSegments: 20,
      name: 'piston-body',
    }),
  );
  for (const y of [0.12, 0.09]) {
    group.add(
      createTorusMesh(0.1, 0.008, mats.steelDark, {
        position: [0, y, 0],
        rotation: [Math.PI / 2, 0, 0],
        tubularSegments: 20,
        radialSegments: 6,
        name: 'ring-groove',
      }),
    );
  }
  group.add(
    createCylinderMesh(0.03, 0.03, 0.08, mats.steelDark, {
      position: [0, 0.04, 0],
      radialSegments: 12,
      name: 'pin-boss',
    }),
  );
  return group;
}

/* ------------------------------------------------------------------ */
/* 被测量对象：气缸体（内径量表测气缸内径）                                    */
/* ------------------------------------------------------------------ */
export function createCylinderBlock(mats: MaterialSet): THREE.Group {
  const group = new THREE.Group();
  group.name = 'cylinder-block';
  group.add(
    createBoxMesh([0.56, 0.36, 0.44], mats.castIron, { position: [0, 0.18, 0], name: 'block' }),
  );
  // 缸孔（半透明圆柱示意 + 顶面环口，便于看到插入缸孔的内径量表）
  group.add(
    createCylinderMesh(0.11, 0.11, 0.4, mats.cutaway, {
      position: [0, 0.2, 0],
      radialSegments: 20,
      name: 'bore',
    }),
  );
  group.add(
    createTorusMesh(0.115, 0.016, mats.steel, {
      position: [0, 0.365, 0],
      rotation: [Math.PI / 2, 0, 0],
      tubularSegments: 20,
      radialSegments: 6,
      name: 'bore-rim',
    }),
  );
  return group;
}
