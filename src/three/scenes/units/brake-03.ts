/**
 * brake-03 ブレーキ液と点検・整備
 * 储液罐（上下限）/ 制动液（DOT 指定種類）/ 主缸 → 管路 → 卡钳（放气螺钉 + 排气管），
 * 参数驱动：液位、エア抜き（空气泡从管路经ブリーダ排出）、パッド摩耗、液漏れ。
 */
import * as THREE from 'three';
import {
  createBench,
  createBoxMesh,
  createCylinderMesh,
  createFlow,
  createGauge,
  createGlowMaterial,
  createMaterials,
  createPipe,
  createPlate,
  createPlatform,
  defineScene,
  disposeMaterials,
  disposeObject,
  PALETTE,
  setPartId,
  type SceneDefinition,
  type SceneInstance,
  type SceneParams,
} from '../../kit';
import {
  createBleederScrew,
  createBrakeDiscAssembly,
  createMasterCylinder,
  createReservoirTank,
  frac,
  flag,
  withAnchor,
  type ReservoirHandle,
} from './brakes';

/** 液量检查的上下限（% 刻度：30 = MIN、80 = MAX） */
const MIN_LEVEL = 0.3;
const MAX_LEVEL = 0.8;

const scene: SceneDefinition = defineScene({
  id: 'brake-03',
  titleJa: 'ブレーキ液と点検・整備',
  titleZh: '制动液与检查保养',
  camera: { position: [0.4, 2.2, 5.0], target: [0, 1.0, -0.1], fov: 45 },
  presets: [
    { id: 'overview', label: '全体', position: [0.4, 2.2, 5.0], target: [0, 1.0, -0.1] },
    {
      id: 'reservoir',
      label: 'リザーバ・タンク',
      position: [-0.75, 1.75, 2.1],
      target: [-1.3, 1.22, -0.5],
    },
    { id: 'wheel', label: 'ブリーダとパッド', position: [2.5, 1.5, 2.6], target: [1.6, 1.05, 0] },
  ],
  params: [
    {
      key: 'fluidLevel',
      kind: 'slider',
      label: 'ブレーキ液量',
      description: '储液罐液位（%）。日常检查要确认液量在上限（MAX）与下限（MIN）之间。',
      defaultValue: 60,
      min: 0,
      max: 100,
      step: 5,
      unit: '%',
    },
    {
      key: 'bleed',
      kind: 'slider',
      label: 'エア抜き（進捗）',
      description: '0＝管路に空気が残り踏板ふわふわ、100＝エア抜き完了で空気が抜けている。',
      defaultValue: 0,
      min: 0,
      max: 100,
      step: 10,
      unit: '%',
    },
    {
      key: 'wear',
      kind: 'slider',
      label: 'パッドの摩耗',
      description: '0＝新品、100＝最大摩耗。制动片磨损后摩擦材料变薄，液量也可能随之减少。',
      defaultValue: 10,
      min: 0,
      max: 100,
      step: 5,
      unit: '%',
    },
    {
      key: 'leak',
      kind: 'toggle',
      label: '液漏れ',
      description: '打开＝模拟漏液（卡钳附近出现油迹）。检查要看轮缸、卡钳、软管、管路和主缸周围。',
      defaultValue: false,
    },
  ],
  hotspots: [
    {
      id: 'reservoir-tank',
      labelJa: 'リザーブ・タンク',
      labelZh: '储液罐',
      labelEn: 'reservoir tank',
      description: '日常检查确认制动液量在上限与下限之间。若液量突然减少，要怀疑漏液或制动片磨损。补充时必须用指定种类的同种制动液。',
      position: [-1.3, 1.2, -0.5],
      followPart: true,
    },
    {
      id: 'brake-fluid',
      labelJa: 'ブレーキ液',
      labelZh: '制动液',
      labelEn: 'brake fluid',
      description: '使用汽车指定的种类（DOT3、DOT4 等），不能混用不同种类。制动液吸湿，吸收水分后沸点下降、易气阻，所以即使里程少也要按指定周期更换。',
      position: [-2.0, 0.9, -0.5],
      followPart: true,
    },
    {
      id: 'master-cylinder',
      labelJa: 'マスタ・シリンダ',
      labelZh: '主缸',
      labelEn: 'master cylinder',
      description: '漏液点检的对象之一。制动液沾到车漆会损伤漆面，要用水冲掉。',
      position: [-1.3, 1.0, -0.5],
      followPart: true,
    },
    {
      id: 'brake-hose',
      labelJa: 'ブレーキ・ホース',
      labelZh: '制动软管（管路）',
      labelEn: 'brake hose',
      description: '管路中混入空气时，空气比液体容易被压缩得多，制动力无法正常传递，踩踏板会发软。排出空气的作业叫排气（bleeding）。',
      position: [0.0, 1.3, 0.05],
      followPart: true,
    },
    {
      id: 'bleeder',
      labelJa: 'ブリーダ',
      labelZh: '放气螺钉（排气）',
      labelEn: 'bleeder',
      description: 'エア抜き（排气）时从ブリーダ把空气排出。排气在更换制动液或修理缸体后进行。',
      position: [1.75, 1.3, 0.02],
      followPart: true,
    },
    {
      id: 'brake-pad',
      labelJa: 'ブレーキ・パッド',
      labelZh: '制动片（刹车片）',
      labelEn: 'brake pad',
      description: '液量突然减少时要怀疑制动片磨损。摩耗で摩擦材が薄くなると液量も減る。',
      position: [1.5, 1.05, 0.06],
      followPart: true,
    },
  ],
  steps: [
    {
      id: 'step-overview',
      label: '点検の全体',
      captionZh: '储液罐 → 主缸 → 管路（软管）→ 卡钳 / 制动片：日常检查液量、漏液与混入空气。',
      captionJa: 'リザーバ・タンク → マスタ・シリンダ → 配管 → キャリパの順に点検する。',
      presetId: 'overview',
      params: { fluidLevel: 60, bleed: 0, wear: 10, leak: false },
      highlight: ['reservoir-tank', 'brake-fluid'],
    },
    {
      id: 'step-level-low',
      label: '液量が少ないとき',
      captionZh: '液量低于下限：要怀疑漏液或制动片磨损，补充时必须用指定种类的同种制动液。',
      captionJa: '液量が下限を下回ったら、液漏れやパッドの摩耗を疑う。',
      presetId: 'reservoir',
      params: { fluidLevel: 15, leak: false },
      highlight: ['reservoir-tank'],
    },
    {
      id: 'step-air',
      label: '空気が入っている',
      captionZh: '管路中混入空气：空气容易被压缩，踏板发软（海绵感）、制动力下降。',
      captionJa: '空気は液体よりずっと圧縮されやすいので、ブレーキの力がうまく伝わらない。',
      presetId: 'wheel',
      params: { bleed: 0, leak: false },
      highlight: ['brake-hose', 'bleeder'],
    },
    {
      id: 'step-bleed',
      label: 'エア抜き',
      captionZh: 'エア抜き（排气）：空气经放气螺钉排出。排气在更换制动液或修理缸体后进行。',
      captionJa: 'エア抜きを進めると空気がブリーダから抜けていく。',
      presetId: 'wheel',
      params: { bleed: 100, fluidLevel: 60 },
      highlight: ['bleeder'],
    },
    {
      id: 'step-leak',
      label: '液漏れの点検',
      captionZh: '漏液检查：看轮缸、卡钳、软管、管路以及主缸周围；车轮内侧有湿润痕迹时要注意。',
      captionJa: 'ホイール・シリンダ、キャリパ、ブレーキ・ホース、配管、マスタ・シリンダのまわりを見る。',
      presetId: 'wheel',
      params: { leak: true, fluidLevel: 45 },
      highlight: ['brake-hose', 'brake-pad'],
    },
    {
      id: 'step-wear',
      label: 'パッドの摩耗',
      captionZh: '制动片磨损变薄：摩擦材料剩下的厚度变小，液量也可能下降；踏板发软不能只补充制动液，要检查真正原因。',
      captionJa: 'パッドが摩耗すると摩耗分だけ液量も減る。',
      presetId: 'wheel',
      params: { wear: 90, leak: false, fluidLevel: 60 },
      highlight: ['brake-pad'],
    },
  ],

  build(): SceneInstance {
    const mats = createMaterials();
    const root = new THREE.Group();
    root.name = 'brake-03-root';

    root.add(createPlatform({ width: 6, depth: 3.4 }));

    /* ---------------- 工作台 + 主缸 / 储液罐 ---------------- */
    const bench = createBench({ width: 1.7, depth: 0.75, height: 0.8 });
    bench.position.set(-1.3, 0, -0.55);
    root.add(bench);

    const cradle = createBoxMesh([0.5, 0.12, 0.26], mats.darkMetal, {
      position: [-1.3, 0.86, -0.55],
      name: 'cradle',
    });
    root.add(cradle);

    const master = createMasterCylinder(mats, { length: 0.5, radius: 0.14 });
    master.group.position.set(-1.3, 1.0, -0.55);
    setPartId(master.group, 'master-cylinder');
    root.add(master.group);

    const reservoir: ReservoirHandle = createReservoirTank(mats, {
      shape: 'tank',
      width: 0.38,
      depth: 0.26,
      height: 0.3,
      level: 0.6,
    });
    reservoir.group.position.set(-1.3, 1.16, -0.55);
    // 上限 / 下限标记（液面高度 = bottomY + height*0.9*level）
    const maxY = 0.025 + 0.3 * 0.9 * MAX_LEVEL;
    const minY = 0.025 + 0.3 * 0.9 * MIN_LEVEL;
    reservoir.group.add(
      createBoxMesh([0.4, 0.012, 0.014], mats.aluminum, {
        position: [0, maxY, 0.135],
        name: 'max-line',
      }),
    );
    reservoir.group.add(
      createBoxMesh([0.4, 0.012, 0.014], mats.warning, {
        position: [0, minY, 0.135],
        name: 'min-line',
      }),
    );
    setPartId(reservoir.group, 'reservoir-tank');
    root.add(reservoir.group);

    // 制动液瓶（DOT 指定種類）
    const bottle = new THREE.Group();
    bottle.name = 'brake-fluid-bottle';
    bottle.position.set(-2.0, 0.8, -0.45);
    const fluidMat = createGlowMaterial(PALETTE.oil, 0.45, { opacity: 0.85, transparent: true });
    bottle.add(
      createCylinderMesh(0.1, 0.1, 0.22, mats.glass, {
        position: [0, 0.11, 0],
        radialSegments: 18,
        name: 'bottle-shell',
      }),
    );
    bottle.add(
      createCylinderMesh(0.04, 0.1, 0.06, mats.glass, {
        position: [0, 0.25, 0],
        radialSegments: 18,
        name: 'bottle-shoulder',
      }),
    );
    bottle.add(
      createCylinderMesh(0.04, 0.04, 0.07, mats.steelDark, {
        position: [0, 0.315, 0],
        radialSegments: 14,
        name: 'bottle-cap',
      }),
    );
    bottle.add(
      createCylinderMesh(0.09, 0.09, 0.15, fluidMat, {
        position: [0, 0.08, 0],
        radialSegments: 16,
        name: 'bottle-fluid',
      }),
    );
    setPartId(bottle, 'brake-fluid');
    root.add(bottle);

    /* ---------------- 轮端：卡钳 + 制动盘 ---------------- */
    const wheel = createBrakeDiscAssembly(mats, { radius: 0.42, thickness: 0.06 });
    wheel.group.position.set(1.5, 0.98, 0);
    for (const pad of wheel.pads) {
      setPartId(pad, 'brake-pad');
      pad.scale.z = 1;
    }
    wheel.setBrake(0.5);
    root.add(wheel.group);

    // 支架
    root.add(
      createCylinderMesh(0.055, 0.055, 0.36, mats.steelDark, {
        position: [1.5, 0.98, -0.2],
        rotation: [Math.PI / 2, 0, 0],
        radialSegments: 12,
        name: 'axle',
      }),
    );
    root.add(
      createBoxMesh([0.14, 0.95, 0.14], mats.darkMetal, {
        position: [1.5, 0.47, -0.42],
        name: 'stand',
      }),
    );

    /* ---------------- 制动管路 + 空气泡流动 ---------------- */
    const linePath: [number, number, number][] = [
      [-1.1, 1.18, -0.55],
      [-0.75, 1.3, -0.35],
      [0.0, 1.26, 0.02],
      [0.85, 1.1, 0.16],
      [1.35, 1.16, 0.1],
      [1.7, 1.28, 0.03],
    ];
    const line = createPipe({
      points: linePath,
      radius: 0.026,
      material: mats.steelDark,
      tubularSegments: 48,
      radialSegments: 8,
      name: 'brake-line',
    });
    root.add(withAnchor(line.group, [0.0, 1.26, 0.05], 'brake-hose'));

    // 放气螺钉 + 排油软管 + 接液瓶
    const bleeder = createBleederScrew(mats);
    bleeder.group.position.set(1.75, 1.26, 0.02);
    setPartId(bleeder.group, 'bleeder');
    root.add(bleeder.group);

    const hosePath: [number, number, number][] = [
      [1.75, 1.36, 0.02],
      [1.92, 1.05, 0.14],
      [2.08, 0.6, 0.14],
      [2.12, 0.34, 0.12],
    ];
    root.add(
      createPipe({
        points: hosePath,
        radius: 0.013,
        material: mats.rubber,
        tubularSegments: 20,
        radialSegments: 6,
        name: 'bleed-hose',
      }).group,
    );
    const drainBottle = new THREE.Group();
    drainBottle.name = 'drain-bottle';
    drainBottle.position.set(2.12, 0, 0.12);
    drainBottle.add(
      createCylinderMesh(0.1, 0.1, 0.3, mats.glass, {
        position: [0, 0.15, 0],
        radialSegments: 16,
        name: 'drain-shell',
      }),
    );
    drainBottle.add(
      createCylinderMesh(0.09, 0.09, 0.08, fluidMat, {
        position: [0, 0.06, 0],
        radialSegments: 14,
        name: 'drain-fluid',
      }),
    );
    root.add(drainBottle);

    // 空气泡（管路内 + 经ブリーダ排出）
    const airFlow = createFlow({
      paths: [linePath, hosePath],
      color: 0xdfe6ee,
      count: 10,
      size: 0.05,
      speed: 0.3,
      opacity: 0.95,
      name: 'air-bubbles',
    });
    root.add(airFlow.group);

    // 漏液油迹（leak 参数打开时可见）
    const leakMat = createGlowMaterial(PALETTE.oil, 0.4, { opacity: 0.75, transparent: true });
    const leakTrace = createCylinderMesh(0.16, 0.2, 0.012, leakMat, {
      position: [1.62, 0.012, 0.34],
      radialSegments: 18,
      name: 'leak-trace',
    });
    leakTrace.visible = false;
    root.add(leakTrace);

    /* ---------------- 仪表 + 说明板 ---------------- */
    const gaugeLevel = createGauge({
      title: 'ブレーキ液量',
      unit: '%',
      min: 0,
      max: 100,
      value: 60,
      mode: 'bar',
      ranges: [
        { to: 30, color: '#ff4d4d' },
        { to: 80, color: '#58c4dc' },
        { to: 100, color: '#f5a524' },
      ],
      width: 0.82,
      position: [-2.3, 1.86, -1.2],
    });
    root.add(gaugeLevel.group);

    const gaugeWear = createGauge({
      title: 'パッドの残り厚さ',
      unit: '%',
      min: 0,
      max: 100,
      value: 90,
      mode: 'bar',
      ranges: [
        { to: 20, color: '#ff4d4d' },
        { to: 100, color: '#58c4dc' },
      ],
      width: 0.82,
      position: [-1.3, 1.9, -1.2],
    });
    root.add(gaugeWear.group);

    const plate = createPlate({
      title: '日常点検の結果',
      lines: ['液量は上限と下限の間にある', '空気の混入と液漏れを確認する'],
      width: 1.5,
      lamp: 'green',
      position: [0.5, 1.92, -1.25],
    });
    root.add(plate.group);

    /* ---------------- 帧更新 ---------------- */
    let plateSig = '';
    const update = (_dt: number, elapsed: number, params: SceneParams): void => {
      const level = frac(params, 'fluidLevel', 60);
      const bleed = frac(params, 'bleed', 0);
      const wear = frac(params, 'wear', 10);
      const leak = flag(params, 'leak', false);

      // 液位 + 上下限检查
      reservoir.setLevel(level);
      gaugeLevel.update(level * 100);
      const levelOk = level >= MIN_LEVEL && level <= MAX_LEVEL;

      // 制动片磨损：摩擦材料变薄（沿轴向缩放）
      const padScale = 1 - wear * 0.85;
      for (const pad of wheel.pads) pad.scale.z = padScale;
      gaugeWear.update((1 - wear) * 100);

      // 空气泡：エア抜き完成で消える
      const airLeft = bleed < 0.95;
      airFlow.setVisible(airLeft);
      airFlow.setOpacity(0.35 + (1 - bleed) * 0.6);
      airFlow.update(elapsed, airLeft ? 0.25 + bleed * 0.7 : 0);

      // 漏液油迹
      leakTrace.visible = leak;

      // 检查结果
      const problems: string[] = [];
      if (leak) problems.push('液漏れに注意：ホイールの内側がぬれていないか');
      if (airLeft) problems.push('空気が残る：ペダルがふわふわ → エア抜きをする');
      if (!levelOk) problems.push('液量が上限と下限の外：液漏れやパッドの摩耗を疑う');
      if (wear > 0.85) problems.push('ブレーキ・パッドの摩耗が進んでいる');
      const goalLine = '補充は指定の同種のブレーキ液（DOT3・DOT4 など）を使う';

      const sig = problems.join('|');
      if (sig !== plateSig) {
        plateSig = sig;
        if (problems.length === 0) {
          plate.setText('日常点検の結果：異常なし', [
            '液量は上限と下限の間にある',
            goalLine,
            '液は吸湿性があるので指定時期に交換する',
          ]);
          plate.setLamp('green');
        } else {
          plate.setText('日常点検の結果：要確認', [problems[0], problems[1] ?? goalLine]);
          plate.setLamp(leak || airLeft ? 'red' : 'amber');
        }
      }
    };

    update(0, 0, {});

    return {
      root,
      update,
      dispose(): void {
        gaugeLevel.dispose();
        gaugeWear.dispose();
        plate.dispose();
        airFlow.dispose();
        disposeMaterials(mats);
        disposeObject(root);
      },
    };
  },
});

export default scene;
