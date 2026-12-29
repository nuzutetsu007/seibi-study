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
  createFlow,
  createGauge,
  createGlowMaterial,
  createLamp,
  createLed,
  createMaterials,
  createPlate,
  defineScene,
  disposeMaterials,
  disposeObject,
  loadScultaModel,
  setPartId,
  type LampHandle,
  type SceneDefinition,
  type SceneInstance,
  type SceneParams,
  type Vec3Tuple,
} from '../../kit';
import { approach, clamp, setLampLevel } from './elec-a';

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

  async build(ctx): Promise<SceneInstance> {
    const mats = createMaterials();

    /* ---------------- 自定义材质（模型内自定义材质 key → three 材质） ---------------- */
    const electrolyteMat = createGlowMaterial(0x6fbfe0, 0.3, { opacity: 0.4, transparent: true });
    electrolyteMat.depthWrite = false;
    const bandMats = {
      band_violet: createGlowMaterial(0x8b5cf6, 0.15),
      band_cyan: createGlowMaterial(0x58c4dc, 0.15),
      band_amber: createGlowMaterial(0xf5a524, 0.15),
    };
    // 支路导线材质（各自独立，未接入的支路变暗）
    const branchMats: Record<string, THREE.MeshStandardMaterial> = {
      lamp: mats.steel.clone(),
      led: mats.steel.clone(),
      resistor: mats.steel.clone(),
    };
    branchMats.lamp.name = 'wire-lamp';
    branchMats.led.name = 'wire-led';
    branchMats.resistor.name = 'wire-resistor';

    /* ---------------- Sculta 模型：工位 + 电池剖面 + 回路板 + 配线 + 支路负载 ---------------- */
    const model = await loadScultaModel('elec-01', {
      mats,
      rootName: 'elec-01-root',
      materials: {
        electrolyte: electrolyteMat,
        wire_lamp: branchMats.lamp,
        wire_led: branchMats.led,
        wire_resistor: branchMats.resistor,
        ...bandMats,
      },
      bindings: {
        battery: 'battery',
        plates: 'plates',
        electrolyte: 'electrolyte',
        terminal: 'terminal',
        terminal_neg: 'terminal',
        switch: 'switch',
        switch_lever: { pivot: [-0.495, 1.75, -0.86], noPartId: true },
        lamp: 'lamp',
        led: 'led',
        resistor: 'resistor',
      },
      hotspots: ctx.hotspots,
    });
    const root = model.root;
    const lever = model.find('switch_lever');

    /* ---------------- 灯泡 / LED（动态发光，保留在 three.js） ---------------- */
    const lampHandle: LampHandle = createLamp({
      color: 0xffe28a,
      radius: 0.09,
      on: true,
      intensity: 1.9,
      name: 'lamp-bulb',
    });
    lampHandle.group.position.set(0.9, 1.75, -0.91);
    setPartId(lampHandle.group, 'lamp');
    root.add(lampHandle.group);

    const ledHandle: LampHandle = createLed({
      color: 0x4ade80,
      radius: 0.05,
      on: true,
      intensity: 1.8,
      name: 'led',
    });
    ledHandle.group.position.set(0.85, 1.35, -0.92);
    setPartId(ledHandle.group, 'led');
    root.add(ledHandle.group);

    /* ---------------- 電流計 + 説明板（CanvasTexture，动态读数） ---------------- */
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

    /* ---------------- 电子流（每支路一条闭合回路，Points 粒子） ---------------- */
    const WZ = -0.985; // 回路板前表面的导线平面
    const busL = 0.25;
    const busR = 1.45;
    const yLamp = 1.75;
    const yLed = 1.35;
    const yRes = 0.95;
    const yRet = 0.82;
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
        for (const mat of [electrolyteMat, ...Object.values(bandMats), ...Object.values(branchMats)]) {
          mat.dispose();
        }
        disposeObject(root);
      },
    };
  },
});

export default scene;
