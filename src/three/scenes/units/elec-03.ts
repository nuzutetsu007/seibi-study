/**
 * elec-03 始動装置と点火装置（起动装置与点火装置）
 *
 * 3D 场景：左侧为起动机剖面（マグネット・スイッチ / 電機子 / ブラシ / ピニオン）与
 * 飞轮齿圈（リング・ギヤ）；右侧为点火线圈（一次/二次线圈）+ 火花塞 + 燃烧室剖面；
 * 背墙有イグニション・スイッチ（钥匙）、回転数表、说明板与状态板。
 * 参数 key（OFF/ACC/ON/START）与 rpm 驱动小齿轮推出、飞轮旋转、点火火花与流动。
 * 内容只复述 ch06-electrical.ts 中 elec-03 正文已有结论。
 */
import {
  createFlow,
  createGauge,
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
import { approach, clamp, createSparkEffect, setLampLevel } from './elec-a';

const KEY_ORDER = ['OFF', 'ACC', 'ON', 'START'] as const;

const KEY_PLATE: Record<string, string[]> = {
  OFF: ['電気が流れない', '点火・始動とも停止'],
  ACC: ['アクセサリのみ', '点火・始動は動かない'],
  ON: ['エンジン回転中', '点火コイルが火花を作る'],
  START: ['マグネットスイッチ ON', 'ピニオン → リングギヤ噛み合い'],
};

const scene: SceneDefinition = defineScene({
  id: 'elec-03',
  titleJa: '始動装置と点火装置',
  titleZh: '起动装置与点火装置',
  camera: { position: [3.6, 2.3, 5.0], target: [-0.05, 1.0, -0.1], fov: 45 },
  presets: [
    { id: 'overview', label: '全体', position: [3.6, 2.3, 5.0], target: [-0.05, 1.0, -0.1] },
    { id: 'starter', label: 'スタータとリングギヤ', position: [-0.1, 1.25, 3.1], target: [-0.55, 0.75, 0.0] },
    { id: 'ignition', label: '点火コイル・スパークプラグ', position: [2.1, 1.8, 2.4], target: [0.6, 1.2, 0.05] },
    { id: 'dash', label: 'キースイッチと計器', position: [3.0, 1.9, 1.8], target: [1.9, 1.4, -1.0] },
  ],
  params: [
    {
      key: 'key',
      kind: 'select',
      label: 'キー',
      description:
        'イグニションスイッチ。START でスタータが回り、マグネットスイッチがピニオンをリングギヤに噛み合わせる。ON で点火装置が働く。',
      defaultValue: 'ON',
      options: [
        { value: 'OFF', label: 'OFF' },
        { value: 'ACC', label: 'ACC' },
        { value: 'ON', label: 'ON' },
        { value: 'START', label: 'START' },
      ],
    },
    {
      key: 'rpm',
      kind: 'slider',
      label: 'エンジン回転数',
      description:
        'ON のときのエンジン回転数。上がると火花の間隔が短くなり、点火時期を早める（進角）制御が働く。',
      defaultValue: 900,
      min: 800,
      max: 6000,
      step: 100,
      unit: 'rpm',
    },
  ],
  hotspots: [
    {
      id: 'starter',
      labelJa: 'スタータ・モータ',
      labelZh: '起动机',
      labelEn: 'starter motor',
      description:
        '止まっているエンジンを最初に回す電動機。直流直巻電動機で、小さくても大きな回転力を出す。',
      position: [-0.15, 0.86, 0.18],
    },
    {
      id: 'magnetic-switch',
      labelJa: 'マグネット・スイッチ',
      labelZh: '电磁开关',
      labelEn: 'magnetic switch',
      description:
        'キー操作でバッテリの大電流を電動機へ送り、同時にピニオンをリングギヤへ押し出す。',
      position: [-0.41, 0.9, 0.0],
      followPart: true,
    },
    {
      id: 'pinion',
      labelJa: 'ピニオン',
      labelZh: '小齿轮',
      labelEn: 'pinion',
      description: 'リングギヤに噛み合ってエンジンを回す。エンジン始動後は戻り、歯車を傷めないようにする。',
      position: [-0.74, 0.5, 0.16],
    },
    {
      id: 'ring-gear',
      labelJa: 'リング・ギヤ',
      labelZh: '飞轮齿圈',
      labelEn: 'ring gear',
      description: 'エンジンのクランクに付く歯車。ピニオンと噛み合ってエンジンを回す。',
      position: [-0.9, 1.05, 0.0],
      followPart: true,
    },
    {
      id: 'armature',
      labelJa: '電機子',
      labelZh: '电枢',
      description: 'スタータ・モータは直流直巻電動機。電機子が回って大きな回転力を生む。',
      position: [-0.41, 0.45, 0.0],
      followPart: true,
    },
    {
      id: 'brushes',
      labelJa: 'ブラシ',
      labelZh: '电刷',
      description: '電刷。回転する電機子の整流子に接して電流を送る。',
      position: [-0.13, 0.45, 0.0],
      followPart: true,
    },
    {
      id: 'key-switch',
      labelJa: 'イグニション・スイッチ',
      labelZh: '点火开关（钥匙）',
      description: 'キーを回して操作する。START でマグネットスイッチが働き、スタータがエンジンを回す。',
      position: [1.95, 1.5, -1.26],
      followPart: true,
    },
    {
      id: 'battery',
      labelJa: 'バッテリ',
      labelZh: '蓄电池',
      description: 'キー操作で、バッテリの大電流がマグネット・スイッチを通って電動機へ送られる。',
      position: [1.5, 0.58, 0.55],
    },
    {
      id: 'ignition-coil',
      labelJa: 'イグニション・コイル',
      labelZh: '点火线圈',
      labelEn: 'ignition coil',
      description:
        '鉄心に一次コイルと二次コイルを巻いたもの。イグナイタが一次コイルの電流を断続すると、誘導作用で二次コイルに数万ボルトの高電圧が発生する。',
      position: [0.55, 1.35, -0.14],
      followPart: true,
    },
    {
      id: 'spark-plug',
      labelJa: 'スパーク・プラグ',
      labelZh: '火花塞',
      labelEn: 'spark plug',
      description:
        '中心電極と接地電極のすき間（ギャップ）で火花放電を起こす。ギャップは約 0.8〜1.1mm で、摩耗すると広がるため点検と調整が必要。',
      position: [0.55, 0.92, 0.36],
      followPart: true,
    },
    {
      id: 'heat-range',
      labelJa: '熱価',
      labelZh: '热值',
      labelEn: 'heat range',
      description:
        '数字が大きいほど放熱がよい「冷え型」で、高速・高負荷向き。数字が小さい「熱い型」は低速・軽負荷向き。',
      position: [0.72, 1.15, 0.34],
    },
  ],
  steps: [
    {
      id: 'step-overview',
      label: '全体を見る',
      captionZh:
        '起动装置的核心是起动机：它是让停止的发动机初次转动的电动机，是直流串励电动机，体积虽小却能产生很大的转矩。',
      captionJa: '始動装置の中心はスタータ・モータ。直流直巻電動機で、小さくても大きな回転力を出す。',
      presetId: 'overview',
      params: { key: 'ON', rpm: 900 },
      highlight: ['starter', 'ring-gear', 'ignition-coil'],
    },
    {
      id: 'step-start',
      label: 'キーを START に',
      captionZh:
        '操作钥匙时，电磁开关把蓄电池的大电流送到电动机，同时推出小齿轮与发动机的飞轮齿圈啮合；发动机起动后小齿轮退回，避免损坏齿圈。',
      captionJa:
        'キーを操作するとマグネット・スイッチが大電流を電動機へ送り、ピニオンをリング・ギヤに噛み合わせる。始動後はピニオンが戻る。',
      presetId: 'starter',
      params: { key: 'START', rpm: 900 },
      highlight: ['magnetic-switch', 'pinion', 'ring-gear', 'armature'],
    },
    {
      id: 'step-ignition',
      label: '点火コイルの高電圧',
      captionZh:
        '点火线圈在铁心上绕制一次线圈和二次线圈；点火器接通、切断一次线圈电流时，由于互感（电磁感应）作用，二次线圈产生数万伏的高压电。',
      captionJa:
        'イグニション・コイルは鉄心に一次・二次コイルを巻く。一次電流を断続すると二次コイルに数万ボルトの高電圧が発生する。',
      presetId: 'ignition',
      params: { key: 'ON', rpm: 1200 },
      highlight: ['ignition-coil', 'spark-plug'],
    },
    {
      id: 'step-gap',
      label: 'スパーク・プラグと熱価',
      captionZh:
        '火花塞在中心电极与接地电极之间的间隙（约 0.8～1.1mm）产生火花放电；热值数字越大越冷（散热好，适合高速高负荷），数字越小越热。',
      captionJa:
        'スパーク・プラグはギャップ（約 0.8〜1.1mm）で火花放電する。熱価は数字が大きいほど放熱がよい「冷え型」。',
      presetId: 'ignition',
      params: { key: 'ON', rpm: 900 },
      highlight: ['spark-plug', 'heat-range'],
    },
    {
      id: 'step-advance',
      label: '高回転での進角',
      captionZh:
        '点火时期设定在压缩上止点附近；发动机转速升高时会把点火时期提前（进角），以改善输出功率和油耗，现在由 ECU 根据转速和负荷进行电子控制。',
      captionJa:
        '回転速度が上がると点火時期を早める「進角」を行い、出力と燃費を良くする。今は ECU が電子制御する。',
      presetId: 'ignition',
      params: { key: 'ON', rpm: 4200 },
      highlight: ['spark-plug', 'ignition-coil', 'spark-plug'],
    },
    {
      id: 'step-off',
      label: 'キー OFF',
      captionZh: '把钥匙转到 OFF：起动机与点火装置都停止工作。',
      captionJa: 'キーを OFF にすると、始動装置も点火装置も止まる。',
      presetId: 'dash',
      params: { key: 'OFF', rpm: 900 },
      highlight: ['key-switch', 'battery'],
    },
  ],

  async build(ctx): Promise<SceneInstance> {
    const mats = createMaterials();

    /* ---------------- Sculta 模型：起动机 + 飞轮齿圈 + 点火线圈 + 火花塞 + 钥匙开关 ---------------- */
    const model = await loadScultaModel('elec-03', {
      mats,
      rootName: 'elec-03-root',
      bindings: {
        ring_gear: { partId: 'ring-gear', pivot: [-0.9, 1.05, 0] },
        starter: 'starter',
        armature: { partId: 'armature', pivot: [-0.41, 0.44, 0] },
        brushes: 'brushes',
        magnetic_switch: 'magnetic-switch',
        pinion: { partId: 'pinion', pivot: [-0.67, 0.44, 0] },
        shift_fork: { partId: 'pinion', pivot: [-0.67, 0.56, 0] },
        battery: 'battery',
        ignition_coil: 'ignition-coil',
        spark_plug: 'spark-plug',
        key_switch: 'key-switch',
        key: { pivot: [1.95, 1.5, -1.24], noPartId: true },
      },
      hotspots: ctx.hotspots,
    });
    const root = model.root;
    const ringGear = model.find('ring_gear');
    const armature = model.find('armature');
    const pinion = model.find('pinion');
    const forkArm = model.find('shift_fork');
    const key = model.find('key');

    /* ---------------- 火花 + 光晕（动态闪烁，保留在 three.js） ---------------- */
    const plug = createSparkEffect(0xffe28a, [0.55, 0.59, 0.3]);
    setPartId(plug.group, 'spark-plug');
    root.add(plug.group);

    const coilLed: LampHandle = createLed({
      color: 0xffe28a,
      radius: 0.032,
      on: false,
      position: [0.71, 1.51, -0.14],
      name: 'coil-led',
    });
    setPartId(coilLed.group, 'ignition-coil');
    root.add(coilLed.group);

    /* ---------------- 电流の流れ（Points 粒子） ---------------- */
    const starterCable: Vec3Tuple[] = [
      [1.68, 0.52, 0.5],
      [0.95, 0.3, 0.38],
      [0.05, 0.35, -0.05],
      [-0.41, 0.82, 0.0],
    ];
    const starterFlow = createFlow({
      paths: [starterCable],
      color: 0xffb84d,
      count: 16,
      size: 0.058,
      speed: 1.2,
      name: 'starter-flow',
    });
    root.add(starterFlow.group);

    const htWirePoints: Vec3Tuple[] = [
      [0.55, 1.63, -0.2],
      [0.63, 1.75, -0.02],
      [0.58, 1.56, 0.22],
      [0.55, 1.18, 0.3],
    ];
    const ignitionFlow = createFlow({
      paths: [
        [
          [1.95, 1.5, -1.26],
          [1.4, 1.85, -0.8],
          [0.66, 1.7, -0.35],
          [0.55, 1.1, -0.2],
          [0.55, 1.63, -0.2],
          ...htWirePoints.slice(1),
          [0.55, 0.94, 0.3],
        ],
      ],
      color: 0xffe28a,
      count: 14,
      size: 0.052,
      speed: 0.5,
      name: 'ignition-flow',
    });
    root.add(ignitionFlow.group);

    /* ---------------- 計器 / 説明板（CanvasTexture） ---------------- */
    const rpmGauge = createGauge({
      title: '回転数',
      unit: 'rpm',
      min: 0,
      max: 6000,
      value: 0,
      mode: 'dial',
      ranges: [
        { to: 1000, color: '#58c4dc' },
        { to: 4000, color: '#4ade80' },
        { to: 6000, color: '#f5a524' },
      ],
      width: 0.86,
      position: [2.2, 1.78, -1.3],
    });
    root.add(rpmGauge.group);

    const mainPlate = createPlate({
      title: '始動と点火',
      lines: [
        'キー START → マグネット・スイッチ',
        'ピニオンをリング・ギヤに噛み合わせる',
        'イグニション・コイル → 数万ボルト',
        'スパーク・プラグのギャップ 0.8〜1.1mm',
        '熱価：数字が大きいほど冷え型',
      ],
      width: 1.6,
      lamp: 'cyan',
      position: [-1.65, 1.8, -1.3],
    });
    root.add(mainPlate.group);

    const keyPlate = createPlate({
      title: 'キー：ON',
      lines: KEY_PLATE.ON,
      width: 1.25,
      lamp: 'green',
      position: [1.75, 0.92, -1.3],
    });
    root.add(keyPlate.group);

    /* ---------------- 帧更新 ---------------- */
    let keyAngle = -Math.PI / 3;
    let pinionX = -0.32;
    let armAngle = 0;
    let ringAngle = 0;
    let sparkPhase = 0;
    let lastKey = '';
    let lastPlateLamp = '';

    const update = (dt: number, elapsed: number, params: SceneParams): void => {
      const rawKey = String(params.key ?? 'ON');
      const keyName = (KEY_ORDER as readonly string[]).includes(rawKey) ? rawKey : 'ON';
      const rpmSetting = clamp(Number(params.rpm ?? 900), 800, 6000);
      const starting = keyName === 'START';
      const running = keyName === 'ON' || starting;
      const engineRpm = starting ? 260 : keyName === 'ON' ? rpmSetting : 0;

      // 钥匙旋转（OFF 0 → ACC -30° → ON -60° → START -90°）
      const keyIndex = Math.max(0, KEY_ORDER.indexOf(keyName as (typeof KEY_ORDER)[number]));
      keyAngle = approach(keyAngle, -(keyIndex * Math.PI) / 6, dt, 9);
      key.rotation.z = keyAngle;

      // 小齿轮推出 / 退回
      pinionX = approach(pinionX, starting ? -0.55 : -0.32, dt, 7);
      pinion.position.x = pinionX;
      forkArm.position.x = pinionX;

      // 起动机电枢旋转 + 小齿轮自转
      if (starting) armAngle += dt * 15;
      armature.rotation.x = armAngle;
      pinion.rotation.x = armAngle;

      // 飞轮齿圈旋转（START 时由起动机带动，ON 时由发动机带动）
      ringAngle += dt * engineRpm * 0.0026;
      ringGear.rotation.x = ringAngle;

      // 点火火花：频率随转速上升（可视化节流，便于观察）
      const sparkHz = starting ? 1.1 : keyName === 'ON' ? 0.8 + ((rpmSetting - 800) / 5200) * 3.2 : 0;
      const sparkActive = sparkHz > 0;
      if (sparkActive) sparkPhase += dt * sparkHz;
      const flash = sparkActive && sparkPhase % 1 < 0.18;
      const sparkScale = flash ? 1 : 0.001;
      plug.spark.scale.setScalar(sparkScale);
      plug.aura.scale.setScalar(flash ? 1.0 + 0.35 * Math.sin(elapsed * 40) : 0.001);
      setLampLevel(coilLed, flash ? 1 : 0, 0xffe28a, 2.0);

      // 电子流
      starterFlow.setVisible(starting);
      if (starting) starterFlow.update(elapsed, 1.3);
      ignitionFlow.setVisible(running);
      if (running) {
        const speed = starting ? 0.5 : 0.35 + clamp((rpmSetting - 800) / 5200, 0, 1) * 1.3;
        ignitionFlow.update(elapsed, speed);
      }

      // 回転数表
      rpmGauge.update(engineRpm);

      // 状态板（仅状态变化时重绘）
      if (keyName !== lastKey) {
        keyPlate.setText(`キー：${keyName}`, KEY_PLATE[keyName] ?? KEY_PLATE.ON);
        lastKey = keyName;
      }
      const plateLamp = keyName === 'START' ? 'amber' : keyName === 'ON' ? 'green' : 'off';
      if (plateLamp !== lastPlateLamp) {
        keyPlate.setLamp(plateLamp);
        mainPlate.setLamp(running ? 'cyan' : 'off');
        lastPlateLamp = plateLamp;
      }
    };

    update(0, 0, {});

    return {
      root,
      update,
      dispose(): void {
        starterFlow.dispose();
        ignitionFlow.dispose();
        rpmGauge.dispose();
        mainPlate.dispose();
        keyPlate.dispose();
        disposeMaterials(mats);
        disposeObject(root);
      },
    };
  },
});

export default scene;
