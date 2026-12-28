/**
 * engine-02 エンジン本体の構造 — 直列 4 気筒のカットアウェイ / 分解モデル。
 * すべて手続き型ジオメトリ。分解は各グループの基準位置 + 分解ベクトルで補間する。
 */
import * as THREE from 'three';
import {
  createMaterials,
  disposeMaterials,
  forEachMaterial,
  PALETTE,
} from '../../../core/materials';
import { clamp, pistonOffset, smoothstep } from '../../../core/kinematics';
import {
  createBoxMesh,
  createCylinderMesh,
  createCurve,
  createGearMesh,
  createSpringMesh,
  createTubeMesh,
  disposeObject,
  setPartId,
} from '../../../core/parts';
import type { SceneBuildContext, SceneInstance, SceneParams } from '../../../core/types';
import { CARD_FONT, createLabelCard, placeHudCard, roundRectPath } from './label';
import { layoutLabels, type DeclutterLabel, type ScreenRect } from './declutter';

const DEG = Math.PI / 180;

const CYL_X = [-1.5, -0.5, 0.5, 1.5] as const;
const THROWS = [0, Math.PI, Math.PI, 0] as const;
const CRANK_Y = 0.62;
const CRANK_R = 0.28;
const ROD_L = 0.98;
const BLOCK_BOTTOM = 0.42;
const BLOCK_TOP = 2.24;
const GASKET_Y = 2.27;
const HEAD_BOTTOM = 2.3;
const HEAD_TOP = 2.83;
const HEAD_CENTER_Y = (HEAD_BOTTOM + HEAD_TOP) / 2;
const BORE_R = 0.34;
const BORE_BOTTOM = 0.72;
const BORE_CENTER_Y = (BORE_BOTTOM + BLOCK_TOP) / 2;
const PISTON_R = 0.31;
const PISTON_BODY_CENTER = 0.12;
const CROWN_TOP_OFFSET = 0.34;
const CAM_Y = 3.01;
const VALVE_Z = 0.27;
const MAIN_X = [-1.93, -1.0, 0, 1.0, 1.93] as const;
const SPROCKET_X = -2.12;
const FLYWHEEL_X = 2.18;

const TDC_GAP = HEAD_BOTTOM - (CRANK_Y + ROD_L + CRANK_R + CROWN_TOP_OFFSET); // 0.08
const BDC_GAP = HEAD_BOTTOM - (CRANK_Y + (ROD_L - CRANK_R) + CROWN_TOP_OFFSET); // 0.64

const EXPLODE_VEC = {
  head: [0, 1.15, 0] as const,
  gasket: [0, 0.62, 0] as const,
  valvetrain: [0, 1.65, 0] as const,
  cam: [0, 2.05, 0] as const,
  flywheel: [0.95, 0, 0] as const,
  timing: [-0.92, 0, 0] as const,
  pan: [0, -0.85, 0] as const,
  bearings: [0, -0.36, 0] as const,
  crank: [0, -0.12, 0] as const,
  piston: 0.38,
  rod: 0.36,
  ringExtra: 0.2,
  pinExtra: 0.1,
};

interface ExplodeItem {
  obj: THREE.Object3D;
  baseX: number;
  baseY: number;
  baseZ: number;
  vx: number;
  vy: number;
  vz: number;
}

interface PistonRig {
  group: THREE.Group;
  ringGroup: THREE.Group;
  pinMesh: THREE.Mesh;
  x: number;
  throwRad: number;
}

interface GasVolume {
  mesh: THREE.Mesh;
  x: number;
}

/** 分解ベクトル付きでグループを登録 */
function addExplode(
  items: ExplodeItem[],
  obj: THREE.Object3D,
  vec: readonly [number, number, number],
): void {
  items.push({
    obj,
    baseX: obj.position.x,
    baseY: obj.position.y,
    baseZ: obj.position.z,
    vx: vec[0],
    vy: vec[1],
    vz: vec[2],
  });
}

/** カム（鼻が +Y、揚程は 0..lift） */
function createCamLobeGeometry(baseR: number, lift: number, halfDeg: number, depth: number): THREE.ExtrudeGeometry {
  const pts: THREE.Vector2[] = [];
  const n = 56;
  const half = halfDeg * DEG;
  for (let i = 0; i < n; i++) {
    const phi = (i / n) * Math.PI * 2 - Math.PI;
    const a = Math.abs(phi);
    const bump = a < half ? Math.cos((a / half) * (Math.PI / 2)) : 0;
    const r = baseR + lift * bump;
    pts.push(new THREE.Vector2(r * Math.sin(phi), r * Math.cos(phi)));
  }
  if (THREE.ShapeUtils.isClockWise(pts)) pts.reverse();
  const shape = new THREE.Shape(pts);
  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 1, steps: 1 });
  geo.translate(0, 0, -depth / 2);
  geo.rotateY(Math.PI / 2); // 押し出し方向を X 軸（カムシャフト軸）に
  return geo;
}

/** クランクウェブ用：反対側の半円おもり */
function createWebGeometry(radius: number, thick: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, radius, 115 * DEG, 245 * DEG, false);
  shape.lineTo(0, 0);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false, curveSegments: 14, steps: 1 });
  geo.translate(0, 0, -thick / 2);
  geo.rotateY(Math.PI / 2);
  return geo;
}

/** クランクウェブ用：ピン側のアーム */
function createArmGeometry(radius: number, thick: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.08, 0);
  shape.lineTo(0.08, 0);
  shape.lineTo(0.06, radius + 0.04);
  shape.lineTo(-0.06, radius + 0.04);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false, steps: 1 });
  geo.translate(0, 0, -thick / 2);
  geo.rotateY(Math.PI / 2);
  return geo;
}

function drawRatioCard(
  card: ReturnType<typeof createLabelCard>,
  deadCenter: 'tdc' | 'bdc',
): void {
  const tdc = deadCenter === 'tdc';
  card.draw((ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    roundRectPath(ctx, 6, 6, w - 12, h - 12, 24);
    ctx.fillStyle = 'rgba(9, 14, 21, 0.9)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(245, 165, 36, 0.55)';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#f5a524';
    ctx.font = `600 23px ${CARD_FONT}`;
    ctx.fillText('圧縮比（压缩比）', 30, 44);

    ctx.fillStyle = tdc ? '#ff8a5c' : '#58c4dc';
    ctx.font = `700 48px ${CARD_FONT}`;
    ctx.fillText(tdc ? '上死点 TDC' : '下死点 BDC', 30, 102);

    ctx.fillStyle = '#dfe7f0';
    ctx.font = `500 21px ${CARD_FONT}`;
    ctx.fillText(
      tdc ? '1・4番：上死点 ／ 2・3番：下死点' : '1・4番：下死点 ／ 2・3番：上死点',
      30,
      140,
    );

    ctx.fillStyle = '#f2f6fa';
    ctx.font = `600 22px ${CARD_FONT}`;
    ctx.fillText('圧縮比 ＝ 下死点容積 ÷ 上死点容積（燃焼室容積）', 30, 186);

    ctx.fillStyle = '#9aa8b8';
    ctx.font = `500 18px ${CARD_FONT}`;
    ctx.fillText('ジーゼルはガソリンより高い ／ ガソリンは高すぎるとノッキング', 30, 218);

    // 容積バー（上死点＝小、下死点＝大）
    ctx.font = `600 17px ${CARD_FONT}`;
    ctx.fillStyle = '#ffb08a';
    ctx.fillText('上死点', 30, 268);
    roundRectPath(ctx, 98, 252, 96, 22, 6);
    ctx.fillStyle = '#ff8a5c';
    ctx.fill();
    ctx.fillStyle = '#7fd8f2';
    ctx.fillText('下死点', 250, 268);
    roundRectPath(ctx, 318, 252, 300, 22, 6);
    ctx.fillStyle = '#58c4dc';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1.5;
    roundRectPath(ctx, 318, 252, 300, 22, 6);
    ctx.stroke();
  });
}

export function buildStructure(ctx: SceneBuildContext): SceneInstance {
  const mats = createMaterials();
  const root = new THREE.Group();
  root.name = 'engine-02-root';
  const extraMaterials: THREE.Material[] = [];

  /* ------------------------- 标签投影锚点（避让用） ------------------------- */
  // 先于零件加入 root：引擎的 followPart 取第一个同 partId 对象，因此这些锚点优先于零件组；
  // 每帧由 layoutLabels() 在屏幕空间避让后回写位置。
  const LABEL_BASES: { id: string; label: string; base: [number, number, number] }[] = [
    { id: 'cylinder-head', label: 'シリンダ・ヘッド', base: [0, 2.56, 0] },
    { id: 'cylinder-block', label: 'シリンダ・ブロック', base: [0.02, 1.19, 0.02] },
    { id: 'cylinder', label: 'シリンダ', base: [-2.45, 2.25, 0.6] },
    { id: 'piston', label: 'ピストン', base: [-2.18, 0.59, 0.9] },
    { id: 'piston-ring', label: 'ピストン・リング', base: [-2.27, 1.16, 0.9] },
    { id: 'conrod', label: 'コンロッド', base: [-2.3, 0.0, 1.05] },
    { id: 'crankshaft', label: 'クランクシャフト', base: [0.02, 0.45, 0.03] },
    { id: 'flywheel', label: 'フライホイール', base: [2.18, 0.62, 0] },
    { id: 'camshaft', label: 'カムシャフト', base: [0, 3.01, 0] },
    { id: 'timing-chain', label: 'タイミングチェーン', base: [-2.8, 3.09, 0.07] },
    { id: 'oil-pan', label: 'オイル・パン', base: [0.06, -0.13, 0.06] },
    { id: 'combustion-chamber', label: '燃焼室', base: [-2.27, 1.72, 0.77] },
    { id: 'compression-ratio', label: '圧縮比', base: [3.0, 2.6, 0.5] },
  ];
  const labelAnchors: DeclutterLabel[] = LABEL_BASES.map((def) => {
    const anchor = new THREE.Object3D();
    anchor.name = `label-anchor:${def.id}`;
    anchor.userData.partId = def.id;
    anchor.position.set(def.base[0], def.base[1], def.base[2]);
    root.add(anchor);
    return { id: def.id, label: def.label, anchor, base: new THREE.Vector3(def.base[0], def.base[1], def.base[2]) };
  });
  const labelObstacles: ScreenRect[] = [];

  // オイルを半透明に（このシーン専用）
  mats.oil.transparent = true;
  mats.oil.opacity = 0.62;
  mats.oil.depthWrite = false;

  const explodeItems: ExplodeItem[] = [];

  /* ------------------------------ シリンダ・ブロック ------------------------------ */
  const blockMat = new THREE.MeshStandardMaterial({
    color: PALETTE.castIron,
    metalness: 0.5,
    roughness: 0.78,
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  extraMaterials.push(blockMat);

  const blockGroup = new THREE.Group();
  blockGroup.position.set(0, (BLOCK_BOTTOM + BLOCK_TOP) / 2, 0);
  const blockShell = createBoxMesh([4.16, BLOCK_TOP - BLOCK_BOTTOM, 1.84], blockMat);
  blockGroup.add(blockShell);
  // 補強リブ（背面と両端）
  for (const rx of [-1.0, 0, 1.0]) {
    blockGroup.add(
      createBoxMesh([0.09, 1.48, 0.07], mats.castIron, { position: [rx, 0, -0.95] }),
    );
  }
  for (const sideX of [-2.11, 2.11]) {
    for (const rz of [-0.55, 0.55]) {
      blockGroup.add(
        createBoxMesh([0.07, 1.25, 0.1], mats.castIron, { position: [sideX, 0, rz] }),
      );
    }
  }
  setPartId(blockGroup, 'cylinder-block');
  root.add(blockGroup);

  // シリンダ（ボア）：4 本の透明スリーブ
  const boreMat = new THREE.MeshStandardMaterial({
    color: PALETTE.glass,
    metalness: 0.1,
    roughness: 0.2,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  extraMaterials.push(boreMat);
  const bores: THREE.Mesh[] = [];
  for (const x of CYL_X) {
    const bore = createCylinderMesh(BORE_R, BORE_R, BLOCK_TOP - BORE_BOTTOM, boreMat, {
      position: [x, BORE_CENTER_Y, 0],
      radialSegments: 24,
      openEnded: true,
    });
    setPartId(bore, 'cylinder');
    root.add(bore);
    bores.push(bore);
  }

  /* ------------------------------ シリンダ・ヘッド + ガスケット ------------------------------ */
  const headMat = new THREE.MeshStandardMaterial({
    color: PALETTE.aluminum,
    metalness: 0.85,
    roughness: 0.3,
    transparent: true,
    opacity: 0.2,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  extraMaterials.push(headMat);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, HEAD_CENTER_Y, 0);
  headGroup.add(createBoxMesh([4.2, HEAD_TOP - HEAD_BOTTOM, 1.9], headMat));
  const headTopLocal = (HEAD_TOP - HEAD_BOTTOM) / 2;
  for (const bx of [-1.9, -0.95, 0, 0.95, 1.9]) {
    for (const bz of [-0.78, 0.78]) {
      headGroup.add(
        createCylinderMesh(0.05, 0.05, 0.09, mats.chrome, {
          position: [bx, headTopLocal + 0.045, bz],
          radialSegments: 10,
        }),
      );
    }
  }
  // スパーク・プラグ（見た目のみ）
  for (const x of CYL_X) {
    headGroup.add(
      createCylinderMesh(0.05, 0.05, 0.18, mats.aluminum, {
        position: [x, 0.12, 0],
        radialSegments: 12,
      }),
    );
    headGroup.add(
      createCylinderMesh(0.035, 0.035, 0.12, mats.chrome, {
        position: [x, headTopLocal - 0.3, 0],
        radialSegments: 10,
      }),
    );
  }
  setPartId(headGroup, 'cylinder-head');
  root.add(headGroup);
  addExplode(explodeItems, headGroup, EXPLODE_VEC.head);

  const gasket = createBoxMesh([4.18, 0.055, 1.88], mats.copper, { position: [0, GASKET_Y, 0] });
  root.add(gasket);
  addExplode(explodeItems, gasket, EXPLODE_VEC.gasket);

  /* ------------------------------ バルブ + スプリング（8 本） ------------------------------ */
  const valvetrainGroup = new THREE.Group();
  for (const x of CYL_X) {
    for (const isIntake of [true, false]) {
      const vx = x + (isIntake ? -0.12 : 0.12);
      const vz = isIntake ? -VALVE_Z : VALVE_Z;
      const valve = new THREE.Group();
      valve.position.set(vx, HEAD_BOTTOM, vz);
      valve.add(
        createCylinderMesh(0.1, 0.13, 0.07, mats.steelDark, {
          position: [0, -0.015, 0],
          radialSegments: 16,
        }),
      );
      valve.add(
        createCylinderMesh(0.032, 0.032, 0.6, mats.steel, {
          position: [0, 0.32, 0],
          radialSegments: 10,
        }),
      );
      valve.add(
        createCylinderMesh(0.075, 0.075, 0.035, mats.chrome, {
          position: [0, 0.56, 0],
          radialSegments: 12,
        }),
      );
      valve.add(
        createSpringMesh(0.07, 0.24, 5, 0.014, mats.steelDark, {
          position: [0, 0.42, 0],
          segmentsPerTurn: 10,
        }),
      );
      valvetrainGroup.add(valve);
    }
  }
  root.add(valvetrainGroup);
  addExplode(explodeItems, valvetrainGroup, EXPLODE_VEC.valvetrain);

  /* ------------------------------ カムシャフト（2 本） ------------------------------ */
  const lobeGeo = createCamLobeGeometry(0.09, 0.12, 50, 0.1);
  const camGroup = new THREE.Group();
  camGroup.position.set(0, CAM_Y, 0);

  const makeCamshaft = (z: number, isIntake: boolean) => {
    const shaftGroup = new THREE.Group();
    shaftGroup.position.set(0, 0, z);
    shaftGroup.add(
      createCylinderMesh(0.06, 0.06, 4.24, mats.steel, {
        position: [-0.06, 0, 0],
        rotation: [0, 0, Math.PI / 2],
        radialSegments: 14,
      }),
    );
    for (const x of CYL_X) {
      const lobe = new THREE.Mesh(lobeGeo, mats.steelDark);
      lobe.position.x = x + (isIntake ? -0.12 : 0.12);
      shaftGroup.add(lobe);
    }
    // 軸受ジャーナル
    for (const jx of [-1.93, 0, 1.93]) {
      shaftGroup.add(
        createCylinderMesh(0.095, 0.095, 0.12, mats.darkMetal, {
          position: [jx, 0, 0],
          rotation: [0, 0, Math.PI / 2],
          radialSegments: 14,
        }),
      );
    }
    return shaftGroup;
  };
  const intakeCam = makeCamshaft(-VALVE_Z, true);
  const exhaustCam = makeCamshaft(VALVE_Z, false);
  camGroup.add(intakeCam, exhaustCam);
  // タイミング側の連結シャフト
  camGroup.add(
    createCylinderMesh(0.05, 0.05, 0.66, mats.steelDark, {
      position: [SPROCKET_X, 0, 0],
      rotation: [Math.PI / 2, 0, 0],
      radialSegments: 12,
    }),
  );
  setPartId(camGroup, 'camshaft');
  root.add(camGroup);
  addExplode(explodeItems, camGroup, EXPLODE_VEC.cam);

  /* ------------------------------ クランクシャフト ------------------------------ */
  const crankGroup = new THREE.Group();
  crankGroup.position.set(0, CRANK_Y, 0);
  crankGroup.add(
    createCylinderMesh(0.1, 0.1, 4.0, mats.steel, {
      rotation: [0, 0, Math.PI / 2],
      radialSegments: 16,
    }),
  );
  for (const jx of MAIN_X) {
    crankGroup.add(
      createCylinderMesh(0.16, 0.16, 0.16, mats.darkMetal, {
        position: [jx, 0, 0],
        rotation: [0, 0, Math.PI / 2],
        radialSegments: 18,
      }),
    );
  }
  // タイミング側シャフト延長
  crankGroup.add(
    createCylinderMesh(0.07, 0.07, 0.3, mats.steel, {
      position: [-2.14, 0, 0],
      rotation: [0, 0, Math.PI / 2],
      radialSegments: 12,
    }),
  );
  crankGroup.add(
    createCylinderMesh(0.07, 0.07, 0.24, mats.steel, {
      position: [2.1, 0, 0],
      rotation: [0, 0, Math.PI / 2],
      radialSegments: 12,
    }),
  );
  const webGeo = createWebGeometry(0.42, 0.12);
  const armGeo = createArmGeometry(CRANK_R, 0.12);
  for (let i = 0; i < 4; i++) {
    const throwGroup = new THREE.Group();
    throwGroup.position.x = CYL_X[i];
    throwGroup.rotation.x = THROWS[i];
    throwGroup.add(
      createCylinderMesh(0.125, 0.125, 0.42, mats.chrome, {
        position: [0, CRANK_R, 0],
        rotation: [0, 0, Math.PI / 2],
        radialSegments: 16,
      }),
    );
    for (const wx of [-0.24, 0.24]) {
      const arm = new THREE.Mesh(armGeo, mats.steel);
      arm.position.x = wx;
      const web = new THREE.Mesh(webGeo, mats.steelDark);
      web.position.x = wx;
      throwGroup.add(arm, web);
    }
    crankGroup.add(throwGroup);
  }
  setPartId(crankGroup, 'crankshaft');
  root.add(crankGroup);
  addExplode(explodeItems, crankGroup, EXPLODE_VEC.crank);

  /* ------------------------------ メイン・ベアリング ------------------------------ */
  const bearingsGroup = new THREE.Group();
  const bearingHalfGeo = new THREE.TorusGeometry(0.18, 0.05, 8, 14, Math.PI);
  bearingHalfGeo.rotateZ(Math.PI);
  bearingHalfGeo.rotateY(Math.PI / 2);
  for (const jx of MAIN_X) {
    const cap = new THREE.Mesh(bearingHalfGeo, mats.steelDark);
    cap.position.set(jx, CRANK_Y, 0);
    bearingsGroup.add(cap);
    bearingsGroup.add(
      createBoxMesh([0.18, 0.2, 0.5], mats.darkMetal, {
        position: [jx, CRANK_Y - 0.35, 0],
      }),
    );
  }
  root.add(bearingsGroup);
  addExplode(explodeItems, bearingsGroup, EXPLODE_VEC.bearings);

  /* ------------------------------ ピストン + リング + ピン ------------------------------ */
  const pistonRigs: PistonRig[] = [];
  for (let i = 0; i < 4; i++) {
    const g = new THREE.Group();
    const body = createCylinderMesh(PISTON_R, PISTON_R, 0.44, mats.steel, {
      position: [0, PISTON_BODY_CENTER, 0],
      radialSegments: 22,
    });
    const crown = createCylinderMesh(PISTON_R - 0.012, PISTON_R - 0.012, 0.06, mats.aluminum, {
      position: [0, PISTON_BODY_CENTER + 0.195, 0],
      radialSegments: 22,
    });
    const pinMesh = createCylinderMesh(0.075, 0.075, 0.58, mats.chrome, {
      rotation: [0, 0, Math.PI / 2],
      radialSegments: 12,
    });
    g.add(body, crown, pinMesh);
    setPartId(g, 'piston');

    const ringGroup = new THREE.Group();
    ringGroup.position.y = 0.24;
    for (const ry of [-0.065, 0, 0.065]) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(PISTON_R + 0.004, 0.02, 6, 22),
        mats.steelDark,
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = ry;
      ringGroup.add(ring);
    }
    setPartId(ringGroup, 'piston-ring');
    g.add(ringGroup);

    root.add(g);
    pistonRigs.push({
      group: g,
      ringGroup,
      pinMesh,
      x: CYL_X[i],
      throwRad: THROWS[i],
    });
  }

  /* ------------------------------ コンロッド ------------------------------ */
  const rodGroups: THREE.Group[] = [];
  for (let i = 0; i < 4; i++) {
    const rod = new THREE.Group();
    const bigEndGeo = new THREE.TorusGeometry(0.135, 0.055, 8, 20);
    bigEndGeo.rotateY(Math.PI / 2);
    const bigEnd = new THREE.Mesh(bigEndGeo, mats.steelDark);
    bigEnd.position.y = -ROD_L / 2;
    const smallEndGeo = new THREE.TorusGeometry(0.095, 0.045, 8, 18);
    smallEndGeo.rotateY(Math.PI / 2);
    const smallEnd = new THREE.Mesh(smallEndGeo, mats.steelDark);
    smallEnd.position.y = ROD_L / 2;
    rod.add(bigEnd, smallEnd);
    rod.add(createBoxMesh([0.11, ROD_L - 0.38, 0.13], mats.steel));
    rod.add(createBoxMesh([0.055, ROD_L - 0.56, 0.16], mats.steelDark));
    for (const bx of [-0.1, 0.1]) {
      rod.add(
        createCylinderMesh(0.022, 0.022, 0.26, mats.chrome, {
          position: [bx, -ROD_L / 2, 0],
          radialSegments: 8,
        }),
      );
    }
    setPartId(rod, 'conrod');
    root.add(rod);
    rodGroups.push(rod);
  }

  /* ------------------------------ フライホイール ------------------------------ */
  const flywheelGroup = new THREE.Group();
  flywheelGroup.position.set(FLYWHEEL_X, CRANK_Y, 0);
  flywheelGroup.add(
    createCylinderMesh(0.6, 0.6, 0.13, mats.steelDark, {
      rotation: [0, 0, Math.PI / 2],
      radialSegments: 32,
    }),
  );
  flywheelGroup.add(
    createGearMesh(44, 0.67, 0.05, 0.12, mats.steel, {
      holeRadius: 0.16,
      rotation: [0, Math.PI / 2, 0],
    }),
  );
  flywheelGroup.add(
    createCylinderMesh(0.2, 0.2, 0.2, mats.steel, {
      rotation: [0, 0, Math.PI / 2],
      radialSegments: 18,
    }),
  );
  // ボルト（回転が見える）
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    flywheelGroup.add(
      createCylinderMesh(0.035, 0.035, 0.16, mats.chrome, {
        position: [0.05, Math.sin(a) * 0.36, Math.cos(a) * 0.36],
        rotation: [0, 0, Math.PI / 2],
        radialSegments: 8,
      }),
    );
  }
  setPartId(flywheelGroup, 'flywheel');
  root.add(flywheelGroup);
  addExplode(explodeItems, flywheelGroup, EXPLODE_VEC.flywheel);

  /* ------------------------------ タイミングチェーン ------------------------------ */
  const timingGroup = new THREE.Group();
  timingGroup.position.set(SPROCKET_X, 1.45, 0);
  // ローカル座標：クランクスプロケット中心 y = CRANK_Y - 1.45 = -0.83、
  // カムスプロケット中心 y = CAM_Y - 1.45 = 1.56
  const crankSprocketY = CRANK_Y - 1.45;
  const camSprocketY = CAM_Y - 1.45;
  const r1 = 0.2;
  const r2 = 0.35;
  const chainPts: [number, number, number][] = [];
  for (let a = -15; a <= 195; a += 15) {
    const rad = a * DEG;
    chainPts.push([0, camSprocketY + Math.sin(rad) * r2, Math.cos(rad) * r2]);
  }
  chainPts.push([0, 0.95, -0.332], [0, 0.15, -0.3], [0, -0.52, -0.25]);
  for (let a = 200; a <= 340; a += 20) {
    const rad = a * DEG;
    chainPts.push([0, crankSprocketY + Math.sin(rad) * r1, Math.cos(rad) * r1]);
  }
  chainPts.push([0, -0.52, 0.25], [0, 0.15, 0.3], [0, 0.95, 0.332]);
  const chainCurve = createCurve(chainPts, true, 0.32);
  const chainMesh = createTubeMesh(chainCurve, 0.032, mats.darkMetal, {
    closed: true,
    tubularSegments: 72,
    radialSegments: 6,
  });
  timingGroup.add(chainMesh);
  timingGroup.add(
    createGearMesh(14, 0.21, 0.035, 0.08, mats.steelDark, {
      holeRadius: 0.06,
      position: [0, crankSprocketY, 0],
      rotation: [0, Math.PI / 2, 0],
    }),
  );
  timingGroup.add(
    createGearMesh(24, 0.36, 0.04, 0.08, mats.steel, {
      holeRadius: 0.08,
      position: [0, camSprocketY, 0],
      rotation: [0, Math.PI / 2, 0],
    }),
  );
  setPartId(timingGroup, 'timing-chain');
  root.add(timingGroup);
  addExplode(explodeItems, timingGroup, EXPLODE_VEC.timing);

  /* ------------------------------ オイル・パン ------------------------------ */
  const panGroup = new THREE.Group();
  panGroup.position.set(0, 0.22, 0);
  panGroup.add(createBoxMesh([4.02, 0.08, 1.86], mats.steelDark, { position: [0, -0.14, 0] }));
  panGroup.add(createBoxMesh([4.02, 0.3, 0.07], mats.steelDark, { position: [0, 0.05, 0.915] }));
  panGroup.add(createBoxMesh([4.02, 0.3, 0.07], mats.steelDark, { position: [0, 0.05, -0.915] }));
  panGroup.add(createBoxMesh([0.07, 0.3, 1.83], mats.steelDark, { position: [-1.975, 0.05, 0] }));
  panGroup.add(createBoxMesh([0.07, 0.3, 1.83], mats.steelDark, { position: [1.975, 0.05, 0] }));
  panGroup.add(createBoxMesh([3.86, 0.045, 1.7], mats.oil, { position: [0, 0.04, 0] }));
  panGroup.add(
    createCylinderMesh(0.07, 0.07, 0.1, mats.steel, {
      position: [1.45, -0.2, 0],
      radialSegments: 10,
    }),
  );
  setPartId(panGroup, 'oil-pan');
  root.add(panGroup);
  addExplode(explodeItems, panGroup, EXPLODE_VEC.pan);

  /* ------------------------------ 燃焼室ガス（容積の可視化） ------------------------------ */
  const gases: GasVolume[] = [];
  for (const x of CYL_X) {
    const gasMat = new THREE.MeshStandardMaterial({
      color: 0x4fb3e8,
      metalness: 0,
      roughness: 0.5,
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    extraMaterials.push(gasMat);
    const mesh = createCylinderMesh(BORE_R - 0.02, BORE_R - 0.02, 1, gasMat, {
      position: [x, 2.0, 0],
      radialSegments: 20,
    });
    mesh.userData.noPick = true;
    setPartId(mesh, 'combustion-chamber');
    root.add(mesh);
    gases.push({ mesh, x });
  }

  /* ------------------------------ 状態牌（カメラ固定 HUD） ------------------------------ */
  const card = createLabelCard(680, 300, 1, 1);
  root.add(card.mesh);

  const coolColor = new THREE.Color(0x4fb3e8);
  const hotColor = new THREE.Color(0xff6b3d);
  const tmpColor = new THREE.Color();

  let lastCutaway: boolean | null = null;
  let lastDeadCenter = '';
  let shellCutaway: boolean | null = null;

  function applyCutaway(cutaway: boolean): void {
    if (shellCutaway === cutaway) return;
    shellCutaway = cutaway;
    const setShell = (shell: THREE.Mesh, alpha: number) => {
      forEachMaterial(shell, (mat) => {
        const std = mat as THREE.MeshStandardMaterial;
        std.transparent = cutaway;
        std.opacity = cutaway ? alpha : 1;
        std.depthWrite = !cutaway;
        std.side = cutaway ? THREE.DoubleSide : THREE.FrontSide;
        std.needsUpdate = true;
      });
    };
    setShell(blockShell, 0.16);
    setShell(headGroup.children[0] as THREE.Mesh, 0.2);
  }

  function update(_dt: number, _elapsed: number, params: SceneParams): void {
    const cutaway = params.cutaway !== false;
    const deadCenter: 'tdc' | 'bdc' = params.deadCenter === 'bdc' ? 'bdc' : 'tdc';
    const explodeRaw = clamp(Number(params.explode ?? 0) / 100, 0, 1);
    const et = smoothstep(0, 1, explodeRaw);

    if (cutaway !== lastCutaway) {
      lastCutaway = cutaway;
      applyCutaway(cutaway);
    }
    for (const b of bores) b.visible = cutaway;

    // 分解（基準位置 + 分解ベクトル）
    for (const item of explodeItems) {
      item.obj.position.set(
        item.baseX + item.vx * et,
        item.baseY + item.vy * et,
        item.baseZ + item.vz * et,
      );
    }

    // 上死点 / 下死点（kinematics）
    const rad = deadCenter === 'bdc' ? Math.PI : 0;
    crankGroup.rotation.x = rad;
    flywheelGroup.rotation.x = rad;
    intakeCam.rotation.x = rad / 2;
    exhaustCam.rotation.x = rad / 2;

    for (let i = 0; i < 4; i++) {
      const rig = pistonRigs[i];
      const theta = rad + rig.throwRad;
      const pinYc = CRANK_Y + CRANK_R * Math.cos(theta);
      const pinZc = CRANK_R * Math.sin(theta);
      const pinY = CRANK_Y + pistonOffset(theta, CRANK_R, ROD_L);

      // ピストン（+ 分解で上へ）
      rig.group.position.set(rig.x, pinY + EXPLODE_VEC.piston * et, 0);
      rig.ringGroup.position.y = 0.24 + EXPLODE_VEC.ringExtra * et;
      rig.pinMesh.position.y = EXPLODE_VEC.pinExtra * et;

      // コンロッド：クランクピンとピストンピンを結ぶ（+ 分解でピストンと一緒に上へ）
      const dy = pinY - pinYc;
      const dz = -pinZc;
      const rod = rodGroups[i];
      rod.position.set(rig.x, (pinYc + pinY) / 2 + EXPLODE_VEC.rod * et, pinZc / 2);
      rod.rotation.x = Math.atan2(dz, dy);

      // 燃焼室容積（ガス）: ピストン頂部からヘッド底面まで
      const gas = gases[i];
      const crownTop = pinY + CROWN_TOP_OFFSET;
      const headBottom = HEAD_BOTTOM + EXPLODE_VEC.head[1] * et;
      const pistonCrown = crownTop + EXPLODE_VEC.piston * et;
      const gap = Math.max(0.04, headBottom - pistonCrown);
      gas.mesh.scale.y = gap;
      gas.mesh.position.set(gas.x, (pistonCrown + headBottom) / 2, 0);
      const compact = clamp(1 - (gap - TDC_GAP) / Math.max(0.001, BDC_GAP - TDC_GAP), 0, 1);
      tmpColor.lerpColors(coolColor, hotColor, Math.pow(compact, 1.25));
      const gasOpacity = 0.2 + 0.34 * compact;
      forEachMaterial(gas.mesh, (mat) => {
        const std = mat as THREE.MeshStandardMaterial;
        std.color.copy(tmpColor);
        std.opacity = gasOpacity;
      });
      gas.mesh.visible = cutaway;
    }

    // 状態牌（deadCenter が変わった時だけ再描画）
    if (deadCenter !== lastDeadCenter) {
      lastDeadCenter = deadCenter;
      drawRatioCard(card, deadCenter);
    }
    // HUD 状态牌：画布左下角固定位置（模型下方，避开右上工具条与左上标题；随画布尺寸自适应）
    placeHudCard(card.mesh, ctx.camera, ctx.renderer, 680 / 300, {
      corner: 'bottom-left',
      bottomPx: 12,
      widthRatio: 0.34,
      minWidthPx: 140,
      maxWidthPx: 232,
    });

    // 标签屏幕空间避让：避开 HUD 状态牌、标题与右上工具条，并消除标签之间的重叠
    const el = ctx.renderer.domElement;
    const cssW = el.clientWidth > 1 ? el.clientWidth : 640;
    const cssH = el.clientHeight > 1 ? el.clientHeight : 400;
    const cardPxW = Math.min(232, Math.max(140, cssW * 0.34));
    const cardH = cardPxW * (300 / 680);
    labelObstacles.length = 0;
    labelObstacles.push(
      { x1: 0, y1: 0, x2: Math.min(cssW * 0.55, 280), y2: 58 }, // 左上：标题
      { x1: Math.max(0, cssW - 250), y1: 0, x2: cssW, y2: 56 }, // 右上：工具条
      { x1: 12, y1: cssH - 12 - cardH, x2: 12 + cardPxW, y2: cssH - 12 }, // 左下：HUD 状态牌
    );
    layoutLabels(labelAnchors, ctx.camera, ctx.renderer, labelObstacles);
  }

  return {
    root,
    update,
    dispose() {
      card.dispose();
      disposeObject(root);
      disposeMaterials(mats);
      disposeMaterials(extraMaterials);
    },
  };
}
