/**
 * inspect-05「実技試験（判断等試験）の基礎」用：车辆 / 举升机 / 作业者 / 工具台。
 * 几何全部程序化，仅示意正文提到的安全作业要素（保護具・指差呼称・輪止め・ウマ・リフトのロック）。
 */
import * as THREE from 'three';
import {
  createBattery,
  createBench,
  createBoxMesh,
  createCylinderMesh,
  createMicrometer,
  createScrewdriver,
  createSphereMesh,
  createWheel,
  createWrench,
  type MaterialSet,
} from '../../../kit';

/** 简化乘用车（车头朝 +x，轮底在 y = 0） */
export function createCar(mats: MaterialSet): THREE.Group {
  const g = new THREE.Group();
  g.name = 'car';
  g.add(createBoxMesh([2.5, 0.52, 1.36], mats.steelDark, { position: [0, 0.6, 0], name: 'body' }));
  g.add(createBoxMesh([1.36, 0.46, 1.2], mats.steel, { position: [-0.15, 1.05, 0], name: 'cabin' }));
  g.add(createBoxMesh([0.04, 0.3, 1.08], mats.glass, { position: [0.54, 1.06, 0], name: 'windshield' }));
  g.add(createBoxMesh([1.14, 0.3, 0.04], mats.glass, { position: [-0.15, 1.06, 0.605], name: 'side-window' }));
  g.add(createBoxMesh([1.14, 0.3, 0.04], mats.glass, { position: [-0.15, 1.06, -0.605], name: 'side-window' }));
  for (const x of [-0.8, 0.8]) {
    for (const z of [-0.6, 0.6]) {
      const w = createWheel({
        radius: 0.3,
        width: 0.18,
        tireMaterial: mats.rubber,
        rimMaterial: mats.aluminum,
        hubMaterial: mats.steelDark,
      });
      w.position.set(x, 0.3, z);
      g.add(w);
    }
  }
  return g;
}

export interface LiftHandle {
  group: THREE.Group;
  /** 锁止杆：z 位置变化表示锁止 / 拉出 */
  lockBar: THREE.Group;
}

/** 四柱举升机（跑道台面 top y = 1.35，车放其上） + 锁止杆 */
export function createLift(mats: MaterialSet): LiftHandle {
  const g = new THREE.Group();
  g.name = 'lift';

  const postX = 1.45;
  const postZ = 0.95;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      g.add(createBoxMesh([0.14, 1.36, 0.14], mats.steelDark, { position: [sx * postX, 0.68, sz * postZ] }));
      g.add(createBoxMesh([0.26, 0.06, 0.26], mats.steelDark, { position: [sx * postX, 0.03, sz * postZ] }));
    }
  }
  // 两条跑道（上表面 y = 1.35）
  for (const z of [-0.5, 0.5]) {
    g.add(createBoxMesh([3.0, 0.1, 0.5], mats.steel, { position: [0, 1.3, z], name: 'lift-runway' }));
  }
  for (const x of [-1.3, 1.3]) {
    g.add(createBoxMesh([0.16, 0.1, 1.36], mats.steelDark, { position: [x, 1.24, 0], name: 'lift-crossbeam' }));
  }

  // 锁止杆（插在立柱上 = 锁定；沿 z 拉出 = 未锁）
  const lockBar = new THREE.Group();
  lockBar.name = 'lift-lock';
  lockBar.position.set(postX, 1.0, postZ);
  lockBar.add(createBoxMesh([0.1, 0.08, 0.36], mats.warning, { position: [0, 0, 0.02] }));
  lockBar.add(createBoxMesh([0.06, 0.2, 0.06], mats.chrome, { position: [0, 0.12, 0.12] }));
  g.add(lockBar);

  return { group: g, lockBar };
}

export interface WorkerHandle {
  group: THREE.Group;
  goggles: THREE.Group;
  arm: THREE.Group;
}

/** 作业者（面向 +z）：安全帽、安全鞋、护目镜、可抬起做指差呼称的右臂 */
export function createWorker(mats: MaterialSet): WorkerHandle {
  const g = new THREE.Group();
  g.name = 'worker';

  const skin = new THREE.MeshStandardMaterial({ color: 0xd9a066, metalness: 0.05, roughness: 0.8 });
  const jacket = new THREE.MeshStandardMaterial({ color: 0x2f6f8f, metalness: 0.1, roughness: 0.6 });
  const pants = new THREE.MeshStandardMaterial({ color: 0x27303a, metalness: 0.1, roughness: 0.75 });
  const helmetMat = new THREE.MeshStandardMaterial({ color: 0xf5c542, metalness: 0.15, roughness: 0.45 });
  const lensMat = new THREE.MeshStandardMaterial({
    color: 0x58c4dc,
    metalness: 0.3,
    roughness: 0.1,
    transparent: true,
    opacity: 0.8,
  });

  // 安全靴 + 裤腿
  for (const sx of [-1, 1]) {
    g.add(createBoxMesh([0.15, 0.1, 0.28], mats.plastic, { position: [sx * 0.11, 0.05, 0.04], name: 'safety-boot' }));
    g.add(createBoxMesh([0.13, 0.52, 0.16], pants, { position: [sx * 0.1, 0.36, 0], name: 'leg' }));
  }
  // 上身
  g.add(createCylinderMesh(0.2, 0.23, 0.56, jacket, { position: [0, 0.9, 0], radialSegments: 16, name: 'torso' }));
  // 头 + 作业帽
  g.add(createSphereMesh(0.14, skin, { position: [0, 1.38, 0], segments: 16, name: 'head' }));
  g.add(
    createSphereMesh(0.17, helmetMat, {
      position: [0, 1.44, 0],
      segments: 16,
      hemisphere: true,
      name: 'helmet',
    }),
  );
  // 保護メガネ
  const goggles = new THREE.Group();
  goggles.name = 'safety-goggles';
  goggles.position.set(0, 1.4, 0.125);
  goggles.add(createBoxMesh([0.24, 0.075, 0.045], lensMat, { position: [0, 0, 0.01] }));
  goggles.add(createBoxMesh([0.05, 0.04, 0.06], mats.plastic, { position: [-0.12, 0, 0] }));
  goggles.add(createBoxMesh([0.05, 0.04, 0.06], mats.plastic, { position: [0.12, 0, 0] }));
  g.add(goggles);
  // 左臂（自然下垂）
  g.add(
    createBoxMesh([0.09, 0.46, 0.11], jacket, {
      position: [-0.27, 0.9, 0],
      rotation: [0, 0, -0.12],
      name: 'left-arm',
    }),
  );
  // 右臂（指差呼称时向前伸出）
  const arm = new THREE.Group();
  arm.name = 'pointing-arm';
  arm.position.set(0.27, 1.13, 0);
  arm.add(createBoxMesh([0.09, 0.46, 0.11], jacket, { position: [0, -0.22, 0] }));
  arm.add(createBoxMesh([0.07, 0.1, 0.08], skin, { position: [0, -0.49, 0] }));
  arm.add(createBoxMesh([0.05, 0.16, 0.05], skin, { position: [0, -0.6, 0], name: 'pointing-finger' }));
  arm.rotation.x = 0.15;
  g.add(arm);

  return { group: g, goggles, arm };
}

/** 工具台：工作台 + 扳手 / 螺丝刀 / 千分尺 + 蓄电池（台面 y = 0.89） */
export function createToolsBench(mats: MaterialSet): THREE.Group {
  const g = new THREE.Group();
  g.name = 'tools-bench';
  g.add(
    createBench({
      width: 1.6,
      depth: 0.72,
      height: 0.85,
      topMaterial: mats.bench,
      legMaterial: mats.steelDark,
    }),
  );

  const wrench = createWrench({ length: 0.42, material: mats.chrome });
  wrench.position.set(-0.42, 0.92, 0.04);
  wrench.rotation.y = 0.5;
  g.add(wrench);

  const driver = createScrewdriver({ length: 0.38, shaftMaterial: mats.chrome, handleMaterial: mats.plastic });
  driver.position.set(0.0, 0.92, -0.06);
  driver.rotation.y = -0.45;
  g.add(driver);

  const micrometer = createMicrometer({ size: 0.3, frameMaterial: mats.steelDark, accentMaterial: mats.chrome });
  micrometer.position.set(0.44, 0.94, 0.06);
  micrometer.rotation.y = 0.6;
  g.add(micrometer);

  // 小零件托盘
  g.add(createBoxMesh([0.3, 0.03, 0.2], mats.plastic, { position: [-0.08, 0.905, 0.2] }));
  // 蓄电池（火気厳禁 示例用）
  const battery = createBattery({
    width: 0.34,
    height: 0.22,
    depth: 0.2,
    material: mats.plastic,
    terminalMaterial: mats.copper,
  });
  battery.position.set(0.5, 0.89, 0.2);
  g.add(battery);

  return g;
}
