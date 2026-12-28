/**
 * chassis-04 ホイール・アライメント（车轮定位）
 *
 * 3D 内容：车架 + 左右前轮 + 悬架（弹簧 / 下摆臂）+ 转向主销（キングピン）+ 三条角度引导线。
 * 参数 camber / toe / caster 真实改变车轮姿态与引导线（车头朝 +X，车宽沿 Z）。
 * 文案只复述单元正文（三要素的观察方向、正负定义、偏磨与侧滑量、调整顺序）。
 */
import * as THREE from 'three';
import {
  createGlowMaterial,
  createMaterials,
  createPlate,
  createPlatform,
  createSpring,
  defineScene,
  disposeMaterials,
  disposeObject,
  setPartId,
  type SceneDefinition,
  type SceneInstance,
  type SceneParams,
} from '../../kit';
import { createChassisFrame, createDetailedWheel, createGuideLine, createRod } from './chassis-b';

const WHEEL_R = 0.36;
const WHEEL_W = 0.22;
const AXLE_X = 0.55; // 前轴位置（车头 +X）
const TRACK = 0.78; // 半轮距（Z）
const DEG = Math.PI / 180;

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
const fmt = (v: number): string => `${v > 0 ? '+' : ''}${v.toFixed(1)}`;

const scene: SceneDefinition = defineScene({
  id: 'chassis-04',
  titleJa: 'ホイール・アライメント',
  titleZh: '车轮定位',
  camera: { position: [2.6, 1.75, 2.7], target: [0.35, 0.45, 0], fov: 42 },
  presets: [
    { id: 'overview', label: '全体', position: [2.6, 1.75, 2.7], target: [0.35, 0.45, 0] },
    { id: 'front', label: '前から（キャンバ）', position: [4.3, 0.95, 0.0], target: [0.55, 0.45, 0] },
    { id: 'side', label: '横から（キャスタ）', position: [0.55, 0.95, 4.3], target: [0.55, 0.45, 0] },
    { id: 'top', label: '上から（トー）', position: [0.55, 4.3, 0.02], target: [0.55, 0.3, 0] },
  ],
  params: [
    {
      key: 'camber',
      kind: 'slider',
      label: 'キャンバ',
      description: '前から見た車輪の傾き。上端が外側で正（プラス）、内側で負（マイナス）。（度）',
      defaultValue: -1,
      min: -5,
      max: 5,
      step: 0.5,
      unit: '°',
    },
    {
      key: 'toe',
      kind: 'slider',
      label: 'トー',
      description: '上から見た車輪の向き。前側が内側に狭まる（＋）とトーイン、外側に広がる（−）とトーアウト。（度）',
      defaultValue: 1,
      min: -5,
      max: 5,
      step: 0.5,
      unit: '°',
    },
    {
      key: 'caster',
      kind: 'slider',
      label: 'キャスタ',
      description: '横から見たかじ取り軸（キングピン）の傾き。上端が後ろで正キャスタ。（度）',
      defaultValue: 3,
      min: -5,
      max: 8,
      step: 0.5,
      unit: '°',
    },
    {
      key: 'guides',
      kind: 'toggle',
      label: '角度ガイド表示',
      description: 'キャンバ・トー・キャスタの角度線を表示する。',
      defaultValue: true,
    },
  ],
  hotspots: [
    {
      id: 'camber',
      labelJa: 'キャンバ',
      labelZh: '外倾角',
      labelEn: 'camber',
      description:
        '前から見た車輪の傾き。上端が外側で正キャンバ、内側で負キャンバ。乗用車は少し負キャンバが多く、ひどくずれると片側だけすり減る。',
      position: [AXLE_X + 0.16, 0.86, TRACK],
    },
    {
      id: 'caster',
      labelJa: 'キャスタ',
      labelZh: '主销后倾角',
      labelEn: 'caster',
      description:
        '横から見たかじ取り軸の前後方向の傾き。上端が後ろで正キャスタ。直進性を保ち、ハンドルを元に戻す力を生む。大きすぎると操作が重くなる。',
      position: [AXLE_X, 0.84, TRACK + 0.22],
    },
    {
      id: 'toe',
      labelJa: 'トー',
      labelZh: '前束',
      labelEn: 'toe',
      description:
        '上から見た車輪の向き。前側が内側に狭まればトーイン、外側に広がればトーアウト。一般にはわずかなトーイン。トーインが強すぎると外側が偏摩耗する。',
      position: [AXLE_X + 0.42, 0.76, TRACK + 0.04],
    },
    {
      id: 'kingpin',
      labelJa: 'キングピン（かじ取り軸）',
      labelZh: '转向主销轴线',
      labelEn: 'king pin',
      description: '車輪をかじ取りする回転軸。横から見たときのこの軸の傾きがキャスタになる。',
      position: [AXLE_X - 0.12, 0.74, TRACK],
    },
    {
      id: 'tire',
      labelJa: 'タイヤ',
      labelZh: '轮胎',
      labelEn: 'tire',
      description:
        'アライメントが正しくないと直進性が悪くなり、タイヤが偏摩耗する。トーが正しくないとサイドスリップが大きくなる。',
      position: [AXLE_X + 0.31, 0.64, TRACK + 0.11],
    },
  ],
  steps: [
    {
      id: 'step-overview',
      label: '3つの要素',
      captionZh: '车轮定位由外倾角、主销后倾角、前束三个要素组成；定位不良会使直行性变差、轮胎偏磨。',
      captionJa: 'ホイール・アライメントの主な要素は、キャンバ・キャスタ・トーの3つ。',
      presetId: 'overview',
      params: { camber: -1, toe: 1, caster: 3, guides: true },
      highlight: ['camber', 'caster', 'toe'],
    },
    {
      id: 'step-camber',
      label: 'キャンバ（前から見る）',
      captionZh: '从前方看：车轮上部向外倾为正外倾，向内倾为负外倾；把参数调到正值看看倾斜方向。',
      captionJa: '前から見たときの傾き。上端が外側に傾くと正キャンバ（プラス）。',
      presetId: 'front',
      params: { camber: 4, toe: 1, caster: 3 },
      highlight: ['camber'],
    },
    {
      id: 'step-caster',
      label: 'キャスタ（横から見る）',
      captionZh: '从侧面看：主销轴线上端向后倾为正后倾角，保持直行性并产生方向盘回正力；过大则转向变重。',
      captionJa: '横から見たかじ取り軸の傾き。上端が後ろに傾くと正キャスタ。',
      presetId: 'side',
      params: { camber: -1, toe: 1, caster: 8 },
      highlight: ['caster', 'kingpin'],
    },
    {
      id: 'step-toe',
      label: 'トー（上から見る）',
      captionZh: '从上方看：前侧向内收窄为前束（toe-in），向外张开为负前束（toe-out）；一般设定为略微前束。',
      captionJa: '上から見た車輪の向き。前側が内側に狭まればトーイン。',
      presetId: 'top',
      params: { camber: -1, toe: -4, caster: 3 },
      highlight: ['toe'],
    },
    {
      id: 'step-order',
      label: '調整の順番とサイドスリップ',
      captionZh: '先确认气压、载荷和路面水平，再按外倾角→主销后倾角→前束的顺序调整，前束最后调。',
      captionJa: '調整はキャンバ、キャスタ、トーの順。トーは最後。サイドスリップは1m走行あたり5mm以内が基準。',
      presetId: 'overview',
      params: { camber: -1, toe: 1, caster: 3 },
      highlight: ['tire'],
    },
  ],

  build(): SceneInstance {
    const mats = createMaterials();
    const root = new THREE.Group();
    root.name = 'chassis-04-root';

    root.add(createPlatform({ width: 5.2, depth: 3.8 }));

    /* ---------------- 角度引导线材质（挂在网格上，随 disposeObject 释放） ---------------- */
    const guideMat = createGlowMaterial(0xf5a524, 0.85);
    const refMat = createGlowMaterial(0x58c4dc, 0.55);

    /* ---------------- 车架 ---------------- */
    const frame = createChassisFrame({
      length: 1.7,
      width: 0.9,
      height: 0.62,
      crossMembers: 3,
      mats,
    });
    frame.position.set(0.15, 0, 0);
    root.add(frame);

    /* ---------------- 左右前轮 + 悬架 + 主销 + 引导线 ---------------- */
    const sides = [-1, 1];
    const pivots: THREE.Group[] = [];
    const axes: THREE.Group[] = [];
    const camberTilt: THREE.Group[] = [];
    const toeTilt: THREE.Group[] = [];
    const casterTilt: THREE.Group[] = [];
    const guideGroups: THREE.Object3D[] = [];

    for (const s of sides) {
      const z = s * TRACK;

      /* 车轮转向节（绕轮心做 camber / toe / caster 姿态） */
      const pivot = new THREE.Group();
      pivot.name = `knuckle-${s > 0 ? 'r' : 'l'}`;
      pivot.position.set(AXLE_X, WHEEL_R, z);
      const wheel = createDetailedWheel({
        radius: WHEEL_R,
        width: WHEEL_W,
        mats,
        treadBlocks: 12,
        rimSpokes: 5,
        section: false,
        wear: false,
        balanceWeight: false,
      });
      wheel.group.position.set(0, 0, 0);
      pivot.add(wheel.group);
      root.add(pivot);
      pivots.push(pivot);

      /* 悬架：下摆臂 + 弹簧 + 支柱 */
      root.add(createRod([AXLE_X, 0.5, s * 0.45], [AXLE_X, 0.3, z], 0.022, mats.steelDark, 'lower-arm'));
      const spring = createSpring({
        radius: 0.07,
        length: 0.26,
        turns: 6,
        wireRadius: 0.015,
        material: mats.steelDark,
      });
      spring.position.set(AXLE_X, 0.63, z);
      spring.name = 'strut-spring';
      root.add(spring);
      root.add(createRod([AXLE_X, 0.5, z], [AXLE_X, 0.78, z], 0.018, mats.chrome, 'strut-rod'));
      root.add(createRod([AXLE_X, 0.78, z], [AXLE_X, 0.78, s * 0.45], 0.02, mats.steelDark, 'strut-top'));

      /* キングピン（かじ取り軸）：キャスタ角だけ傾く */
      const axis = new THREE.Group();
      axis.name = 'kingpin-axis';
      axis.position.set(AXLE_X, WHEEL_R, z);
      const kingpin = createGuideLine(0.72, 0.014, mats.steelDark, 'kingpin');
      kingpin.position.set(0, 0.06, 0);
      axis.add(kingpin);
      setPartId(axis, 'kingpin');
      root.add(axis);
      axes.push(axis);

      /* キャンバ引导线（正视方向 YZ 平面，置于车轮前方） */
      const camberRef = createGuideLine(0.9, 0.008, refMat, 'camber-ref');
      camberRef.position.set(AXLE_X + 0.16, WHEEL_R, z);
      root.add(camberRef);
      const camGroup = new THREE.Group();
      camGroup.position.set(AXLE_X + 0.16, WHEEL_R, z);
      camGroup.add(createGuideLine(0.9, 0.011, guideMat, 'camber-angle'));
      setPartId(camGroup, 'camber');
      root.add(camGroup);
      camberTilt.push(camGroup);
      guideGroups.push(camGroup, camberRef);

      /* トー引导线（俯视方向 XZ 平面，置于车轮上方） */
      const toeRef = new THREE.Group();
      toeRef.position.set(AXLE_X, WHEEL_R + 0.34, z);
      toeRef.add(createRod([-0.36, 0, 0], [0.46, 0, 0], 0.008, refMat, 'toe-ref'));
      root.add(toeRef);
      const toeGroup = new THREE.Group();
      toeGroup.position.set(AXLE_X, WHEEL_R + 0.34, z);
      toeGroup.add(createRod([-0.36, 0, 0], [0.46, 0, 0], 0.011, guideMat, 'toe-angle'));
      setPartId(toeGroup, 'toe');
      root.add(toeGroup);
      toeTilt.push(toeGroup);
      guideGroups.push(toeGroup, toeRef);

      /* キャスタ引导线（侧视方向 XY 平面，置于车轮外侧） */
      const casterRef = createGuideLine(0.76, 0.008, refMat, 'caster-ref');
      casterRef.position.set(AXLE_X, WHEEL_R + 0.04, z + s * 0.2);
      root.add(casterRef);
      const casGroup = new THREE.Group();
      casGroup.position.set(AXLE_X, WHEEL_R + 0.04, z + s * 0.2);
      casGroup.add(createGuideLine(0.76, 0.011, guideMat, 'caster-angle'));
      setPartId(casGroup, 'caster');
      root.add(casGroup);
      casterTilt.push(casGroup);
      guideGroups.push(casGroup, casterRef);
    }

    /* ---------------- 数值说明板 ---------------- */
    const plate = createPlate({
      title: 'ホイール・アライメント',
      lines: ['キャンバ −1.0°（負キャンバ）', 'キャスタ +3.0°（正キャスタ）', 'トー +1.0°（トーイン）'],
      width: 1.6,
      lamp: 'green',
      position: [0.55, 1.5, -0.95],
    });
    root.add(plate.group);

    /* ---------------- 帧更新 ---------------- */
    let lastText = '';
    const update = (_dt: number, _elapsed: number, params: SceneParams): void => {
      const camberDeg = clamp(Number(params.camber ?? -1), -5, 5);
      const toeDeg = clamp(Number(params.toe ?? 1), -5, 5);
      const casterDeg = clamp(Number(params.caster ?? 3), -5, 8);
      const showGuides = params.guides !== false;

      const camberRad = camberDeg * DEG;
      const toeRad = toeDeg * DEG;
      const casterRad = casterDeg * DEG;

      for (let i = 0; i < sides.length; i++) {
        const s = sides[i];
        // 前後左右で外側方向が逆になるので、キャンバ／トーは左右で符号を反転する
        pivots[i].rotation.set(camberRad * s, toeRad * s, casterRad);
        axes[i].rotation.set(0, 0, casterRad);
        camberTilt[i].rotation.set(camberRad * s, 0, 0);
        toeTilt[i].rotation.set(0, toeRad * s, 0);
        casterTilt[i].rotation.set(0, 0, casterRad);
      }
      for (const g of guideGroups) g.visible = showGuides;
      for (const a of axes) a.visible = true;

      const camberLabel = camberDeg < 0 ? '負キャンバ' : camberDeg > 0 ? '正キャンバ' : '0';
      const casterLabel = casterDeg > 0 ? '正キャスタ' : casterDeg < 0 ? '負キャスタ' : '0';
      const toeLabel = toeDeg > 0 ? 'トーイン' : toeDeg < 0 ? 'トーアウト' : '0';
      const title = 'ホイール・アライメント';
      const lines = [
        `キャンバ ${fmt(camberDeg)}°（${camberLabel}）`,
        `キャスタ ${fmt(casterDeg)}°（${casterLabel}）`,
        `トー ${fmt(toeDeg)}°（${toeLabel}）`,
      ];
      const text = lines.join('|');
      if (text !== lastText) {
        plate.setText(title, lines);
        const outOfRange =
          Math.abs(camberDeg) > 3 || Math.abs(toeDeg) > 3 || casterDeg > 6 || casterDeg < 0;
        plate.setLamp(outOfRange ? 'amber' : 'green');
        lastText = text;
      }
    };
    update(0, 0, {});

    return {
      root,
      update,
      dispose(): void {
        plate.dispose();
        disposeMaterials(mats);
        disposeObject(root);
      },
    };
  },
});

export default scene;
