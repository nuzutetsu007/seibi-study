/**
 * elec-b 共享 helper：电子控制零件（ECU 基板 / 传感器 / 执行器 / CAN 节点 / OBD 接口）。
 *
 * 只给 elec-04 / elec-05 两个单元场景使用；纯程序化、无外部资源、无新依赖。
 */
import * as THREE from 'three';
import {
  createBoxMesh,
  createCylinderMesh,
  createGlowMaterial,
  createTorusMesh,
  forEachMaterial,
  type Vec3Tuple,
} from '../../../kit';
import { createIndicator, createLampUnit } from './electrical';

/** 把亮度写到网格当前生效材质（高亮克隆后同样有效） */
function applyGlow(mesh: THREE.Mesh, emissive: number, hex?: number): void {
  forEachMaterial(mesh, (m) => {
    const std = m as THREE.MeshStandardMaterial;
    if ('emissiveIntensity' in std) std.emissiveIntensity = emissive;
    if (hex !== undefined && std.color) std.color.setHex(hex);
  });
}

/* ------------------------------------------------------------------ */
/* ECU 基板（微机 + 电解电容 + 连接器 + 状态 LED）                       */
/* ------------------------------------------------------------------ */

export interface EcuBoardOptions {
  width?: number;
  depth?: number;
  boardMaterial: THREE.Material;
  chipMaterial?: THREE.Material;
  metalMaterial?: THREE.Material;
  position?: Vec3Tuple;
  name?: string;
}

export interface EcuBoardHandle {
  group: THREE.Group;
  /** level: 0..1 微机工作强度（抖动 LED） */
  setActivity(level: number): void;
  /** true = 自己诊断检测到异常（警告灯亮） */
  setFault(fault: boolean): void;
}

/** ECU 基板（水平放置，底面 y = 0） */
export function createEcuBoard(opts: EcuBoardOptions): EcuBoardHandle {
  const width = opts.width ?? 1.15;
  const depth = opts.depth ?? 0.78;
  const chipMat = opts.chipMaterial ?? new THREE.MeshStandardMaterial({ color: 0x1b1f26, metalness: 0.2, roughness: 0.6 });
  const metal = opts.metalMaterial ?? new THREE.MeshStandardMaterial({ color: 0x9aa6b2, metalness: 0.85, roughness: 0.35 });

  const group = new THREE.Group();
  group.name = opts.name ?? 'ecu-board';
  if (opts.position) group.position.set(...opts.position);

  // 基板 + 四角支柱
  group.add(createBoxMesh([width, 0.045, depth], opts.boardMaterial, { position: [0, 0.06, 0], name: 'pcb' }));
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      group.add(
        createCylinderMesh(0.022, 0.022, 0.06, metal, {
          position: [sx * (width / 2 - 0.08), 0.03, sz * (depth / 2 - 0.08)],
          radialSegments: 8,
          name: 'standoff',
        }),
      );
    }
  }

  // 微机（大芯片 + 引脚）
  group.add(createBoxMesh([0.3, 0.05, 0.3], chipMat, { position: [0.05, 0.105, 0.02], name: 'microcomputer' }));
  for (let i = 0; i < 6; i++) {
    const t = -0.12 + (i / 5) * 0.24;
    group.add(createBoxMesh([0.02, 0.02, 0.05], metal, { position: [0.05 + t, 0.09, 0.19], name: 'pin' }));
    group.add(createBoxMesh([0.02, 0.02, 0.05], metal, { position: [0.05 + t, 0.09, -0.15], name: 'pin' }));
  }
  // 电解电容 × 3
  for (let i = 0; i < 3; i++) {
    group.add(
      createCylinderMesh(0.035, 0.035, 0.13, metal, {
        position: [-0.38 + i * 0.11, 0.145, -0.2],
        radialSegments: 10,
        name: 'capacitor',
      }),
    );
  }
  // 线束连接器 × 2
  group.add(createBoxMesh([0.16, 0.11, 0.2], chipMat, { position: [-width / 2 + 0.12, 0.14, 0.16], name: 'connector-in' }));
  group.add(createBoxMesh([0.16, 0.11, 0.2], chipMat, { position: [width / 2 - 0.12, 0.14, 0.16], name: 'connector-out' }));

  // 状态 LED：电源（青）/ 通信（青）/ 警告灯（红）
  const power = createIndicator({ color: 0x58c4dc, position: [0.38, 0.11, -0.26], name: 'led-power' });
  const comm = createIndicator({ color: 0x4ade80, position: [0.46, 0.11, -0.26], name: 'led-comm' });
  const warn = createIndicator({ color: 0xff4d4d, radius: 0.042, intensity: 2.4, position: [0.54, 0.11, -0.26], name: 'led-warning' });
  group.add(power.group, comm.group, warn.group);
  power.setLevel(1);

  return {
    group,
    setActivity(level: number): void {
      const v = Math.max(0, Math.min(1, level));
      comm.setLevel(0.15 + v * 0.85);
    },
    setFault(fault: boolean): void {
      warn.setLevel(fault ? 1 : 0.02);
    },
  };
}

/* ------------------------------------------------------------------ */
/* 传感器                                                               */
/* ------------------------------------------------------------------ */

export type SensorProbe = 'probe' | 'vane' | 'disc' | 'none';

export interface SensorOptions {
  /** 信号色（LED / 探针颜色） */
  color?: number;
  /** 本体尺寸 [宽, 高, 深] */
  size?: Vec3Tuple;
  bodyMaterial?: THREE.Material;
  metalMaterial?: THREE.Material;
  probe?: SensorProbe;
  position?: Vec3Tuple;
  rotation?: Vec3Tuple;
  name?: string;
}

export interface SensorHandle {
  group: THREE.Group;
  /** 0 = 无信号 … 1 = 信号最强 */
  setLevel(level: number): void;
}

/** 传感器（本体 + 探针 + 信号 LED）；底面 y = 0 */
export function createSensorUnit(opts: SensorOptions = {}): SensorHandle {
  const color = opts.color ?? 0x58c4dc;
  const size = opts.size ?? [0.28, 0.17, 0.16];
  const bodyMat = opts.bodyMaterial ?? new THREE.MeshStandardMaterial({ color: 0x2a3038, metalness: 0.2, roughness: 0.6 });
  const metal = opts.metalMaterial ?? new THREE.MeshStandardMaterial({ color: 0x9aa6b2, metalness: 0.85, roughness: 0.35 });

  const group = new THREE.Group();
  group.name = opts.name ?? 'sensor';
  if (opts.position) group.position.set(...opts.position);
  if (opts.rotation) group.rotation.set(...opts.rotation);

  group.add(createBoxMesh(size, bodyMat, { position: [0, size[1] / 2, 0], name: 'body' }));
  group.add(createBoxMesh([size[0] * 0.4, size[1] * 0.35, size[2] * 0.35], bodyMat, { position: [0, size[1] * 1.15, 0], name: 'socket' }));

  const probe = opts.probe ?? 'probe';
  if (probe === 'probe') {
    group.add(
      createCylinderMesh(0.026, 0.026, 0.2, metal, {
        rotation: [Math.PI / 2, 0, 0],
        position: [0, size[1] / 2, size[2] / 2 + 0.1],
        radialSegments: 10,
        name: 'probe',
      }),
    );
  } else if (probe === 'vane') {
    group.add(createBoxMesh([0.14, 0.012, 0.18], metal, { position: [0, size[1] / 2, size[2] / 2 + 0.09], name: 'vane' }));
    group.add(createBoxMesh([0.14, 0.05, 0.012], metal, { position: [0, size[1] / 2, size[2] / 2 + 0.02], name: 'vane-shaft' }));
  } else if (probe === 'disc') {
    group.add(
      createTorusMesh(0.07, 0.022, metal, {
        rotation: [Math.PI / 2, 0, 0],
        position: [0, size[1] / 2, size[2] / 2 + 0.06],
        tubularSegments: 18,
        radialSegments: 8,
        name: 'ring',
      }),
    );
  }

  const led = createIndicator({
    color,
    radius: 0.038,
    intensity: 2.0,
    position: [size[0] * 0.32, size[1] * 0.62, size[2] / 2 + 0.02],
    name: 'signal-led',
  });
  group.add(led.group);

  return {
    group,
    setLevel(level: number): void {
      led.setLevel(Math.max(0, Math.min(1, level)));
    },
  };
}

/* ------------------------------------------------------------------ */
/* 执行器                                                               */
/* ------------------------------------------------------------------ */

export type ActuatorKind = 'injector' | 'coil' | 'throttle' | 'none';

export interface ActuatorOptions {
  kind?: ActuatorKind;
  color?: number;
  bodyMaterial?: THREE.Material;
  metalMaterial?: THREE.Material;
  position?: Vec3Tuple;
  name?: string;
}

export interface ActuatorHandle {
  group: THREE.Group;
  /** 状态示意：0 = 停止 … 1 = 动作（指示灯 / 喷射 / 火花 / 节气门开度） */
  setLevel(level: number): void;
  /** 'throttle' 时可拿到旋转的阀片（由场景按需直接改角度） */
  valve?: THREE.Object3D;
}

/** 执行器（喷油器 / 点火线圈 / 节气门电机）；底面 y = 0 */
export function createActuatorUnit(opts: ActuatorOptions = {}): ActuatorHandle {
  const kind = opts.kind ?? 'injector';
  const color = opts.color ?? 0xffb84d;
  const bodyMat = opts.bodyMaterial ?? new THREE.MeshStandardMaterial({ color: 0x2a3038, metalness: 0.2, roughness: 0.6 });
  const metal = opts.metalMaterial ?? new THREE.MeshStandardMaterial({ color: 0x9aa6b2, metalness: 0.85, roughness: 0.35 });

  const group = new THREE.Group();
  group.name = opts.name ?? 'actuator';
  if (opts.position) group.position.set(...opts.position);

  const led = createIndicator({
    color,
    radius: 0.04,
    intensity: 2.2,
    position: [-0.16, 0.2, 0.02],
    name: 'drive-led',
  });
  group.add(led.group);

  let valve: THREE.Object3D | undefined;

  if (kind === 'injector') {
    // 喷油器：竖立圆柱 + 侧向喷嘴，底部有燃油雾锥示意
    group.add(createCylinderMesh(0.075, 0.075, 0.3, bodyMat, { position: [0, 0.15, 0], radialSegments: 14, name: 'body' }));
    group.add(createCylinderMesh(0.045, 0.055, 0.09, metal, { position: [0, -0.02, 0], radialSegments: 12, name: 'nozzle' }));
    group.add(createBoxMesh([0.14, 0.06, 0.1], bodyMat, { position: [0.11, 0.26, 0], name: 'connector' }));
    const spray = new THREE.Mesh(
      new THREE.ConeGeometry(0.11, 0.24, 12, 1, true),
      createGlowMaterial(0xe0b64a, 1.6, { opacity: 0.5, transparent: true }),
    );
    spray.name = 'spray';
    spray.position.set(0, -0.2, 0);
    spray.rotation.x = Math.PI;
    group.add(spray);
    const sprayMeshes: THREE.Mesh[] = [spray];
    return {
      group,
      setLevel(level: number): void {
        const v = Math.max(0, Math.min(1, level));
        led.setLevel(v);
        for (const mesh of sprayMeshes) {
          applyGlow(mesh, 0.05 + v * 1.6);
          mesh.visible = v > 0.03;
          mesh.scale.set(0.7 + v * 0.5, 0.5 + v * 0.9, 0.7 + v * 0.5);
        }
      },
    };
  }

  if (kind === 'coil') {
    // 点火线圈 + 火花塞
    group.add(createBoxMesh([0.22, 0.2, 0.16], bodyMat, { position: [0, 0.1, 0], name: 'coil-body' }));
    group.add(createCylinderMesh(0.05, 0.05, 0.24, bodyMat, { position: [0, 0.32, 0], radialSegments: 12, name: 'tower' }));
    group.add(createCylinderMesh(0.022, 0.022, 0.2, metal, { position: [0, -0.11, 0], radialSegments: 10, name: 'plug' }));
    group.add(createCylinderMesh(0.035, 0.035, 0.05, metal, { position: [0, -0.24, 0], radialSegments: 10, name: 'plug-tip' }));
    const sparkMat = createGlowMaterial(0xffe28a, 2.6);
    const spark = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 10), sparkMat);
    spark.name = 'spark';
    spark.position.set(0, -0.28, 0);
    group.add(spark);
    const sparkMeshes: THREE.Mesh[] = [spark];
    return {
      group,
      setLevel(level: number): void {
        const v = Math.max(0, Math.min(1, level));
        led.setLevel(v);
        for (const mesh of sparkMeshes) {
          applyGlow(mesh, 0.05 + v * 2.6);
          mesh.visible = v > 0.03;
          mesh.scale.setScalar(0.5 + v * 0.7);
        }
      },
    };
  }

  if (kind === 'throttle') {
    // 节气门：环形通道 + 电机 + 可转阀片
    group.add(createTorusMesh(0.14, 0.035, metal, { position: [0.06, 0.16, 0], tubularSegments: 24, radialSegments: 10, name: 'bore' }));
    const disk = createCylinderMesh(0.13, 0.13, 0.014, bodyMat, {
      rotation: [Math.PI / 2, 0, 0],
      radialSegments: 20,
      name: 'valve',
    });
    const valvePivot = new THREE.Group();
    valvePivot.name = 'valve-pivot';
    valvePivot.position.set(0.06, 0.16, 0);
    valvePivot.add(disk);
    group.add(valvePivot);
    valve = valvePivot;
    // 节气门电机
    group.add(createBoxMesh([0.2, 0.16, 0.16], bodyMat, { position: [-0.22, 0.08, 0], name: 'motor-body' }));
    group.add(createCylinderMesh(0.03, 0.03, 0.16, metal, { rotation: [0, 0, Math.PI / 2], position: [-0.07, 0.14, 0], radialSegments: 10, name: 'motor-shaft' }));
    return {
      group,
      valve: valvePivot,
      setLevel(level: number): void {
        const v = Math.max(0, Math.min(1, level));
        led.setLevel(v);
        valvePivot.rotation.x = 0.05 + v * 1.15;
      },
    };
  }

  // 'none'：只有一个指示灯占位
  return {
    group,
    setLevel(level: number): void {
      led.setLevel(Math.max(0, Math.min(1, level)));
    },
  };
}

/* ------------------------------------------------------------------ */
/* CAN 节点（另一块 ECU：ABS / メータ 等）                              */
/* ------------------------------------------------------------------ */

export interface CanNodeOptions {
  size?: Vec3Tuple;
  bodyMaterial: THREE.Material;
  metalMaterial?: THREE.Material;
  color?: number;
  position?: Vec3Tuple;
  name?: string;
}

export interface CanNodeHandle {
  group: THREE.Group;
  setLevel(level: number): void;
}

/** CAN 总线上的一个节点盒（本体 + 两个通信线插座 + 通信 LED）；底面 y = 0 */
export function createCanNode(opts: CanNodeOptions): CanNodeHandle {
  const size = opts.size ?? [0.34, 0.24, 0.22];
  const metal = opts.metalMaterial ?? new THREE.MeshStandardMaterial({ color: 0x9aa6b2, metalness: 0.85, roughness: 0.35 });

  const group = new THREE.Group();
  group.name = opts.name ?? 'can-node';
  if (opts.position) group.position.set(...opts.position);

  group.add(createBoxMesh(size, opts.bodyMaterial, { position: [0, size[1] / 2, 0], name: 'body' }));
  group.add(createBoxMesh([size[0] * 0.3, size[1] * 0.3, size[2] * 0.25], metal, { position: [-size[0] * 0.26, size[1] * 0.5, size[2] * 0.52], name: 'socket-a' }));
  group.add(createBoxMesh([size[0] * 0.3, size[1] * 0.3, size[2] * 0.25], metal, { position: [size[0] * 0.26, size[1] * 0.5, size[2] * 0.52], name: 'socket-b' }));

  const led = createIndicator({
    color: opts.color ?? 0x4ade80,
    radius: 0.036,
    intensity: 2.0,
    position: [0, size[1] + 0.04, 0],
    name: 'comm-led',
  });
  group.add(led.group);

  return {
    group,
    setLevel(level: number): void {
      led.setLevel(Math.max(0, Math.min(1, level)));
    },
  };
}

/* ------------------------------------------------------------------ */
/* OBD 诊断接口（OBD-II 接口 + 诊断仪）                                  */
/* ------------------------------------------------------------------ */

export interface ObdPortOptions {
  metalMaterial: THREE.Material;
  bodyMaterial?: THREE.Material;
  pinMaterial?: THREE.Material;
  position?: Vec3Tuple;
  rotation?: Vec3Tuple;
}

/** OBD-II 诊断接口（梯形插口 + 两排针脚）；插口朝 +Z，中心在原点 */
export function createObdPort(opts: ObdPortOptions): THREE.Group {
  const body = opts.bodyMaterial ?? new THREE.MeshStandardMaterial({ color: 0x1b1f26, metalness: 0.2, roughness: 0.7 });
  const pin = opts.pinMaterial ?? new THREE.MeshStandardMaterial({ color: 0xc07a3a, metalness: 0.9, roughness: 0.3 });

  const group = new THREE.Group();
  group.name = 'obd-port';
  if (opts.position) group.position.set(...opts.position);
  if (opts.rotation) group.rotation.set(...opts.rotation);

  group.add(createBoxMesh([0.5, 0.19, 0.16], body, { name: 'shell' }));
  group.add(createBoxMesh([0.44, 0.13, 0.06], opts.metalMaterial, { position: [0, 0, 0.06], name: 'cavity' }));
  // 梯形两侧（用小斜块近似）
  for (const sx of [-1, 1]) {
    group.add(createBoxMesh([0.05, 0.19, 0.16], body, { position: [sx * 0.245, 0, 0], rotation: [0, 0, sx * 0.35], name: 'bevel' }));
  }
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < 8; i++) {
      group.add(
        createBoxMesh([0.014, 0.05, 0.02], pin, {
          position: [-0.155 + i * 0.044, (row === 0 ? 1 : -1) * 0.03, 0.09],
          name: 'pin',
        }),
      );
    }
  }
  return group;
}

/** 直接导出供场景复用：小灯具（避免场景再 import electrical） */
export { createLampUnit };
