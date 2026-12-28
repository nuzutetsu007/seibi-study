/**
 * elec-01 電気の基礎とバッテリ（电学基础与蓄电池）
 *
 * 3D 场景：左侧为铅蓄电池剖面（6 单格 / 正極 PbO₂ / 負極 Pb / 電解液 / 端子），
 * 右侧为并联回路板：电池 → 开关 → 3 条并联支路（ランプ / LED＋抵抗 / 抵抗）→ 电流表 → 回电池。
 * 参数 switchOn / load / voltage 驱动电流、亮度、电流表读数与电子流。
 * 内容只复述 ch06-electrical.ts 中 elec-01 正文已有结论。
 */
import * as THREE from 'three';
import {
  createBackWall,
  createBoxMesh,
  createCylinderMesh,
  createFlow,
  createGauge,
  createGlowMaterial,
  createLamp,
  createLed,
  createMaterials,
  createPlate,
  createPlatform,
  defineScene,
  disposeMaterials,
  disposeObject,
  setPartId,
  type LampHandle,
  type SceneDefinition,
  type SceneInstance,
  type SceneParams,
  type Vec3Tuple,
} from '../../kit';
import { approach, clamp, createWire, setLampLevel } from './elec-a';

/* 各支路的串联电阻（示意值，只用于演示 I = V ÷ R 与亮度变化，正文未给数值） */
const LOAD_R: Record<string, number> = { lamp: 12, led: 24, resistor: 6 };
const LOAD_COLOR: Record<string, number> = { lamp: 0xffd27a, led: 0x4ade80, resistor: 0x58c4dc };

const scene: SceneDefinition = defineScene({
  id: 'elec-01',
  titleJa: '電気の基礎とバッテリ',
  titleZh: '电学基础与蓄电池',
  camera: { position: [3.9, 2.5, 4.9], target: [0.2, 1.25, -0.3], fov: 45 },
  presets: [
    { id: 'overview', label: '全体', position: [3.9, 2.5, 4.9], target: [0.2, 1.25, -0.3] },
    { id: 'battery', label: 'バッテリ断面', position: [-0.9, 2.0, 2.5], target: [-1.45, 1.05, 0.05] },
    { id: 'circuit', label: '回路ボード', position: [1.5, 1.9, 2.3], target: [0.85, 1.35, -1.0] },
  ],
  params: [
    {
      key: 'switchOn',
      kind: 'toggle',
      label: 'スイッチ',
      description: '回路のスイッチを開閉する。閉じると電流が流れ、ランプ / LED が点き、電流計が振れる。',
      defaultValue: true,
    },
    {
      key: 'load',
      kind: 'select',
      label: '負荷',
      description: '回路に接続する負荷を選ぶ（ランプ / LED＋抵抗 / 抵抗）。抵抗が小さいほど電流が大きくなる。',
      defaultValue: 'lamp',
      options: [
        { value: 'lamp', label: 'ランプ' },
        { value: 'led', label: 'LED＋抵抗' },
        { value: 'resistor', label: '抵抗' },
      ],
    },
    {
      key: 'voltage',
      kind: 'slider',
      label: '電圧',
      description: 'バッテリの電圧（V）。I = V ÷ R に従って電流と明るさが変わる。',
      defaultValue: 12,
      min: 6,
      max: 14,
      step: 1,
      unit: 'V',
    },
  ],
  hotspots: [
    {
      id: 'battery',
      labelJa: '鉛バッテリ',
      labelZh: '铅蓄电池',
      labelEn: 'lead-acid battery',
      description:
        '車には鉛バッテリが使われ、6 つのセルを直列につないで 12V にしている。1 セルは約 2V。',
      position: [-1.45, 1.5, 0.35],
    },
    {
      id: 'plates',
      labelJa: '極板（正極・負極）',
      labelZh: '极板（正极·负极）',
      description:
        '正極は二酸化鉛（PbO₂）、負極は鉛（Pb）。放電すると両方とも硫酸鉛に変わり、充電すると元に戻る。',
      position: [-1.45, 0.88, 0.05],
      followPart: true,
    },
    {
      id: 'electrolyte',
      labelJa: '電解液',
      labelZh: '电解液',
      description:
        '電解液は希硫酸。放電すると比重が下がり、充電すると上がる（満充電で約 1.26〜1.28）。',
      position: [-1.45, 0.74, 0.05],
      followPart: true,
    },
    {
      id: 'terminal',
      labelJa: '端子',
      labelZh: '端子',
      description:
        '点検では端子の緩みや腐食（白い粉）を確認する。端子から回路へ電流が流れる。',
      position: [-1.11, 1.42, 0.05],
      followPart: true,
    },
    {
      id: 'switch',
      labelJa: 'スイッチ',
      labelZh: '开关',
      description:
        'バッテリ → スイッチ → 負荷 → アースの順の回路。スイッチを閉じると電流が流れる。',
      position: [-0.33, 1.75, -0.95],
      followPart: true,
    },
    {
      id: 'lamp',
      labelJa: 'ランプ',
      labelZh: '灯泡',
      description:
        '車の灯は並列につながれているので、1 つ切れても他の灯は点灯したままである。',
      position: [0.9, 1.75, -0.93],
      followPart: true,
    },
    {
      id: 'led',
      labelJa: 'LED',
      labelZh: 'LED',
      description: '電流が流れると光る。明るさは流れる電流の大きさを表す。',
      position: [0.85, 1.35, -0.93],
      followPart: true,
    },
    {
      id: 'resistor',
      labelJa: '抵抗',
      labelZh: '电阻',
      description:
        '電気の流れにくさを表す。直列につなぐと電流はどこでも同じで、電圧と抵抗はそれぞれの和になる。',
      position: [0.95, 0.95, -0.93],
      followPart: true,
    },
    {
      id: 'loop',
      labelJa: '回路（電流）',
      labelZh: '回路（电流）',
      description:
        '電圧は電気を押す力、電流は流れる電気の量、抵抗は流れにくさ。関係はオームの法則 I = V ÷ R。',
      position: [0.25, 1.2, -0.95],
    },
    {
      id: 'ammeter',
      labelJa: '電流計',
      labelZh: '电流表',
      description: '回路に流れる電流（A）を示す。電圧が高いほど、抵抗が小さいほど大きくなる。',
      position: [2.15, 1.6, -1.04],
    },
  ],
  steps: [
    {
      id: 'step-overview',
      label: '全体を見る',
      captionZh:
        '电气的基本量是电压（V）、电流（A）和电阻（Ω）：电压是推动电的力，电流是流动的电量，电阻是电流难以通过的程度。',
      captionJa: '電気の基本量は電圧（V）・電流（A）・抵抗（Ω）。バッテリ → スイッチ → 負荷 → 回路の順に見る。',
      presetId: 'overview',
      params: { switchOn: true, load: 'lamp', voltage: 12 },
      highlight: ['battery', 'lamp'],
    },
    {
      id: 'step-battery',
      label: '鉛バッテリの構造',
      captionZh:
        '正极是二氧化铅（PbO₂），负极是铅（Pb），电解液是稀硫酸。每个单格约 2V，6 个单格串联成 12V。',
      captionJa: '正極は二酸化鉛、負極は鉛、電解液は希硫酸。1 セル約 2V を 6 つ直列にして 12V にする。',
      presetId: 'battery',
      params: { switchOn: true, load: 'lamp', voltage: 12 },
      highlight: ['electrolyte', 'plates', 'terminal'],
    },
    {
      id: 'step-switch-off',
      label: 'スイッチを開く',
      captionZh: '把开关断开：电流表回到零，灯熄灭，电子流停止。',
      captionJa: 'スイッチを開くと電流が止まり、ランプが消えて電流計が 0 になる。',
      presetId: 'circuit',
      params: { switchOn: false, load: 'lamp', voltage: 12 },
      highlight: ['switch', 'ammeter', 'loop'],
    },
    {
      id: 'step-resistor',
      label: '抵抗を変える',
      captionZh:
        '把负载换成电阻：电阻变小则电流变大，电流表读数上升。关系式为 I = V ÷ R（欧姆定律）。',
      captionJa: '負荷を抵抗に変える。抵抗が小さいほど電流が増え、電流計の針が上がる（I = V ÷ R）。',
      presetId: 'circuit',
      params: { switchOn: true, load: 'resistor', voltage: 12 },
      highlight: ['resistor', 'ammeter'],
    },
    {
      id: 'step-voltage',
      label: '電圧を下げる',
      captionZh: '把电压从 12V 降到 6V：电流和亮度随之下降，说明电压是推动电流的力。',
      captionJa: '電圧を 12V から 6V に下げると、電流と明るさが下がる。',
      presetId: 'overview',
      params: { switchOn: true, load: 'lamp', voltage: 6 },
      highlight: ['ammeter', 'battery'],
    },
  ],

  build(ctx): SceneInstance {
    void ctx;
    const mats = createMaterials();
    const root = new THREE.Group();
    root.name = 'elec-01-root';

    /* ---------------- 平台 / 背墙 / 回路板 ---------------- */
    root.add(createPlatform({ width: 5.4, depth: 3.2 }));
    root.add(
      createBackWall({
        width: 5.0,
        height: 2.1,
        thickness: 0.08,
        position: [0, 1.15, -1.15],
        material: mats.bench,
      }),
    );
    // 回路板（x -0.75..1.72, y 0.72..2.0）
    root.add(
      createBoxMesh([2.47, 1.28, 0.06], mats.bench, {
        position: [0.485, 1.36, -1.05],
        name: 'circuit-board',
      }),
    );

    /* ---------------- 铅蓄电池剖面 ---------------- */
    const stand = createBoxMesh([1.3, 0.62, 0.9], mats.bench, {
      position: [-1.45, 0.31, 0.05],
      name: 'battery-stand',
    });
    root.add(stand);

    const battery = new THREE.Group();
    battery.name = 'lead-battery';
    battery.position.set(-1.45, 0.62, 0.05);
    root.add(battery);

    const W = 1.05;
    const H = 0.62;
    const D = 0.66;
    const cellW = W / 6;

    // 透明外壳（剖面）与底座 / 上框
    const shell = createBoxMesh([W, H, D], mats.cutaway, {
      position: [0, H / 2, 0],
      name: 'battery-shell',
    });
    setPartId(shell, 'battery');
    battery.add(shell);
    const base = createBoxMesh([W + 0.05, 0.05, D + 0.05], mats.plastic, {
      position: [0, 0.025, 0],
      name: 'battery-base',
    });
    setPartId(base, 'battery');
    battery.add(base);
    for (const z of [-D / 2, D / 2]) {
      const rail = createBoxMesh([W + 0.07, 0.045, 0.05], mats.plastic, {
        position: [0, H, z],
        name: 'battery-rim',
      });
      setPartId(rail, 'battery');
      battery.add(rail);
    }
    for (const x of [-W / 2, W / 2]) {
      const rail = createBoxMesh([0.05, 0.045, D + 0.07], mats.plastic, {
        position: [x, H, 0],
        name: 'battery-rim',
      });
      setPartId(rail, 'battery');
      battery.add(rail);
    }
    // 5 块隔板 → 6 个单格
    for (let i = 1; i < 6; i++) {
      const wall = createBoxMesh([0.022, H * 0.86, D * 0.94], mats.plastic, {
        position: [-W / 2 + i * cellW, H * 0.43, 0],
        name: 'cell-wall',
      });
      setPartId(wall, 'battery');
      battery.add(wall);
    }

    // 电枢（极板）组：每格 4 片，正负交替
    const plates = new THREE.Group();
    plates.name = 'plates';
    plates.position.set(0, H * 0.38, 0);
    battery.add(plates);
    for (let c = 0; c < 6; c++) {
      const cx = -W / 2 + cellW * (c + 0.5);
      for (let p = 0; p < 4; p++) {
        const isPositive = p % 2 === 0;
        plates.add(
          createBoxMesh([0.018, H * 0.6, D * 0.56], isPositive ? mats.copper : mats.steel, {
            position: [cx + (p - 1.5) * 0.03, 0, 0],
            name: isPositive ? 'plate-positive' : 'plate-negative',
          }),
        );
      }
    }
    setPartId(plates, 'plates');

    // 电解液（半透明）
    const electrolyteMat = createGlowMaterial(0x6fbfe0, 0.3, { opacity: 0.4, transparent: true });
    electrolyteMat.depthWrite = false;
    const electrolyte = new THREE.Group();
    electrolyte.name = 'electrolyte';
    electrolyte.position.set(0, H * 0.16, 0);
    electrolyte.add(
      createBoxMesh([W * 0.95, H * 0.3, D * 0.86], electrolyteMat, {
        position: [0, 0, 0],
        name: 'electrolyte-box',
      }),
    );
    battery.add(electrolyte);
    setPartId(electrolyte, 'electrolyte');

    // 端子（正极在 +x 一侧，先加入便于 followPart 取正极）
    const makeTerminal = (x: number, isPositive: boolean): THREE.Group => {
      const g = new THREE.Group();
      g.name = isPositive ? 'terminal-positive' : 'terminal-negative';
      g.position.set(x, H, 0);
      g.add(
        createCylinderMesh(0.075, 0.075, 0.03, mats.plastic, {
          position: [0, 0.02, 0],
          radialSegments: 14,
          name: 'terminal-ring',
        }),
      );
      g.add(
        createCylinderMesh(0.045, 0.045, 0.14, mats.copper, {
          position: [0, 0.1, 0],
          radialSegments: 12,
          name: 'terminal-post',
        }),
      );
      g.add(
        createCylinderMesh(0.058, 0.058, 0.035, isPositive ? mats.warning : mats.darkMetal, {
          position: [0, 0.185, 0],
          radialSegments: 12,
          name: 'terminal-cap',
        }),
      );
      return g;
    };
    const posTerm = makeTerminal(W * 0.32, true);
    const negTerm = makeTerminal(-W * 0.32, false);
    battery.add(posTerm);
    battery.add(negTerm);
    setPartId(posTerm, 'terminal');
    setPartId(negTerm, 'terminal');

    /* ---------------- 回路导线（并联 3 条支路） ---------------- */
    const WZ = -0.985; // 回路板前表面的导线平面
    const busL = 0.25;
    const busR = 1.45;
    const yLamp = 1.75;
    const yLed = 1.35;
    const yRes = 0.95;
    const yRet = 0.82;

    // 主回路：电池 + → 开关 → 左母线
    root.add(
      createWire(
        [
          [-1.114, 1.38, 0.05],
          [-1.114, 1.58, -0.42],
          [-0.95, yLamp, -0.97],
          [-0.55, yLamp, WZ],
        ],
        mats.steel,
        { radius: 0.022 },
      ),
    );
    root.add(
      createWire(
        [
          [-0.09, yLamp, WZ],
          [busL, yLamp, WZ],
        ],
        mats.steel,
        { radius: 0.022 },
      ),
    );
    root.add(
      createWire(
        [
          [busL, yLamp, WZ],
          [busL, yRes, WZ],
        ],
        mats.steel,
        { radius: 0.022 },
      ),
    );
    // 右母线 + 回线：右母线 → 回线 → 电池 −
    root.add(
      createWire(
        [
          [busR, yLamp, WZ],
          [busR, yRes, WZ],
        ],
        mats.steel,
        { radius: 0.022 },
      ),
    );
    root.add(
      createWire(
        [
          [busR, yRes, WZ],
          [busR, yRet, WZ],
          [-1.0, yRet, WZ],
          [-1.72, yRet, -0.95],
          [-1.786, 1.2, -0.42],
          [-1.786, 1.38, 0.05],
        ],
        mats.steel,
        { radius: 0.022, tubularSegments: 48 },
      ),
    );

    // 支路导线材质（各自独立，未接入的支路变暗）
    const branchMats: Record<string, THREE.MeshStandardMaterial> = {
      lamp: mats.steel.clone(),
      led: mats.steel.clone(),
      resistor: mats.steel.clone(),
    };
    branchMats.lamp.name = 'wire-lamp';
    branchMats.led.name = 'wire-led';
    branchMats.resistor.name = 'wire-resistor';

    // ランプ支路
    root.add(createWire([[busL, yLamp, WZ], [0.58, yLamp, WZ]], branchMats.lamp, { radius: 0.02 }));
    root.add(createWire([[1.22, yLamp, WZ], [busR, yLamp, WZ]], branchMats.lamp, { radius: 0.02 }));
    // LED＋抵抗支路
    root.add(createWire([[busL, yLed, WZ], [0.77, yLed, WZ]], branchMats.led, { radius: 0.02 }));
    root.add(createWire([[0.93, yLed, WZ], [1.12, yLed, WZ]], branchMats.led, { radius: 0.02 }));
    root.add(createWire([[1.3, yLed, WZ], [busR, yLed, WZ]], branchMats.led, { radius: 0.02 }));
    // 抵抗支路
    root.add(createWire([[busL, yRes, WZ], [0.66, yRes, WZ]], branchMats.resistor, { radius: 0.02 }));
    root.add(createWire([[1.24, yRes, WZ], [busR, yRes, WZ]], branchMats.resistor, { radius: 0.02 }));

    /* ---------------- 开关（杠杆可摆动） ---------------- */
    const switchGroup = new THREE.Group();
    switchGroup.name = 'switch';
    switchGroup.position.set(-0.32, yLamp, -0.96);
    switchGroup.add(
      createBoxMesh([0.36, 0.15, 0.07], mats.plastic, { position: [0, 0, 0], name: 'switch-base' }),
    );
    for (const x of [-0.175, 0.175]) {
      switchGroup.add(
        createCylinderMesh(0.032, 0.032, 0.1, mats.copper, {
          position: [x, 0, 0.06],
          rotation: [Math.PI / 2, 0, 0],
          radialSegments: 10,
          name: 'switch-post',
        }),
      );
    }
    const lever = new THREE.Group();
    lever.name = 'switch-lever';
    lever.position.set(-0.175, 0, 0.1);
    lever.add(
      createBoxMesh([0.37, 0.055, 0.05], mats.chrome, {
        position: [0.185, 0, 0],
        name: 'lever-bar',
      }),
    );
    lever.add(
      createCylinderMesh(0.04, 0.04, 0.06, mats.warning, {
        position: [0.37, 0.03, 0.02],
        rotation: [Math.PI / 2, 0, 0],
        radialSegments: 10,
        name: 'lever-knob',
      }),
    );
    switchGroup.add(lever);
    root.add(switchGroup);
    setPartId(switchGroup, 'switch');

    /* ---------------- 支路负载 ---------------- */
    // ランプ
    const lampGroup = new THREE.Group();
    lampGroup.name = 'lamp';
    lampGroup.position.set(0.9, yLamp, -0.94);
    lampGroup.add(
      createCylinderMesh(0.075, 0.075, 0.09, mats.steelDark, {
        position: [0, 0, -0.04],
        rotation: [Math.PI / 2, 0, 0],
        radialSegments: 14,
        name: 'lamp-socket',
      }),
    );
    const lampHandle: LampHandle = createLamp({
      color: 0xffe28a,
      radius: 0.09,
      on: true,
      intensity: 1.9,
      name: 'lamp-bulb',
    });
    lampHandle.group.position.set(0, 0, 0.03);
    lampGroup.add(lampHandle.group);
    root.add(lampGroup);
    setPartId(lampGroup, 'lamp');

    // LED＋小抵抗
    const ledGroup = new THREE.Group();
    ledGroup.name = 'led-branch';
    ledGroup.position.set(0.95, yLed, -0.95);
    ledGroup.add(
      createCylinderMesh(0.055, 0.055, 0.07, mats.plastic, {
        position: [-0.1, 0, -0.02],
        rotation: [Math.PI / 2, 0, 0],
        radialSegments: 12,
        name: 'led-base',
      }),
    );
    const ledHandle: LampHandle = createLed({
      color: 0x4ade80,
      radius: 0.05,
      on: true,
      intensity: 1.8,
      name: 'led',
    });
    ledHandle.group.position.set(-0.1, 0, 0.03);
    ledGroup.add(ledHandle.group);
    // 小抵抗（LED 支路）
    ledGroup.add(
      createCylinderMesh(0.035, 0.035, 0.2, mats.castIron, {
        position: [0.25, 0, 0],
        rotation: [0, 0, Math.PI / 2],
        radialSegments: 10,
        name: 'led-resistor-body',
      }),
    );
    ledGroup.add(
      createCylinderMesh(0.038, 0.038, 0.03, mats.warning, {
        position: [0.22, 0, 0],
        rotation: [0, 0, Math.PI / 2],
        radialSegments: 10,
        name: 'led-resistor-band',
      }),
    );
    root.add(ledGroup);
    setPartId(ledGroup, 'led');

    // 主抵抗
    const resistorGroup = new THREE.Group();
    resistorGroup.name = 'resistor-branch';
    resistorGroup.position.set(0.95, yRes, -0.95);
    resistorGroup.add(
      createCylinderMesh(0.062, 0.062, 0.46, mats.castIron, {
        position: [0, 0, 0],
        rotation: [0, 0, Math.PI / 2],
        radialSegments: 14,
        name: 'resistor-body',
      }),
    );
    for (const [bx, c] of [
      [-0.12, 0x8b5cf6],
      [0, 0x58c4dc],
      [0.12, 0xf5a524],
    ] as [number, number][]) {
      resistorGroup.add(
        createCylinderMesh(0.066, 0.066, 0.035, createGlowMaterial(c, 0.15), {
          position: [bx, 0, 0],
          rotation: [0, 0, Math.PI / 2],
          radialSegments: 14,
          name: 'resistor-band',
        }),
      );
    }
    root.add(resistorGroup);
    setPartId(resistorGroup, 'resistor');

    /* ---------------- 電流計 + 説明板 ---------------- */
    const gauge = createGauge({
      title: '電流',
      unit: 'A',
      min: 0,
      max: 3,
      value: 1,
      mode: 'dial',
      ranges: [
        { to: 1, color: '#4ade80' },
        { to: 2.2, color: '#58c4dc' },
        { to: 3, color: '#f5a524' },
      ],
      width: 0.82,
      position: [2.15, 1.6, -1.06],
    });
    root.add(gauge.group);

    const plate = createPlate({
      title: 'オームの法則',
      lines: ['電圧 V：電気を押す力', '電流 A：流れる電気の量', '抵抗 Ω：流れにくさ', 'I = V ÷ R'],
      width: 1.4,
      lamp: 'cyan',
      position: [-1.7, 1.78, -1.08],
    });
    root.add(plate.group);

    /* ---------------- 电子流（每支路一条闭合回路） ---------------- */
    const loopBase: Vec3Tuple[] = [
      [-1.114, 1.38, 0.05],
      [-1.114, 1.58, -0.42],
      [-0.95, yLamp, -0.97],
      [-0.55, yLamp, WZ],
      [-0.32, yLamp, WZ],
      [busL, yLamp, WZ],
    ];
    const loopTail: Vec3Tuple[] = [
      [busR, yRes, WZ],
      [busR, yRet, WZ],
      [-1.0, yRet, WZ],
      [-1.72, yRet, -0.95],
      [-1.786, 1.2, -0.42],
      [-1.786, 1.38, 0.05],
    ];
    const flows: Record<string, ReturnType<typeof createFlow>> = {
      lamp: createFlow({
        paths: [
          [
            ...loopBase,
            [0.58, yLamp, WZ],
            [0.9, yLamp, WZ],
            [1.22, yLamp, WZ],
            [busR, yLamp, WZ],
            ...loopTail,
          ],
        ],
        color: LOAD_COLOR.lamp,
        count: 18,
        size: 0.055,
        speed: 0.3,
        closed: true,
      }),
      led: createFlow({
        paths: [
          [
            ...loopBase,
            [0.77, yLed, WZ],
            [0.95, yLed, WZ],
            [1.3, yLed, WZ],
            [busR, yLed, WZ],
            ...loopTail,
          ],
        ],
        color: LOAD_COLOR.led,
        count: 18,
        size: 0.055,
        speed: 0.3,
        closed: true,
      }),
      resistor: createFlow({
        paths: [
          [
            ...loopBase,
            [0.66, yRes, WZ],
            [0.95, yRes, WZ],
            [1.24, yRes, WZ],
            ...loopTail,
          ],
        ],
        color: LOAD_COLOR.resistor,
        count: 18,
        size: 0.055,
        speed: 0.3,
        closed: true,
      }),
    };
    for (const key of Object.keys(flows)) root.add(flows[key].group);

    /* ---------------- 帧更新 ---------------- */
    let leverAngle = 0;
    let lastLampMode = '';

    const update = (dt: number, elapsed: number, params: SceneParams): void => {
      const on = params.switchOn !== false;
      const load = String(params.load ?? 'lamp');
      const voltage = clamp(Number(params.voltage ?? 12), 6, 14);
      const resistance = LOAD_R[load] ?? LOAD_R.lamp;
      const current = on ? voltage / resistance : 0;

      // 开关杠杆
      leverAngle = approach(leverAngle, on ? 0 : -0.62, dt);
      lever.rotation.z = leverAngle;

      // 电流表
      gauge.update(current);

      // 灯 / LED 亮度
      const lampLevel = on && load === 'lamp' ? clamp(current / 1.1, 0.15, 1) : 0;
      const ledLevel = on && load === 'led' ? clamp(current / 0.7, 0.2, 1) : 0;
      setLampLevel(lampHandle, lampLevel, 0xffe28a, 2.2);
      setLampLevel(ledHandle, ledLevel, 0x4ade80, 2.0);

      // 支路导线：接入的变亮，其余变暗
      for (const key of Object.keys(branchMats)) {
        const active = on && key === load;
        branchMats[key].color.setHex(active ? 0xb9c4d0 : 0x3a424c);
        branchMats[key].emissive.setHex(active ? 0x1a2430 : 0x000000);
      }

      // 电子流
      for (const key of Object.keys(flows)) {
        const active = on && key === load;
        flows[key].setVisible(active);
        if (active) flows[key].update(elapsed, 0.35 + clamp(current / 2.2, 0, 1.6));
      }

      // 说明板指示灯
      const mode = on ? 'cyan' : 'off';
      if (mode !== lastLampMode) {
        plate.setLamp(mode);
        lastLampMode = mode;
      }
    };

    update(0, 0, {});

    return {
      root,
      update,
      dispose(): void {
        for (const key of Object.keys(flows)) flows[key].dispose();
        gauge.dispose();
        plate.dispose();
        disposeMaterials(mats);
        disposeObject(root);
      },
    };
  },
});

export default scene;
