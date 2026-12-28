/**
 * 点検・整備（inspect-a）共享的手工具 / 千斤顶 / 轮挡 / 轮毂螺母示意件。
 * 工具都做成「独立 group + 可点击」，方便在工具墙上 3D 展示与热点标注。
 */
import * as THREE from 'three';
import { clamp, createBoxMesh, createCylinderMesh, createTorusMesh, type MaterialSet } from '../../../kit';

/* ------------------------------------------------------------------ */
/* めがねレンチ（梅花扳手）：两端环状                                          */
/* ------------------------------------------------------------------ */
export function createBoxWrench(mats: MaterialSet, length = 0.5): THREE.Group {
  const len = length;
  const group = new THREE.Group();
  group.name = 'box-wrench';
  group.add(createBoxMesh([len * 0.82, len * 0.1, len * 0.05], mats.chrome, { name: 'handle' }));
  for (const sx of [-1, 1]) {
    group.add(
      createTorusMesh(len * 0.11, len * 0.032, mats.chrome, {
        position: [sx * len * 0.46, 0, 0],
        tubularSegments: 16,
        radialSegments: 8,
        name: 'ring',
      }),
    );
  }
  return group;
}

/* ------------------------------------------------------------------ */
/* ソケット・レンチ（套筒扳手）：手柄 + 棘轮头 + 套筒                           */
/* ------------------------------------------------------------------ */
export function createSocketWrench(mats: MaterialSet, length = 0.42): THREE.Group {
  const len = length;
  const group = new THREE.Group();
  group.name = 'socket-wrench';
  group.add(createBoxMesh([len * 0.86, len * 0.12, len * 0.08], mats.steelDark, { name: 'handle' }));
  group.add(
    createCylinderMesh(len * 0.16, len * 0.16, len * 0.13, mats.chrome, {
      position: [len * 0.44, 0, 0],
      radialSegments: 16,
      name: 'ratchet-head',
    }),
  );
  group.add(
    createCylinderMesh(len * 0.13, len * 0.13, len * 0.3, mats.steel, {
      position: [len * 0.44, -len * 0.22, 0],
      radialSegments: 6,
      name: 'socket',
    }),
  );
  return group;
}

/* ------------------------------------------------------------------ */
/* トルク・レンチ：手柄 + 刻尺 + 头部 + 套筒                                  */
/* ------------------------------------------------------------------ */
export function createTorqueWrench(mats: MaterialSet, length = 0.66): THREE.Group {
  const len = length;
  const group = new THREE.Group();
  group.name = 'torque-wrench';
  // 手柄（沿 X：握把在 -X，头部在 +X）
  group.add(
    createCylinderMesh(len * 0.045, len * 0.05, len * 0.56, mats.rubber, {
      position: [-len * 0.22, 0, 0],
      rotation: [0, 0, Math.PI / 2],
      radialSegments: 14,
      name: 'grip',
    }),
  );
  group.add(createBoxMesh([len * 0.34, len * 0.075, len * 0.06], mats.chrome, { name: 'scale-beam' }));
  group.add(
    createBoxMesh([len * 0.075, len * 0.17, len * 0.1], mats.steelDark, {
      position: [len * 0.4, 0, 0],
      name: 'head',
    }),
  );
  group.add(
    createCylinderMesh(len * 0.085, len * 0.085, len * 0.16, mats.steel, {
      position: [len * 0.4, -len * 0.13, 0],
      radialSegments: 6,
      name: 'socket',
    }),
  );
  return group;
}

/* ------------------------------------------------------------------ */
/* プライヤ（钳子）                                                        */
/* ------------------------------------------------------------------ */
export function createPliers(mats: MaterialSet, length = 0.3): THREE.Group {
  const len = length;
  const group = new THREE.Group();
  group.name = 'pliers';
  for (const sz of [-1, 1]) {
    const arm = new THREE.Group();
    arm.rotation.z = sz * 0.12;
    arm.add(
      createBoxMesh([len * 0.5, len * 0.12, len * 0.06], mats.steel, {
        position: [-len * 0.22, 0, sz * len * 0.09],
        name: 'grip',
      }),
    );
    arm.add(
      createBoxMesh([len * 0.42, len * 0.1, len * 0.05], mats.chrome, {
        position: [len * 0.22, 0, sz * len * 0.05],
        name: 'jaw',
      }),
    );
    group.add(arm);
  }
  group.add(
    createCylinderMesh(len * 0.08, len * 0.08, len * 0.09, mats.steelDark, {
      radialSegments: 12,
      name: 'pivot',
    }),
  );
  return group;
}

/* ------------------------------------------------------------------ */
/* ジャッキ（千斤顶）                                                      */
/* ------------------------------------------------------------------ */
export interface JackHandle {
  group: THREE.Group;
  /** 0..1 顶起高度 */
  setRaise(t: number): void;
  /** 顶起行程（米） */
  travel: number;
}

export function createJack(mats: MaterialSet): JackHandle {
  const group = new THREE.Group();
  group.name = 'jack';
  group.add(createBoxMesh([0.62, 0.1, 0.44], mats.darkMetal, { position: [0, 0.05, 0], name: 'jack-base' }));
  group.add(
    createCylinderMesh(0.1, 0.11, 0.26, mats.steel, {
      position: [0, 0.23, 0],
      radialSegments: 14,
      name: 'jack-body',
    }),
  );
  group.add(
    createBoxMesh([0.9, 0.065, 0.065], mats.steelDark, {
      position: [0.46, 0.34, 0.17],
      rotation: [0, 0, 0.32],
      name: 'jack-handle',
    }),
  );
  const ram = new THREE.Group();
  ram.name = 'jack-ram';
  ram.add(
    createCylinderMesh(0.055, 0.055, 0.3, mats.chrome, { radialSegments: 12, name: 'ram-rod' }),
  );
  ram.add(
    createCylinderMesh(0.12, 0.1, 0.06, mats.steelDark, {
      position: [0, 0.17, 0],
      radialSegments: 14,
      name: 'jack-saddle',
    }),
  );
  ram.position.set(0, 0.52, 0);
  group.add(ram);

  const travel = 0.42;
  const setRaise = (t: number): void => {
    ram.position.y = 0.52 + clamp(t, 0, 1) * travel;
  };
  return { group, setRaise, travel };
}

/* ------------------------------------------------------------------ */
/* ジャッキ・スタンド（安全支架）                                            */
/* ------------------------------------------------------------------ */
export function createJackStand(mats: MaterialSet, height = 0.75): THREE.Group {
  const group = new THREE.Group();
  group.name = 'jack-stand';
  for (const s of [-1, 1]) {
    group.add(
      createBoxMesh([0.4, 0.07, 0.09], mats.darkMetal, {
        position: [0, 0.035, s * 0.14],
        rotation: [s * 0.5, 0, 0],
        name: 'stand-leg',
      }),
    );
  }
  group.add(
    createCylinderMesh(0.055, 0.07, height, mats.steelDark, {
      position: [0, height / 2, 0],
      radialSegments: 10,
      name: 'stand-column',
    }),
  );
  group.add(
    createCylinderMesh(0.11, 0.09, 0.07, mats.steel, {
      position: [0, height + 0.03, 0],
      radialSegments: 14,
      name: 'stand-saddle',
    }),
  );
  return group;
}

/* ------------------------------------------------------------------ */
/* 輪止め（轮挡）                                                          */
/* ------------------------------------------------------------------ */
export function createWheelChock(mats: MaterialSet): THREE.Group {
  const group = new THREE.Group();
  group.name = 'wheel-chock';
  group.add(createBoxMesh([0.42, 0.07, 0.32], mats.rubber, { position: [0, 0.035, 0], name: 'chock-base' }));
  group.add(
    createBoxMesh([0.2, 0.26, 0.3], mats.warning, {
      position: [-0.06, 0.16, 0],
      rotation: [0, 0, -0.42],
      name: 'chock-wedge',
    }),
  );
  return group;
}

/* ------------------------------------------------------------------ */
/* 轮毂 + 4 个螺母（对角顺序拧紧 / 扭矩扳手演示）                             */
/* ------------------------------------------------------------------ */
export interface HubHandle {
  group: THREE.Group;
  /** 螺母（顺序：1 左上 → 2 右上 → 3 左下 → 4 右下，对角的 1-4 / 2-3 相邻于演示） */
  nuts: THREE.Group[];
  /** 设置某个螺母的转角（绕 Y） */
  setNutAngle(index: number, angle: number): void;
  /** 螺母在本地坐标中的位置 */
  nutPosition(index: number): [number, number, number];
}

export function createLugHub(mats: MaterialSet, radius = 0.16): HubHandle {
  const group = new THREE.Group();
  group.name = 'lug-hub';
  group.add(
    createCylinderMesh(radius, radius, 0.05, mats.steelDark, {
      position: [0, 0.025, 0],
      radialSegments: 20,
      name: 'hub-plate',
    }),
  );
  group.add(
    createCylinderMesh(radius * 0.4, radius * 0.4, 0.09, mats.steel, {
      position: [0, 0.05, 0],
      radialSegments: 16,
      name: 'hub-centre',
    }),
  );
  const r = radius * 0.62;
  const angles = [Math.PI * 0.75, Math.PI * 0.25, Math.PI * 1.25, Math.PI * 1.75];
  const nuts: THREE.Group[] = [];
  const pos: [number, number, number][] = [];
  for (const a of angles) {
    const p: [number, number, number] = [Math.cos(a) * r, 0.06, Math.sin(a) * r];
    pos.push(p);
    const nut = new THREE.Group();
    nut.name = 'lug-nut';
    nut.position.set(p[0], p[1], p[2]);
    nut.add(
      createCylinderMesh(radius * 0.24, radius * 0.24, 0.05, mats.chrome, {
        position: [0, 0.02, 0],
        radialSegments: 6,
        name: 'nut',
      }),
    );
    group.add(nut);
    nuts.push(nut);
  }
  return {
    group,
    nuts,
    setNutAngle: (index: number, angle: number): void => {
      const nut = nuts[Math.min(nuts.length - 1, Math.max(0, index))];
      if (nut) nut.rotation.y = angle;
    },
    nutPosition: (index: number): [number, number, number] =>
      pos[Math.min(pos.length - 1, Math.max(0, index))] ?? [0, 0, 0],
  };
}
