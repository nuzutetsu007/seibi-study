/**
 * mat-04 金属・非金属材料と塗料 —— 材料样品架 + 车身钣金涂装层剖面（下塗り・中塗り・上塗り）。
 * 内容只复述 ch08-materials.ts / mat-04 正文：各材料的特性・用途，涂装三层的各自作用，
 * 涂装前的脱脂・研磨，以及涂料/稀释剂含有机溶剂需通风与防护用具。
 */
import * as THREE from 'three';
import {
  createBackWall,
  createBench,
  createMaterials,
  createPlate,
  createPlatform,
  defineScene,
  disposeMaterials,
  disposeObject,
  forEachMaterial,
  setPartId,
  type SceneDefinition,
  type SceneInstance,
  type SceneParams,
} from '../../kit';
import {
  SAMPLE_RACK,
  createPaintCans,
  createPaintPanel,
  createSampleRack,
  createSpecimen,
  type PaintLayerKey,
  type SpecimenKind,
} from './mat-b';

interface SpecimenInfo {
  kind: SpecimenKind;
  hotspot: string;
  labelJa: string;
  labelZh: string;
  labelEn: string;
  description: string;
  /** 0 = 上段（shelfYs[0]）… 这里 0 = 上段は shelfYs[1] */
  row: 0 | 1;
  /** 样品架中心からの相対 x */
  x: number;
  plateLines: string[];
}

const SPECIMENS: SpecimenInfo[] = [
  {
    kind: 'steel',
    hotspot: 'steel',
    labelJa: '鋼',
    labelZh: '钢',
    labelEn: 'steel',
    description:
      '鋼は鉄と炭素を主成分とする合金で、強度が高く加工しやすいため、車体やフレームなどに使われる。ただし鉄は錆びやすいので、塗装と防錆処理が欠かせない。',
    row: 0,
    x: -0.99,
    plateLines: ['鉄＋炭素の合金', '強度が高く加工しやすい → 車体・フレーム', '錆びやすい → 塗装・防錆処理が必要'],
  },
  {
    kind: 'castIron',
    hotspot: 'cast-iron',
    labelJa: '鋳鉄',
    labelZh: '铸铁',
    labelEn: 'cast iron',
    description:
      '鋳鉄は炭素を多く含む鉄材料で、溶かして鋳型に流し込む鋳造がしやすい。エンジンのシリンダーブロックやブレーキディスクなどに使われる。',
    row: 0,
    x: -0.33,
    plateLines: ['炭素を多く含む鉄材料', '溶かして鋳型に流し込む → 鋳造しやすい', 'シリンダーブロック・ブレーキディスク'],
  },
  {
    kind: 'aluminum',
    hotspot: 'aluminum',
    labelJa: 'アルミニウム合金',
    labelZh: '铝合金',
    labelEn: 'aluminum alloy',
    description:
      'アルミニウム合金は鋼より軽く、熱を伝えやすい。表面には自然に酸化物の薄い膜ができて錆びにくい。軽量化のため、エンジンヘッド、ホイール、ボディの一部などに使われる。',
    row: 0,
    x: 0.33,
    plateLines: ['鋼より軽い・熱を伝えやすい', '表面に自然な酸化被膜 → 錆びにくい', 'エンジンヘッド・ホイール・ボディの一部'],
  },
  {
    kind: 'copper',
    hotspot: 'copper',
    labelJa: '銅（黄銅・青銅）',
    labelZh: '铜（黄铜・青铜）',
    labelEn: 'copper',
    description:
      '銅は電気と熱をよく通す金属で、電線やワイヤハーネス、ラジエータなどに使われてきた。銅を主成分とする合金に黄銅や青銅がある。',
    row: 0,
    x: 0.99,
    plateLines: ['電気・熱をよく通す', '電線・ワイヤハーネス・ラジエータ', '銅を主成分とする合金：黄銅・青銅'],
  },
  {
    kind: 'rubber',
    hotspot: 'rubber',
    labelJa: 'ゴム',
    labelZh: '橡胶',
    labelEn: 'rubber',
    description:
      'ゴムは天然ゴムと合成ゴムに分けられ、弾性があり、水や空気を通しにくいので、タイヤ、ホース、ブッシュなどに使われる。ただし熱・オゾン・油・紫外線などで劣化し、割れや硬化が起こる。',
    row: 1,
    x: -0.66,
    plateLines: ['天然ゴム・合成ゴム', '弾性・水と空気を通しにくい', 'タイヤ・ホース・ブッシュ', '熱・オゾン・油・紫外線で劣化'],
  },
  {
    kind: 'plastic',
    hotspot: 'plastic',
    labelJa: 'プラスチック',
    labelZh: '塑料',
    labelEn: 'plastic',
    description:
      'プラスチックは軽くて加工しやすく、錆びない。ただし耐熱性が悪いものがある。インテークマニホールド、バンパー、内装部品などに使われる。',
    row: 1,
    x: 0,
    plateLines: ['軽い・加工しやすい・錆びない', '耐熱性が悪いものがある', 'インテークマニホールド・バンパー・内装部品'],
  },
  {
    kind: 'glass',
    hotspot: 'glass',
    labelJa: 'ガラス（合わせガラス）',
    labelZh: '玻璃（夹层玻璃）',
    labelEn: 'glass',
    description:
      'ガラスは透明で自動車の窓に使われる。フロントガラスには、割れても破片が飛び散りにくい合わせガラス、サイドガラスとリアガラスには鋼化ガラスが多く使われる。',
    row: 1,
    x: 0.66,
    plateLines: ['透明 → 自動車の窓', 'フロントガラス：合わせガラス', 'サイド・リアガラス：強化ガラス'],
  },
];

interface LayerInfo {
  hotspot: string;
  labelJa: string;
  labelZh: string;
  description: string;
  plateTitle: string;
  plateLines: string[];
}

const LAYER_INFO: Record<PaintLayerKey, LayerInfo> = {
  primer: {
    hotspot: 'primer',
    labelJa: '下塗り（プライマ）',
    labelZh: '底漆',
    description: '下塗り（プライマ）は鋼板との密着をよくし、防錆の役割を果たす層。',
    plateTitle: '下塗り（プライマ）',
    plateLines: ['鋼板との密着をよくする', '防錆の役割'],
  },
  mid: {
    hotspot: 'mid-coat',
    labelJa: '中塗り',
    labelZh: '中涂',
    description: '中塗りは表面を平滑にし、塗膜の厚さを増して、付着を助ける層。',
    plateTitle: '中塗り',
    plateLines: ['表面を平滑にする', '塗膜の厚さを増す', '付着を助ける'],
  },
  top: {
    hotspot: 'top-coat',
    labelJa: '上塗り',
    labelZh: '面漆',
    description: '上塗りは色と光沢を与え、塗膜を雨水や紫外線から守る層。',
    plateTitle: '上塗り',
    plateLines: ['色と光沢を与える', '塗膜を雨水・紫外線から守る'],
  },
};

const LAYER_ALL_LINES = [
  '塗装は下塗り → 中塗り → 上塗りの順',
  '下塗り：密着・防錆',
  '中塗り：平滑・膜厚・付着',
  '上塗り：色・光沢・耐候',
];

const RACK_POS = new THREE.Vector3(-1.35, 0, -1.05);
const BENCH_POS = new THREE.Vector3(1.85, 0, -0.85);
const BENCH_H = 0.62;

const scene: SceneDefinition = defineScene({
  id: 'mat-04',
  titleJa: '金属・非金属材料と塗料',
  titleZh: '金属 · 非金属材料与涂料',
  camera: { position: [2.9, 2.4, 4.8], target: [0, 1.1, -0.9], fov: 45 },
  presets: [
    { id: 'overview', label: '全体', position: [2.9, 2.4, 4.8], target: [0, 1.1, -0.9] },
    { id: 'materials', label: '材料样品架', position: [-0.95, 1.9, 1.65], target: [-1.35, 1.05, -1.0] },
    { id: 'paint', label: '塗装板', position: [2.65, 1.6, 1.45], target: [1.85, 1.0, -0.85] },
    { id: 'coat-close', label: '塗膜の近接', position: [1.15, 1.35, 0.55], target: [1.85, 0.95, -0.85] },
  ],
  params: [
    {
      key: 'material',
      kind: 'select',
      label: '材料',
      description: '材料样品を選ぶと、そのサンプルが拡大表示され、説明板に特徴・用途が出る。',
      defaultValue: 'steel',
      options: SPECIMENS.map((s) => ({ value: s.kind, label: `${s.labelJa}（${s.labelZh}）` })),
    },
    {
      key: 'layer',
      kind: 'select',
      label: '塗装層',
      description: '塗装層の剖面を切り替える。all は全体（三層構造）、primer/mid/top はその層を手前に離して説明する。',
      defaultValue: 'all',
      options: [
        { value: 'all', label: '三層全体' },
        { value: 'primer', label: '下塗り（プライマ）' },
        { value: 'mid', label: '中塗り' },
        { value: 'top', label: '上塗り' },
      ],
    },
  ],
  hotspots: [
    ...SPECIMENS.map((s) => ({
      id: s.hotspot,
      labelJa: s.labelJa,
      labelZh: s.labelZh,
      labelEn: s.labelEn,
      description: s.description,
      position: [RACK_POS.x + s.x, SAMPLE_RACK.shelfYs[s.row === 0 ? 1 : 0] + 0.34, RACK_POS.z] as [
        number,
        number,
        number,
      ],
    })),
    {
      id: 'primer',
      labelJa: '下塗り（プライマ）',
      labelZh: '底漆',
      description: LAYER_INFO.primer.description,
      position: [BENCH_POS.x, 1.4, BENCH_POS.z],
      followPart: true,
    },
    {
      id: 'mid-coat',
      labelJa: '中塗り',
      labelZh: '中涂',
      description: LAYER_INFO.mid.description,
      position: [BENCH_POS.x, 1.4, BENCH_POS.z],
      followPart: true,
    },
    {
      id: 'top-coat',
      labelJa: '上塗り',
      labelZh: '面漆',
      description: LAYER_INFO.top.description,
      position: [BENCH_POS.x, 1.4, BENCH_POS.z],
      followPart: true,
    },
    {
      id: 'paint-can',
      labelJa: '塗料・うすめ液',
      labelZh: '涂料・稀释剂',
      labelEn: 'paint & thinner',
      description:
        '塗料やうすめ液には有機溶剤が含まれることが多いので、塗装のときは換気し、保護具を使う。塗装の前には脱脂と研磨で油分や汚れを取る。',
      position: [2.55, 1.02, -0.6],
    },
  ],
  steps: [
    {
      id: 'step-overview',
      label: '全体を見る',
      captionZh:
        '左边是材料样品架（金属/非金属），右边是车身钣金涂装层剖面。涂装通常按 底漆 → 中涂 → 面漆 的顺序进行。',
      captionJa: '左に材料のサンプル棚、右に塗装の三層構造。塗装は下塗り→中塗り→上塗りの順。',
      presetId: 'overview',
      params: { material: 'steel', layer: 'all' },
      highlight: ['steel'],
    },
    {
      id: 'step-metals',
      label: '金属材料',
      captionZh:
        '钢=铁+碳，强度高、易加工，用于车身和车架，但易生锈；铸铁含碳多、易铸造，用于缸体、制动盘；铝合金比钢轻、易导热，表面有氧化膜不易生锈，用于缸盖、车轮、部分车身；铜导电导热好，用于电线、线束、散热器，合金有黄铜、青铜。',
      captionJa:
        '鋼は鉄＋炭素で強度高・加工しやすいが錆びやすい。鋳鉄は鋳造しやすくシリンダーブロックなど。アルミニウム合金は軽く酸化被膜で錆びにくい。銅は電気と熱をよく通す。',
      presetId: 'materials',
      params: { material: 'aluminum', layer: 'all' },
      highlight: ['steel', 'cast-iron', 'aluminum', 'copper'],
    },
    {
      id: 'step-nonmetals',
      label: '非金属材料',
      captionZh:
        '橡胶有弹性、不易透水透气，用于轮胎、软管、衬套，但会因热、臭氧、油、紫外线而劣化；塑料轻、易加工、不生锈，但有些耐热性差，用于进气歧管、保险杠、内饰件；前挡风玻璃用夹层玻璃，侧窗和后窗用钢化玻璃。',
      captionJa:
        'ゴムは弾性がありタイヤ・ホース・ブッシュに使うが熱・オゾン・油・紫外線で劣化する。プラスチックは軽く加工しやすい。フロントガラスは合わせガラス、サイドとリアは強化ガラス。',
      presetId: 'materials',
      params: { material: 'rubber', layer: 'all' },
      highlight: ['rubber', 'plastic', 'glass'],
    },
    {
      id: 'step-primer',
      label: '下塗り（プライマ）',
      captionZh:
        '涂装第一层是底漆：提高与钢板的附着力并起防锈作用。涂装前需要进行脱脂和研磨，去除油分和污垢。',
      captionJa: '下塗り（プライマ）は鋼板との密着をよくし、防錆の役割を果たす。塗装前には脱脂と研磨を行う。',
      presetId: 'paint',
      params: { material: 'steel', layer: 'primer' },
      highlight: ['primer'],
    },
    {
      id: 'step-coats',
      label: '中塗り・上塗り',
      captionZh:
        '中涂使表面平整，增加涂膜厚度并帮助附着；面漆赋予颜色和光泽，并保护涂膜免受雨水和紫外线侵害。',
      captionJa: '中塗りは表面を平滑にし膜厚を増して付着を助け、上塗りは色と光沢を与え耐候性を担う。',
      presetId: 'coat-close',
      params: { material: 'steel', layer: 'top' },
      highlight: ['mid-coat', 'top-coat'],
    },
    {
      id: 'step-solvent',
      label: '塗料と有機溶剤',
      captionZh: '涂料和稀释剂多含有有机溶剂，涂装时必须通风并使用防护用具。',
      captionJa: '塗料やうすめ液には有機溶剤が含まれるため、塗装時は換気と保護具が必要。',
      presetId: 'paint',
      params: { material: 'steel', layer: 'all' },
      highlight: ['paint-can'],
    },
  ],

  build(): SceneInstance {
    const mats = createMaterials();
    const root = new THREE.Group();
    root.name = 'mat-04-root';

    root.add(createPlatform({ width: 7.0, depth: 4.0 }));
    root.add(createBackWall({ width: 8.0, height: 3.2, position: [0, 1.6, -2.06] }));

    /* ---------------- 材料样品架 ---------------- */
    const rack = createSampleRack(mats);
    rack.position.copy(RACK_POS);
    root.add(rack);

    const specimens: { info: SpecimenInfo; group: THREE.Group }[] = [];
    for (const info of SPECIMENS) {
      const specimen = createSpecimen(info.kind, mats);
      specimen.position.set(
        RACK_POS.x + info.x,
        SAMPLE_RACK.shelfYs[info.row === 0 ? 1 : 0],
        RACK_POS.z,
      );
      setPartId(specimen, info.hotspot);
      root.add(specimen);
      specimens.push({ info, group: specimen });
    }

    /* ---------------- 塗装板（鋼板＋三層） ---------------- */
    const bench = createBench({ width: 1.75, depth: 0.8, height: BENCH_H });
    bench.position.copy(BENCH_POS);
    root.add(bench);

    const panel = createPaintPanel();
    panel.group.position.set(BENCH_POS.x, BENCH_H + 0.04, BENCH_POS.z);
    setPartId(panel.layers.primer, LAYER_INFO.primer.hotspot);
    setPartId(panel.layers.mid, LAYER_INFO.mid.hotspot);
    setPartId(panel.layers.top, LAYER_INFO.top.hotspot);
    root.add(panel.group);

    const cans = createPaintCans(mats);
    cans.position.set(2.55, BENCH_H + 0.04, -0.6);
    setPartId(cans, 'paint-can');
    root.add(cans);

    /* ---------------- 説明板 ---------------- */
    const materialPlate = createPlate({
      title: SPECIMENS[0].labelJa,
      lines: SPECIMENS[0].plateLines,
      width: 1.25,
      canvasHeight: 220,
      lamp: 'cyan',
      position: [RACK_POS.x, 2.05, -1.72],
    });
    root.add(materialPlate.group);

    const layerPlate = createPlate({
      title: '塗装の三層構造',
      lines: LAYER_ALL_LINES,
      width: 1.25,
      canvasHeight: 220,
      lamp: 'amber',
      position: [1.55, 2.05, -1.72],
    });
    root.add(layerPlate.group);

    // 小さな注意板（塗料と有機溶剤）
    const cautionPlate = createPlate({
      title: '塗装前の下準備',
      lines: ['脱脂・研磨で油分と汚れを取る', '有機溶剤 → 換気と保護具'],
      width: 1.15,
      canvasHeight: 170,
      lamp: 'amber',
      position: [3.05, 1.55, -1.72],
    });
    root.add(cautionPlate.group);

    /* ---------------- 帧更新 ---------------- */
    let lastMaterial = '';
    let lastLayer = '';

    const setSpecimenFocus = (kind: string): void => {
      for (const item of specimens) {
        const on = item.info.kind === kind;
        item.group.scale.setScalar(on ? 1.12 : 1);
        item.group.traverse((child) => {
          const mesh = child as THREE.Mesh;
          if (!mesh.isMesh || mesh.name === 'base') return;
          forEachMaterial(mesh, (m) => {
            const sm = m as THREE.MeshStandardMaterial;
            if (sm.emissive) {
              sm.emissive.setHex(on ? 0x58c4dc : 0x000000);
              sm.emissiveIntensity = on ? 0.22 : 0;
            }
          });
        });
      }
    };

    const update = (_dt: number, _elapsed: number, params: SceneParams): void => {
      const material = String(params.material ?? 'steel');
      if (material !== lastMaterial) {
        lastMaterial = material;
        const info = SPECIMENS.find((s) => s.kind === material) ?? SPECIMENS[0];
        setSpecimenFocus(info.kind);
        materialPlate.setText(info.labelJa, info.plateLines);
      }

      const rawLayer = String(params.layer ?? 'all');
      const layer: 'all' | PaintLayerKey =
        rawLayer === 'primer' || rawLayer === 'mid' || rawLayer === 'top' ? rawLayer : 'all';
      if (layer !== lastLayer) {
        lastLayer = layer;
        panel.setSpread(layer === 'all' ? 0.12 : 1);
        panel.setFocus(layer);
        if (layer === 'all') {
          layerPlate.setText('塗装の三層構造', LAYER_ALL_LINES);
          layerPlate.setLamp('amber');
        } else {
          const info = LAYER_INFO[layer];
          layerPlate.setText(info.plateTitle, info.plateLines);
          layerPlate.setLamp('cyan');
        }
      }
    };

    update(0, 0, {});

    return {
      root,
      update,
      dispose(): void {
        materialPlate.dispose();
        layerPlate.dispose();
        cautionPlate.dispose();
        disposeMaterials(mats);
        disposeObject(root);
      },
    };
  },
});

export default scene;
