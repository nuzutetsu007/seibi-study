/**
 * elec-a 共享 helper：旋转组 / 皮带 / 电磁元件 / 点火零件。
 * 纯程序化低多边形；材质由调用方传入（共享 mats），便签材质随 disposeObject 释放。
 */
import * as THREE from 'three';
import {
  createBoxMesh,
  createCylinderMesh,
  createGearMesh,
  createGlowMaterial,
  createLed,
  createTorusMesh,
  type LampHandle,
  type Vec3Tuple,
} from '../../../kit';

/* ------------------------------------------------------------------ */
/* 皮带轮（轴线 Z，绕 group.rotation.z 旋转）                           */
/* ------------------------------------------------------------------ */

export interface PulleyOptions {
  radius?: number;
  thickness?: number;
  material: THREE.Material;
  hubMaterial?: THREE.Material;
  spokes?: number;
}

export function createPulley(opts: PulleyOptions): THREE.Group {
  const r = opts.radius ?? 0.16;
  const t = opts.thickness ?? 0.09;
  const group = new THREE.Group();
  group.name = 'pulley';
  // 轮缘（圆环，轴线 Z）
  group.add(
    createTorusMesh(r * 0.86, t * 0.45, opts.material, {
      radialSegments: 8,
      tubularSegments: 22,
      name: 'rim',
    }),
  );
  // 轮毂（圆柱，轴线 Z）
  group.add(
    createCylinderMesh(r * 0.24, r * 0.24, t, opts.hubMaterial ?? opts.material, {
      rotation: [Math.PI / 2, 0, 0],
      radialSegments: 12,
      name: 'hub',
    }),
  );
  // 辐条（可见旋转）
  const n = opts.spokes ?? 4;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    group.add(
      createBoxMesh([r * 0.66, r * 0.1, t * 0.45], opts.material, {
        position: [Math.cos(a) * r * 0.48, Math.sin(a) * r * 0.48, 0],
        rotation: [0, 0, a],
        name: 'spoke',
      }),
    );
  }
  return group;
}

/* ------------------------------------------------------------------ */
/* 交流发电机转子（轴线 Z）                                              */
/* ------------------------------------------------------------------ */

export interface AlternatorRotorOptions {
  radius?: number;
  length?: number;
  shaftLength?: number;
  coreMaterial: THREE.Material;
  coilMaterial: THREE.Material;
  shaftMaterial: THREE.Material;
}

export function createAlternatorRotor(opts: AlternatorRotorOptions): THREE.Group {
  const r = opts.radius ?? 0.19;
  const len = opts.length ?? 0.34;
  const group = new THREE.Group();
  group.name = 'rotor';
  // 轴
  group.add(
    createCylinderMesh(0.035, 0.035, opts.shaftLength ?? 1.0, opts.shaftMaterial, {
      rotation: [Math.PI / 2, 0, 0],
      radialSegments: 10,
      name: 'shaft',
    }),
  );
  // 转子铁心
  group.add(
    createCylinderMesh(r, r, len, opts.coreMaterial, {
      rotation: [Math.PI / 2, 0, 0],
      radialSegments: 20,
      name: 'core',
    }),
  );
  // 励磁线圈（两侧铜环）
  for (const z of [-len * 0.3, len * 0.3]) {
    group.add(
      createTorusMesh(r * 0.99, 0.045, opts.coilMaterial, {
        position: [0, 0, z],
        radialSegments: 8,
        tubularSegments: 22,
        name: 'field-coil',
      }),
    );
  }
  // 磁极块（沿圆周，旋转时明显）
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    group.add(
      createBoxMesh([0.075, 0.05, len * 0.72], opts.coilMaterial, {
        position: [Math.cos(a) * r * 1.0, Math.sin(a) * r * 1.0, 0],
        rotation: [0, 0, a],
        name: 'pole',
      }),
    );
  }
  return group;
}

/* ------------------------------------------------------------------ */
/* 定子三相线圈（轴线 Z，静止）                                          */
/* ------------------------------------------------------------------ */

export interface StatorCoilsOptions {
  count?: number;
  radius?: number;
  coilSize?: Vec3Tuple;
  z?: number;
  material: THREE.Material;
  coreMaterial?: THREE.Material;
}

export function createStatorCoils(opts: StatorCoilsOptions): THREE.Group {
  const count = opts.count ?? 6;
  const radius = opts.radius ?? 0.32;
  const [w, h, d] = opts.coilSize ?? [0.17, 0.12, 0.26];
  const z = opts.z ?? 0;
  const group = new THREE.Group();
  group.name = 'stator';
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    group.add(
      createBoxMesh([w, h, d], opts.material, {
        position: [Math.cos(a) * radius, Math.sin(a) * radius, z],
        rotation: [0, 0, a + Math.PI / 2],
        name: 'stator-coil',
      }),
    );
    group.add(
      createBoxMesh([w * 0.5, h * 0.55, d * 0.85], opts.coreMaterial ?? opts.material, {
        position: [Math.cos(a) * radius, Math.sin(a) * radius, z],
        rotation: [0, 0, a + Math.PI / 2],
        name: 'stator-core',
      }),
    );
  }
  return group;
}

/* ------------------------------------------------------------------ */
/* 整流器二极管盘（轴线 Z，盘面朝 +Z，6 个 LED 表示二极管）              */
/* ------------------------------------------------------------------ */

export interface DiodeDiscOptions {
  count?: number;
  ledRadius?: number;
  discRadius?: number;
  thickness?: number;
  z?: number;
  discMaterial: THREE.Material;
  bodyMaterial: THREE.Material;
  ledColor?: number;
}

export interface DiodeDiscHandle {
  group: THREE.Group;
  leds: LampHandle[];
}

export function createDiodeDisc(opts: DiodeDiscOptions): DiodeDiscHandle {
  const count = opts.count ?? 6;
  const ringR = opts.ledRadius ?? 0.21;
  const discR = opts.discRadius ?? 0.28;
  const th = opts.thickness ?? 0.045;
  const z = opts.z ?? 0;
  const group = new THREE.Group();
  group.name = 'rectifier';
  group.add(
    createCylinderMesh(discR, discR, th, opts.discMaterial, {
      position: [0, 0, z],
      rotation: [Math.PI / 2, 0, 0],
      radialSegments: 20,
      name: 'diode-plate',
    }),
  );
  const leds: LampHandle[] = [];
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const x = Math.cos(a) * ringR;
    const y = Math.sin(a) * ringR;
    group.add(
      createBoxMesh([0.075, 0.045, 0.055], opts.bodyMaterial, {
        position: [x, y, z + 0.045],
        rotation: [0, 0, a],
        name: 'diode',
      }),
    );
    const led = createLed({
      color: opts.ledColor ?? 0xffb84d,
      radius: 0.03,
      on: false,
      name: 'diode-led',
    });
    led.group.position.set(x, y, z + 0.085);
    group.add(led.group);
    leds.push(led);
  }
  return { group, leds };
}

/* ------------------------------------------------------------------ */
/* 皮带路径（两皮带轮外切公切线 + 两段圆弧，X-Y 平面，固定 z）           */
/* ------------------------------------------------------------------ */

export function twoPulleyBeltPath(
  c1: [number, number],
  r1: number,
  c2: [number, number],
  r2: number,
  z: number,
  samples = 48,
): Vec3Tuple[] {
  const dx = c2[0] - c1[0];
  const dy = c2[1] - c1[1];
  const dist = Math.hypot(dx, dy) || 1;
  const phi = Math.atan2(dy, dx);
  const theta = Math.asin(Math.min(0.85, Math.max(-0.85, (r1 - r2) / dist)));
  const halfArc = Math.PI / 2 - theta;
  const rot = (vx: number, vy: number): [number, number] => [
    vx * Math.cos(phi) - vy * Math.sin(phi),
    vx * Math.sin(phi) + vy * Math.cos(phi),
  ];
  const nT = rot(Math.sin(theta), Math.cos(theta));
  const nB = rot(Math.sin(theta), -Math.cos(theta));
  const p1T: [number, number] = [c1[0] + r1 * nT[0], c1[1] + r1 * nT[1]];
  const p2T: [number, number] = [c2[0] + r2 * nT[0], c2[1] + r2 * nT[1]];
  const p1B: [number, number] = [c1[0] + r1 * nB[0], c1[1] + r1 * nB[1]];
  const p2B: [number, number] = [c2[0] + r2 * nB[0], c2[1] + r2 * nB[1]];

  const pts: Vec3Tuple[] = [];
  const push = (x: number, y: number): void => {
    pts.push([x, y, z]);
  };
  // 上公切线
  for (let i = 0; i < 4; i++) {
    const t = i / 4;
    push(p1T[0] + (p2T[0] - p1T[0]) * t, p1T[1] + (p2T[1] - p1T[1]) * t);
  }
  // 绕轮 2 外侧（经过 +中心线方向）
  const a2T = phi + halfArc;
  const a2B = phi - halfArc;
  const arc2 = Math.max(6, Math.round(samples / 2));
  for (let i = 0; i < arc2; i++) {
    const a = a2T + (a2B - a2T) * (i / arc2);
    push(c2[0] + r2 * Math.cos(a), c2[1] + r2 * Math.sin(a));
  }
  // 下公切线
  for (let i = 0; i < 4; i++) {
    const t = i / 4;
    push(p2B[0] + (p1B[0] - p2B[0]) * t, p2B[1] + (p1B[1] - p2B[1]) * t);
  }
  // 绕轮 1 外侧（经过 -中心线方向）
  const a1B = phi - halfArc;
  const a1T = phi + halfArc + Math.PI * 2;
  const arc1 = Math.max(6, Math.round(samples / 2));
  for (let i = 0; i < arc1; i++) {
    const a = a1B + (a1T - a1B) * (i / arc1);
    push(c1[0] + r1 * Math.cos(a), c1[1] + r1 * Math.sin(a));
  }
  return pts;
}

/* ------------------------------------------------------------------ */
/* 火花塞（轴线 Y，绝缘体在上，电极在 -Y 端）                            */
/* ------------------------------------------------------------------ */

export interface SparkPlugOptions {
  ceramicMaterial: THREE.Material;
  metalMaterial: THREE.Material;
  electrodeMaterial: THREE.Material;
  sparkColor?: number;
}

export interface SparkPlugHandle {
  group: THREE.Group;
  spark: THREE.Mesh;
  aura: THREE.Mesh;
  /** 火花位置（组内局部坐标） */
  gap: Vec3Tuple;
}

export function createSparkPlug(opts: SparkPlugOptions): SparkPlugHandle {
  const group = new THREE.Group();
  group.name = 'spark-plug';
  // 陶瓷绝缘体
  group.add(
    createCylinderMesh(0.06, 0.066, 0.26, opts.ceramicMaterial, {
      position: [0, 0.13, 0],
      radialSegments: 14,
      name: 'insulator',
    }),
  );
  // 六角螺母
  group.add(
    createCylinderMesh(0.09, 0.09, 0.065, opts.metalMaterial, {
      position: [0, -0.035, 0],
      radialSegments: 6,
      name: 'hex',
    }),
  );
  // 螺纹壳
  group.add(
    createCylinderMesh(0.062, 0.062, 0.1, opts.metalMaterial, {
      position: [0, -0.12, 0],
      radialSegments: 14,
      name: 'shell',
    }),
  );
  // 中心电极（-Y 端）
  group.add(
    createCylinderMesh(0.017, 0.017, 0.135, opts.electrodeMaterial, {
      position: [0, -0.235, 0],
      radialSegments: 8,
      name: 'center-electrode',
    }),
  );
  // 接地电极（侧边 L 形弯向中心电极）
  group.add(
    createBoxMesh([0.03, 0.1, 0.032], opts.electrodeMaterial, {
      position: [0.062, -0.265, 0],
      name: 'ground-electrode',
    }),
  );
  group.add(
    createBoxMesh([0.08, 0.022, 0.032], opts.electrodeMaterial, {
      position: [0.025, -0.322, 0],
      name: 'ground-electrode',
    }),
  );

  const gap: Vec3Tuple = [0, -0.31, 0];
  const sparkMat = createGlowMaterial(opts.sparkColor ?? 0xffe28a, 2.6);
  const spark = createBoxMesh([0.026, 0.02, 0.026], sparkMat, {
    position: gap,
    name: 'spark',
  });
  const auraMat = createGlowMaterial(opts.sparkColor ?? 0xffe28a, 1.6, {
    opacity: 0.42,
    transparent: true,
  });
  const aura = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 10), auraMat);
  aura.position.set(gap[0], gap[1], gap[2]);
  aura.name = 'spark-aura';
  group.add(spark);
  group.add(aura);
  return { group, spark, aura, gap };
}

/* ------------------------------------------------------------------ */
/* 点火钥匙开关（面板在 X-Y 平面，钥匙绕 Z 旋转）                        */
/* ------------------------------------------------------------------ */

export interface KeySwitchOptions {
  baseMaterial: THREE.Material;
  metalMaterial: THREE.Material;
  keyMaterial: THREE.Material;
  positions?: number;
}

export interface KeySwitchHandle {
  group: THREE.Group;
  key: THREE.Group;
}

export function createKeySwitch(opts: KeySwitchOptions): KeySwitchHandle {
  const group = new THREE.Group();
  group.name = 'key-switch';
  // 锁芯座（轴线 Z）
  group.add(
    createCylinderMesh(0.105, 0.105, 0.05, opts.baseMaterial, {
      rotation: [Math.PI / 2, 0, 0],
      radialSegments: 18,
      name: 'lock-base',
    }),
  );
  group.add(
    createTorusMesh(0.088, 0.014, opts.metalMaterial, {
      position: [0, 0, 0.028],
      radialSegments: 6,
      tubularSegments: 18,
      name: 'lock-ring',
    }),
  );
  // 4 个档位刻度（OFF / ACC / ON / START，顺时针每 30°）
  const count = opts.positions ?? 4;
  for (let i = 0; i < count; i++) {
    const a = -(i * Math.PI) / 6;
    group.add(
      createBoxMesh([0.016, 0.05, 0.012], opts.metalMaterial, {
        position: [Math.cos(a + Math.PI / 2) * 0.135, Math.sin(a + Math.PI / 2) * 0.135, 0.012],
        rotation: [0, 0, a],
        name: 'detent-mark',
      }),
    );
  }
  // 钥匙（绕 Z 旋转）
  const key = new THREE.Group();
  key.name = 'key';
  key.position.set(0, 0, 0.04);
  key.add(
    createBoxMesh([0.032, 0.12, 0.018], opts.metalMaterial, {
      position: [0, 0.04, 0],
      name: 'key-blade',
    }),
  );
  key.add(
    createBoxMesh([0.1, 0.085, 0.03], opts.keyMaterial, {
      position: [0, 0.145, 0.005],
      name: 'key-head',
    }),
  );
  group.add(key);
  return { group, key };
}

/* ------------------------------------------------------------------ */
/* 小齿轮（轴线 X：齿轮挤出方向 Z → 包一层 group 内旋转）                */
/* ------------------------------------------------------------------ */

export interface PinionHandle {
  group: THREE.Group;
  gear: THREE.Mesh;
}

export function createPinion(teeth: number, radius: number, thickness: number, material: THREE.Material): PinionHandle {
  const group = new THREE.Group();
  group.name = 'pinion';
  const gear = createGearMesh(teeth, radius, radius * 0.3, thickness, material, {
    holeRadius: radius * 0.32,
    name: 'pinion-gear',
  });
  gear.rotation.y = Math.PI / 2; // 轴线改为 X
  group.add(gear);
  return { group, gear };
}

/* ------------------------------------------------------------------ */
/* 飞轮齿圈（轴线 X：齿轮挤出 Z → 包一层旋转的 group）                    */
/* ------------------------------------------------------------------ */

export function createRingGear(
  teeth: number,
  outerRadius: number,
  toothDepth: number,
  thickness: number,
  holeRadius: number,
  material: THREE.Material,
): THREE.Mesh {
  const gear = createGearMesh(teeth, outerRadius, toothDepth, thickness, material, {
    holeRadius,
    name: 'ring-gear',
  });
  gear.rotation.y = Math.PI / 2; // 轴线改为 X
  return gear;
}
