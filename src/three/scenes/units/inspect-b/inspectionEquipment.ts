/**
 * inspect-04「検査機器と測定」用：檢查工位与仪器（只复述单元正文列出的设备）。
 * 缸压表 / 轮胎气压与花纹深度 / 四轮定位 / 尾气分析 / 蓄电池·电气·冷却液。
 * 工位内部节点用 followPart 的 partId 标注，位置由场景按工位 x 摆放。
 */
import * as THREE from 'three';
import {
  createBattery,
  createBench,
  createBoxMesh,
  createCylinderMesh,
  createPipe,
  createSphereMesh,
  createWheel,
  setPartId,
  type MaterialSet,
} from '../../../kit';

export interface CompressionStation {
  group: THREE.Group;
  /** 曲轴皮带轮：test 时转动（示意起动机带动发动机） */
  pulley: THREE.Group;
}

/** コンプレッション・ゲージ（缸压表）工位：发动机台架 + 拆下的火花塞孔 + 缸压表软管/表头 */
export function createCompressionStation(mats: MaterialSet): CompressionStation {
  const group = new THREE.Group();
  group.name = 'compression-station';

  // 发动机支架
  group.add(createBoxMesh([0.95, 0.08, 0.78], mats.steelDark, { position: [0, 0.04, 0] }));
  group.add(createBoxMesh([0.14, 0.5, 0.14], mats.steelDark, { position: [-0.28, 0.3, -0.24] }));
  group.add(createBoxMesh([0.14, 0.5, 0.14], mats.steelDark, { position: [0.28, 0.3, 0.24] }));

  // 缸体 + 缸盖 + 四个火花塞孔（其中一个接缸压表）
  group.add(createBoxMesh([0.74, 0.46, 0.52], mats.castIron, { position: [0, 0.81, 0], name: 'engine-block' }));
  group.add(createBoxMesh([0.78, 0.16, 0.56], mats.aluminum, { position: [0, 1.12, 0], name: 'cylinder-head' }));
  for (let i = 0; i < 4; i++) {
    const x = -0.27 + i * 0.18;
    group.add(
      createCylinderMesh(0.055, 0.055, 0.08, mats.darkMetal, {
        position: [x, 1.22, 0],
        radialSegments: 12,
        name: 'spark-plug-well',
      }),
    );
  }

  // 曲轴皮带轮
  const pulley = new THREE.Group();
  pulley.name = 'crank-pulley';
  pulley.position.set(0.44, 0.81, 0);
  pulley.add(
    createCylinderMesh(0.15, 0.15, 0.06, mats.steelDark, {
      rotation: [0, 0, Math.PI / 2],
      radialSegments: 20,
      name: 'pulley-disc',
    }),
  );
  pulley.add(createBoxMesh([0.07, 0.05, 0.13], mats.chrome, { position: [0.035, 0.09, 0], name: 'pulley-mark' }));
  group.add(pulley);

  // 缸压表：软管 + 表头（partId = compression-gauge，followPart 锚点）
  const gaugePart = new THREE.Group();
  gaugePart.name = 'compression-gauge';
  gaugePart.position.set(0.7, 1.46, 0.34);
  gaugePart.add(
    createPipe({
      points: [
        [-0.43, -0.22, -0.34],
        [-0.43, 0.02, -0.26],
        [-0.24, 0.14, -0.14],
        [-0.03, 0.02, -0.02],
      ],
      radius: 0.022,
      material: mats.rubber,
      tubularSegments: 24,
      radialSegments: 8,
      name: 'compression-hose',
    }).group,
  );
  gaugePart.add(
    createCylinderMesh(0.13, 0.13, 0.05, mats.chrome, {
      rotation: [Math.PI / 2, 0, 0],
      radialSegments: 20,
      name: 'gauge-bezel',
    }),
  );
  gaugePart.add(
    createCylinderMesh(0.105, 0.105, 0.056, mats.darkMetal, {
      rotation: [Math.PI / 2, 0, 0],
      radialSegments: 20,
      name: 'gauge-face',
    }),
  );
  setPartId(gaugePart, 'compression-gauge');
  group.add(gaugePart);

  return { group, pulley };
}

/** タイヤ空気圧ゲージ + タイヤ溝ゲージ（デプス・ゲージ）工位 */
export function createTireStation(mats: MaterialSet): THREE.Group {
  const group = new THREE.Group();
  group.name = 'tire-station';

  // 立放的轮胎
  const standing = createWheel({
    radius: 0.36,
    width: 0.24,
    tireMaterial: mats.rubber,
    rimMaterial: mats.aluminum,
    hubMaterial: mats.steelDark,
  });
  standing.position.set(-0.36, 0.36, 0);
  group.add(standing);

  // 平放的轮胎
  const lying = createWheel({
    radius: 0.3,
    width: 0.22,
    tireMaterial: mats.rubber,
    rimMaterial: mats.aluminum,
    hubMaterial: mats.steelDark,
  });
  lying.rotation.x = Math.PI / 2;
  lying.position.set(0.36, 0.11, -0.34);
  group.add(lying);

  // タイヤ空気圧ゲージ（笔式：表头 + 接管）
  const pressurePart = new THREE.Group();
  pressurePart.name = 'tire-pressure-gauge';
  pressurePart.position.set(-0.06, 0.56, 0.26);
  pressurePart.add(
    createCylinderMesh(0.025, 0.025, 0.28, mats.chrome, {
      rotation: [0, 0, Math.PI / 2],
      radialSegments: 12,
    }),
  );
  pressurePart.add(
    createCylinderMesh(0.08, 0.08, 0.045, mats.steelDark, {
      rotation: [Math.PI / 2, 0, 0],
      position: [-0.06, 0, 0.035],
      radialSegments: 18,
    }),
  );
  pressurePart.add(
    createCylinderMesh(0.06, 0.06, 0.05, mats.chrome, {
      rotation: [Math.PI / 2, 0, 0],
      position: [-0.06, 0, 0.04],
      radialSegments: 16,
    }),
  );
  pressurePart.add(
    createCylinderMesh(0.016, 0.016, 0.13, mats.rubber, {
      rotation: [0, 0, Math.PI / 2],
      position: [0.2, 0, 0],
      radialSegments: 10,
    }),
  );
  setPartId(pressurePart, 'tire-gauge');
  group.add(pressurePart);

  // タイヤ溝ゲージ（デプス・ゲージ）：表体 + 探杆插在胎纹上
  const treadPart = new THREE.Group();
  treadPart.name = 'tread-depth-gauge';
  treadPart.position.set(-0.36, 0.86, 0.06);
  treadPart.add(createBoxMesh([0.11, 0.09, 0.06], mats.steelDark, { position: [0, 0.09, 0] }));
  treadPart.add(createBoxMesh([0.17, 0.05, 0.035], mats.aluminum, { position: [0, 0.04, 0.035] }));
  treadPart.add(createCylinderMesh(0.008, 0.008, 0.26, mats.chrome, { position: [0, -0.1, 0], radialSegments: 8 }));
  setPartId(treadPart, 'tread-gauge');
  group.add(treadPart);

  return group;
}

/** ホイール・アライメント・テスタ工位：前轴 + 两轮 + 龙门传感器 */
export function createAlignmentStation(mats: MaterialSet): THREE.Group {
  const group = new THREE.Group();
  group.name = 'alignment-station';

  // 前轴 + 左右车轮
  group.add(createBoxMesh([0.16, 0.12, 1.74], mats.steelDark, { position: [0, 0.36, 0], name: 'front-axle' }));
  for (const z of [-0.78, 0.78]) {
    const w = createWheel({
      radius: 0.36,
      width: 0.22,
      tireMaterial: mats.rubber,
      rimMaterial: mats.aluminum,
      hubMaterial: mats.steelDark,
    });
    w.position.set(0, 0.36, z);
    group.add(w);
  }

  // 定位仪龙门：立柱 + 横梁 + 两个车轮传感器头
  const sensorPart = new THREE.Group();
  sensorPart.name = 'alignment-sensor';
  sensorPart.position.set(0, 1.5, 0);
  sensorPart.add(createBoxMesh([0.14, 0.1, 2.1], mats.steelDark, { position: [0, 0, 0], name: 'alignment-beam' }));
  for (const z of [-0.78, 0.78]) {
    sensorPart.add(createBoxMesh([0.3, 0.28, 0.16], mats.plastic, { position: [0, -0.28, z], name: 'sensor-head' }));
    sensorPart.add(
      createCylinderMesh(0.09, 0.09, 0.04, mats.chrome, {
        rotation: [Math.PI / 2, 0, 0],
        position: [0.16, -0.28, z],
        radialSegments: 16,
        name: 'sensor-lens',
      }),
    );
    sensorPart.add(createBoxMesh([0.08, 0.34, 0.08], mats.steelDark, { position: [0, -0.1, z] }));
  }
  for (const z of [-1.05, 1.05]) {
    sensorPart.add(
      createCylinderMesh(0.04, 0.04, 1.5, mats.steelDark, { position: [0, -0.75, z], radialSegments: 10 }),
    );
    sensorPart.add(createBoxMesh([0.3, 0.05, 0.3], mats.steelDark, { position: [0, -1.48, z] }));
  }
  setPartId(sensorPart, 'alignment-tester');
  group.add(sensorPart);

  return group;
}

/** 排気ガス測定器工位：车尾 + 消音器/排气管 + 仪器车 + 探针软管 */
export function createExhaustStation(mats: MaterialSet): THREE.Group {
  const group = new THREE.Group();
  group.name = 'exhaust-station';

  // 车尾（简化车身） + 后轮
  group.add(createBoxMesh([1.2, 0.55, 1.32], mats.steelDark, { position: [-0.25, 0.72, 0], name: 'rear-body' }));
  group.add(createBoxMesh([1.12, 0.12, 1.24], mats.aluminum, { position: [-0.25, 1.05, 0], name: 'rear-lid' }));
  group.add(createBoxMesh([0.14, 0.18, 1.24], mats.plastic, { position: [0.36, 0.48, 0], name: 'rear-bumper' }));
  for (const z of [-0.66, 0.66]) {
    const w = createWheel({
      radius: 0.28,
      width: 0.18,
      tireMaterial: mats.rubber,
      rimMaterial: mats.aluminum,
      hubMaterial: mats.steelDark,
    });
    w.position.set(-0.62, 0.28, z);
    group.add(w);
  }

  // 消音器 + 排气管尾口
  group.add(
    createCylinderMesh(0.1, 0.1, 0.56, mats.steelDark, {
      rotation: [0, 0, Math.PI / 2],
      position: [0.1, 0.26, 0.28],
      radialSegments: 16,
      name: 'muffler',
    }),
  );
  group.add(
    createCylinderMesh(0.035, 0.035, 0.42, mats.chrome, {
      rotation: [0, 0, Math.PI / 2],
      position: [0.5, 0.26, 0.28],
      radialSegments: 12,
      name: 'tail-pipe',
    }),
  );

  // 排気ガス測定器（仪器车 + 面板 + 探针软管）
  const analyzerPart = new THREE.Group();
  analyzerPart.name = 'exhaust-analyzer';
  analyzerPart.position.set(0.58, 0.66, 0.7);
  analyzerPart.add(createBoxMesh([0.44, 0.32, 0.34], mats.plastic, { position: [0, 0.16, 0] }));
  analyzerPart.add(createBoxMesh([0.3, 0.16, 0.02], mats.darkMetal, { position: [0, 0.21, 0.18] }));
  analyzerPart.add(createBoxMesh([0.12, 0.05, 0.02], mats.coolant, { position: [-0.05, 0.09, 0.18] }));
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      analyzerPart.add(
        createCylinderMesh(0.02, 0.02, 0.66, mats.steelDark, {
          position: [sx * 0.17, -0.33, sz * 0.13],
          radialSegments: 8,
        }),
      );
    }
  }
  for (const sx of [-0.17, 0.17]) {
    analyzerPart.add(
      createCylinderMesh(0.09, 0.09, 0.035, mats.rubber, {
        position: [sx, -0.57, 0.13],
        rotation: [Math.PI / 2, 0, 0],
        radialSegments: 12,
      }),
    );
  }
  analyzerPart.add(
    createPipe({
      points: [
        [-0.12, 0.1, -0.17],
        [-0.36, -0.06, -0.25],
        [-0.28, -0.32, -0.38],
        [-0.08, -0.4, -0.42],
      ],
      radius: 0.02,
      material: mats.rubber,
      tubularSegments: 24,
      radialSegments: 8,
      name: 'probe-hose',
    }).group,
  );
  setPartId(analyzerPart, 'exhaust-analyzer');
  group.add(analyzerPart);

  return group;
}

/** バッテリ比重計 / サーキット・テスタ / クーラント・テスタ工位（工作台） */
export function createElectricalStation(mats: MaterialSet): { group: THREE.Group; float: THREE.Object3D } {
  const group = new THREE.Group();
  group.name = 'electrical-station';

  const bench = createBench({
    width: 1.56,
    depth: 0.76,
    height: 0.8,
    topMaterial: mats.bench,
    legMaterial: mats.steelDark,
  });
  group.add(bench);

  // 蓄电池（台面 y = 0.84）
  const battery = createBattery({
    width: 0.44,
    height: 0.26,
    depth: 0.24,
    material: mats.plastic,
    terminalMaterial: mats.copper,
  });
  battery.position.set(-0.42, 0.84, 0.0);
  group.add(battery);

  // バッテリ比重計（玻璃管 + 电解液 + 浮子 + 橡胶球）
  const hydrometer = new THREE.Group();
  hydrometer.name = 'battery-hydrometer';
  hydrometer.position.set(0.06, 0.84, 0.04);
  hydrometer.add(
    createCylinderMesh(0.05, 0.05, 0.3, mats.glass, { position: [0, 0.16, 0], radialSegments: 16, name: 'hydrometer-tube' }),
  );
  hydrometer.add(
    createCylinderMesh(0.036, 0.036, 0.2, mats.coolant, {
      position: [0, 0.12, 0],
      radialSegments: 12,
      name: 'electrolyte',
    }),
  );
  const floatObj = new THREE.Group();
  floatObj.name = 'hydrometer-float';
  floatObj.add(createSphereMesh(0.042, mats.copper, { position: [0, 0.12, 0], segments: 12 }));
  floatObj.add(createCylinderMesh(0.012, 0.012, 0.12, mats.chrome, { position: [0, 0.2, 0], radialSegments: 8 }));
  hydrometer.add(floatObj);
  hydrometer.add(createSphereMesh(0.06, mats.rubber, { position: [0, 0.34, 0], segments: 12 }));
  setPartId(hydrometer, 'hydrometer');
  group.add(hydrometer);

  // サーキット・テスタ（万用表 + 红黑表笔）
  const tester = new THREE.Group();
  tester.name = 'circuit-tester';
  tester.position.set(-0.18, 0.84, -0.26);
  tester.add(createBoxMesh([0.24, 0.07, 0.16], mats.plastic, { position: [0, 0.035, 0] }));
  tester.add(createBoxMesh([0.2, 0.02, 0.12], mats.darkMetal, { position: [0, 0.075, 0] }));
  tester.add(
    createCylinderMesh(0.04, 0.04, 0.03, mats.aluminum, { position: [0, 0.09, 0], radialSegments: 14 }),
  );
  tester.add(
    createPipe({
      points: [
        [0.11, 0.04, 0.06],
        [0.3, 0.055, 0.13],
        [0.46, 0.025, 0.17],
      ],
      radius: 0.008,
      material: mats.warning,
      tubularSegments: 16,
      radialSegments: 6,
      name: 'lead-red',
    }).group,
  );
  tester.add(
    createPipe({
      points: [
        [-0.1, 0.04, -0.04],
        [-0.28, 0.03, -0.1],
        [-0.44, 0.02, -0.14],
      ],
      radius: 0.008,
      material: mats.rubber,
      tubularSegments: 16,
      radialSegments: 6,
      name: 'lead-black',
    }).group,
  );
  tester.add(
    createCylinderMesh(0.014, 0.014, 0.14, mats.copper, {
      rotation: [0, 0, Math.PI / 2],
      position: [0.5, 0.02, 0.17],
      radialSegments: 8,
    }),
  );
  setPartId(tester, 'circuit-tester');
  group.add(tester);

  // クーラント・テスタ（屈折式冰点仪示意：目镜 + 棱镜盖板）
  const coolant = new THREE.Group();
  coolant.name = 'coolant-tester';
  coolant.position.set(0.5, 0.84, -0.24);
  coolant.add(createBoxMesh([0.28, 0.05, 0.09], mats.steelDark, { position: [0, 0.03, 0] }));
  coolant.add(
    createCylinderMesh(0.036, 0.036, 0.09, mats.plastic, {
      position: [0.15, 0.07, 0],
      rotation: [Math.PI / 2, 0, 0],
      radialSegments: 14,
    }),
  );
  coolant.add(createBoxMesh([0.1, 0.02, 0.09], mats.glass, { position: [-0.08, 0.07, 0] }));
  coolant.add(
    createCylinderMesh(0.03, 0.03, 0.04, mats.chrome, {
      position: [-0.14, 0.06, 0],
      rotation: [Math.PI / 2, 0, 0],
      radialSegments: 12,
    }),
  );
  setPartId(coolant, 'coolant-tester');
  group.add(coolant);

  return { group, float: floatObj };
}
