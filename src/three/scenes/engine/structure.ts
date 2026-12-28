/**
 * engine-02 エンジン本体の構造。
 * 直列 4 気筒のカットアウェイ / 分解モデル：シリンダ・ヘッド、ヘッドガスケット、
 * シリンダ・ブロック、シリンダ、4 組のピストン+リング+ピン、コンロッド、
 * クランクシャフト+メイン・ベアリング、フライホイール、カムシャフト+バルブ+スプリング、
 * タイミングチェーン、オイル・パン。
 * モデルとアニメーションは ./structure/build.ts に分離。
 */
import type { SceneDefinition } from '../../core/types';
import { buildStructure } from './structure/build';

export const structureScene: SceneDefinition = {
  id: 'engine-02',
  titleJa: 'エンジン本体の構造',
  titleZh: '发动机本体结构',
  camera: { position: [6.4, 3.9, 7.2], target: [0, 1.55, 0], fov: 40 },
  presets: [
    {
      id: 'overview',
      label: '全体（斜め）',
      position: [6.4, 3.9, 7.2],
      target: [0, 1.55, 0],
    },
    {
      id: 'front',
      label: '正面（4 気筒）',
      position: [0, 1.9, 8.4],
      target: [0, 1.55, 0],
    },
    {
      id: 'exploded',
      label: '分解表示（広め）',
      position: [8.2, 5.2, 9.4],
      target: [0, 2.5, 0],
    },
    {
      id: 'top',
      label: '上部（カムシャフト）',
      position: [0.4, 9.2, 3.8],
      target: [0, 1.8, 0],
    },
    {
      id: 'close',
      label: 'シリンダ／ヘッド近接',
      position: [2.3, 2.8, 4.2],
      target: [0.7, 2.05, 0],
    },
  ],
  params: [
    {
      key: 'explode',
      kind: 'slider',
      label: '分解程度',
      description: '0%＝組み付け状態 → 100%＝分解図。各パーツが組み付け方向に沿って展開します',
      defaultValue: 0,
      min: 0,
      max: 100,
      step: 1,
      unit: '%',
    },
    {
      key: 'cutaway',
      kind: 'toggle',
      label: 'シリンダ・ブロック/ヘッドを透視',
      description: '开启时缸体/缸盖透明以观察内部；关闭时显示完整外观',
      defaultValue: true,
    },
    {
      key: 'deadCenter',
      kind: 'select',
      label: '上死点／下死点',
      description: '4 个活塞统一联动到上死点或下死点的位置，并高亮燃烧室容积差异',
      defaultValue: 'tdc',
      options: [
        { value: 'tdc', label: '上死点' },
        { value: 'bdc', label: '下死点' },
      ],
    },
  ],
  hotspots: [
    {
      id: 'cylinder-head',
      labelJa: 'シリンダ・ヘッド',
      labelZh: '气缸盖',
      labelEn: 'cylinder head',
      description:
        '位于发动机上方，安装在气缸体（シリンダ・ブロック）上面。气缸盖上装有进气门、排气门、火花塞（汽油车）、喷油器（柴油车）等。',
      position: [0, 2.56, 0],
      followPart: true,
    },
    {
      id: 'cylinder-block',
      labelJa: 'シリンダ・ブロック',
      labelZh: '气缸体',
      labelEn: 'cylinder block',
      description:
        '气缸与活塞一起位于气缸体中；发动机的热量通过气缸壁等散发到冷却水或空气中。',
      position: [0.02, 1.19, 0.02],
      followPart: true,
    },
    {
      id: 'cylinder',
      labelJa: 'シリンダ',
      labelZh: '气缸',
      labelEn: 'cylinder',
      description:
        '活塞上下运动的圆筒形部分，内侧称为气缸壁。气缸与活塞一起位于气缸体中，热量从气缸壁等散发到冷却水或空气。',
      position: [-2.45, 2.25, 0.6],
      followPart: true,
    },
    {
      id: 'piston',
      labelJa: 'ピストン',
      labelZh: '活塞',
      labelEn: 'piston',
      description:
        '在气缸内上下运动的部件，顶部有面向燃烧室的活塞顶。活塞通过连杆（コンロッド）与曲轴（クランクシャフト）相连。',
      position: [-2.18, 0.59, 0.9],
      followPart: true,
    },
    {
      id: 'piston-ring',
      labelJa: 'ピストン・リング',
      labelZh: '活塞环',
      labelEn: 'piston ring',
      description:
        '安装在活塞外侧，防止燃烧废气和压力向下泄漏，并把机油适度铺展到气缸壁上。',
      position: [-2.27, 1.16, 0.9],
      followPart: true,
    },
    {
      id: 'conrod',
      labelJa: 'コンロッド',
      labelZh: '连杆',
      labelEn: 'connecting rod',
      description:
        '把活塞与曲轴连接起来，将活塞的往复运动传递给曲轴，转换为曲轴的旋转运动。',
      position: [-2.3, 0.0, 1.05],
      followPart: true,
    },
    {
      id: 'crankshaft',
      labelJa: 'クランクシャフト',
      labelZh: '曲轴',
      labelEn: 'crankshaft',
      description:
        '把从连杆受到的力转换为旋转，并传递给变速器等。曲轴的旋转还带动凸轮轴转动，使气门开闭。',
      position: [0.02, 0.45, 0.03],
      followPart: true,
    },
    {
      id: 'flywheel',
      labelJa: 'フライホイール',
      labelZh: '飞轮',
      labelEn: 'flywheel',
      description:
        '安装在曲轴的端部，使旋转平稳，减少发动机的振动。',
      position: [2.18, 0.62, 0],
      followPart: true,
    },
    {
      id: 'camshaft',
      labelJa: 'カムシャフト',
      labelZh: '凸轮轴',
      labelEn: 'camshaft',
      description:
        '由曲轴的旋转带动，通过凸轮使气门开闭。',
      position: [0, 3.01, 0],
      followPart: true,
    },
    {
      id: 'timing-chain',
      labelJa: 'タイミングチェーン',
      labelZh: '正时链条',
      labelEn: 'timing chain',
      description:
        '把曲轴的旋转传递给凸轮轴的链条。曲轴的旋转带动凸轮轴转动，使气门开闭。',
      position: [-2.8, 3.09, 0.07],
      followPart: true,
    },
    {
      id: 'oil-pan',
      labelJa: 'オイル・パン',
      labelZh: '油底壳',
      labelEn: 'oil pan',
      description:
        '安装在发动机下部，储存润滑机油（オイル）的部件。',
      position: [0.06, -0.13, 0.06],
      followPart: true,
    },
    {
      id: 'combustion-chamber',
      labelJa: '燃焼室',
      labelZh: '燃烧室',
      labelEn: 'combustion chamber',
      description:
        '气缸盖与活塞之间的空间。活塞位于上止点时的气缸内容积是燃烧室容积，用于计算压缩比；下止点时体积最大，上止点时最小。',
      position: [-2.27, 1.72, 0.77],
      followPart: true,
    },
    {
      id: 'compression-ratio',
      labelJa: '圧縮比',
      labelZh: '压缩比',
      labelEn: 'compression ratio',
      description:
        '压缩比＝活塞位于下止点时的气缸内容积 ÷ 位于上止点时的容积（燃烧室容积）。柴油发动机（ジーゼル）的压缩比通常比汽油发动机高，因为它把空气强烈压缩以产生高温；汽油发动机压缩比过高时，容易发生爆震（ノッキング）等异常燃烧。',
      position: [3.0, 2.6, 0.5],
      followPart: true,
    },
  ],
  steps: [
    {
      id: 'overall',
      label: '整体结构（从上到下）',
      captionZh:
        '从上到下认识发动机本体：发动机上方是气缸盖，安装在气缸体上面；气缸内有活塞做上下往复运动，活塞通过连杆与曲轴相连，曲轴端部装有飞轮。',
      captionJa:
        'エンジンの上にはシリンダ・ヘッドがあり、シリンダ・ブロックの上に組み付けられている。ピストンはシリンダの中を上下し、コンロッドを介してクランクシャフトに連結される。',
      presetId: 'overview',
      params: { explode: 35, cutaway: true, deadCenter: 'tdc' },
      highlight: ['cylinder-head', 'cylinder-block', 'piston', 'crankshaft'],
    },
    {
      id: 'cylinder-piston-ring',
      label: 'シリンダ・ピストン・リング',
      captionZh:
        '气缸（シリンダ）是活塞上下运动的圆筒形部分；活塞外侧装有活塞环（ピストン・リング），防止燃烧废气和压力向下泄漏，并把机油适度铺展到气缸壁上。',
      captionJa:
        'シリンダはピストンが上下に動く円筒形の部分。ピストンの外側にはピストン・リングが付いていて、燃焼ガスや圧力の下への漏れを防ぎ、オイルをシリンダ壁に適度に広げる。',
      presetId: 'front',
      params: { explode: 0, cutaway: true, deadCenter: 'tdc' },
      highlight: ['cylinder', 'piston', 'piston-ring'],
    },
    {
      id: 'power-flow',
      label: '動力伝達（ピストン→曲軸→フライホイール）',
      captionZh:
        '动力传递路径：活塞的上下往复运动通过连杆传给曲轴，变成旋转运动；曲轴端部的飞轮使旋转平稳，减少发动机的振动。',
      captionJa:
        'ピストンの往復運動はコンロッドを介してクランクシャフトの回転運動に変えられる。クランクシャフトの端にはフライホイールが付いていて、回転を滑らかにし、振動を少なくする。',
      presetId: 'front',
      params: { explode: 0, cutaway: true, deadCenter: 'bdc' },
      highlight: ['piston', 'conrod', 'crankshaft', 'flywheel'],
    },
    {
      id: 'valvetrain',
      label: '配気機構（カムシャフト）',
      captionZh:
        '配气机构：曲轴的旋转带动凸轮轴转动，通过凸轮使气门开闭。',
      captionJa:
        'クランクシャフトの回転でカムシャフトが回され、バルブを開閉する。',
      presetId: 'top',
      params: { explode: 65, cutaway: true, deadCenter: 'tdc' },
      highlight: ['camshaft'],
    },
    {
      id: 'compression-tdc',
      label: '圧縮比：上死点（TDC）',
      captionZh:
        '上死点（TDC）：活塞位于上止点时，气缸内容积最小，这个容积就是燃烧室容积。压缩比＝下止点容积 ÷ 上止点容积（燃烧室容积）。',
      captionJa:
        'ピストンが上死点にあるときの容積（燃焼室の容積）。圧縮比は、下死点にあるときのシリンダ内容積と、上死点にあるときの容積の比。',
      presetId: 'close',
      params: { explode: 0, cutaway: true, deadCenter: 'tdc' },
      highlight: ['compression-ratio', 'combustion-chamber'],
    },
    {
      id: 'compression-bdc-exploded',
      label: '圧縮比：下死点（BDC）＋分解',
      captionZh:
        '下死点（BDC）：活塞位于下止点时气缸内容积最大。压缩比＝下止点容积 ÷ 上止点容积（燃烧室容积）。柴油机压缩比通常比汽油机高，因为它把空气强烈压缩以产生高温；汽油机压缩比过高时容易发生爆震（ノッキング）。',
      captionJa:
        '下死点にあるときのシリンダ内容積と、上死点にあるときの容積（燃焼室の容積）の比を圧縮比という。ジーゼル・エンジンの圧縮比はふつうガソリン・エンジンより高く、ガソリン・エンジンは圧縮比が高すぎるとノッキングが起きやすい。',
      presetId: 'exploded',
      params: { explode: 55, cutaway: true, deadCenter: 'bdc' },
      highlight: ['compression-ratio', 'combustion-chamber'],
    },
  ],
  build(ctx) {
    return buildStructure(ctx);
  },
};

export default structureScene;
