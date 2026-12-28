/**
 * mat-02 潤滑油とグリース —— 机油瓶 / 油桶 + 粘度演示装置（傾斜管）+ グリースガン + 車輪軸受。
 *
 * 只复述 ch08-materials.ts 中 mat-02 正文已有结论：潤滑油の働き、基油（鉱物油/合成油）、
 * 粘度とSAE粘度等級・粘度指数、グリースの構成と使用部位、劣化と廃油。不新增考点。
 */
import * as THREE from 'three';
import {
  createBackWall,
  createBoxMesh,
  createCylinderMesh,
  createFlow,
  createGauge,
  createGlowMaterial,
  createMaterials,
  createSphereMesh,
  createTorusMesh,
  createTubeMesh,
  defineScene,
  disposeMaterials,
  disposeObject,
  setPartId,
  type SceneDefinition,
  type SceneInstance,
  type SceneParams,
} from '../../kit';
import { benchPoint, clamp01, createFluidContainer, createReadoutBoard, createWorkStation } from './mat-a/common';

type OilKey = 'mineral' | 'synthetic';

interface OilSpec {
  plateTitle: string;
  plateLines: string[];
  /** 粘度（0–100 の模式値）：温度 T℃ で算出 */
  viscosityAt(temperature: number): number;
}

const OILS: Record<OilKey, OilSpec> = {
  mineral: {
    plateTitle: 'SAE 5W-30・鉱物油',
    plateLines: [
      '鉱物油：原油から精製する',
      'SAE 5W-30 のように表す',
      'Wは低温（Winter）を表す',
      'W前の数字が小さいほど低温で流れやすい',
      '後ろの数字が大きいほど高温で粘度が高い',
      'エンジンは指定粘度のオイルを使う',
    ],
    // 低温で粘度が高く、温度が上がるほど下がる（変化が大きい）
    viscosityAt: (t) => 100 - 0.8 * t,
  },
  synthetic: {
    plateTitle: 'SAE 5W-30・合成油',
    plateLines: [
      '合成油：化学的に合成する',
      '温度変化に強く、寿命が長い',
      '（価格は高くなる）',
      'SAE 5W-30 のように表す',
      '粘度指数が高いほど温度で粘度が変わりにくい',
      'エンジンは指定粘度のオイルを使う',
    ],
    // 温度が変わっても粘度が変わりにくい（粘度指数が高い）
    viscosityAt: (t) => 80 - 0.55 * t,
  },
};

/** 油色（エンジンオイル） */
const OIL_COLOR = 0xf5a524;

const scene: SceneDefinition = defineScene({
  id: 'mat-02',
  titleJa: '潤滑油とグリース',
  titleZh: '润滑油与润滑脂',
  camera: { position: [3.9, 2.9, 5.2], target: [0, 1.05, -1.0], fov: 45 },
  presets: [
    { id: 'overview', label: '全体', position: [3.9, 2.9, 5.2], target: [0, 1.05, -1.0] },
    { id: 'viscosity-closeup', label: '粘度装置の近接', position: [1.9, 1.65, 1.5], target: [0.9, 1.3, -1.1] },
    { id: 'grease-closeup', label: 'グリース側の近接', position: [-1.2, 1.35, 1.1], target: [-0.4, 1.15, -1.1] },
  ],
  params: [
    {
      key: 'oilType',
      kind: 'select',
      label: 'オイルの種類',
      description: '鉱物油（原油から精製）と合成油（化学的に合成）を切り替える。合成油は温度変化に強い。',
      defaultValue: 'mineral',
      options: [
        { value: 'mineral', label: '鉱物油' },
        { value: 'synthetic', label: '合成油' },
      ],
    },
    {
      key: 'temperature',
      kind: 'slider',
      label: 'オイルの温度',
      description: '温度が低いと粘度が高く流れにくく、温度が高いと粘度が低く流れやすい。',
      defaultValue: 40,
      min: 0,
      max: 100,
      step: 5,
      unit: '°C',
    },
  ],
  hotspots: [
    {
      id: 'engine-oil',
      labelJa: '潤滑油（エンジンオイル）',
      labelZh: '润滑油（机油）',
      labelEn: 'engine oil',
      description:
        '潤滑油は金属同士の間に油膜を作り、摩擦や摩耗を減らす。ほかに熱を運んで冷却する、汚れを分散させる、すき間を密封する、錆を防ぐ、衝撃をやわらげる働きもある。基油に添加剤を加えて作る。',
      position: [-1.35, 1.58, -1.1],
    },
    {
      id: 'viscosity',
      labelJa: '粘度',
      labelZh: '粘度',
      labelEn: 'viscosity',
      description:
        '粘度は油の流れにくさを表し、硬さの目安になる。温度が低いと粘度が高く流れにくく、温度が高いと粘度が低く流れやすい。粘度指数が高い油ほど、温度変化で粘度が変わりにくい。',
      position: [0.95, 1.62, -1.1],
    },
    {
      id: 'visc-temperature',
      labelJa: '温度と粘度',
      labelZh: '温度与粘度',
      labelEn: 'temperature',
      description:
        '温度を下げると粘度が上がって流れにくくなり、上げると粘度が下がって流れやすくなる。合成油は温度変化に強く、粘度が変わりにくい。',
      position: [-1.65, 2.66, -1.85],
    },
    {
      id: 'sae',
      labelJa: 'SAE粘度等級',
      labelZh: 'SAE 粘度等级',
      labelEn: 'SAE viscosity grade',
      description:
        'SAE粘度等級は「5W-30」のように表す。Wは低温（Winter）を意味し、Wの前の数字が小さいほど低温で流れやすい。後ろの数字が大きいほど高温で粘度が高い。粘度指数が高いほど温度変化で粘度が変わりにくい。',
      position: [0.62, 2.7, -1.85],
    },
    {
      id: 'grease',
      labelJa: 'グリース',
      labelZh: '润滑脂',
      labelEn: 'grease',
      description:
        'グリースは基油・増ちょう剤・添加剤からなる半固形状の潤滑剤。増ちょう剤（石けんなど）が網目のような構造を作り、基油を中に保持する。油のように流れないので、注油や点検をこまめにできない部位に使う。種類の違うグリースを混ぜると性能が落ちることがあり、指定品を使う。',
      position: [-0.55, 1.5, -1.1],
    },
    {
      id: 'bearing',
      labelJa: '車輪軸受',
      labelZh: '车轮轴承',
      labelEn: 'wheel bearing',
      description: 'グリースを使う部位の例：シャシ、車輪軸受、ボールジョイントなど。',
      position: [0.15, 1.26, -1.03],
    },
    {
      id: 'waste-oil',
      labelJa: '廃油',
      labelZh: '废油',
      labelEn: 'waste oil',
      description:
        '潤滑油やグリースは熱・酸素・水分・ごみで劣化する。油が黒く濁る、においが変わる、グリースが固くなる・油分が分離するのは劣化のサイン。廃油は捨てず、規定の容器に集めて適切に処理する。',
      position: [2.3, 0.98, -0.6],
    },
  ],
  steps: [
    {
      id: 'step-overview',
      label: '全体を見る',
      captionZh: '先看整体：机油瓶 → 粘度演示管 → 润滑油脂与轴承 → 废油桶。',
      captionJa: '全体を見る：オイル缶 → 粘度の装置 → グリースと軸受 → 廃油の順に確認する。',
      presetId: 'overview',
      params: { oilType: 'mineral', temperature: 40 },
      highlight: ['engine-oil', 'viscosity'],
    },
    {
      id: 'step-low-temp',
      label: '低温では粘度が高い',
      captionZh: '温度降到低温：粘度升高、流动变慢。SAE 的 W 前数字越小，低温下越容易流动。',
      captionJa: '温度が低いと粘度が高く流れにくい。Wの前の数字が小さいほど低温で流れやすい。',
      presetId: 'viscosity-closeup',
      params: { temperature: 5 },
      highlight: ['viscosity', 'visc-temperature'],
    },
    {
      id: 'step-high-temp',
      label: '高温では粘度が低い',
      captionZh: '温度升到高温：粘度降低、流动变快。SAE 后面的数字越大，高温下粘度越高。',
      captionJa: '温度が高いと粘度が低く流れやすい。後ろの数字が大きいほど高温で粘度が高い。',
      presetId: 'viscosity-closeup',
      params: { temperature: 95 },
      highlight: ['viscosity', 'visc-temperature'],
    },
    {
      id: 'step-synthetic',
      label: '合成油は温度に強い',
      captionZh:
        '合成油是化学合成的，耐温度变化、寿命长（价格更高）。粘度指数越高，温度变化时粘度越不容易改变。',
      captionJa: '合成油は化学的に合成し、温度変化に強く寿命が長い。粘度指数が高いほど粘度が変わりにくい。',
      presetId: 'overview',
      params: { oilType: 'synthetic', temperature: 20 },
      highlight: ['sae', 'engine-oil'],
    },
    {
      id: 'step-grease',
      label: 'グリースと軸受',
      captionZh:
        '润滑脂 = 基础油 + 增稠剂 + 添加剂，半固体；增稠剂形成网状结构保持基础油。因不流动，用于底盘、车轮轴承、球头销等不常加脂点检的部位。',
      captionJa: 'グリースは基油・増ちょう剤・添加剤からなる半固形状で、シャシや車輪軸受などに使う。',
      presetId: 'grease-closeup',
      params: { oilType: 'mineral', temperature: 40 },
      highlight: ['grease', 'bearing'],
    },
  ],

  build(ctx): SceneInstance {
    void ctx;
    const mats = createMaterials();
    const root = new THREE.Group();
    root.name = 'mat-02-root';

    /* ---------------- 工位 ---------------- */
    const station = createWorkStation({
      platformWidth: 6.2,
      platformDepth: 3.6,
      benchWidth: 3.6,
      benchDepth: 0.85,
      benchHeight: 0.85,
      benchX: 0,
      benchZ: -1.05,
    });
    root.add(station.group);
    root.add(createBackWall({ width: 6.6, height: 3.0, position: [0, 1.5, -2.1] }));

    /* ---------------- エンジンオイルの瓶 / 廃油ドラム ---------------- */
    const oilPos = benchPoint(station, -1.35, -0.05);
    const oilBottle = createFluidContainer({
      shape: 'bottle',
      radius: 0.18,
      height: 0.56,
      shellMaterial: mats.glass,
      color: OIL_COLOR,
      level: 0.7,
      name: 'oil-bottle',
    });
    oilBottle.group.position.set(oilPos[0], oilPos[1], oilPos[2]);
    oilBottle.group.add(
      createCylinderMesh(0.06, 0.075, 0.07, mats.plastic, { position: [0, 0.6, 0], radialSegments: 12, name: 'cap' }),
    );
    setPartId(oilBottle.group, 'engine-oil');
    root.add(oilBottle.group);

    const wastePos: [number, number, number] = [2.3, 0, -0.6];
    const wasteDrum = createFluidContainer({
      shape: 'drum',
      radius: 0.3,
      height: 0.75,
      shellMaterial: mats.steelDark,
      color: 0x4a3b2a,
      level: 0.5,
      name: 'waste-oil-drum',
    });
    wasteDrum.group.position.set(wastePos[0], wastePos[1], wastePos[2]);
    setPartId(wasteDrum.group, 'waste-oil');
    root.add(wasteDrum.group);

    /* ---------------- グリースガン（グリース + ノズル） ---------------- */
    const greaseMaterial = createGlowMaterial(0xd9c25a, 0.4);
    const greasePos = benchPoint(station, -0.55, -0.05);
    const greaseGun = new THREE.Group();
    greaseGun.name = 'grease-gun';
    greaseGun.position.set(greasePos[0], greasePos[1], greasePos[2]);
    greaseGun.add(
      createCylinderMesh(0.085, 0.085, 0.42, mats.steel, {
        position: [0, 0.24, 0],
        rotation: [0, 0, -0.32],
        radialSegments: 14,
        name: 'barrel',
      }),
    );
    greaseGun.add(createBoxMesh([0.12, 0.1, 0.13], mats.steelDark, { position: [-0.05, 0.45, 0], name: 'head' }));
    greaseGun.add(
      createBoxMesh([0.05, 0.26, 0.06], mats.plastic, {
        position: [0.17, 0.1, 0],
        rotation: [0, 0, -0.18],
        name: 'grip',
      }),
    );
    greaseGun.add(
      createBoxMesh([0.06, 0.2, 0.05], mats.plastic, {
        position: [-0.2, 0.14, 0],
        rotation: [0, 0, 0.3],
        name: 'lever',
      }),
    );
    greaseGun.add(
      createTubeMesh(
        [
          [-0.05, 0.5, 0],
          [0.1, 0.56, 0.02],
          [0.24, 0.5, 0.04],
        ],
        0.026,
        mats.rubber,
        { tubularSegments: 20, radialSegments: 8, name: 'grease-hose' },
      ),
    );
    greaseGun.add(
      createCylinderMesh(0.03, 0.022, 0.1, mats.chrome, {
        position: [0.29, 0.46, 0.04],
        rotation: [0, 0, 1.15],
        radialSegments: 10,
        name: 'coupler',
      }),
    );
    greaseGun.add(createSphereMesh(0.045, greaseMaterial, { position: [0.34, 0.42, 0.04], segments: 12, name: 'grease-blob' }));
    setPartId(greaseGun, 'grease');
    root.add(greaseGun);

    /* ---------------- 車輪軸受（グリースを使う部位） ---------------- */
    const bearingPos = benchPoint(station, 0.15, 0.02);
    const bearing = new THREE.Group();
    bearing.name = 'bearing';
    bearing.position.set(bearingPos[0], bearingPos[1], bearingPos[2]);
    bearing.add(
      createTorusMesh(0.15, 0.035, mats.chrome, {
        position: [0, 0.045, 0],
        rotation: [Math.PI / 2, 0, 0],
        radialSegments: 10,
        tubularSegments: 20,
        name: 'outer-ring',
      }),
    );
    bearing.add(
      createTorusMesh(0.075, 0.028, mats.steel, {
        position: [0, 0.045, 0],
        rotation: [Math.PI / 2, 0, 0],
        radialSegments: 10,
        tubularSegments: 18,
        name: 'inner-ring',
      }),
    );
    for (let i = 0; i < 5; i += 1) {
      const a = (i / 5) * Math.PI * 2;
      bearing.add(
        createSphereMesh(0.03, mats.steel, {
          position: [Math.cos(a) * 0.105, 0.045, Math.sin(a) * 0.105],
          segments: 10,
          name: 'ball',
        }),
      );
    }
    bearing.add(createSphereMesh(0.04, greaseMaterial, { position: [0.12, 0.1, 0.1], segments: 10, name: 'grease' }));
    setPartId(bearing, 'bearing');
    root.add(bearing);

    /* ---------------- 粘度の演示装置：支持柱 + 傾斜した透明管 + 集めるビーカー ---------------- */
    const postPos = benchPoint(station, 0.55, -0.05);
    const stand = createBoxMesh([0.09, 0.03, 0.18], mats.darkMetal, {
      position: [postPos[0], postPos[1] + 0.015, postPos[2]],
      name: 'stand-base',
    });
    root.add(stand);
    root.add(
      createCylinderMesh(0.035, 0.035, 0.92, mats.steelDark, {
        position: [postPos[0], postPos[1] + 0.46, postPos[2]],
        radialSegments: 10,
        name: 'stand-post',
      }),
    );
    root.add(
      createBoxMesh([0.22, 0.05, 0.06], mats.steelDark, {
        position: [postPos[0] + 0.08, postPos[1] + 0.86, postPos[2]],
        name: 'stand-clamp',
      }),
    );

    const tubeTop: [number, number, number] = [postPos[0] + 0.12, postPos[1] + 0.82, postPos[2]];
    const tubeBottom: [number, number, number] = [postPos[0] + 0.78, postPos[1] + 0.27, postPos[2]];
    const tubeMesh = createTubeMesh(
      [
        tubeTop,
        [
          (tubeTop[0] + tubeBottom[0]) / 2,
          (tubeTop[1] + tubeBottom[1]) / 2,
          tubeTop[2],
        ],
        tubeBottom,
      ],
      0.07,
      mats.glass,
      { tubularSegments: 24, radialSegments: 12, name: 'viscosity-tube' },
    );
    setPartId(tubeMesh, 'viscosity');
    root.add(tubeMesh);
    // 上のじょうご
    root.add(
      createCylinderMesh(0.16, 0.075, 0.18, mats.glass, {
        position: [tubeTop[0], tubeTop[1] + 0.08, tubeTop[2]],
        radialSegments: 14,
        name: 'funnel',
      }),
    );
    // 油の流れ（速度が粘度で変わる）
    const oilFlow = createFlow({
      paths: [
        [
          [tubeTop[0], tubeTop[1] + 0.04, tubeTop[2]],
          [tubeBottom[0], tubeBottom[1], tubeBottom[2]],
        ],
      ],
      color: OIL_COLOR,
      count: 16,
      size: 0.055,
      speed: 0.3,
    });
    root.add(oilFlow.group);
    // 受けのビーカー
    const beaker = createFluidContainer({
      shape: 'bottle',
      radius: 0.13,
      height: 0.3,
      shellMaterial: mats.glass,
      color: OIL_COLOR,
      level: 0.4,
      band: false,
      name: 'oil-beaker',
    });
    beaker.group.position.set(tubeBottom[0], station.benchTop, tubeBottom[2]);
    root.add(beaker.group);

    /* ---------------- 温度・粘度ゲージと SAE ボード ---------------- */
    const tempGauge = createGauge({
      title: '温度',
      unit: '°C',
      min: 0,
      max: 100,
      value: 40,
      mode: 'thermo',
      ranges: [
        { to: 25, color: '#4fb3e8' },
        { to: 60, color: '#4ade80' },
        { to: 100, color: '#f5a524' },
      ],
      width: 0.75,
      position: [-1.65, 2.15, -1.85],
    });
    setPartId(tempGauge.group, 'visc-temperature');
    root.add(tempGauge.group);

    const viscGauge = createGauge({
      title: '粘度',
      unit: '%',
      min: 0,
      max: 100,
      value: 68,
      mode: 'bar',
      ranges: [{ to: 100, color: '#f5a524' }],
      width: 0.8,
      position: [-0.75, 2.15, -1.85],
    });
    root.add(viscGauge.group);

    const board = createReadoutBoard({
      title: OILS.mineral.plateTitle,
      lines: OILS.mineral.plateLines,
      width: 1.75,
      lamp: 'cyan',
      position: [0.68, 2.15, -1.85],
      canvasWidth: 560,
      canvasHeight: 250,
      titleSize: 28,
      fontSize: 22,
      post: true,
      postMaterial: mats.steelDark,
    });
    setPartId(board.group, 'sae');
    root.add(board.group);

    /* ---------------- 帧更新 ---------------- */
    let lastOil: OilKey | null = null;
    const update = (_dt: number, elapsed: number, params: SceneParams): void => {
      const oilKey: OilKey = params.oilType === 'synthetic' ? 'synthetic' : 'mineral';
      const spec = OILS[oilKey];
      const rawTemp = Number(params.temperature ?? 40);
      const temperature = Number.isFinite(rawTemp) ? Math.min(100, Math.max(0, rawTemp)) : 40;
      const viscosity = Math.min(100, Math.max(0, spec.viscosityAt(temperature)));

      tempGauge.update(temperature);
      viscGauge.update(viscosity);

      // 粘度が高い（低温）ほど流れが遅い
      const flowFactor = 1 - viscosity / 100;
      oilFlow.update(elapsed, 0.06 + flowFactor * 1.1);
      beaker.setLevel(clamp01(0.15 + flowFactor * 0.6));

      if (lastOil !== oilKey) {
        lastOil = oilKey;
        board.setText(spec.plateTitle, spec.plateLines);
      }
    };

    update(0, 0, {});

    return {
      root,
      update,
      dispose(): void {
        oilFlow.dispose();
        tempGauge.dispose();
        viscGauge.dispose();
        board.dispose();
        disposeMaterials(mats);
        disposeObject(root);
      },
    };
  },
});

export { scene as mat02Scene };
export default scene;
