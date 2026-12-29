/**
 * inspect-03 測定具の使い方（量具的使用方法）
 *
 * 工作台 5 个工位：ノギス / マイクロメータ / シックネス・ゲージ / ダイヤル・ゲージ / シリンダ・ゲージ，
 * 各自配一个被测量对象（轴、活塞、制动盘+刹车片、V 形块上的轴、气缸体）。
 * 参数：tool（聚焦量具）、value（测量值 mm）、spin（转动轴看百分表跳动）、zero（使用前的 0 点确认）。
 * 只复述单元正文已有结论。
 */
import * as THREE from 'three';
import {
  createGauge,
  createMaterials,
  createPlate,
  defineScene,
  disposeMaterials,
  disposeObject,
  loadScultaModel,
  type SceneBuildContext,
  type SceneDefinition,
  type SceneInstance,
  type SceneParams,
} from '../../kit';
import { clamp } from '../../kit';

/** 后墙 z（与 models/scenes/inspect-03.sculta 一致） */
const WALL_Z = -3.2;
/** 工作台台面高度 */
const BENCH_Y = 0.86;
/** 各量具 / 量具内部件的枢轴（root 坐标，与模型一致） */
const CALIPER_PIVOT: [number, number, number] = [-2.6, 0.9, -1.05];
const CALIPER_SLIDER_CLOSED_X = -2.88;
const CALIPER_TRAVEL = 0.3;
const FEELER_PIVOT: [number, number, number] = [-0.16, 0.86, -0.78];
const BLADE_PIVOT_X = -0.22;
const BLADE_PIVOT_Y = 0.9;
const BLADE_PITCH = 0.014;
const DIAL_NEEDLE_PIVOT: [number, number, number] = [1.67, 1.47, -1.21];
const SHAFT_PIVOT: [number, number, number] = [1.67, 1.02, -1.25];
const CGAUGE_NEEDLE_PIVOT: [number, number, number] = [2.65, 1.58, -1.11];
const CGAUGE_X = 2.65;
const CGAUGE_PLUNGER_L: [number, number, number] = [2.54, 1.02, -1.15];
const CGAUGE_PLUNGER_R: [number, number, number] = [2.76, 1.02, -1.15];

/** 厚薄规第 i 片薄板的枢轴 z */
function bladePivotZ(index: number): number {
  return -0.78 + (index - 2.5) * BLADE_PITCH;
}

const TOOL_IDS = [
  'caliper',
  'micrometer',
  'thickness-gauge',
  'dial-gauge',
  'cylinder-gauge',
] as const;
type ToolId = (typeof TOOL_IDS)[number];

const TOOL_INFO: Record<ToolId, { title: string; lines: string[]; note: string }> = {
  caliper: {
    title: 'ノギス',
    lines: [
      '外径・内径・深さを測る測定具',
      '本尺と動くバーニヤ（副尺）を読む',
      'バーニヤの0の位置を見る',
      '本尺の目盛と一致する線を見る',
    ],
    note: '本尺とバーニヤ目盛を読む',
  },
  micrometer: {
    title: 'マイクロメータ',
    lines: [
      'ピストンや軸の外径を測る',
      '0.01mm 単位で精密に測る',
      '使う前に0点を合わせる',
      'ラチェット・ストップで軽く当てる',
      '隙間の測定には使わない',
    ],
    note: '本尺とシンブルの目盛を読む',
  },
  'thickness-gauge': {
    title: 'シックネス・ゲージ',
    lines: [
      '薄い板を重ねた道具',
      'バルブ・クリアランス',
      'ブレーキ・パッドとディスクの間',
      '小さな隙間の幅を測る',
    ],
    note: '隙間の幅を測る（厚さゲージ）',
  },
  'dial-gauge': {
    title: 'ダイヤル・ゲージ',
    lines: [
      'シャフトの振れを測る',
      'フライホイールの面揺れ',
      'クランク・シャフトの曲がり',
      '磁石のスタンドに固定する',
      '測定子を当てて回して読む',
    ],
    note: '測定子を当てて回して読む',
  },
  'cylinder-gauge': {
    title: 'シリンダ・ゲージ',
    lines: [
      'シリンダの内径を測る',
      '目的に合った測定具を選ぶ',
      '使う前に汚れを落とす',
      '0点を確認する',
      '測った値は必ず記録する',
    ],
    note: 'シリンダの内径を測る',
  },
};

const scene: SceneDefinition = defineScene({
  id: 'inspect-03',
  titleJa: '測定具の使い方',
  titleZh: '量具的使用方法',
  camera: { position: [4.8, 3.0, 5.6], target: [0, 0.95, -0.9], fov: 45 },
  presets: [
    { id: 'overview', label: '全体', position: [4.8, 3.0, 5.6], target: [0, 0.95, -0.9] },
    { id: 'caliper', label: 'ノギス', position: [-2.2, 1.5, 0.7], target: [-2.6, 0.95, -1.0] },
    { id: 'micrometer', label: 'マイクロメータ', position: [-1.1, 1.5, 0.7], target: [-1.35, 0.95, -1.0] },
    { id: 'gap', label: 'シックネス・ゲージ', position: [0.1, 1.5, 0.8], target: [0.15, 0.95, -0.9] },
    { id: 'dial', label: 'ダイヤル・ゲージ', position: [1.8, 1.5, 0.7], target: [1.5, 1.05, -1.2] },
    { id: 'cylinder', label: 'シリンダ・ゲージ', position: [2.9, 1.6, 0.7], target: [2.65, 1.05, -1.15] },
  ],
  params: [
    {
      key: 'tool',
      kind: 'select',
      label: '測定具を選ぶ',
      description: '选择量具：被选中的量具移向前方并放大，墙上的说明板显示它的测量对象与使用方法。',
      defaultValue: 'caliper',
      options: [
        { value: 'caliper', label: 'ノギス' },
        { value: 'micrometer', label: 'マイクロメータ' },
        { value: 'thickness-gauge', label: 'シックネス・ゲージ' },
        { value: 'dial-gauge', label: 'ダイヤル・ゲージ' },
        { value: 'cylinder-gauge', label: 'シリンダ・ゲージ' },
      ],
    },
    {
      key: 'value',
      kind: 'slider',
      label: '測定値',
      description:
        '改变测量值（0–60 mm）：游标卡尺的开口、厚薄规选用的薄片、百分表与内径量表的指针和仪表读数都会随之变化。',
      defaultValue: 24.36,
      min: 0,
      max: 60,
      step: 0.02,
      unit: 'mm',
    },
    {
      key: 'spin',
      kind: 'toggle',
      label: '軸を回す',
      description: '转动 V 形块上的轴：百分表的测头抵住轴并转动读数，指针随轴的振れ摆动（ダイヤル・ゲージ的用法）。',
      defaultValue: false,
    },
    {
      key: 'zero',
      kind: 'toggle',
      label: '0点確認',
      description: '使用前的确认：清除污垢并确认零点。关闭时墙上的说明板变红，读数会偏大。',
      defaultValue: true,
    },
  ],
  hotspots: [
    {
      id: 'caliper',
      labelJa: 'ノギス',
      labelZh: '游标卡尺',
      labelEn: 'vernier caliper',
      description:
        '物の外径・内径・深さを測る測定具。本尺と、動くバーニヤ（副尺）の目盛を読む。バーニヤの0の位置と、本尺の目盛と一致する線を見て読む。（读主尺与游标刻度）',
      position: [-2.6, 1.05, -1.05],
      followPart: true,
    },
    {
      id: 'micrometer',
      labelJa: 'マイクロメータ',
      labelZh: '千分尺',
      labelEn: 'micrometer',
      description:
        'ピストンや軸の外径などを0.01mmの単位で精密に測る道具。使う前に0点を合わせ、ラチェット・ストップで軽く当てる。隙間を測るのには使わない。（精密测外径，用前对零）',
      position: [-1.35, 1.12, -1.05],
      followPart: true,
    },
    {
      id: 'thickness-gauge',
      labelJa: 'シックネス・ゲージ',
      labelZh: '厚薄规（塞尺）',
      labelEn: 'thickness gauge',
      description:
        '薄い板を重ねた道具。バルブ・クリアランスやブレーキ・パッドとディスクの間など、小さな隙間の幅を測るのに使う。（测量气门间隙、刹车片与刹车盘之间等小间隙）',
      position: [-0.16, 0.98, -0.78],
      followPart: true,
    },
    {
      id: 'dial-gauge',
      labelJa: 'ダイヤル・ゲージ',
      labelZh: '百分表（量表）',
      labelEn: 'dial gauge',
      description:
        'シャフトの振れやフライホイールの面揺れ、クランク・シャフトの曲がりを測る。磁石のスタンドに固定し、測定子を物に当てて回して読む。（固定在磁力表座，测头抵住物体并转动读数）',
      position: [1.55, 1.75, -1.25],
      followPart: true,
    },
    {
      id: 'cylinder-gauge',
      labelJa: 'シリンダ・ゲージ',
      labelZh: '内径量表',
      labelEn: 'cylinder gauge',
      description:
        'シリンダの内径を測る道具。目的に合った測定具を選び、使う前に汚れを落として0点を確認する。測った値は必ず記録する。（测气缸内径）',
      position: [2.65, 1.85, -1.15],
      followPart: true,
    },
  ],
  steps: [
    {
      id: 'step-caliper',
      label: 'ノギスで測る',
      captionJa: 'ノギスは外径・内径・深さを測る。本尺とバーニヤの目盛を読む。',
      captionZh:
        '游标卡尺测量物体的外径、内径和深度。读数时读主尺与可动游标（副尺）的刻度：看游标 0 的位置，以及游标与主尺刻度对齐的线。拖动「測定値」看开口变化。',
      presetId: 'caliper',
      params: { tool: 'caliper', value: 24.36, zero: true, spin: false },
      highlight: ['caliper'],
    },
    {
      id: 'step-micrometer',
      label: 'マイクロメータで外径',
      captionJa: '0.01mm 単位で精密に測る。使う前に0点を合わせる。',
      captionZh:
        '千分尺用于以 0.01mm 为单位精密测量活塞、轴等的外径，读取主尺与套筒（微分筒）的刻度。使用前要对零，并用棘轮停止器轻轻接触工件；千分尺不用于测量间隙。',
      presetId: 'micrometer',
      params: { tool: 'micrometer', value: 20.52, zero: true, spin: false },
      highlight: ['micrometer'],
    },
    {
      id: 'step-gap',
      label: 'シックネス・ゲージで隙間',
      captionJa: 'バルブ・クリアランスやブレーキ・パッドとディスクの間を測る。',
      captionZh:
        '厚薄规是把薄片叠在一起的工具，用于测量气门间隙、刹车片与刹车盘之间等较小的间隙宽度。拖动「測定値」换用不同的薄片。',
      presetId: 'gap',
      params: { tool: 'thickness-gauge', value: 16, zero: true, spin: false },
      highlight: ['thickness-gauge'],
    },
    {
      id: 'step-dial',
      label: 'ダイヤル・ゲージで振れ',
      captionJa: '磁石のスタンドに固定し、測定子を当てて回して読む。',
      captionZh:
        '百分表用于测量轴的跳动、飞轮的面跳动、曲轴的弯曲：固定在磁力表座上，把测头抵住物体并转动读数。打开「軸を回す」看指针随轴的跳动摆动。',
      presetId: 'dial',
      params: { tool: 'dial-gauge', spin: true, value: 24.36, zero: true },
      highlight: ['dial-gauge'],
    },
    {
      id: 'step-cylinder',
      label: 'シリンダ・ゲージで内径',
      captionJa: '目的に合った測定具を選び、使う前に汚れを落として0点を確認する。',
      captionZh:
        '内径量表用于测量气缸的内径。要选择适合目的的量具，使用前清除污垢并确认零点；测量值一定要记录下来。',
      presetId: 'cylinder',
      params: { tool: 'cylinder-gauge', value: 34.62, spin: false, zero: true },
      highlight: ['cylinder-gauge'],
    },
  ],

  async build(ctx: SceneBuildContext): Promise<SceneInstance> {
    const mats = createMaterials();
    /** 百分表 / 内径量表表面（Sculta 材质名 dial_face） */
    const dialFaceMat = new THREE.MeshStandardMaterial({
      color: 0xe8eef5,
      metalness: 0.1,
      roughness: 0.65,
    });

    /* ---------------- Sculta 模型：车间 + 长工作台 + 5 个测量工位 ---------------- */
    const model = await loadScultaModel('inspect-03', {
      mats,
      rootName: 'inspect-03-root',
      materials: { dial_face: dialFaceMat },
      autoBindHotspots: false,
      bindings: {
        caliper: { partId: 'caliper', pivot: CALIPER_PIVOT },
        caliper_slider: {
          noPartId: true,
          pivot: [CALIPER_SLIDER_CLOSED_X, CALIPER_PIVOT[1], CALIPER_PIVOT[2]],
        },
        micrometer: { partId: 'micrometer', pivot: [-1.35, 0.92, -1.05] },
        feeler: { partId: 'thickness-gauge', pivot: FEELER_PIVOT },
        blade_0: { noPartId: true, pivot: [BLADE_PIVOT_X, BLADE_PIVOT_Y, bladePivotZ(0)] },
        blade_1: { noPartId: true, pivot: [BLADE_PIVOT_X, BLADE_PIVOT_Y, bladePivotZ(1)] },
        blade_2: { noPartId: true, pivot: [BLADE_PIVOT_X, BLADE_PIVOT_Y, bladePivotZ(2)] },
        blade_3: { noPartId: true, pivot: [BLADE_PIVOT_X, BLADE_PIVOT_Y, bladePivotZ(3)] },
        blade_4: { noPartId: true, pivot: [BLADE_PIVOT_X, BLADE_PIVOT_Y, bladePivotZ(4)] },
        blade_5: { noPartId: true, pivot: [BLADE_PIVOT_X, BLADE_PIVOT_Y, bladePivotZ(5)] },
        dial_gauge: { partId: 'dial-gauge', pivot: [1.35, 1.47, -1.25] },
        dial_needle: { noPartId: true, pivot: DIAL_NEEDLE_PIVOT },
        shaft_spin: { noPartId: true, pivot: SHAFT_PIVOT },
        cylinder_gauge: { partId: 'cylinder-gauge', pivot: [2.65, 1.58, -1.15] },
        cgauge_needle: { noPartId: true, pivot: CGAUGE_NEEDLE_PIVOT },
        cg_plunger_l: { noPartId: true, pivot: CGAUGE_PLUNGER_L },
        cg_plunger_r: { noPartId: true, pivot: CGAUGE_PLUNGER_R },
      },
      hotspots: ctx.hotspots,
    });
    const root = model.root;

    /* ---------------- 可动件 ---------------- */
    interface ToolEntry {
      group: THREE.Object3D;
      base: THREE.Vector3;
      focusZ: number;
      cur: number;
    }
    const entries: Record<string, ToolEntry> = {};
    const register = (id: string, group: THREE.Object3D, focusZ = 0.3): void => {
      entries[id] = { group, base: group.position.clone(), focusZ, cur: 0 };
    };

    const caliperGroup = model.find('caliper');
    const caliperSlider = model.find('caliper_slider');
    const micrometer = model.find('micrometer');
    const feeler = model.find('feeler');
    const blades = [0, 1, 2, 3, 4, 5].map((i) => model.find(`blade_${i}`));
    const dialGroup = model.find('dial_gauge');
    const dialNeedle = model.find('dial_needle');
    const shaftSpin = model.find('shaft_spin');
    const cylGaugeGroup = model.find('cylinder_gauge');
    const cylNeedle = model.find('cgauge_needle');
    const plungerL = model.find('cg_plunger_l');
    const plungerR = model.find('cg_plunger_r');

    register('caliper', caliperGroup, 0.3);
    register('micrometer', micrometer, 0.3);
    register('thickness-gauge', feeler, 0.3);
    register('dial-gauge', dialGroup, 0.22);
    register('cylinder-gauge', cylGaugeGroup, 0.18);

    /* ---------------- 墙上的仪表 + 说明板（CanvasTexture，动态） ---------------- */
    const gauge = createGauge({
      title: '測定値',
      unit: 'mm',
      min: 0,
      max: 60,
      value: 24.36,
      mode: 'bar',
      decimals: 2,
      color: '#58c4dc',
      width: 1.3,
      position: [2.5, 1.95, WALL_Z + 0.14],
    });
    root.add(gauge.group);

    const toolPlate = createPlate({
      title: TOOL_INFO.caliper.title,
      lines: TOOL_INFO.caliper.lines,
      width: 1.85,
      lamp: 'cyan',
      position: [0, 1.95, WALL_Z + 0.14],
    });
    root.add(toolPlate.group);

    const checkPlate = createPlate({
      title: '使用前の確認',
      lines: ['汚れを落とす', '0点を確認する', '測った値は必ず記録する'],
      width: 1.75,
      lamp: 'green',
      position: [-2.75, 1.95, WALL_Z + 0.14],
    });
    root.add(checkPlate.group);

    /* ---------------- 帧更新 ---------------- */
    let lastTool = '';
    let lastZero: boolean | null = null;

    const update = (dt: number, elapsed: number, params: SceneParams): void => {
      const tool = String(params.tool ?? 'caliper');
      const zero = params.zero !== false;
      const spin = Boolean(params.spin);
      const rawValue = clamp(Number(params.value ?? 24.36), 0, 60);
      const reading = zero ? rawValue : rawValue + 0.5;

      // 1) 量具聚焦
      for (const id of Object.keys(entries)) {
        const e = entries[id]!;
        const target = id === tool ? 1 : 0;
        e.cur += (target - e.cur) * Math.min(1, dt * 7);
        if (Math.abs(target - e.cur) < 0.001) e.cur = target;
        e.group.position.z = e.base.z + e.cur * e.focusZ;
        e.group.scale.setScalar(1 + e.cur * 0.15);
      }

      // 2) 各量具的动作
      const ratio = rawValue / 60;
      // ノギス：副尺滑动
      caliperSlider.position.x = CALIPER_SLIDER_CLOSED_X + clamp(ratio, 0, 1) * CALIPER_TRAVEL;
      // シックネス・ゲージ：选中薄片展开、其余扇形收拢
      const bladeIndex = Math.min(5, Math.max(0, Math.floor(rawValue / 10)));
      for (let i = 0; i < blades.length; i++) {
        blades[i]!.rotation.y = i === bladeIndex ? 0 : (i - (blades.length - 1) / 2) * 0.22;
      }
      // シリンダ・ゲージ：指针 + 测头张开
      const cylV = clamp(ratio, 0, 1);
      cylNeedle.rotation.z = -0.85 + cylV * 1.7;
      const spread = 0.1 + cylV * 0.03;
      plungerL.position.x = CGAUGE_X - spread;
      plungerR.position.x = CGAUGE_X + spread;
      // ダイヤル・ゲージ：轴转动 / 指针
      if (spin) {
        shaftSpin.rotation.x = elapsed * 2.2;
        dialNeedle.rotation.z = -0.85 + (0.5 + 0.32 * Math.sin(elapsed * 2.2)) * 1.7;
      } else {
        shaftSpin.rotation.x = 0.5;
        dialNeedle.rotation.z = -0.85 + clamp(ratio, 0, 1) * 1.7;
      }

      // 3) 仪表读数（含 0 点未确认时的偏移）
      gauge.update(reading);

      // 4) 说明板（只在变化时刷新）
      if (tool !== lastTool) {
        lastTool = tool;
        const info = TOOL_INFO[tool as ToolId] ?? TOOL_INFO.caliper;
        toolPlate.setText(info.title, info.lines);
        toolPlate.setLamp('cyan');
      }
      if (zero !== lastZero) {
        lastZero = zero;
        if (zero) {
          checkPlate.setText('使用前の確認', ['汚れを落とす', '0点を確認する', '測った値は必ず記録する']);
          checkPlate.setLamp('green');
        } else {
          checkPlate.setText('0点未確認', ['使う前に汚れを落とし', '0点を合わせる']);
          checkPlate.setLamp('red');
        }
      }
    };

    update(0, 0, { tool: 'caliper', value: 24.36, spin: false, zero: true });

    return {
      root,
      update,
      dispose(): void {
        gauge.dispose();
        toolPlate.dispose();
        checkPlate.dispose();
        disposeMaterials(mats);
        disposeObject(root);
      },
    };
  },
});

export { scene as inspect03Scene };
export default scene;
