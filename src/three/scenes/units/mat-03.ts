/**
 * mat-03 特殊液（冷却水・ブレーキ液・ATFなど） —— 作業台に並ぶ色分けされた液体容器と説明板。
 *
 * 只复述 ch08-materials.ts 中 mat-03 正文已有结论（LLC / ブレーキ液 / ATF / パワーステアリング
 * フルード / 電解液 / ウォッシャ液 の働きと注意点）。不新增考点。
 */
import * as THREE from 'three';
import {
  createGauge,
  createGlowMaterial,
  createLamp,
  createMaterials,
  defineScene,
  disposeMaterials,
  disposeObject,
  forEachMaterial,
  loadScultaModel,
  setPartId,
  type SceneDefinition,
  type SceneInstance,
  type SceneParams,
  type ScultaPartBinding,
} from '../../kit';
import { clamp01, createReadoutBoard } from './mat-a/common';

type FluidKey = 'llc' | 'brake' | 'atf' | 'psf' | 'electrolyte' | 'washer';

interface FluidSpec {
  key: FluidKey;
  labelJa: string;
  labelZh: string;
  labelEn: string;
  color: number;
  shape: 'tank' | 'bottle';
  description: string;
  plateTitle: string;
  plateLines: string[];
}

const FLUIDS: FluidSpec[] = [
  {
    key: 'llc',
    labelJa: 'LLC（冷却水）',
    labelZh: 'LLC 冷却水',
    labelEn: 'coolant (LLC)',
    color: 0x4fb3e8,
    shape: 'tank',
    description:
      'エンジンの冷却水には水だけでなく、LLC（ロングライフクーラント）を混ぜて使う。LLCには不凍剤（エチレングリコールなど）と防錆剤が入っており、冬に凍るのを防ぎ、沸騰しにくくし、冷却水路の錆や腐食を防ぐ。ふつうは水道水でうすめて使うが、濃度が低すぎても高すぎてもいけない。補充は同種類のLLCを、エンジンが冷えてから行う。',
    plateTitle: 'LLC（冷却水）',
    plateLines: [
      '水だけでなくLLCを混ぜて使う',
      '不凍剤（エチレングリコールなど）と防錆剤',
      '冬の凍結を防ぎ、沸騰しにくくする',
      '冷却水路の錆や腐食も防ぐ',
      '水道水でうすめる（濃度は適正に）',
      '補充は同種類のLLC、冷却後に',
    ],
  },
  {
    key: 'brake',
    labelJa: 'ブレーキ液',
    labelZh: '制动液',
    labelEn: 'brake fluid',
    color: 0xf0a83c,
    shape: 'bottle',
    description:
      'ブレーキ液はブレーキの油圧を伝えるための液体で、主にグリコール系が使われる。吸湿性が高く、空気中の水分を少しずつ吸い込む。水分が増えると沸点が下がって気泡ができやすくなり、ブレーキの効きが悪くなることがあるので、定期的に交換する。塗装を傷めるので、こぼしたらすぐに水で洗い流す。種類の違うブレーキ液は混ぜず、指定品を使う。',
    plateTitle: 'ブレーキ液',
    plateLines: [
      '油圧を伝える液体（主にグリコール系）',
      '吸湿性が高く、水分を少しずつ吸い込む',
      '水分で沸点が下がる／気泡で効きが悪くなる',
      '定期的な交換が必要',
      '塗装を傷める：こぼしたらすぐ水で洗う',
      '種類の違うブレーキ液を混ぜない',
    ],
  },
  {
    key: 'atf',
    labelJa: 'ATF',
    labelZh: 'ATF（自动变速器油）',
    labelEn: 'automatic transmission fluid',
    color: 0xe4564a,
    shape: 'bottle',
    description:
      'ATF（オートマチック・トランスミッション・フルード）は、自動変速機の中で油圧を伝え、歯車や軸受を潤滑し、熱を冷やす。変速機の指定品を使うことが大切で、エンジンオイルやブレーキ液で代用しない。油尺などで油量と状態を点検し、劣化・におい・色の変化に注意する。',
    plateTitle: 'ATF',
    plateLines: [
      '自動変速機の中で油圧を伝える',
      '歯車や軸受を潤滑し、熱を冷やす',
      '変速機の指定品を使う',
      'エンジンオイルやブレーキ液で代用しない',
      '油尺で油量と状態を点検する',
      '劣化・におい・色の変化に注意',
    ],
  },
  {
    key: 'psf',
    labelJa: 'パワーステアリング・フルード',
    labelZh: '动力转向液',
    labelEn: 'power steering fluid',
    color: 0xd48bff,
    shape: 'bottle',
    description:
      'パワー・ステアリング・フルードは、動力ステアリング装置の油圧を作るための専用の作動油。',
    plateTitle: 'パワーステアリング・フルード',
    plateLines: ['動力ステアリングの油圧を作る', '専用の作動油を使う'],
  },
  {
    key: 'electrolyte',
    labelJa: '電解液（希硫酸）',
    labelZh: '电解液（稀硫酸）',
    labelEn: 'electrolyte',
    color: 0xcfe8f0,
    shape: 'bottle',
    description:
      'バッテリの電解液は希硫酸。皮膚や衣服に付くと傷めるので、扱うときは保護メガネや手袋をし、付着したらすぐに多量の水で洗う。比重を調べて充電状態を調べることもある。',
    plateTitle: 'バッテリの電解液',
    plateLines: [
      '電解液は希硫酸',
      '皮膚や衣服に付くと傷める',
      '保護メガネと手袋をして扱う',
      '付着したらすぐ多量の水で洗う',
      '比重で充電状態を調べることがある',
    ],
  },
  {
    key: 'washer',
    labelJa: 'ウォッシャ液',
    labelZh: '玻璃清洗液',
    labelEn: 'washer fluid',
    color: 0x6fe0c0,
    shape: 'bottle',
    description:
      'ウォッシャ液はフロントガラスを洗うための液で、洗浄成分が入っている。冬用のものには不凍成分が入っている。',
    plateTitle: 'ウォッシャ液',
    plateLines: ['フロントガラスを洗う液', '洗浄成分が入っている', '冬用は不凍成分が入っている'],
  },
];

/** 容器の並び（台面中心からの x オフセット） */
const SLOT_DX = [-1.85, -1.11, -0.37, 0.37, 1.11, 1.85];
const SLOT_DZ = -0.02;

/** 混ぜたときの濁った色（誤用の見える化） */
const MIX_COLOR = 0x8b6f4a;
const MIX_TITLE = 'まぜてはいけない';
const MIX_LINES = [
  '種類の違うブレーキ液を混ぜない',
  'ATFはエンジンオイルやブレーキ液で代用しない',
  'LLCは同種類を補充する',
  '液の種類を確認してから入れる',
];

const scene: SceneDefinition = defineScene({
  id: 'mat-03',
  titleJa: '特殊液（冷却水・ブレーキ液・ATFなど）',
  titleZh: '特殊液体（冷却水、制动液、ATF 等）',
  camera: { position: [4.4, 3.0, 5.6], target: [0, 1.1, -1.0], fov: 45 },
  presets: [
    { id: 'overview', label: '全体', position: [4.4, 3.0, 5.6], target: [0, 1.1, -1.0] },
    { id: 'fluids-closeup', label: '液体容器の近接', position: [1.5, 1.55, 1.7], target: [0.1, 1.0, -1.07] },
    { id: 'board-view', label: '説明板を見る', position: [0.5, 2.35, 2.5], target: [-0.4, 1.9, -1.85] },
  ],
  params: [
    {
      key: 'fluid',
      kind: 'select',
      label: '液体の種類',
      description: '6種類の特殊液から1つを選び、用途・注意点を説明板で確認する。',
      defaultValue: 'llc',
      options: FLUIDS.map((f) => ({ value: f.key, label: `${f.labelJa}（${f.labelZh}）` })),
    },
    {
      key: 'mix',
      kind: 'toggle',
      label: '異種の液体を混ぜる（誤用）',
      description: 'オンにすると混用した状態（濁った色）と警告を表示する。指定品を使うのが正しい扱い。',
      defaultValue: false,
    },
    {
      key: 'level',
      kind: 'slider',
      label: '液量',
      description: '各容器の液位（0–100%）。',
      defaultValue: 70,
      min: 0,
      max: 100,
      step: 5,
      unit: '%',
    },
  ],
  hotspots: [
    ...FLUIDS.map((fluid, index) => ({
      id: fluid.key,
      labelJa: fluid.labelJa,
      labelZh: fluid.labelZh,
      labelEn: fluid.labelEn,
      description: fluid.description,
      position: [SLOT_DX[index], 1.46, -1.07] as [number, number, number],
    })),
    {
      id: 'mix',
      labelJa: '混ぜない・指定品を使う',
      labelZh: '不可混用 / 使用指定品',
      labelEn: 'do not mix',
      description:
        '種類の違うブレーキ液は混ぜない。ATFはエンジンオイルやブレーキ液で代用できない。LLCは同種類を補充する。どの液体も、こぼさないこと、種類を確認してから入れることが大切。',
      position: [-0.7, 2.72, -1.85],
    },
  ],
  steps: [
    {
      id: 'step-overview',
      label: '全体を見る',
      captionZh: '先看整体：工作台上并排的 6 种特殊液——LLC、制动液、ATF、动力转向液、电解液、玻璃清洗液。',
      captionJa: '全体を見る：台上にならんだ6種類の特殊液を確認する。',
      presetId: 'overview',
      params: { fluid: 'llc', mix: false, level: 70 },
      highlight: ['llc', 'atf'],
    },
    {
      id: 'step-llc',
      label: '冷却水（LLC）',
      captionZh:
        '冷却水不是只用清水：LLC 含防冻剂（乙二醇等）和防锈剂，防止冻结、提高沸点、防止生锈腐蚀；按比例稀释，补充同种类，发动机冷却后进行。',
      captionJa: '冷却水にはLLCを混ぜる。不凍剤と防錆剤が入り、凍結・沸騰・錆を防ぐ。',
      presetId: 'fluids-closeup',
      params: { fluid: 'llc', mix: false },
      highlight: ['llc'],
    },
    {
      id: 'step-brake',
      label: 'ブレーキ液',
      captionZh:
        '制动液传递制动液压：吸湿性高，吸水后沸点下降、容易产生气泡使制动变差，所以要定期更换；洒到涂装立即水洗；不同种类不要混用。',
      captionJa: 'ブレーキ液は吸湿性が高いので定期交換する。こぼしたらすぐ水で洗う。',
      presetId: 'fluids-closeup',
      params: { fluid: 'brake', mix: false },
      highlight: ['brake'],
    },
    {
      id: 'step-atf',
      label: 'ATF',
      captionZh:
        'ATF 在自动变速器中传递液压、润滑齿轮和轴承并散热；必须使用变速器指定品，不能用发动机机油或制动液代替；用油尺点检并注意劣化、气味和颜色。',
      captionJa: 'ATFは変速機の指定品を使う。エンジンオイルやブレーキ液で代用しない。',
      presetId: 'fluids-closeup',
      params: { fluid: 'atf', mix: false },
      highlight: ['atf'],
    },
    {
      id: 'step-electrolyte',
      label: '電解液（希硫酸）',
      captionZh: '蓄电池的电解液是稀硫酸：沾到皮肤或衣服会造成伤害，操作要戴护目镜和手套，沾上立即用大量清水冲洗；也可测比重判断充电状态。',
      captionJa: '電解液は希硫酸。保護メガネと手袋をし、付着したらすぐ多量の水で洗う。',
      presetId: 'fluids-closeup',
      params: { fluid: 'electrolyte', mix: false },
      highlight: ['electrolyte'],
    },
    {
      id: 'step-mix',
      label: '混ぜてはいけない',
      captionZh:
        '不要混用：制动液不同种类不要混；ATF 不能替代机油或制动液；LLC 要补同种类。任何液体都不要洒漏，确认种类后再加入。',
      captionJa: '種類の違う液体を混ぜない。液の種類を確認してから入れる。',
      presetId: 'board-view',
      params: { fluid: 'brake', mix: true },
      highlight: ['mix'],
    },
  ],

  async build(ctx): Promise<SceneInstance> {
    const mats = createMaterials();

    /* ---------------- 液体の自発光材質（容器ごとに独立 → 混用時に一括で濁った色へ） ---------------- */
    const liquidMats: Record<FluidKey, THREE.MeshStandardMaterial> = {
      llc: createGlowMaterial(0x4fb3e8, 0.55, { opacity: 0.86, transparent: true }),
      brake: createGlowMaterial(0xf0a83c, 0.55, { opacity: 0.86, transparent: true }),
      atf: createGlowMaterial(0xe4564a, 0.55, { opacity: 0.86, transparent: true }),
      psf: createGlowMaterial(0xd48bff, 0.55, { opacity: 0.86, transparent: true }),
      electrolyte: createGlowMaterial(0xcfe8f0, 0.55, { opacity: 0.86, transparent: true }),
      washer: createGlowMaterial(0x6fe0c0, 0.55, { opacity: 0.86, transparent: true }),
    };
    const liquidMaterials: Record<string, THREE.Material> = {};
    for (const fluid of FLUIDS) liquidMaterials[`fluid_${fluid.key}`] = liquidMats[fluid.key];

    /* ---------------- Sculta 模型：工位 + 6 種の液体容器（台面の並びは固定） ---------------- */
    const bindings: Record<string, string | ScultaPartBinding> = {};
    FLUIDS.forEach((fluid, index) => {
      const isTank = fluid.shape === 'tank';
      bindings[`fluid_${fluid.key}`] = fluid.key;
      bindings[`${isTank ? 'tank' : 'bottle'}_${fluid.key}_liquid`] = {
        pivot: [SLOT_DX[index], 0.85 + (isTank ? 0.025 : 0.02), -1.05 + SLOT_DZ],
        noPartId: true,
      };
      bindings[`${isTank ? 'tank' : 'bottle'}_${fluid.key}_band`] = { noPartId: true };
    });

    const model = await loadScultaModel('mat-03', {
      mats,
      rootName: 'mat-03-root',
      materials: liquidMaterials,
      bindings,
      hotspots: ctx.hotspots,
    });
    const root = model.root;

    /* ---------------- 每个容器：液体（底部 pivot 缩放）+ 标记环（随液位显隐） ---------------- */
    interface PlacedFluid {
      spec: FluidSpec;
      liquid: THREE.Object3D;
      band: THREE.Object3D;
      maxHeight: number;
      x: number;
      z: number;
    }
    const placed: PlacedFluid[] = FLUIDS.map((fluid, index) => {
      const isTank = fluid.shape === 'tank';
      const prefix = `${isTank ? 'tank' : 'bottle'}_${fluid.key}`;
      return {
        spec: fluid,
        liquid: model.find(`${prefix}_liquid`),
        band: model.find(`${prefix}_band`),
        // 液体は unit-height（底部 pivot からスケール）→ 満量時の高さ
        maxHeight: isTank ? 0.5 * 0.9 : 0.44 * 0.74 * 0.94,
        x: SLOT_DX[index],
        z: -1.05 + SLOT_DZ,
      };
    });

    const setColor = (item: PlacedFluid, color: number): void => {
      for (const obj of [item.liquid, item.band]) {
        obj.traverse((o) => {
          const mesh = o as THREE.Mesh;
          if (!mesh.isMesh) return;
          forEachMaterial(mesh, (material) => {
            const std = material as THREE.MeshStandardMaterial;
            if (std.color) std.color.setHex(color);
            if (std.emissive) std.emissive.setHex(color);
          });
        });
      }
    };

    /* ---------------- 選択マーカー（選んだ液体の上で光るランプ；three.js 側の動的効果） ---------------- */
    const marker = createLamp({ color: 0x58c4dc, radius: 0.07, on: true, position: [0, 1.6, -1.05] });
    root.add(marker.group);

    /* ---------------- 説明板 + 液量ゲージ（CanvasTexture，動的読み取り） ---------------- */
    const board = createReadoutBoard({
      title: FLUIDS[0].plateTitle,
      lines: FLUIDS[0].plateLines,
      width: 1.9,
      lamp: 'cyan',
      position: [-0.7, 2.05, -1.85],
      canvasWidth: 560,
      canvasHeight: 300,
      titleSize: 28,
      fontSize: 22,
      post: false,
    });
    setPartId(board.group, 'mix');
    root.add(board.group);

    const levelGauge = createGauge({
      title: '液量',
      unit: '%',
      min: 0,
      max: 100,
      value: 70,
      mode: 'bar',
      ranges: [{ to: 100, color: '#58c4dc' }],
      width: 0.9,
      position: [1.55, 2.05, -1.85],
    });
    root.add(levelGauge.group);

    /* ---------------- 帧更新 ---------------- */
    let lastKey: FluidKey | null = null;
    let lastMix: boolean | null = null;
    let lastIndex = -1;

    const update = (_dt: number, _elapsed: number, params: SceneParams): void => {
      const keyParam = String(params.fluid ?? 'llc');
      const index = Math.max(
        0,
        FLUIDS.findIndex((f) => f.key === keyParam),
      );
      const spec = FLUIDS[index];
      const mix = Boolean(params.mix);
      const level = clamp01(Number(params.level ?? 70) / 100);

      for (const item of placed) {
        item.liquid.visible = level > 0.002;
        item.liquid.scale.set(1, Math.max(0.001, item.maxHeight * level), 1);
        item.band.visible = level > 0.02;
      }
      levelGauge.update(level * 100);

      if (lastIndex !== index) {
        lastIndex = index;
        marker.group.position.set(placed[index].x, 1.58, placed[index].z);
      }

      if (lastKey !== spec.key || lastMix !== mix) {
        lastKey = spec.key;
        lastMix = mix;
        if (mix) {
          board.setText(MIX_TITLE, MIX_LINES);
          board.setLamp('red');
          for (const item of placed) setColor(item, MIX_COLOR);
        } else {
          board.setText(spec.plateTitle, spec.plateLines);
          board.setLamp('cyan');
          for (const item of placed) setColor(item, item.spec.color);
        }
      }
    };

    update(0, 0, {});

    return {
      root,
      update,
      dispose(): void {
        levelGauge.dispose();
        board.dispose();
        marker.material.dispose();
        disposeMaterials(mats);
        for (const fluid of FLUIDS) liquidMats[fluid.key].dispose();
        disposeObject(root);
      },
    };
  },
});

export { scene as mat03Scene };
export default scene;
