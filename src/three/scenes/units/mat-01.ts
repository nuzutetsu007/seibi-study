/**
 * mat-01 燃料油 —— 低多边形燃油加注 / 储油工位。
 *
 * 内容只复述 ch08-materials.ts 中 mat-01 正文已有结论（汽油/柴油、点火方式、辛烷值/十六烷值、
 * 挥发性/粘度、处理注意），不新增考点。
 */
import * as THREE from 'three';
import {
  createBackWall,
  createBoxMesh,
  createCylinderMesh,
  createGauge,
  createLamp,
  createMaterials,
  createTubeMesh,
  defineScene,
  disposeMaterials,
  disposeObject,
  setPartId,
  type PlateLamp,
  type SceneDefinition,
  type SceneInstance,
  type SceneParams,
} from '../../kit';
import { benchPoint, clamp01, createFluidContainer, createReadoutBoard, createWorkStation } from './mat-a/common';

type FuelKey = 'gasoline' | 'diesel';

interface FuelSpec {
  color: number;
  /** 揮発性（0–100 の模式値） */
  volatile: number;
  /** 粘度（0–100 の模式値） */
  viscosity: number;
  plateTitle: string;
  plateLines: string[];
  lamp: PlateLamp;
}

const FUELS: Record<FuelKey, FuelSpec> = {
  gasoline: {
    color: 0xf2d04e,
    volatile: 92,
    viscosity: 22,
    plateTitle: 'ガソリン（汽油）',
    plateLines: [
      '火花点火式エンジンに使用',
      '揮発性が高く蒸発しやすい',
      'オクタン価＝アンチノック性',
      '高いほどノッキングしにくい',
      '火気・静電気に注意',
      '蒸気は空気より重く低所にたまる',
    ],
    lamp: 'red',
  },
  diesel: {
    color: 0xc9862f,
    volatile: 24,
    viscosity: 70,
    plateTitle: '軽油（柴油）',
    plateLines: [
      '圧縮着火式エンジンに使用',
      '粘度が高く揮発性が低い',
      'セタン価＝着火性',
      '高いほど着火しやすく始動がよい',
      '硫黄分は大幅に低減した軽油',
      '寒冷地は流動性に注意',
    ],
    lamp: 'amber',
  },
};

const scene: SceneDefinition = defineScene({
  id: 'mat-01',
  titleJa: '燃料油',
  titleZh: '燃料油',
  camera: { position: [4.2, 3.0, 5.4], target: [0, 1.1, -1.0], fov: 45 },
  presets: [
    { id: 'overview', label: '全体', position: [4.2, 3.0, 5.4], target: [0, 1.1, -1.0] },
    { id: 'fuel-closeup', label: '燃料容器の近接', position: [0.9, 1.7, 1.3], target: [-0.4, 1.15, -1.2] },
    { id: 'tank-view', label: '貯蔵タンク側', position: [3.6, 1.9, 2.5], target: [1.1, 0.9, -0.9] },
  ],
  params: [
    {
      key: 'fuel',
      kind: 'select',
      label: '燃料の種類',
      description: 'ガソリン（火花点火式）と軽油（圧縮着火式）を切り替えて、性質の違いを見る。',
      defaultValue: 'gasoline',
      options: [
        { value: 'gasoline', label: 'ガソリン（汽油）' },
        { value: 'diesel', label: '軽油（柴油）' },
      ],
    },
    {
      key: 'level',
      kind: 'slider',
      label: '燃料の液量',
      description: '容器内の燃料の液位（0–100%）。',
      defaultValue: 70,
      min: 0,
      max: 100,
      step: 5,
      unit: '%',
    },
  ],
  hotspots: [
    {
      id: 'gasoline',
      labelJa: 'ガソリン',
      labelZh: '汽油',
      labelEn: 'gasoline',
      description:
        'ガソリンは火花点火式エンジン（ガソリンエンジン）に使う。揮発性が高く常温でも蒸発しやすく、引火しやすい。オクタン価はアンチノック性（ノッキングの起こりにくさ）を表し、高いほどノッキングしにくい。蒸気は空気より重いので低い所にたまりやすい。',
      position: [-0.95, 1.46, -1.1],
    },
    {
      id: 'diesel',
      labelJa: '軽油',
      labelZh: '柴油',
      labelEn: 'diesel oil',
      description:
        '軽油は圧縮着火式エンジン（ディーゼルエンジン）に使う。ガソリンより粘度が高く、揮発性は低い。セタン価は着火性を表し、高いほど着火しやすくエンジンの始動がよい。硫黄分は大幅に減らした軽油を使い、寒冷地では流動性の低下（フィルタ詰まり）に注意する。',
      position: [-0.1, 1.56, -1.1],
    },
    {
      id: 'volatility',
      labelJa: '揮発性',
      labelZh: '挥发性',
      labelEn: 'volatility',
      description:
        'ガソリンは揮発性が高く、常温でも蒸発しやすい。軽油は揮発性が低い。（ゲージは性質の比較用の模式値）',
      position: [-1.55, 2.62, -1.85],
    },
    {
      id: 'viscosity',
      labelJa: '粘度',
      labelZh: '粘度',
      labelEn: 'viscosity',
      description: '軽油はガソリンより粘度が高い。粘度が高いほど流れにくい。',
      position: [-0.62, 2.62, -1.85],
    },
    {
      id: 'caution',
      labelJa: '特性と取扱い',
      labelZh: '特性与处理',
      description:
        'オクタン価＝ガソリンのアンチノック性、セタン価＝軽油の着火性。燃料を扱うときはこぼさない、火気を近づけない、静電気に気をつける。ガソリンはゴムや塗装を傷めることがあるので、付着したらすぐ拭き取る。',
      position: [0.75, 2.76, -1.85],
    },
    {
      id: 'dispenser',
      labelJa: '給油機',
      labelZh: '加油机',
      labelEn: 'fuel dispenser',
      description:
        '給油のときは燃料の種類を正しく確認する。ガソリン車に軽油を入れたり、軽油車にガソリンを入れたりすると、エンジンがかからず燃料装置を壊す。',
      position: [-2.25, 1.66, -0.85],
    },
    {
      id: 'fuel-tank',
      labelJa: '燃料タンク',
      labelZh: '燃料储罐',
      labelEn: 'fuel tank',
      description: '燃料は危険物として、こぼさないように適切に保管・管理する。',
      position: [2.05, 1.1, -0.85],
    },
  ],
  steps: [
    {
      id: 'step-overview',
      label: '全体を見る',
      captionZh: '先看整体：加油机 → 燃料容器 → 特性板。汽油与柴油的性质有何不同。',
      captionJa: '全体を見る：給油機 → 燃料容器 → 特性ボードの順に確認する。',
      presetId: 'overview',
      params: { fuel: 'gasoline', level: 70 },
      highlight: ['gasoline', 'dispenser'],
    },
    {
      id: 'step-gasoline',
      label: 'ガソリンの性質',
      captionZh:
        '汽油用于火花点火式发动机：挥发性高易蒸发，辛烷值越高抗爆性越好；蒸气比空气重、易积在低处，注意烟火和静电。',
      captionJa: 'ガソリンは火花点火式エンジンに使い、オクタン価が高いほどノッキングしにくい。',
      presetId: 'fuel-closeup',
      params: { fuel: 'gasoline' },
      highlight: ['gasoline', 'volatility', 'caution'],
    },
    {
      id: 'step-diesel',
      label: '軽油の性質',
      captionZh:
        '柴油用于压燃式发动机：比汽油粘度高、挥发性低；十六烷值越高越容易着火、启动越好；硫分已大幅降低，寒冷地区注意流动性。',
      captionJa: '軽油は圧縮着火式エンジンに使い、セタン価が高いほど着火しやすい。',
      presetId: 'fuel-closeup',
      params: { fuel: 'diesel' },
      highlight: ['diesel', 'viscosity', 'caution'],
    },
    {
      id: 'step-handling',
      label: '給油と取扱い',
      captionZh:
        '处理燃料的基本：不洒漏、远离烟火、注意静电；加油时确认燃料种类，加错油会无法启动并损坏燃料装置；燃料按危险物妥善保管。',
      captionJa: 'こぼさない・火気を近づけない・静電気に注意。給油時は燃料の種類を確認する。',
      presetId: 'tank-view',
      params: { fuel: 'gasoline', level: 30 },
      highlight: ['dispenser', 'fuel-tank'],
    },
  ],

  build(ctx): SceneInstance {
    void ctx;
    const mats = createMaterials();
    const root = new THREE.Group();
    root.name = 'mat-01-root';

    /* ---------------- 工位：平台 + 工作台 + 背景墙 ---------------- */
    const station = createWorkStation({
      platformWidth: 6.2,
      platformDepth: 3.6,
      benchWidth: 3.2,
      benchDepth: 0.85,
      benchHeight: 0.85,
      benchX: 0,
      benchZ: -1.05,
    });
    root.add(station.group);
    root.add(createBackWall({ width: 6.6, height: 3.0, position: [0, 1.5, -2.1] }));

    /* ---------------- 燃料容器（玻璃外壳 + 自发光液体） ---------------- */
    const gasPos = benchPoint(station, -0.95, -0.05);
    const gasoline = createFluidContainer({
      shape: 'bottle',
      radius: 0.17,
      height: 0.55,
      shellMaterial: mats.glass,
      color: FUELS.gasoline.color,
      level: 0.7,
      name: 'gasoline-container',
    });
    gasoline.group.position.set(gasPos[0], gasPos[1], gasPos[2]);
    setPartId(gasoline.group, 'gasoline');
    root.add(gasoline.group);

    const dieselPos = benchPoint(station, -0.1, -0.05);
    const diesel = createFluidContainer({
      shape: 'drum',
      radius: 0.22,
      height: 0.6,
      shellMaterial: mats.glass,
      color: FUELS.diesel.color,
      level: 0.7,
      name: 'diesel-container',
    });
    diesel.group.position.set(dieselPos[0], dieselPos[1], dieselPos[2]);
    setPartId(diesel.group, 'diesel');
    root.add(diesel.group);

    /* ---------------- 貯蔵タンク（屋内の燃料タンク） ---------------- */
    const tank = createFluidContainer({
      shape: 'tank',
      width: 1.1,
      depth: 0.66,
      height: 0.9,
      shellMaterial: mats.steelDark,
      color: 0xe0b64a,
      level: 0.7,
      name: 'fuel-tank',
    });
    tank.group.position.set(2.05, 0, -0.85);
    tank.group.add(createCylinderMesh(0.1, 0.12, 0.14, mats.steel, { position: [0, 0.97, 0], radialSegments: 12, name: 'tank-cap' }));
    tank.group.add(createBoxMesh([0.04, 0.5, 0.04], mats.steelDark, { position: [0.42, 1.2, 0], name: 'tank-pipe' }));
    setPartId(tank.group, 'fuel-tank');
    root.add(tank.group);

    /* ---------------- 給油機（柱 + 表示 + ホース + ノズル） ---------------- */
    const dispenser = new THREE.Group();
    dispenser.name = 'fuel-dispenser';
    dispenser.position.set(-2.25, 0, -0.85);
    dispenser.add(createBoxMesh([0.14, 0.12, 0.5], mats.darkMetal, { position: [0, 0.06, 0], name: 'base' }));
    dispenser.add(createBoxMesh([0.5, 1.3, 0.4], mats.steelDark, { position: [0, 0.72, 0], name: 'column' }));
    dispenser.add(createBoxMesh([0.58, 0.16, 0.46], mats.plastic, { position: [0, 1.45, 0], name: 'head' }));
    dispenser.add(createBoxMesh([0.34, 0.22, 0.04], mats.darkMetal, { position: [0, 1.18, 0.21], name: 'display' }));
    dispenser.add(
      createTubeMesh(
        [
          [0.25, 1.2, 0.14],
          [0.55, 1.02, 0.22],
          [0.62, 0.86, 0.26],
          [0.5, 0.78, 0.28],
        ],
        0.035,
        mats.rubber,
        { tubularSegments: 24, radialSegments: 8, name: 'hose' },
      ),
    );
    dispenser.add(
      createCylinderMesh(0.045, 0.03, 0.3, mats.chrome, {
        position: [0.44, 0.66, 0.28],
        rotation: [0.18, 0, 0.14],
        radialSegments: 12,
        name: 'nozzle',
      }),
    );
    dispenser.add(
      createBoxMesh([0.07, 0.16, 0.07], mats.plastic, {
        position: [0.47, 0.86, 0.28],
        rotation: [0.18, 0, 0.14],
        name: 'grip',
      }),
    );
    setPartId(dispenser, 'dispenser');
    root.add(dispenser);

    /* ---------------- 特性ゲージ（揮発性 / 粘度） ---------------- */
    const volGauge = createGauge({
      title: '揮発性',
      unit: '%',
      min: 0,
      max: 100,
      value: FUELS.gasoline.volatile,
      mode: 'bar',
      ranges: [{ to: 100, color: '#58c4dc' }],
      width: 0.85,
      position: [-1.55, 2.15, -1.85],
    });
    setPartId(volGauge.group, 'volatility');
    root.add(volGauge.group);

    const viscGauge = createGauge({
      title: '粘度',
      unit: '%',
      min: 0,
      max: 100,
      value: FUELS.gasoline.viscosity,
      mode: 'bar',
      ranges: [{ to: 100, color: '#f5a524' }],
      width: 0.85,
      position: [-0.62, 2.15, -1.85],
    });
    setPartId(viscGauge.group, 'viscosity');
    root.add(viscGauge.group);

    /* ---------------- 説明板（燃料の種類で切り替え） ---------------- */
    const board = createReadoutBoard({
      title: FUELS.gasoline.plateTitle,
      lines: FUELS.gasoline.plateLines,
      width: 1.9,
      lamp: FUELS.gasoline.lamp,
      position: [0.78, 2.15, -1.85],
      canvasWidth: 560,
      canvasHeight: 300,
      titleSize: 30,
      fontSize: 24,
      post: true,
      postMaterial: mats.steelDark,
    });
    setPartId(board.group, 'caution');
    root.add(board.group);

    /* ---------------- 火気厳禁ランプ ---------------- */
    const warnLamp = createLamp({
      color: 0xff4d4d,
      radius: 0.07,
      on: true,
      position: [-2.25, 1.72, -0.85],
    });
    root.add(warnLamp.group);

    /* ---------------- 帧更新 ---------------- */
    let lastFuel: FuelKey | null = null;
    const update = (_dt: number, _elapsed: number, params: SceneParams): void => {
      const fuel: FuelKey = params.fuel === 'diesel' ? 'diesel' : 'gasoline';
      const spec = FUELS[fuel];
      const level = clamp01(Number(params.level ?? 70) / 100);

      gasoline.setLevel(level);
      gasoline.fade(level);
      diesel.setLevel(level);
      diesel.fade(level);
      tank.setLevel(level);
      tank.fade(level);

      volGauge.update(spec.volatile);
      viscGauge.update(spec.viscosity);

      if (lastFuel !== fuel) {
        lastFuel = fuel;
        board.setText(spec.plateTitle, spec.plateLines);
        board.setLamp(spec.lamp);
        gasoline.setColor(FUELS.gasoline.color);
        diesel.setColor(FUELS.diesel.color);
      }
    };

    update(0, 0, {});

    return {
      root,
      update,
      dispose(): void {
        volGauge.dispose();
        viscGauge.dispose();
        board.dispose();
        disposeMaterials(mats);
        disposeObject(root);
      },
    };
  },
});

export { scene as mat01Scene };
export default scene;
