/**
 * engine-05 吸排気装置と日常点検の基礎（吸排気路の剖面エンジン + 簡易ガレージ）。
 *
 * モデル / アニメーション本体は `./intakeExhaust/build.ts`、粒子は `./intakeExhaust/effects.ts`、
 * Canvas テクスチャの描画は `./intakeExhaust/plates.ts` に分割している。
 * このファイルは SceneDefinition（タイトル・カメラ・パラメータ・ホットスポット・ステップ）だけを持つ。
 */
import type { SceneDefinition } from '../../core/types';
import { buildIntakeExhaustScene } from './intakeExhaust/build';

export const intakeExhaustScene: SceneDefinition = {
  id: 'engine-05',
  titleJa: '吸排気装置と日常点検の基礎',
  titleZh: '进排气装置与日常点检基础',
  camera: { position: [2.2, 3.9, 8.8], target: [0.5, 1.7, -0.3], fov: 42 },

  presets: [
    { id: 'overview', label: '全景', position: [2.2, 3.9, 8.8], target: [0.5, 1.7, -0.3] },
    { id: 'intake', label: '空滤・节气门', position: [-1.6, 4.6, 4.4], target: [-2.3, 2.75, -0.2] },
    { id: 'exhaust', label: '排气・消声器', position: [4.4, 2.9, 4.4], target: [3.1, 1.2, 0.3] },
    { id: 'engine-bay', label: '日检点位', position: [-1.0, 2.4, 4.8], target: [-2.0, 1.9, 0.8] },
    { id: 'garage', label: '车库・CO', position: [6.2, 3.6, 5.4], target: [0.4, 1.9, -3.2] },
  ],

  params: [
    {
      key: 'accelerator',
      kind: 'slider',
      label: '油门开度（节气门）',
      description: '0–100%：节气门蝶阀的开度。进气粒子的流量与速度随之变化，发动机转速的视觉表现也跟着变化。',
      defaultValue: 20,
      min: 0,
      max: 100,
      step: 1,
      unit: '%',
    },
    {
      key: 'engineOn',
      kind: 'toggle',
      label: '发动机运转',
      description: '关闭即熄火：活塞 / 曲轴 / 气门停止，进气与排气粒子消失。',
      defaultValue: true,
    },
    {
      key: 'smoke',
      kind: 'select',
      label: '排气颜色（观察）',
      description: '只改变排气粒子的颜色与浓度，用于观察。正文：白烟、蓝烟或黑烟持续出现时，可能存在某种异常。',
      defaultValue: 'normal',
      options: [
        { value: 'normal', label: '正常（浅灰）' },
        { value: 'white', label: '白烟' },
        { value: 'blue', label: '青烟' },
        { value: 'black', label: '黑烟' },
      ],
    },
    {
      key: 'garageDoor',
      kind: 'toggle',
      label: '车库卷帘门关闭',
      description: '开启 = 卷帘门升起（通风）；关闭且发动机运转时，尾气在车库内积聚并出现 CO 警示。',
      defaultValue: false,
    },
    {
      key: 'showFlow',
      kind: 'toggle',
      label: '进排气流动粒子',
      description: '显示 / 隐藏进气（蓝色）与排气（灰色）的流动粒子。',
      defaultValue: true,
    },
  ],

  hotspots: [
    {
      id: 'air-cleaner',
      labelJa: 'エア・クリーナ',
      labelZh: '空气滤清器',
      labelEn: 'air cleaner',
      description: '把外界空气净化后送入发动机的装置。被吸入的空气首先通过空气滤清器的滤芯（エレメント）。',
      position: [-3.15, 2.97, 0.15],
      followPart: true,
    },
    {
      id: 'element',
      labelJa: 'エレメント',
      labelZh: '滤芯（滤纸）',
      labelEn: 'element',
      description:
        '空气滤清器的滤芯（滤纸），除去吸入空气中的灰尘和污物。如果滤芯堵塞，吸入空气量会减少，导致发动机输出功率下降、油耗恶化。',
      position: [-3.15, 2.7, 0.15],
      followPart: true,
    },
    {
      id: 'throttle',
      labelJa: 'スロットル・バルブ',
      labelZh: '节气门',
      labelEn: 'throttle valve',
      description:
        '位于进气管途中，根据加速踏板的踩下量改变开度，调节进入气缸的空气或混合气的量。',
      position: [-2.1, 2.95, -0.55],
      followPart: true,
    },
    {
      id: 'intake-manifold',
      labelJa: 'インテーク・マニホールド',
      labelZh: '进气歧管',
      labelEn: 'intake manifold',
      description: '净化后的空气通过进气歧管（吸気管）进入气缸。',
      position: [0, 2.95, -0.55],
      followPart: true,
    },
    {
      id: 'exhaust-manifold',
      labelJa: '排気マニホールド',
      labelZh: '排气歧管',
      labelEn: 'exhaust manifold',
      description: '燃烧后的废气经排气歧管（エキゾースト・マニホールド）从气缸排出。',
      position: [0.225, 2.52, 0.72],
      followPart: true,
    },
    {
      id: 'muffler',
      labelJa: 'マフラ',
      labelZh: '消声器',
      labelEn: 'muffler',
      description:
        '减小排气噪声的部件。废气通过排气管和消声器排到车外。剖面中可以看到内部的隔板与通路。',
      position: [3.7, 0.66, 0.15],
      followPart: true,
    },
    {
      id: 'exhaust-gas',
      labelJa: '排気ガス',
      labelZh: '尾气（废气）',
      labelEn: 'exhaust gas',
      description:
        '废气中含有一氧化碳（CO）、碳氢化合物（HC）、氮氧化物（NOx）、二氧化碳（CO2）等。CO 是无色无臭的有毒气体，因此在封闭的车库里启动发动机是危险的。',
      position: [5.95, 0.55, 0.84],
      followPart: true,
    },
    {
      id: 'oil-level-gauge',
      labelJa: 'オイル・レベル・ゲージ',
      labelZh: '机油尺',
      labelEn: 'oil level gauge',
      description: '日常点检时用它确认发动机机油量。机油过少会导致发动机故障。',
      position: [-1.98, 2.88, 0.45],
      followPart: true,
    },
    {
      id: 'reserve-tank',
      labelJa: 'リザーブ・タンク',
      labelZh: '副水箱',
      labelEn: 'reserve tank',
      description: '日常点检时用散热器或副水箱确认冷却水量。冷却水过少会导致发动机过热。',
      position: [-2.5, 1.11, 0.35],
      followPart: true,
    },
    {
      id: 'warning-lamp',
      labelJa: '警告灯',
      labelZh: '警告灯',
      labelEn: 'warning lamp',
      description:
        '启动发动机怠速运转时，除了废气的气味和颜色，还要注意异响、警告灯等。长时间怠速运转会增加燃油消耗和废气排放。',
      position: [-2.9, 1.95, 1.5],
      followPart: true,
    },
  ],

  steps: [
    {
      id: 'intake-path',
      label: '进气路径',
      captionZh:
        '进气路径：空气 → 空气滤清器（滤芯）→ 进气管 → 节气门 → 进气歧管 → 气缸。蓝色粒子表示进气流动。如果空气滤清器的滤芯堵塞，吸入空气量会减少，导致发动机输出功率下降、油耗恶化。',
      captionJa:
        '空気はエア・クリーナ（エレメント）→ 吸気管 → スロットル・バルブ → インテーク・マニホールド → シリンダへ。',
      presetId: 'intake',
      params: { engineOn: true, accelerator: 45, showFlow: true, garageDoor: false },
      highlight: ['air-cleaner', 'element', 'throttle', 'intake-manifold'],
    },
    {
      id: 'throttle-valve',
      label: '节气门开度',
      captionZh:
        '节气门位于进气歧管途中，根据加速踏板的踩下量改变开度，调节进入气缸的空气或混合气的量。拖动油门滑块，观察蝶阀转动与进气粒子的变化。',
      captionJa:
        'スロットル・バルブはアクセル・ペダルの踏み込みに応じて開き具合を変え、シリンダへ入る空気や混合気の量を調節する。',
      presetId: 'intake',
      params: { engineOn: true, accelerator: 100, showFlow: true, garageDoor: false },
      highlight: ['throttle'],
    },
    {
      id: 'exhaust-path',
      label: '排气路径',
      captionZh:
        '排气路径：燃烧室 → 排气歧管 → 排气管 → 消声器 → 尾管 → 车外。废气中含有一氧化碳（CO）、碳氢化合物（HC）、氮氧化物（NOx）、二氧化碳（CO2）等。',
      captionJa:
        '排気ガスはエキゾースト・マニホールドから出て、排気管やマフラを通って外へ出る。',
      presetId: 'exhaust',
      params: { engineOn: true, accelerator: 60, showFlow: true, garageDoor: false },
      highlight: ['exhaust-manifold', 'exhaust-gas'],
    },
    {
      id: 'muffler',
      label: '消声器（マフラ）',
      captionZh:
        '消声器（マフラ）是减小排气噪声的部件。剖面中可以看到内部的隔板与通路：废气在消声器内部改变路径后排出。',
      captionJa: 'マフラは排気の音を小さくする部品。剖面で内部の隔壁と通路が見える。',
      presetId: 'exhaust',
      params: { engineOn: true, accelerator: 75, showFlow: true, garageDoor: false },
      highlight: ['muffler'],
    },
    {
      id: 'daily-check',
      label: '日常点检（机油・冷却水）',
      captionZh:
        '日常点检时，用机油尺（オイル・レベル・ゲージ）确认机油量，用散热器或副水箱（リザーブ・タンク）确认冷却水量。机油或冷却水过少会导致发动机故障或过热。',
      captionJa:
        'オイル・レベル・ゲージでエンジン・オイルの量を、リザーブ・タンクで冷却水の量を確認する。少ないと故障やオーバーヒートの原因になる。',
      presetId: 'engine-bay',
      params: { engineOn: true, accelerator: 0, smoke: 'normal', garageDoor: false },
      highlight: ['oil-level-gauge', 'reserve-tank'],
    },
    {
      id: 'idle-check',
      label: '怠速时的警告灯・尾气颜色',
      captionZh:
        '启动发动机怠速运转时，还要注意废气的气味和颜色、异响、警告灯等。如果白烟、蓝烟或黑烟持续出现，可能存在某种异常。另外，长时间怠速运转会增加燃油消耗和废气排放。',
      captionJa:
        'アイドリングしているときは、排気ガスのにおいや色、異音、警告灯などにも注意する。白い煙や青い煙、黒い煙が続くときは、何らかの異常があるかもしれない。',
      presetId: 'engine-bay',
      params: { engineOn: true, accelerator: 0, smoke: 'white', showFlow: true, garageDoor: false },
      highlight: ['warning-lamp', 'exhaust-gas'],
    },
    {
      id: 'co-danger',
      label: '尾气与车库 CO 危险',
      captionZh:
        'CO（一氧化碳）是无色无臭的有毒气体，因此在封闭的车库里启动发动机是危险的。关上卷帘门并运转发动机时，尾气会在车库内积聚并出现 CO 警示；切换「车库卷帘门关闭」可以对比通风的效果。',
      captionJa:
        'COは無色無臭で有毒。閉め切った車庫でエンジンを動かすのは危険。',
      presetId: 'garage',
      params: { engineOn: true, accelerator: 40, garageDoor: true, smoke: 'normal', showFlow: true },
      highlight: ['exhaust-gas'],
    },
  ],

  build(ctx) {
    return buildIntakeExhaustScene(ctx);
  },
};

export default intakeExhaustScene;
