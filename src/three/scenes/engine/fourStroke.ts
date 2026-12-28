/**
 * engine-01 4サイクル・エンジンの基本。
 * 単気筒カットアウェイモデル：シリンダ / ピストン+リング / コンロッド / クランクシャフト /
 * 吸気弁・排気弁+スプリング+カム / スパーク・プラグ / インジェクタ / 燃焼室。
 * モデルとアニメーションは ./fourStroke/build.ts に分離。
 */
import type { SceneDefinition } from '../../core/types';
import { buildFourStroke } from './fourStroke/build';

export const fourStrokeScene: SceneDefinition = {
  id: 'engine-01',
  titleJa: '4サイクル・エンジンの基本',
  titleZh: '四冲程发动机基础',
  camera: { position: [4.2, 2.85, 5.6], target: [0, 1.5, 0], fov: 42 },
  presets: [
    {
      id: 'front',
      label: '正面（断面）',
      position: [0.2, 1.9, 7.4],
      target: [0, 1.35, 0],
    },
    {
      id: 'side',
      label: '側面（クランク・コンロッド）',
      position: [6.2, 1.9, 2.6],
      target: [0, 1.3, 0],
    },
    {
      id: 'top',
      label: '上部（バルブ・カム）',
      position: [0.2, 6.6, 2.8],
      target: [0, 2.3, 0],
    },
    {
      id: 'close',
      label: '燃焼室クローズアップ',
      position: [0.75, 2.75, 2.65],
      target: [0, 2.42, 0],
    },
  ],
  params: [
    {
      key: 'crankAngleDeg',
      kind: 'slider',
      label: '曲轴角度',
      description: '0–720°：四行程循环，曲轴旋转 2 圈（0°＝上止点，180°＝下止点，360°＝上止点，540°＝下止点）',
      defaultValue: 0,
      min: 0,
      max: 720,
      step: 1,
      unit: '°',
    },
    {
      key: 'autoPlay',
      kind: 'toggle',
      label: '自动播放',
      description: '开启后在场景内按时间自动推进曲轴角（约 8 秒/720°，可调速）；关闭时使用滑块角度',
      defaultValue: false,
    },
    {
      key: 'autoSpeed',
      kind: 'slider',
      label: '播放速度',
      description: '自动播放时的速度倍率（0.5–2×）',
      defaultValue: 1,
      min: 0.5,
      max: 2,
      step: 0.1,
      unit: '×',
    },
    {
      key: 'fuelMode',
      kind: 'select',
      label: '燃料方式',
      description: 'ガソリン：火花点火 ／ ジーゼル：圧縮着火（喷油）',
      defaultValue: 'gasoline',
      options: [
        { value: 'gasoline', label: 'ガソリン' },
        { value: 'diesel', label: 'ジーゼル' },
      ],
    },
  ],
  hotspots: [
    {
      id: 'intake-valve',
      labelJa: '吸気弁',
      labelZh: '进气门',
      labelEn: 'intake valve',
      description:
        '进气行程中打开，排气门保持关闭。活塞下行时，空气或汽油与空气的混合气被吸入气缸。',
      position: [-0.48, 2.42, 0.26],
      followPart: false,
    },
    {
      id: 'exhaust-valve',
      labelJa: '排気弁',
      labelZh: '排气门',
      labelEn: 'exhaust valve',
      description:
        '排气行程中打开，进气门关闭。随着活塞上行，把燃烧后的废气排出缸外。',
      position: [0.58, 2.56, -0.12],
      followPart: false,
    },
    {
      id: 'spark-plug',
      labelJa: 'スパーク・プラグ',
      labelZh: '火花塞',
      labelEn: 'spark plug',
      description:
        '汽油发动机（ガソリン・エンジン）用火花塞产生的火花点燃气缸内的混合气，称为火花点火。',
      position: [0.02, 2.96, -0.15],
      followPart: false,
    },
    {
      id: 'injector',
      labelJa: 'インジェクタ',
      labelZh: '喷油器',
      labelEn: 'injector',
      description:
        '柴油发动机（ジーゼル・エンジン）把空气强烈压缩成高温，再喷入轻油（柴油）使其自行着火，称为压燃着火。',
      position: [-0.15, 3.36, 0.47],
      followPart: false,
    },
    {
      id: 'piston',
      labelJa: 'ピストン',
      labelZh: '活塞',
      labelEn: 'piston',
      description:
        '在气缸内上下做往复运动，通过连杆（コンロッド）转换为曲轴的旋转运动。',
      position: [-0.5, 2.03, 0.39],
      followPart: false,
    },
    {
      id: 'cylinder',
      labelJa: 'シリンダ',
      labelZh: '气缸',
      labelEn: 'cylinder',
      description:
        '活塞上下运动的圆筒形部分。吸气、压缩、膨胀、排气四个行程中曲轴旋转 2 圈，一个循环结束。',
      position: [0.14, 1.63, -0.22],
      followPart: false,
    },
    {
      id: 'conrod',
      labelJa: 'コンロッド',
      labelZh: '连杆',
      labelEn: 'connecting rod',
      description:
        '把活塞的往复运动（往復運動）传递给曲轴，转换为曲轴的旋转运动（回転運動）。',
      position: [0.28, 1.19, 0.06],
      followPart: false,
    },
    {
      id: 'crankshaft',
      labelJa: 'クランクシャフト',
      labelZh: '曲轴',
      labelEn: 'crankshaft',
      description:
        '把活塞的往复运动转换为旋转运动。完成四个行程时曲轴旋转 2 圈，一个循环结束。',
      position: [-0.01, 0.24, 0.01],
      followPart: false,
    },
    {
      id: 'combustion-chamber',
      labelJa: '燃焼室',
      labelZh: '燃烧室',
      labelEn: 'combustion chamber',
      description:
        '活塞顶与气缸盖之间的空间。压缩行程两气门都关闭压缩气体；膨胀行程由点火（柴油机为喷油）引起燃烧，高压燃气把活塞向下推。',
      position: [0.8, 2.13, -0.02],
      followPart: false,
    },
  ],
  steps: [
    {
      id: 'intake',
      label: '吸気行程（进气）',
      captionZh:
        '进气行程（曲轴 0–180°）：进气门打开、排气门保持关闭；活塞下行，把空气或汽油与空气的混合气吸入气缸。',
      captionJa:
        '吸気弁が開き、排気弁は閉じたまま。ピストンが下がると、シリンダの中に空気、または混合気が吸い込まれる。',
      presetId: 'front',
      params: { crankAngleDeg: 45, autoPlay: false, fuelMode: 'gasoline' },
      highlight: ['intake-valve', 'piston'],
    },
    {
      id: 'compression',
      label: '圧縮行程（压缩）',
      captionZh:
        '压缩行程（曲轴 180–360°）：两个气门都关闭，活塞上行把混合气或空气压缩。',
      captionJa: '両方の弁が閉じ、ピストンが上がって混合気や空気を押し縮める。',
      presetId: 'front',
      params: { crankAngleDeg: 270, autoPlay: false },
      highlight: ['piston', 'combustion-chamber'],
    },
    {
      id: 'power',
      label: '膨張行程（膨胀・做功）',
      captionZh:
        '膨胀行程（曲轴 360–540°）：点火（柴油机为喷油）引起燃烧，高压燃气把活塞向下推。这是发动机输出动力的行程。',
      captionJa:
        '点火（ジーゼルは燃料噴射）によって燃焼が起こり、高圧のガスがピストンを下げる。',
      presetId: 'side',
      params: { crankAngleDeg: 450, autoPlay: false, fuelMode: 'gasoline' },
      highlight: ['combustion-chamber', 'piston'],
    },
    {
      id: 'exhaust',
      label: '排気行程（排气）',
      captionZh:
        '排气行程（曲轴 540–720°）：排气门打开、进气门关闭；随着活塞上行，燃烧废气被排出缸外。',
      captionJa: '排気弁が開き、ピストンが上がるにつれて燃焼ガスを外へ押し出す。',
      presetId: 'front',
      params: { crankAngleDeg: 630, autoPlay: false },
      highlight: ['exhaust-valve', 'piston'],
    },
    {
      id: 'two-revolutions',
      label: '720°＝2回転（曲轴 2 圈）',
      captionZh:
        '四个行程中曲轴旋转 2 圈，一个循环结束。活塞在气缸内上下做往复运动，通过连杆转换为曲轴的旋转运动。',
      captionJa:
        '4つの行程でクランクシャフトが2回転し、1つのサイクルが完成する。',
      presetId: 'front',
      params: { crankAngleDeg: 0, autoPlay: true, autoSpeed: 1, fuelMode: 'gasoline' },
      highlight: ['crankshaft', 'conrod'],
    },
    {
      id: 'gasoline-ignition',
      label: 'ガソリン：火花点火',
      captionZh:
        '汽油发动机：用火花塞的火花点燃气缸内的混合气（火花点火）。',
      captionJa:
        'ガソリン・エンジンは、シリンダの中の混合気にスパーク・プラグの火花で点火する（火花点火）。',
      presetId: 'close',
      params: { crankAngleDeg: 360, autoPlay: false, fuelMode: 'gasoline' },
      highlight: ['spark-plug'],
    },
    {
      id: 'diesel-ignition',
      label: 'ジーゼル：圧縮着火',
      captionZh:
        '柴油发动机：把空气强烈压缩成高温，再喷入轻油（柴油）使其自行着火（压燃着火）。',
      captionJa:
        'ジーゼル・エンジンは、空気を強く圧縮して高温にし、そこに軽油を噴射して自然に着火させる（圧縮着火）。',
      presetId: 'close',
      params: { crankAngleDeg: 360, autoPlay: false, fuelMode: 'diesel' },
      highlight: ['injector'],
    },
  ],
  build(ctx) {
    return buildFourStroke(ctx);
  },
};

export default fourStrokeScene;
