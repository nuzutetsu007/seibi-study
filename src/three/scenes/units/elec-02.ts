/**
 * elec-02 充電装置（オルタネータ）（充电装置（发电机））
 *
 * 3D 场景：发动机（左，皮带轮）→ 皮带 → 交流发电机剖面（プーリ / ロータ / ステータ /
 * 整流器 6 二极管 / レギュレータ）→ 直流电缆 → バッテリ（右）；背墙有発電電圧計、
 * 負荷電流バー、充電警告灯与说明板。
 * 参数 rpm / load / regulator / beltOk 驱动转子与皮带旋转、整流二极管、电压稳定与警告灯。
 * 内容只复述 ch06-electrical.ts 中 elec-02 正文已有结论。
 */
import {
  createFlow,
  createGauge,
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
import { clamp, setLampLevel, twoPulleyBeltPath } from './elec-a';

const scene: SceneDefinition = defineScene({
  id: 'elec-02',
  titleJa: '充電装置（オルタネータ）',
  titleZh: '充电装置（发电机）',
  camera: { position: [3.7, 2.3, 5.0], target: [0, 1.05, -0.15], fov: 45 },
  presets: [
    { id: 'overview', label: '全体', position: [3.7, 2.3, 5.0], target: [0, 1.05, -0.15] },
    { id: 'alternator', label: 'オルタネータ断面', position: [1.5, 1.7, 3.0], target: [0, 1.0, 0.25] },
    { id: 'rectifier', label: '整流器・レギュレータ', position: [-1.6, 1.8, 2.2], target: [0.05, 1.1, 0.0] },
    { id: 'dash', label: '計器と警告灯', position: [2.0, 1.9, 2.7], target: [1.2, 1.4, -1.0] },
  ],
  params: [
    {
      key: 'rpm',
      kind: 'slider',
      label: 'エンジン回転数',
      description: 'エンジンの回転数。上がるとベルトでオルタネータが速く回り、発電する。',
      defaultValue: 900,
      min: 0,
      max: 3000,
      step: 100,
      unit: 'rpm',
    },
    {
      key: 'load',
      kind: 'slider',
      label: '電気負荷',
      description: '車の電気負荷（%）。大きいほどオルタネータから流れる電流が増える。',
      defaultValue: 40,
      min: 0,
      max: 100,
      step: 5,
      unit: '%',
    },
    {
      key: 'regulator',
      kind: 'toggle',
      label: 'レギュレータ',
      description:
        'ON なら励磁電流を加減して発電電圧を約 14V に安定させる。OFF にすると回転数で電圧が変わる。',
      defaultValue: true,
    },
    {
      key: 'beltOk',
      kind: 'toggle',
      label: 'ベルト正常',
      description: 'OFF にするとベルトの緩み・切断を再現。発電不足になり充電警告灯が点灯する。',
      defaultValue: true,
    },
  ],
  hotspots: [
    {
      id: 'alternator',
      labelJa: 'オルタネータ',
      labelZh: '交流发电机',
      labelEn: 'alternator',
      description:
        'エンジンが回るとベルトで駆動されて発電する。走行中の電気は主にオルタネータから供給され、バッテリも充電される。',
      position: [0, 1.68, 0.3],
    },
    {
      id: 'pulley',
      labelJa: 'プーリ',
      labelZh: '皮带轮',
      description: 'ベルトを介してエンジンの回転を受ける。点検ではベルトの張り具合・摩耗・亀裂を確認する。',
      position: [0, 0.98, 0.68],
      followPart: true,
    },
    {
      id: 'rotor',
      labelJa: 'ロータ',
      labelZh: '转子',
      labelEn: 'rotor',
      description:
        '回転する回転子。界磁コイルに電流を流すと磁石のようになり、回るとステータに磁界の変化を起こす。',
      position: [0, 0.98, 0.28],
      followPart: true,
    },
    {
      id: 'stator',
      labelJa: 'ステータ',
      labelZh: '定子',
      labelEn: 'stator',
      description: '固定された固定子。三相コイルに磁界の変化が起き、三相交流を発電する。',
      position: [0.3, 1.25, 0.28],
      followPart: true,
    },
    {
      id: 'rectifier',
      labelJa: '整流器',
      labelZh: '整流器',
      labelEn: 'rectifier',
      description:
        'ダイオード 6 個を使う。ダイオードは一方向にしか電流を通さないので、交流を直流に整流できる。',
      position: [0, 0.98, -0.05],
      followPart: true,
    },
    {
      id: 'regulator',
      labelJa: 'レギュレータ',
      labelZh: '电压调节器',
      labelEn: 'regulator',
      description: '励磁コイルに流す電流を加減し、発電電圧を約 14V（約 14.4V）に保つ。',
      position: [0.28, 1.42, 0.0],
      followPart: true,
    },
    {
      id: 'belt',
      labelJa: 'ベルト',
      labelZh: '皮带',
      description:
        '緩んだり切れたりして発電不足になると、走行中でも充電警告灯が点灯する。張り・摩耗・亀裂を点検する。',
      position: [-0.8, 1.2, 0.68],
    },
    {
      id: 'warning-lamp',
      labelJa: '充電警告灯',
      labelZh: '充电警告灯',
      labelEn: 'charge warning lamp',
      description:
        'イグニションスイッチ ON でエンジンがかかる前は点灯し、始動後に発電が始まると消灯する。走行中に点灯したら安全な場所に停車して点検する。',
      position: [0.55, 1.9, -1.22],
      followPart: true,
    },
    {
      id: 'voltmeter',
      labelJa: '発電電圧計',
      labelZh: '发电电压表',
      description: '発電電圧を示す。レギュレータが働くと約 14V（約 14.4V）に安定する。',
      position: [1.75, 1.75, -1.24],
    },
    {
      id: 'battery',
      labelJa: 'バッテリ',
      labelZh: '蓄电池',
      description: 'オルタネータの発電で充電される。点検ではバッテリ端子の状態も確認する。',
      position: [1.7, 0.78, 0.55],
    },
    {
      id: 'engine',
      labelJa: 'エンジン',
      labelZh: '发动机',
      description: 'エンジンが回ると、ベルトを介してオルタネータが駆動されて発電する。',
      position: [-1.6, 1.28, 0.3],
    },
  ],
  steps: [
    {
      id: 'step-overview',
      label: '全体を見る',
      captionZh:
        '发动机转动时，交流发电机由皮带驱动发电；行驶中的用电主要由它供给，同时给蓄电池充电。',
      captionJa: 'エンジンが回るとベルトでオルタネータが駆動されて発電し、バッテリも充電される。',
      presetId: 'overview',
      params: { rpm: 900, load: 40, regulator: true, beltOk: true },
      highlight: ['engine', 'belt', 'alternator', 'battery'],
    },
    {
      id: 'step-generate',
      label: 'ロータとステータ',
      captionZh:
        '给转子的励磁线圈通电后它像磁铁一样；转子旋转时定子的三相线圈中磁场发生变化，从而产生三相交流电。',
      captionJa: 'ロータ（界磁コイル）が回り、ステータの三相コイルに磁界の変化が起きて三相交流を発電する。',
      presetId: 'alternator',
      params: { rpm: 1200, load: 40, regulator: true, beltOk: true },
      highlight: ['rotor', 'stator', 'pulley'],
    },
    {
      id: 'step-rectify',
      label: '整流と電圧安定',
      captionZh:
        '交流电由整流器的 6 个二极管整流为直流电（二极管只允许电流单向通过）；调节器增减励磁电流，把发电电压稳定在约 14V。',
      captionJa: '整流器のダイオード 6 個で交流を直流にし、レギュレータが励磁電流を加減して約 14V に保つ。',
      presetId: 'rectifier',
      params: { rpm: 1800, load: 60, regulator: true, beltOk: true },
      highlight: ['rectifier', 'regulator', 'voltmeter'],
    },
    {
      id: 'step-warning',
      label: 'エンジン停止中',
      captionZh:
        '点火开关 ON、发动机尚未起动时充电警告灯点亮，电压表为蓄电池电压（约 12V 左右，未发电）。',
      captionJa: 'イグニションスイッチ ON・エンジン始動前は充電警告灯が点灯し、発電前なので電圧は低い。',
      presetId: 'dash',
      params: { rpm: 0, load: 40, regulator: true, beltOk: true },
      highlight: ['warning-lamp', 'voltmeter'],
    },
    {
      id: 'step-belt-slip',
      label: 'ベルトの緩み',
      captionZh: '把皮带设为松弛：发电不足，行驶中充电警告灯也会点亮。',
      captionJa: 'ベルトが緩むと発電不足になり、走行中でも充電警告灯が点灯する。',
      presetId: 'overview',
      params: { rpm: 900, load: 40, regulator: true, beltOk: false },
      highlight: ['belt', 'warning-lamp'],
    },
    {
      id: 'step-regulator-off',
      label: 'レギュレータ OFF',
      captionZh: '关掉调节器后，高转速下发电电压随转速升高而失去稳定。',
      captionJa: 'レギュレータを OFF にすると、回転数が上がるほど発電電圧が高くなっていく。',
      presetId: 'dash',
      params: { rpm: 2600, load: 40, regulator: false, beltOk: true },
      highlight: ['regulator', 'voltmeter'],
    },
  ],

  async build(ctx): Promise<SceneInstance> {
    const mats = createMaterials();
    const ALT_Y = 0.98;

    /* ---------------- Sculta 模型：发动机 + 皮带 + 发电机剖面 + 整流器 + 电池 ---------------- */
    const model = await loadScultaModel('elec-02', {
      mats,
      rootName: 'elec-02-root',
      bindings: {
        engine: 'engine',
        engine_pulley: { partId: 'engine', pivot: [-1.6, ALT_Y, 0.68] },
        alternator: 'alternator',
        rotor: { partId: 'rotor', pivot: [0, ALT_Y, 0.28] },
        stator: 'stator',
        rectifier: 'rectifier',
        regulator: 'regulator',
        pulley: { partId: 'pulley', pivot: [0, ALT_Y, 0.68] },
        belt: 'belt',
        battery: 'battery',
        warning_lamp: 'warning-lamp',
      },
      hotspots: ctx.hotspots,
    });
    const root = model.root;
    const rotor = model.find('rotor');
    const alternatorPulley = model.find('pulley');
    const enginePulley = model.find('engine_pulley');

    /* ---------------- 整流器ダイオード LED × 6（动态发光，three.js 侧） ---------------- */
    const diodeLeds: LampHandle[] = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const led = createLed({
        color: 0xffb84d,
        radius: 0.03,
        on: false,
        position: [Math.cos(a) * 0.21, ALT_Y + Math.sin(a) * 0.21, 0.035],
        name: 'diode-led',
      });
      setPartId(led.group, 'rectifier');
      root.add(led.group);
      diodeLeds.push(led);
    }

    /* ---------------- レギュレータ LED / 充電警告灯（动态发光） ---------------- */
    const regulatorLed: LampHandle = createLed({
      color: 0x58c4dc,
      radius: 0.032,
      on: false,
      position: [0.39, 1.42, 0.11],
      name: 'regulator-led',
    });
    setPartId(regulatorLed.group, 'regulator');
    root.add(regulatorLed.group);

    const warningLamp: LampHandle = createLamp({
      color: 0xff4d4d,
      radius: 0.085,
      on: true,
      intensity: 2.4,
      position: [0.55, 1.9, -1.22],
      name: 'charge-warning-bulb',
    });
    setPartId(warningLamp.group, 'warning-lamp');
    root.add(warningLamp.group);

    /* ---------------- 皮带 / 三相交流 / 直流 の流れ（Points 粒子） ---------------- */
    const beltPath = twoPulleyBeltPath([-1.6, ALT_Y], 0.27, [0, ALT_Y], 0.17, 0.68, 56);
    const beltFlow = createFlow({
      paths: [beltPath],
      color: 0x9aa6b2,
      count: 16,
      size: 0.058,
      speed: 0.4,
      closed: true,
      opacity: 0.95,
      name: 'belt-flow',
    });
    root.add(beltFlow.group);

    const dcCablePoints: Vec3Tuple[] = [
      [0.18, 0.78, -0.05],
      [0.72, 0.38, 0.1],
      [1.36, 0.2, 0.38],
      [1.874, 0.5, 0.55],
    ];
    const dcFlow = createFlow({
      paths: [dcCablePoints],
      color: 0x58c4dc,
      count: 14,
      size: 0.055,
      speed: 0.4,
      name: 'dc-flow',
    });
    root.add(dcFlow.group);

    const acPaths: Vec3Tuple[][] = [90, 210, 330].map((deg) => {
      const a = (deg * Math.PI) / 180;
      const a2 = a + 0.5;
      return [
        [Math.cos(a) * 0.32, ALT_Y + Math.sin(a) * 0.32, 0.3],
        [Math.cos(a2) * 0.27, ALT_Y + Math.sin(a2) * 0.27, 0.1],
        [Math.cos(a2) * 0.21, ALT_Y + Math.sin(a2) * 0.21, -0.05],
      ] as Vec3Tuple[];
    });
    const acFlow = createFlow({
      paths: acPaths,
      color: 0xffb84d,
      count: 8,
      size: 0.048,
      speed: 0.6,
      name: 'ac-flow',
    });
    root.add(acFlow.group);

    /* ---------------- 計器 / 説明板（CanvasTexture） ---------------- */
    const warningPlate = createPlate({
      title: '充電警告灯',
      lines: ['イグニション ON・始動前：点灯', '発電が始まると消灯', '走行中の点灯 → 停車して点検'],
      width: 1.05,
      lamp: 'red',
      position: [0.55, 1.4, -1.3],
    });
    root.add(warningPlate.group);

    const voltageGauge = createGauge({
      title: '発電電圧',
      unit: 'V',
      min: 0,
      max: 18,
      value: 12.4,
      mode: 'dial',
      ranges: [
        { to: 12.6, color: '#ff4d4d' },
        { to: 15, color: '#58c4dc' },
        { to: 18, color: '#f5a524' },
      ],
      width: 0.88,
      position: [1.78, 1.75, -1.3],
    });
    root.add(voltageGauge.group);

    const currentGauge = createGauge({
      title: '負荷電流',
      unit: 'A',
      min: 0,
      max: 100,
      value: 0,
      mode: 'bar',
      ranges: [
        { to: 60, color: '#4ade80' },
        { to: 100, color: '#58c4dc' },
      ],
      width: 0.7,
      position: [1.78, 1.05, -1.3],
    });
    root.add(currentGauge.group);

    const mainPlate = createPlate({
      title: '発電と整流',
      lines: [
        'ベルトでオルタネータを駆動',
        'ロータ回転 → ステータに三相交流',
        '整流器（ダイオード 6 個）→ 直流',
        'レギュレータ → 約 14V に安定',
      ],
      width: 1.5,
      lamp: 'cyan',
      position: [-1.65, 1.75, -1.3],
    });
    root.add(mainPlate.group);

    /* ---------------- 帧更新 ---------------- */
    let altAngle = 0;
    let engineAngle = 0;
    let lastPlateLamp = '';
    let beltColor = 0x9aa6b2;

    const update = (dt: number, elapsed: number, params: SceneParams): void => {
      const rpm = clamp(Number(params.rpm ?? 900), 0, 3000);
      const load = clamp(Number(params.load ?? 40), 0, 100);
      const regulatorOn = params.regulator !== false;
      const beltOk = params.beltOk !== false;

      // 皮带打滑时转子转速大幅下降
      const altSpeed = beltOk ? rpm * 1.5 : rpm * 0.35;
      const generating = altSpeed > 550;

      // 旋转（dt 驱动，帧率无关）
      altAngle += dt * altSpeed * 0.0042;
      engineAngle += dt * rpm * 0.0042 * 0.63;
      rotor.rotation.z = altAngle;
      alternatorPulley.rotation.z = altAngle;
      enginePulley.rotation.z = engineAngle;

      // 皮带流动（跟随发动机；打滑时变红）
      const wantColor = beltOk ? 0x9aa6b2 : 0xff6b3d;
      if (wantColor !== beltColor) {
        beltFlow.setColor(wantColor);
        beltColor = wantColor;
      }
      beltFlow.update(elapsed, 0.15 + clamp(rpm / 3000, 0, 1) * 1.1);

      // 三相交流 → 整流器 的流动
      acFlow.setVisible(generating);
      dcFlow.setVisible(generating);
      if (generating) {
        const speed = 0.3 + clamp(altSpeed / 4500, 0, 1) * 1.2;
        acFlow.update(elapsed, speed);
        dcFlow.update(elapsed, speed * (0.4 + (load / 100) * 0.8));
      }

      // 6 个二极管：三组交替导通（三相整流的示意）
      const pair = Math.floor((altAngle / (Math.PI / 3)) % 3);
      for (let i = 0; i < diodeLeds.length; i++) {
        const active = generating && (i === pair * 2 || i === pair * 2 + 1);
        setLampLevel(diodeLeds[i], active ? 1 : 0, 0xffb84d, 1.5);
      }

      // レギュレータ LED（発電中は明滅）
      const regLevel = generating ? 0.55 + 0.35 * Math.sin(elapsed * 4) : 0;
      setLampLevel(regulatorLed, regLevel, 0x58c4dc, 1.4);

      // 电压：レギュレータ ON なら約 14.4V に安定、OFF なら回転数で変化
      let voltage: number;
      if (!generating) {
        voltage = 12.4;
      } else if (regulatorOn) {
        voltage = 14.4;
      } else {
        voltage = clamp(9 + (altSpeed / 3000) * 9, 9, 18);
      }
      const current = generating ? (load * 0.8 + 2) : 0;

      voltageGauge.update(voltage);
      currentGauge.update(current);

      // 充電警告灯：発電していなければ点灯
      const warnOn = !generating;
      setLampLevel(warningLamp, warnOn ? 1 : 0, 0xff4d4d, 2.4);

      const plateLamp = warnOn ? 'red' : regulatorOn ? 'green' : 'amber';
      if (plateLamp !== lastPlateLamp) {
        warningPlate.setLamp(plateLamp);
        lastPlateLamp = plateLamp;
      }
    };

    update(0, 0, {});

    return {
      root,
      update,
      dispose(): void {
        beltFlow.dispose();
        dcFlow.dispose();
        acFlow.dispose();
        voltageGauge.dispose();
        currentGauge.dispose();
        mainPlate.dispose();
        warningPlate.dispose();
        disposeMaterials(mats);
        disposeObject(root);
      },
    };
  },
});

export default scene;
