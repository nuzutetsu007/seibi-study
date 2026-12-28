/**
 * garage 3D 整備ガレージ（ホーム画面のヒーローシーン）。
 *
 * モデル / アニメーション本体は `./garage/build.ts`、番号プレートの CanvasTexture は
 * `./garage/plates.ts` に分割している。このファイルは SceneDefinition だけを持つ。
 */
import type { SceneDefinition } from '../core/types';
import { buildGarageScene } from './garage/build';

export const garageScene: SceneDefinition = {
  id: 'garage',
  titleJa: '3D 整備ガレージ',
  titleZh: '3D 车库',
  camera: { position: [5.9, 5.3, 10.4], target: [0.3, 1.3, 0.1], fov: 42 },

  presets: [
    { id: 'overview', label: '车间全景', position: [5.9, 5.3, 10.4], target: [0.3, 1.3, 0.1] },
    { id: 'engine', label: '发动机特写', position: [2.9, 2.3, 4.2], target: [0, 1.5, 0.2] },
    { id: 'tool-wall', label: '工具墙', position: [-1.2, 2.5, 1.6], target: [-3.2, 2.2, -3.8] },
    { id: 'lift', label: '举升机', position: [8.6, 3.0, 4.6], target: [3.9, 1.9, 0] },
    { id: 'stations', label: '章节工位', position: [1.2, 2.6, 8.2], target: [0.7, 0.4, 3.0] },
  ],

  params: [
    {
      key: 'engineSpeed',
      kind: 'slider',
      label: '发动机转速',
      description: '0–3000 rpm：中央整备台上发动机剖面的曲轴 / 活塞运动速度（视觉上放慢了）。',
      defaultValue: 600,
      min: 0,
      max: 3000,
      step: 50,
      unit: 'rpm',
    },
    {
      key: 'workLight',
      kind: 'toggle',
      label: '作业灯',
      description: '打开 / 关闭车间的作业灯，感受灯光氛围变化。',
      defaultValue: true,
    },
    {
      key: 'explode',
      kind: 'slider',
      label: '发动机分解',
      description: '0–100%：把气缸盖、活塞、曲轴、进排气歧管沿装配方向分开。',
      defaultValue: 0,
      min: 0,
      max: 100,
      step: 1,
      unit: '%',
    },
    {
      key: 'station',
      kind: 'slider',
      label: '章节工位高亮',
      description: '1–8：选择要看的章节工位（第 1 章为 3D 对应，第 2–8 章 3D 制作中）。',
      defaultValue: 1,
      min: 1,
      max: 8,
      step: 1,
    },
  ],

  hotspots: [
    {
      id: 'engine',
      labelJa: 'エンジン',
      labelZh: '发动机',
      labelEn: 'engine',
      description:
        '第 1 章「エンジンの基礎・潤滑・冷却」的 5 个单元都有 3D 场景：四冲程（4サイクル）、结构（エンジン本体の構造）、润滑（潤滑装置）、冷却（冷却装置）、进排气与日常点检（吸排気装置と日常点検）。',
      position: [0, 1.4, 0.2],
      followPart: true,
    },
    {
      id: 'workbench',
      labelJa: '整備台',
      labelZh: '整备台',
      labelEn: 'workbench',
      description: '中央整备台。上面放着可慢速旋转的发动机剖面，可以拖动「发动机分解」滑块把它拆开看。',
      position: [0, 0.5, 0.2],
      followPart: true,
    },
    {
      id: 'tool-wall',
      labelJa: '工具壁',
      labelZh: '工具墙',
      labelEn: 'tool wall',
      description:
        '扳手、螺丝刀、锤子等基本工具。第 7 章「点検・整備・検査機器・実技」会学习工具与基本作业，目前提供文本阅读。',
      position: [-3.0, 2.35, -3.78],
      followPart: true,
    },
    {
      id: 'lift',
      labelJa: 'リフト',
      labelZh: '举升机',
      labelEn: 'lift',
      description: '四柱リフト。把车辆升起，便于从下方进行检查与作业。',
      position: [3.9, 1.6, 0],
      followPart: true,
    },
    {
      id: 'stations',
      labelJa: '章節工位',
      labelZh: '章节工位',
      labelEn: 'chapter stations',
      description:
        '8 个发光地标对应第 1–8 章。第 1 章已经支持 3D 学习；第 2–8 章为 3D 制作中，可以先在底部「読書」标签里用文本阅读。',
      position: [0.7, 0.5, 3.0],
      followPart: true,
    },
  ],

  steps: [
    {
      id: 'tour',
      label: '车间全景',
      captionZh:
        '3D 整備ガレージ：中央整备台上是第 1 章的发动机剖面，左侧是工作台与工具壁，右侧是举升机，手前 8 个发光地标对应第 1–8 章。可以拖动旋转、双指或滚轮缩放。',
      captionJa: '3D 整備ガレージ。中央の整備台にエンジン、奥に工具壁、右にリフト、手前に 8 つの章の工位がある。',
      presetId: 'overview',
      params: { engineSpeed: 600, workLight: true, explode: 0, station: 1 },
      highlight: ['engine', 'stations'],
    },
    {
      id: 'hero-engine',
      label: '第 1 章发动机',
      captionZh:
        '第 1 章「エンジンの基礎・潤滑・冷却」的 5 个单元都有 3D 场景：四冲程、结构、润滑、冷却、进排气与日常点检。拖动「发动机转速」可以让活塞与曲轴动起来。',
      captionJa: '第 1 章の 5 ユニットは 3D シーンで学べる。回転数を上げるとピストンとクランクが動く。',
      presetId: 'engine',
      params: { engineSpeed: 900, explode: 0, station: 1 },
      highlight: ['engine'],
    },
    {
      id: 'explode',
      label: '发动机分解',
      captionZh:
        '分解视图：气缸盖、活塞与连杆、曲轴、进排气歧管沿各自的装配方向分开。拖动「发动机分解」滑块可以连续调整分解程度。',
      captionJa: '分解表示：シリンダ・ヘッド、ピストン、クランク、インテーク / エキゾースト・マニホールドがそれぞれの方向へ分かれる。',
      presetId: 'engine',
      params: { explode: 70, engineSpeed: 400, station: 1 },
      highlight: ['engine'],
    },
    {
      id: 'tool-wall',
      label: '工具墙',
      captionZh:
        '工具壁：扳手、螺丝刀、锤子等基本工具。第 7 章「点検・整備・検査機器・実技」会学习工具与基本作业，目前提供文本阅读。',
      captionJa: '工具壁：レンチ、ドライバー、ハンマーなど基本工具。第 7 章はテキストで読める。',
      presetId: 'tool-wall',
      params: { explode: 0, workLight: true, engineSpeed: 300, station: 7 },
      highlight: ['tool-wall'],
    },
    {
      id: 'lift-stations',
      label: '举升机与章节工位',
      captionZh:
        '右侧是载着车辆的四柱リフト。手前 8 个发光地标对应第 1–8 章：第 1 章已经支持 3D 学习，第 2–8 章为 3D 制作中 · 可文本阅读（底部「読書」标签）。',
      captionJa: '右はクルマを載せたリフト。手前の発光地標は第 1〜8 章に対応し、第 1 章は 3D、第 2〜8 章は 3D 制作中でテキスト読書ができる。',
      presetId: 'lift',
      params: { engineSpeed: 800, workLight: true, explode: 0, station: 1 },
      highlight: ['lift', 'stations'],
    },
  ],

  build() {
    return buildGarageScene();
  },
};

export default garageScene;
