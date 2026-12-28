/**
 * mat-05 法令と安全衛生 —— 3D 整备车间安全场景。
 * 内容只复述 ch08-materials.ts / mat-05 正文：道路運送車両法（登録・検査・保安基準・整備）、
 * 車検（自家用乗用車は初回3年・その後2年ごと）、自動車整備士（1級・2級・3級）、
 * 労働安全衛生（保護具・換気・局所排気・有機溶剤作業主任者の指示・火気を避ける・支持の確認）、
 * 廃油・廃液の分別回収、冷媒の専用回収機による回収。
 */
import * as THREE from 'three';
import {
  createBackWall,
  createFlow,
  createGauge,
  createMaterials,
  createPlate,
  createPlatform,
  defineScene,
  disposeMaterials,
  disposeObject,
  setPartId,
  type SceneDefinition,
  type SceneInstance,
  type SceneParams,
} from '../../kit';
import {
  createFireExtinguisher,
  createJack,
  createJackStand,
  createPpeStation,
  createRefrigerantRecovery,
  createSimpleCar,
  createSpill,
  createVentHood,
  createWasteStation,
  createWheelChock,
} from './mat-b';

type Scenario = 'safe' | 'no-stand' | 'no-vent' | 'oil-spill';

const CAR_LIFT = 0.16;
const WALL_Z = -2.24;

interface ScenarioInfo {
  title: string;
  lines: string[];
  lamp: 'green' | 'amber' | 'red';
}

const SCENARIO_INFO: Record<Scenario, ScenarioInfo> = {
  safe: {
    title: '安全チェック',
    lines: [
      '支持：ジャッキ＋スタンドで確実に支持',
      '換気：十分に行い、必要なら局所排気・保護マスク',
      '保護具：保護メガネ・手袋・安全靴・耳栓・作業着',
      '廃油・廃液：決められた容器に分けて集める',
    ],
    lamp: 'green',
  },
  'no-stand': {
    title: '支持不足：車両落下の危険',
    lines: [
      'ジャッキだけで支持すると車両が落下するおそれ',
      'ジャッキやリフトを使うときは支持が確実か確認する',
      '整理整頓を保つ',
    ],
    lamp: 'red',
  },
  'no-vent': {
    title: '換気不足：有機溶剤中毒の危険',
    lines: [
      '有機溶剤・排気・塗装粉じんの吸入を防ぐ',
      '換気を十分に行い、局所排気装置や保護マスクを使う',
      '有機溶剤作業主任者の指示に従い、火気を避ける',
    ],
    lamp: 'amber',
  },
  'oil-spill': {
    title: '油汚れ・火気：火災の危険',
    lines: [
      '有機溶剤の作業では火気を避ける（火気厳禁）',
      '廃油・廃液は下水・河川・土に流さない',
      '決められた容器に分けて集め、産業廃棄物として処理・リサイクル',
    ],
    lamp: 'red',
  },
};

function scenarioOf(value: string): Scenario {
  return value === 'no-stand' || value === 'no-vent' || value === 'oil-spill' ? value : 'safe';
}

const scene: SceneDefinition = defineScene({
  id: 'mat-05',
  titleJa: '法令と安全衛生',
  titleZh: '法规与安全卫生',
  camera: { position: [3.3, 2.7, 5.3], target: [-0.2, 1.0, -0.6], fov: 45 },
  presets: [
    { id: 'overview', label: '全体', position: [3.3, 2.7, 5.3], target: [-0.2, 1.0, -0.6] },
    { id: 'ppe', label: '保護具', position: [-1.5, 1.75, -0.1], target: [-3.0, 1.6, -2.2] },
    { id: 'support', label: '支持（ジャッキ・スタンド）', position: [1.2, 1.3, 1.75], target: [-0.5, 0.45, -0.1] },
    { id: 'vent', label: '換気・局所排気', position: [0.35, 2.0, 1.95], target: [-0.8, 1.9, -0.45] },
    { id: 'waste', label: '廃油・廃液', position: [3.3, 1.35, 2.6], target: [2.4, 0.5, 0.8] },
    { id: 'fire', label: '火気と油汚れ', position: [2.9, 1.5, 1.3], target: [1.4, 0.6, -1.2] },
    { id: 'law', label: '法令の掲示', position: [-0.6, 2.45, 0.7], target: [-1.9, 2.45, -2.24] },
  ],
  params: [
    {
      key: 'scenario',
      kind: 'select',
      label: '作業シナリオ',
      description:
        '正常作業と危険な情景を切り替える：ジャッキだけで支持（支持不足）、換気不足・有機溶剤、油汚れ・火気の危険。',
      defaultValue: 'safe',
      options: [
        { value: 'safe', label: '正常（安全な作業）' },
        { value: 'no-stand', label: 'ジャッキだけで支持' },
        { value: 'no-vent', label: '換気不足・有機溶剤' },
        { value: 'oil-spill', label: '油汚れ・火気の危険' },
      ],
    },
    {
      key: 'vent',
      kind: 'slider',
      label: '換気量',
      description: '局所排気装置・換気の量（0–100%）。下げるとファンが止まり、有機溶剤の蒸気がこもる。',
      defaultValue: 80,
      min: 0,
      max: 100,
      step: 10,
      unit: '%',
    },
    {
      key: 'ppe',
      kind: 'toggle',
      label: '保護具を着用',
      description: '作業の内容に合わせて、保護メガネ・手袋・安全靴・耳栓・作業着などの保護具を着用する。',
      defaultValue: true,
    },
  ],
  hotspots: [
    {
      id: 'ppe',
      labelJa: '保護具',
      labelZh: '防护用具',
      labelEn: 'protective gear',
      description:
        '作業の内容に合わせて、保護メガネ、手袋、安全靴、耳栓、作業着などの保護具を着用する。有機溶剤・排気・塗装粉じんを吸い込まないよう、必要なときは保護マスクを使う。',
      position: [-3.0, 2.2, WALL_Z],
    },
    {
      id: 'fire-extinguisher',
      labelJa: '消火器・火気厳禁',
      labelZh: '灭火器・严禁烟火',
      labelEn: 'fire extinguisher',
      description:
        '有機溶剤を使う作業では、有機溶剤作業主任者の指示に従い、火気を避け（火気厳禁）、換気を十分に行う。',
      position: [1.1, 0.98, -1.92],
    },
    {
      id: 'jack',
      labelJa: 'ジャッキ',
      labelZh: '千斤顶',
      labelEn: 'jack',
      description: 'ジャッキで車両を持ち上げるときは、支持が確実か確認し、車両が落ちないようにする。',
      position: [0.62, 0.85, -0.5],
    },
    {
      id: 'jack-stand',
      labelJa: 'ジャッキスタンド・車止め',
      labelZh: '支架・挡块',
      labelEn: 'jack stand & chock',
      description:
        'ジャッキやリフトを使うときは支持を確実にして車両の落下を防ぎ、整理整頓を保つ。ジャッキだけで支えると危険。',
      position: [-1.85, 0.9, -0.28],
    },
    {
      id: 'ventilation',
      labelJa: '局所排気装置',
      labelZh: '局部排气装置',
      labelEn: 'local exhaust',
      description:
        '有機溶剤・排気・塗装粉じんを吸い込まないよう、換気を十分に行う。必要に応じて局所排気装置や保護マスクを使う。',
      position: [-0.8, 2.55, -0.45],
    },
    {
      id: 'waste',
      labelJa: '廃油・廃液の回収',
      labelZh: '废油・废液回收',
      labelEn: 'waste oil & liquid',
      description:
        '廃油・廃液は絶対に下水や河川、土に流してはいけない。オイル、LLC、ブレーキ液、バッテリの電解液、洗浄液などは、それぞれ決められた容器に分けて集め、産業廃棄物として適切に処理・リサイクルする。',
      position: [2.3, 1.05, 0.9],
    },
    {
      id: 'refrigerant',
      labelJa: '冷媒回収機',
      labelZh: '制冷剂回收机',
      labelEn: 'refrigerant recovery',
      description: 'エアコンの冷媒（フロンなど）は大気に放出せず、専用の回収機で回収する。',
      position: [3.1, 1.05, -0.7],
    },
    {
      id: 'law',
      labelJa: '法令の掲示',
      labelZh: '法规要点',
      labelEn: 'law & qualifications',
      description:
        '道路運送車両法は、自動車の登録・検査・保安基準・整備などについて定める。車検は保安基準に適合しているかを一定の期間ごとに確かめる制度（自家用乗用車は初回が新規登録から3年、その後2年ごと）。自動車整備士は1級・2級・3級の国家資格。',
      position: [-1.9, 3.02, WALL_Z],
    },
  ],
  steps: [
    {
      id: 'step-overview',
      label: '全体を見る',
      captionZh:
        '整备车间：车辆由千斤顶和支架支撑，上方有局部排气装置，墙上有防护用具、灭火器，旁边是废油废液回收容器和制冷剂回收机，墙上贴有法规要点。',
      captionJa: '整備工場：車両をジャッキとスタンドで支持し、上に局所排気装置。保護具・消火器・廃油廃液・冷媒回収機がある。',
      presetId: 'overview',
      params: { scenario: 'safe', vent: 80, ppe: true },
      highlight: ['ppe'],
    },
    {
      id: 'step-ppe',
      label: '保護具を着用',
      captionZh:
        '按作业内容佩戴护目镜、手套、安全鞋、耳塞、工作服等防护用具。为避免吸入有机溶剂、尾气和涂装粉尘，要充分通风，必要时使用局部排气装置或防护口罩。',
      captionJa: '作業に合わせて保護メガネ・手袋・安全靴・耳栓・作業着を着用し、換気と保護マスクを使う。',
      presetId: 'ppe',
      params: { scenario: 'safe', vent: 80, ppe: true },
      highlight: ['ppe'],
    },
    {
      id: 'step-support',
      label: '支持を確実に（危険な情景）',
      captionZh:
        '使用举升机或千斤顶时，要确认支撑可靠防止车辆掉落，并保持整理整顿。不安全情景：只靠千斤顶支撑，车辆有掉落的危险（支架消失、警示灯变红）。',
      captionJa: 'ジャッキやリフト使用時は支持を確実にする。ジャッキだけの支持は車両落下のおそれ。',
      presetId: 'support',
      params: { scenario: 'no-stand', vent: 80, ppe: true },
      highlight: ['jack', 'jack-stand'],
    },
    {
      id: 'step-vent',
      label: '換気・有機溶剤',
      captionZh:
        '为防止有机溶剂中毒，要遵从有机溶剂作业主任的指示，远离烟火并保持通风，必要时使用局部排气装置和防护口罩。不安全情景：换气量很低，粉灰色蒸气在车间里滞留。',
      captionJa: '有機溶剤中毒を防ぐため、有機溶剤作業主任者の指示に従い、火気を避け換気を十分に行う。',
      presetId: 'vent',
      params: { scenario: 'no-vent', vent: 10, ppe: true },
      highlight: ['ventilation'],
    },
    {
      id: 'step-waste',
      label: '廃油・廃液の処理',
      captionZh:
        '维修产生的废油、废液绝不能流入下水道、河流或土壤。机油、LLC、制动液、蓄电池电解液、清洗液等要分别收集到规定的容器，作为产业废弃物妥善处理或回收利用。空调制冷剂也不得排放到大气，要用专用回收机回收。',
      captionJa:
        '廃油・廃液は下水・河川・土に流さず、決められた容器に分けて集め、産業廃棄物として処理・リサイクルする。冷媒は専用の回収機で回収する。',
      presetId: 'waste',
      params: { scenario: 'safe', vent: 80, ppe: true },
      highlight: ['waste', 'refrigerant'],
    },
    {
      id: 'step-fire',
      label: '火気厳禁・油汚れ',
      captionZh:
        '使用有机溶剂的作业要远离烟火（火気厳禁）。油污和废油会成为火灾隐患，要整理整顿、把废油分装到规定容器。',
      captionJa: '有機溶剤の作業では火気を避ける（火気厳禁）。油汚れは火災の危険になる。',
      presetId: 'fire',
      params: { scenario: 'oil-spill', vent: 80, ppe: true },
      highlight: ['fire-extinguisher', 'waste'],
    },
    {
      id: 'step-law',
      label: '法令と資格',
      captionZh:
        '《道路运输车辆法》规定汽车的登记、检验、安全标准、维修等事项。私家乘用车车检首次为新车登记后3年、之后每2年一次。汽车维修士是国家资格，1级负责大型车及高难度维修，2级负责普通车，3级在2级指导下做基础维修。',
      captionJa:
        '道路運送車両法は登録・検査・保安基準・整備を定める。自家用乗用車の車検は初回3年、その後2年ごと。自動車整備士は1級・2級・3級の国家資格。',
      presetId: 'law',
      params: { scenario: 'safe', vent: 80, ppe: true },
      highlight: ['law'],
    },
  ],

  build(): SceneInstance {
    const mats = createMaterials();
    const root = new THREE.Group();
    root.name = 'mat-05-root';

    root.add(createPlatform({ width: 7.4, depth: 4.6 }));
    root.add(createBackWall({ width: 8.2, height: 3.2, position: [0, 1.6, -2.36] }));

    /* ---------------- 車両（ジャッキアップ） ---------------- */
    const car = createSimpleCar(mats);
    car.position.set(-0.9, CAR_LIFT, -0.45);
    root.add(car);

    /* ---------------- 保護具ステーション ---------------- */
    const ppe = createPpeStation(mats);
    ppe.position.set(-3.0, 1.6, -2.26);
    setPartId(ppe, 'ppe');
    root.add(ppe);

    /* ---------------- 消火器 ---------------- */
    const extinguisher = createFireExtinguisher(mats);
    extinguisher.position.set(1.1, 0, -1.95);
    setPartId(extinguisher, 'fire-extinguisher');
    root.add(extinguisher);

    /* ---------------- ジャッキ・スタンド・車止め ---------------- */
    const jack = createJack(mats);
    jack.position.set(0.32, 0, -0.5);
    setPartId(jack, 'jack');
    root.add(jack);

    const stands: THREE.Group[] = [];
    for (const sx of [-1.85, -0.1]) {
      const stand = createJackStand(mats, 0.6);
      stand.position.set(sx, 0, -0.28);
      setPartId(stand, 'jack-stand');
      root.add(stand);
      stands.push(stand);
    }
    const chock = createWheelChock(mats);
    chock.position.set(0.05, 0, 0.66);
    setPartId(chock, 'jack-stand');
    root.add(chock);

    /* ---------------- 局所排気装置 ---------------- */
    const hood = createVentHood(mats);
    hood.group.position.set(-0.8, 2.05, -0.45);
    setPartId(hood.group, 'ventilation');
    root.add(hood.group);

    const vapor = createFlow({
      paths: [
        [
          [-1.1, 0.75, -0.45],
          [-1.0, 1.4, -0.45],
          [-0.85, 2.0, -0.45],
        ],
        [
          [-0.45, 0.85, -0.5],
          [-0.55, 1.45, -0.48],
          [-0.75, 2.0, -0.45],
        ],
      ],
      color: 0x9fb4c8,
      count: 14,
      size: 0.075,
      speed: 0.22,
      opacity: 0.85,
    });
    root.add(vapor.group);

    const airflow = createFlow({
      paths: [
        [
          [-1.55, 1.05, -0.45],
          [-1.2, 1.6, -0.45],
          [-0.85, 2.0, -0.45],
        ],
        [
          [-0.05, 1.05, -0.45],
          [-0.4, 1.6, -0.45],
          [-0.75, 2.0, -0.45],
        ],
      ],
      color: 0x58c4dc,
      count: 14,
      size: 0.06,
      speed: 0.35,
      opacity: 0.9,
    });
    root.add(airflow.group);

    /* ---------------- 廃油・廃液／冷媒回収／油汚れ ---------------- */
    const waste = createWasteStation(mats);
    waste.group.position.set(2.3, 0, 0.9);
    setPartId(waste.group, 'waste');
    root.add(waste.group);

    const recovery = createRefrigerantRecovery(mats);
    recovery.position.set(3.1, 0, -0.7);
    setPartId(recovery, 'refrigerant');
    root.add(recovery);

    const spill = createSpill();
    spill.position.set(1.75, 0, -0.85);
    root.add(spill);

    /* ---------------- 掲示板・計器 ---------------- */
    const lawPlate = createPlate({
      title: '道路運送車両法と資格',
      lines: [
        '登録・検査・保安基準・整備を定める',
        '車検：保安基準に適合しているか確認',
        '自家用乗用車：初回3年、その後2年ごと',
        '自動車整備士：1級・2級・3級の国家資格',
      ],
      width: 1.45,
      canvasHeight: 220,
      lamp: 'cyan',
      position: [-1.9, 2.5, WALL_Z],
    });
    root.add(lawPlate.group);

    const firePlate = createPlate({
      title: '火気厳禁',
      lines: ['有機溶剤の作業では火気を避ける', '換気を十分に行う'],
      width: 1.0,
      canvasHeight: 170,
      lamp: 'red',
      position: [0.9, 2.5, WALL_Z],
    });
    root.add(firePlate.group);

    const ventGauge = createGauge({
      title: '換気量',
      unit: '%',
      min: 0,
      max: 100,
      value: 80,
      mode: 'bar',
      ranges: [
        { to: 50, color: '#ff4d4d' },
        { to: 100, color: '#58c4dc' },
      ],
      width: 0.85,
      position: [-1.9, 1.72, WALL_Z],
    });
    root.add(ventGauge.group);

    const statusPlate = createPlate({
      title: SCENARIO_INFO.safe.title,
      lines: SCENARIO_INFO.safe.lines,
      width: 1.5,
      canvasHeight: 220,
      lamp: SCENARIO_INFO.safe.lamp,
      position: [2.65, 2.4, WALL_Z],
    });
    root.add(statusPlate.group);

    /* ---------------- 帧更新 ---------------- */
    let lastStatusKey = '';
    let fanPhase = 0;

    const update = (dt: number, elapsed: number, params: SceneParams): void => {
      const scenario = scenarioOf(String(params.scenario ?? 'safe'));
      const ventRaw = Number(params.vent ?? 80);
      const vent = Number.isFinite(ventRaw) ? Math.min(100, Math.max(0, ventRaw)) : 80;
      const ppeOn = params.ppe !== false;

      // 支持：不安全シナリオではスタンドを外す（車両はジャッキだけに支えられる）
      const supported = scenario !== 'no-stand';
      for (const stand of stands) stand.visible = supported;
      car.position.y = supported ? CAR_LIFT : CAR_LIFT - 0.02;

      // 油汚れ
      spill.visible = scenario === 'oil-spill';

      // 換気
      const ventEffective = scenario === 'no-vent' ? Math.min(vent, 10) : vent;
      fanPhase += dt * (0.4 + (ventEffective / 100) * 9);
      hood.fan.rotation.y = fanPhase;
      ventGauge.update(ventEffective);

      const ventilated = ventEffective >= 50;
      vapor.setVisible(!ventilated);
      vapor.setOpacity(0.25 + (1 - ventEffective / 100) * 0.65);
      airflow.setVisible(ventilated);
      if (ventilated) {
        vapor.update(0, 0);
        airflow.update(elapsed, 0.3 + (ventEffective / 100) * 0.8);
      } else {
        airflow.update(0, 0);
        vapor.update(elapsed, 0.6 + (1 - ventEffective / 100));
      }

      // 状況板（文字は変化時のみ再描画）
      const statusKey = `${scenario}|${ppeOn ? 1 : 0}`;
      if (statusKey !== lastStatusKey) {
        lastStatusKey = statusKey;
        const info = SCENARIO_INFO[scenario];
        const lines = [...info.lines];
        let lamp = info.lamp;
        if (!ppeOn) {
          lines.unshift('保護具が未着用：作業内容に合わせて着用する');
          if (lamp === 'green') lamp = 'amber';
        }
        statusPlate.setText(info.title, lines);
        statusPlate.setLamp(lamp);
      }
    };

    update(0, 0, {});

    return {
      root,
      update,
      dispose(): void {
        vapor.dispose();
        airflow.dispose();
        ventGauge.dispose();
        lawPlate.dispose();
        firePlate.dispose();
        statusPlate.dispose();
        disposeMaterials(mats);
        disposeObject(root);
      },
    };
  },
});

export default scene;
