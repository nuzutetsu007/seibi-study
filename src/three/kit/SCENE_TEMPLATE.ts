/**
 * 单元场景最小模板（可直接复制到 `src/three/scenes/units/<unitId>.ts`）。
 *
 * 这个文件本身 **不会** 被自动注册（它在 kit/ 里，不在 scenes/units/ 里），只作为抄写范本。
 * 复制后请改：id（= 文件名 = 单元 id）、titleJa/titleZh（= 单元标题）、camera / presets /
 * params / hotspots / steps / build 里的模型；hotspot.description 只复述该单元正文已有结论。
 *
 * 零件说明：模型上不显示标签；点击零件后 ThreeViewport 会在画布外侧渲染说明卡。
 * hotspot 只需给 position / followPart 与 label/description，无需编写标签避让。
 */
import * as THREE from 'three';
import {
  createBench,
  createContainer,
  createExplode,
  createFlow,
  createGauge,
  createGearPair,
  createLamp,
  createMaterials,
  createPipe,
  createPlate,
  createPlatform,
  defineScene,
  disposeMaterials,
  disposeObject,
  setPartId,
  type SceneDefinition,
  type SceneInstance,
  type SceneParams,
} from './index';

const scene: SceneDefinition = defineScene({
  id: 'template-00', // ← 必须等于文件名（单元 id），如 'fuel-01'
  titleJa: 'テンプレート・シーン', // ← 单元 titleJa
  titleZh: '模板场景', // ← 单元 titleZh
  camera: { position: [3.4, 2.4, 4.6], target: [0, 0.9, 0], fov: 45 },
  presets: [
    { id: 'overview', label: '全体', position: [3.4, 2.4, 4.6], target: [0, 0.9, 0] },
    { id: 'closeup', label: 'オイル缶の近接', position: [1.4, 1.2, 1.9], target: [0.2, 0.55, 0] },
  ],
  params: [
    {
      key: 'oilLevel',
      kind: 'slider',
      label: 'オイル量',
      description: 'オイル缶の液位（0–100%）。下げると液面が下がり、少ないと警告灯が点灯する。',
      defaultValue: 60,
      min: 0,
      max: 100,
      step: 5,
      unit: '%',
    },
  ],
  hotspots: [
    {
      id: 'oil-drum', // followPart: true → 取 userData.partId === 'oil-drum' 的对象世界坐标
      labelJa: 'オイル缶',
      labelZh: '油桶',
      labelEn: 'oil drum',
      description: 'オイルを入れておく容器。液位を点検する。（※ 该单元正文已有结论）',
      position: [0.2, 0.6, 0],
      followPart: true,
    },
    {
      id: 'oil-gauge',
      labelJa: '油圧計',
      labelZh: '油压表',
      position: [-1.05, 1.35, -0.35],
    },
    {
      id: 'oil-pipe',
      labelJa: 'オイル配管',
      labelZh: '油管',
      position: [0.35, 1.05, -0.25],
      followPart: true,
    },
  ],
  steps: [
    {
      id: 'step-overview',
      label: '全体を見る',
      captionZh: '先看整体：油桶 → 油管 → 油压表，油压由流量决定。',
      captionJa: '全体を見る：オイル缶 → 配管 → 油圧計の順に確認する。',
      presetId: 'overview',
      params: { oilLevel: 60 },
      highlight: ['oil-drum'],
    },
    {
      id: 'step-low',
      label: 'オイル不足のとき',
      captionZh: '把油量调到不足，警告灯亮起，油压计读数下降。',
      captionJa: 'オイル量を減らすと警告灯が点き、油圧計が下がる。',
      presetId: 'closeup',
      params: { oilLevel: 10 },
      highlight: ['oil-gauge'],
    },
  ],

  build(ctx): SceneInstance {
    void ctx; // 需要时可用 ctx.scene / ctx.camera / ctx.renderer
    const mats = createMaterials();
    const root = new THREE.Group();
    root.name = 'template-root';

    /* ---------------- 场景物件（全部来自 kit / core，无需自己写几何） ---------------- */
    root.add(createPlatform({ width: 5, depth: 3.4 }));
    const bench = createBench({ width: 2.4, depth: 0.8, height: 0.85 });
    bench.position.set(-0.9, 0, -0.9);
    root.add(bench);

    // 油桶（可点击 / 可 followPart 标注）
    const drum = createContainer({
      shape: 'drum',
      radius: 0.3,
      height: 0.75,
      shellMaterial: mats.steelDark,
      liquidColor: 0xf5a524,
      level: 0.6,
    });
    drum.group.position.set(0.2, 0.86, -0.9); // 放在工作台面上（台面 y = 0.85）
    setPartId(drum.group, 'oil-drum');
    root.add(drum.group);

    // 油管（自带流动粒子）
    const pipe = createPipe({
      points: [
        [0.05, 1.1, -0.85],
        [-0.35, 1.35, -0.85],
        [-0.85, 1.3, -0.85],
      ],
      radius: 0.05,
      material: mats.steelDark,
      flow: { color: 0xf5a524, count: 12, size: 0.06, speed: 0.3 },
    });
    setPartId(pipe.group, 'oil-pipe');
    root.add(pipe.group);

    // 另一条示意流动（独立 Points，沿曲线循环）
    const circuit = createFlow({
      paths: [
        [
          [-0.9, 1.35, -0.85],
          [-0.6, 1.7, -0.85],
          [-0.2, 1.55, -0.85],
        ],
      ],
      color: 0x58c4dc,
      count: 10,
      size: 0.05,
      speed: 0.18,
    });
    root.add(circuit.group);

    // 仪表 + 说明板
    const gauge = createGauge({
      title: '油圧',
      unit: 'kPa',
      min: 0,
      max: 600,
      value: 400,
      mode: 'dial',
      ranges: [
        { to: 120, color: '#ff4d4d' },
        { to: 480, color: '#58c4dc' },
        { to: 600, color: '#f5a524' },
      ],
      width: 0.9,
      position: [-1.05, 1.35, -0.78],
    });
    root.add(gauge.group);

    const plate = createPlate({
      title: '点検のポイント',
      lines: ['オイル量を点検する', '油圧計の針を見る'],
      width: 1.1,
      lamp: 'amber',
      position: [1.15, 1.5, -1.1],
    });
    root.add(plate.group);

    // 齿轮副（演示动画：子件 gearA / gearB 自转）
    const gears = createGearPair({ teethA: 12, teethB: 18, radiusA: 0.22, thickness: 0.07 });
    gears.position.set(0.95, 1.15, -0.9);
    root.add(gears);
    const gearA = gears.getObjectByName('gearA');
    const gearB = gears.getObjectByName('gearB');

    // 警告灯（油量低时点亮）
    const lamp = createLamp({ color: 0xff4d4d, radius: 0.07, on: false, position: [-0.1, 1.75, -0.78] });
    root.add(lamp.group);

    // 分解辅助（这里注册一个部件；有分解参数时 update 里 explode.apply(t)）
    const explode = createExplode();
    explode.add(plate.group, [0, 0.35, 0], { scale: 1.05 });
    explode.apply(0);

    /* ---------------- 帧更新：只读 params / elapsed，不新建对象 ---------------- */
    let phase = 0;
    const update = (_dt: number, elapsed: number, params: SceneParams): void => {
      const level = Math.min(1, Math.max(0, Number(params.oilLevel ?? 60) / 100));
      drum.setLevel(level);
      const pressure = 600 * level; // 示意：流量/油量决定油压
      gauge.update(pressure);
      lamp.setOn(level < 0.2);
      pipe.flow?.update(elapsed, 0.4 + level * 0.6);
      circuit.update(elapsed, 1);
      phase += 0.012 + level * 0.02;
      if (gearA) gearA.rotation.z = phase;
      if (gearB) gearB.rotation.z = -phase * (12 / 18);
    };

    update(0, 0, {}); // 首帧同步一次初始状态

    return {
      root,
      update,
      dispose(): void {
        pipe.flow?.dispose();
        circuit.dispose();
        gauge.dispose();
        plate.dispose();
        disposeMaterials(mats);
        disposeObject(root);
      },
    };
  },
});

export { scene as templateScene };
export default scene;
