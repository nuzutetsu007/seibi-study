/**
 * garage シーン本体のビルド（低ポリゴンの整備工場ジオラマ）。
 *
 * 静的形状（建屋・整備台・エンジン剖面・作業台・工具壁・リフト + クルマ・章の地標）は
 * Sculta モデル（models/scenes/garage.sculta）から読み込む。three.js 側はターンテーブル回転・
 * 分解・クランク/ピストン・作業灯の発光切替・章工位のハイライト（CanvasTexture の数字プレート）を担当する。
 *
 * すべて手続き生成（外部モデル / 画像なし）。動きは update() の引数だけで決まる。
 */
import * as THREE from 'three';
import {
  createGlowMaterial,
  createMaterials,
  disposeMaterials,
  forEachMaterial,
} from '../../core/materials';
import { disposeObject } from '../../core/parts';
import { clamp, pistonOffset } from '../../core/kinematics';
import { loadScultaModel } from '../../kit';
import type { SceneInstance, SceneParams } from '../../core/types';
import { createNumberPlateTexture } from './plates';

/* ------------------------------------------------------------------ */
/* 寸法定数                                                            */
/* ------------------------------------------------------------------ */

const STATION_COUNT = 8;
const STATION_Z = 3.0;
const STATION_SPACING = 1.4;
const STATION_X0 = -4.2;

const PEDESTAL = { x: 0, z: 0.2, radius: 1.36, top: 0.64 };
const ENGINE_BASE_Y = 0.9;

const CYL_X4 = [-0.6, -0.2, 0.2, 0.6];
const CYL_PHASE_DEG = [0, 540, 180, 360];
const CRANK_Y4 = 0.28;
const CRANK_R4 = 0.11;
const ROD_L4 = 0.4;

const AMBER = 0xf5a524;
const CYAN = 0x58c4dc;

/* ------------------------------------------------------------------ */
/* helper                                                              */
/* ------------------------------------------------------------------ */

function stdMat(
  color: number,
  opts: THREE.MeshStandardMaterialParameters = {},
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, metalness: 0.6, roughness: 0.5, ...opts });
}

interface ExplodePart {
  object: THREE.Object3D;
  origin: THREE.Vector3;
  dir: THREE.Vector3;
  distance: number;
}

interface StationSlot {
  cap: THREE.Object3D;
  plate: THREE.Mesh;
  beam: THREE.Object3D;
  index: number;
}

/* ------------------------------------------------------------------ */
/* ビルド                                                              */
/* ------------------------------------------------------------------ */

export async function buildGarageScene(): Promise<SceneInstance> {
  const mats = createMaterials();
  const root = new THREE.Group();
  root.name = 'garage-root';

  const textures: THREE.Texture[] = [];
  const extraMaterials: THREE.Material[] = [];

  /* ---------------------- シーン専用マテリアル（材質名で割り当て） ---------------------- */
  const wallMat = stdMat(0x161d27, { metalness: 0.12, roughness: 0.92 });
  const darkSteel = stdMat(0x242d39, { metalness: 0.55, roughness: 0.55 });
  const midSteel = stdMat(0x37424f, { metalness: 0.7, roughness: 0.42 });
  const cyanGlow = createGlowMaterial(CYAN, 0.8);
  const lampMat = createGlowMaterial(0xfff2d8, 1.5);
  const amberGlow = createGlowMaterial(AMBER, 1.3);
  const beamMat = createGlowMaterial(AMBER, 1.6);
  const toolboxMat = stdMat(0xb0472a, { metalness: 0.5, roughness: 0.5 });
  const pegboardMat = stdMat(0x1c2632, { metalness: 0.3, roughness: 0.8 });
  const toolSteel = stdMat(0xc2cad3, { metalness: 0.9, roughness: 0.25 });
  const hammerMat = stdMat(0x6d4a2a, { metalness: 0.2, roughness: 0.8 });
  const carBodyMat = stdMat(0x3d5064, { metalness: 0.7, roughness: 0.35 });
  const headlightMat = createGlowMaterial(0xffe9b0, 1.2);
  const tailMat = createGlowMaterial(0xff4d4d, 1.0);
  const valveCoverMat = stdMat(0x2a3340, { metalness: 0.6, roughness: 0.5 });
  // 工位キャップの初期材質（読み込み後に工位ごとの専用マテリアルへ差し替える）
  const capPlaceholder = new THREE.MeshStandardMaterial({ color: 0x2f5f74, metalness: 0.2, roughness: 0.35 });
  extraMaterials.push(
    wallMat, darkSteel, midSteel, cyanGlow, lampMat, amberGlow, beamMat, toolboxMat,
    pegboardMat, toolSteel, hammerMat, carBodyMat, headlightMat, tailMat, valveCoverMat,
  );
  extraMaterials.push(capPlaceholder);

  /* ------------------------------ Sculta モデル ------------------------------ */
  const model = await loadScultaModel('garage', {
    mats,
    rootName: 'garage-model',
    materials: {
      wall: wallMat,
      dark_steel: darkSteel,
      mid_steel: midSteel,
      cyan_glow: cyanGlow,
      lamp_glow: lampMat,
      amber_glow: amberGlow,
      beam_glow: beamMat,
      toolbox: toolboxMat,
      pegboard: pegboardMat,
      tool_steel: toolSteel,
      hammer_wood: hammerMat,
      car_body: carBodyMat,
      headlight: headlightMat,
      taillight: tailMat,
      valve_cover: valveCoverMat,
      station_cap_0: capPlaceholder,
      station_cap_rest: capPlaceholder,
    },
    bindings: {
      // 建屋（partId なし）— 作業灯バーだけ個別にバインド
      bld_light_bar_0: { noPartId: true },
      bld_light_bar_1: { noPartId: true },
      // 整備台
      ped_top: { partId: 'workbench', pivot: [PEDESTAL.x, 0.6, PEDESTAL.z] },
      // エンジン（engineRoot: 位置 (0, 0.9, 0.2)・1.15 倍で焼き込み済み）
      engine: { pivot: [PEDESTAL.x, ENGINE_BASE_Y, PEDESTAL.z], noPartId: true },
      eng_gasket: { partId: 'engine', pivot: [0, 2.0615, PEDESTAL.z] },
      eng_valve_cover: 'engine',
      eng_cover_stripe: 'engine',
      eng_head_group: { pivot: [PEDESTAL.x, ENGINE_BASE_Y, PEDESTAL.z], noPartId: true },
      eng_piston_0: { partId: 'engine', pivot: [1.15 * CYL_X4[0], 1.682, PEDESTAL.z] },
      eng_piston_1: { partId: 'engine', pivot: [1.15 * CYL_X4[1], 1.682, PEDESTAL.z] },
      eng_piston_2: { partId: 'engine', pivot: [1.15 * CYL_X4[2], 1.682, PEDESTAL.z] },
      eng_piston_3: { partId: 'engine', pivot: [1.15 * CYL_X4[3], 1.682, PEDESTAL.z] },
      eng_rod_0: { partId: 'engine', pivot: [1.15 * CYL_X4[0], 1.245, PEDESTAL.z] },
      eng_rod_1: { partId: 'engine', pivot: [1.15 * CYL_X4[1], 1.245, PEDESTAL.z] },
      eng_rod_2: { partId: 'engine', pivot: [1.15 * CYL_X4[2], 1.245, PEDESTAL.z] },
      eng_rod_3: { partId: 'engine', pivot: [1.15 * CYL_X4[3], 1.245, PEDESTAL.z] },
      eng_crank: { partId: 'engine', pivot: [0, 1.222, PEDESTAL.z] },
      eng_manifold_in: { partId: 'engine', pivot: [PEDESTAL.x, ENGINE_BASE_Y, PEDESTAL.z] },
      eng_manifold_ex: { partId: 'engine', pivot: [PEDESTAL.x, ENGINE_BASE_Y, PEDESTAL.z] },
      // 工具壁（ペグボード以外）・リフト・章の地標
      tool_wall: { partId: 'tool-wall', pivot: [-3.0, 2.35, -3.84] },
      lift: { partId: 'lift', pivot: [3.9, 1.5, 0] },
      stations: { partId: 'stations', pivot: [0.7, 0.03, STATION_Z] },
    },
  });
  root.add(model.root);

  /* ---------------------- アニメーション対象ノード ---------------------- */
  const engineRoot = model.find('engine');
  const crankGroup = model.find('eng_crank');
  const headGroup = model.find('eng_head_group');
  const manifoldIn = model.find('eng_manifold_in');
  const manifoldEx = model.find('eng_manifold_ex');
  const lightBars = [model.find('bld_light_bar_0'), model.find('bld_light_bar_1')];
  const pistons = [0, 1, 2, 3].map((i) => model.find(`eng_piston_${i}`));
  const rods = [0, 1, 2, 3].map((i) => model.find(`eng_rod_${i}`));

  // 常設の作業灯（workLight で強さを変える）
  const workLightObj = new THREE.PointLight(0xfff1d6, 1.7, 18, 1.2);
  workLightObj.position.set(0, 3.1, 1.2);
  root.add(workLightObj);

  /* ================================================================ */
  /* 章の地標：数字プレート（CanvasTexture）と工位ごとの発光キャップ    */
  /* ================================================================ */
  const stations: StationSlot[] = [];
  for (let i = 0; i < STATION_COUNT; i++) {
    const x = STATION_X0 + i * STATION_SPACING;
    const index = i + 1;
    const ready = index === 1;

    // 発光キャップ（章ごとに独立したマテリアル）
    const capMat = new THREE.MeshStandardMaterial({
      color: ready ? AMBER : 0x2f5f74,
      metalness: 0.2,
      roughness: 0.35,
      emissive: new THREE.Color(ready ? AMBER : CYAN),
      emissiveIntensity: ready ? 0.6 : 0.1,
    });
    extraMaterials.push(capMat);
    const cap = model.find(`st_cap_${i}`);
    cap.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh) mesh.material = capMat;
    });

    // 数字プレート
    const plateTexture = createNumberPlateTexture(String(index), ready ? '#f5a524' : '#58c4dc');
    if (plateTexture) textures.push(plateTexture);
    const plateMat = new THREE.MeshBasicMaterial({
      map: plateTexture,
      transparent: true,
      color: 0xffffff,
      toneMapped: false,
    });
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.34), plateMat);
    plate.position.set(x, 0.28, STATION_Z + 0.13);
    plate.userData.partId = 'stations';
    root.add(plate);

    // 選択中の工位に立つ光のビーム（初期は非表示）
    const beam = model.find(`st_beam_${i}`);
    beam.visible = false;

    stations.push({ cap, plate, beam, index });
  }

  /* ================================================================ */
  /* アニメーション状態                                              */
  /* ================================================================ */

  const ENG_SCALE = 1.15;
  let crankAngle = 0;
  /** 分解時にピストン + コンロッドを上へ持ち上げる量（update で毎フレーム更新・エンジン局所単位） */
  let pistonLift = 0;
  const rodUp = new THREE.Vector3(0, 1, 0);
  const rodDir = new THREE.Vector3();

  const explodeParts: ExplodePart[] = [
    {
      object: crankGroup,
      origin: new THREE.Vector3(0, 1.222, PEDESTAL.z),
      dir: new THREE.Vector3(0, 0, 1),
      distance: 0.55 * ENG_SCALE,
    },
    {
      object: manifoldIn,
      origin: new THREE.Vector3(0, ENGINE_BASE_Y, PEDESTAL.z),
      dir: new THREE.Vector3(0, 0, -1),
      distance: 0.42 * ENG_SCALE,
    },
    {
      object: manifoldEx,
      origin: new THREE.Vector3(0, ENGINE_BASE_Y, PEDESTAL.z),
      dir: new THREE.Vector3(0, 0, 1),
      distance: 0.42 * ENG_SCALE,
    },
    {
      object: headGroup,
      origin: new THREE.Vector3(0, ENGINE_BASE_Y, PEDESTAL.z),
      dir: new THREE.Vector3(0, 1, 0),
      distance: 0.5 * ENG_SCALE,
    },
  ];

  const updateRunning = (angleRad: number): void => {
    for (let i = 0; i < CYL_X4.length; i++) {
      const theta = angleRad + (CYL_PHASE_DEG[i] * Math.PI) / 180;
      const pinY = CRANK_Y4 + pistonOffset(theta, CRANK_R4, ROD_L4) + pistonLift;
      // ピストン（エンジン局所 → ワールドへ：engineRoot のスケール / 位置を焼き込み済み）
      pistons[i].position.y = ENGINE_BASE_Y + ENG_SCALE * pinY;

      const crankPinY = CRANK_Y4 + CRANK_R4 * Math.cos(theta);
      const crankPinZ = CRANK_R4 * Math.sin(theta);
      rodDir.set(0, crankPinY - pinY, crankPinZ);
      const length = rodDir.length() || 0.001;
      const rod = rods[i];
      rod.position.set(
        ENG_SCALE * CYL_X4[i],
        ENGINE_BASE_Y + ENG_SCALE * ((pinY + crankPinY) / 2),
        PEDESTAL.z + ENG_SCALE * (crankPinZ / 2),
      );
      rod.quaternion.setFromUnitVectors(rodUp, rodDir.divideScalar(length));
      rod.scale.set(1, length * ENG_SCALE, 1);
    }
  };
  updateRunning(0);

  return {
    root,

    update(dt: number, elapsed: number, params: SceneParams) {
      const speed = clamp(Number(params.engineSpeed ?? 600) || 0, 0, 3000);
      const lightOn = params.workLight !== false;
      const explode = clamp(Number(params.explode ?? 0) || 0, 0, 100) / 100;
      const stationIndex = clamp(Math.round(Number(params.station ?? 1) || 1), 1, STATION_COUNT);

      /* ---------------- ターンテーブル（ゆっくり回す） ---------------- */
      engineRoot.rotation.y = elapsed * 0.12;

      /* ---------------- 分解 ---------------- */
      const eased = explode * explode * (3 - 2 * explode);
      pistonLift = 0.18 * eased;
      for (const part of explodeParts) {
        part.object.position.copy(part.origin).addScaledVector(part.dir, part.distance * eased);
      }

      /* ---------------- クランク / ピストン ---------------- */
      // 実回転数は速すぎるので、見た目は 1/50 に落とす（0 rpm なら停止）
      crankAngle += dt * (speed / 60) * Math.PI * 2 * 0.02;
      const wrap = Math.PI * 200;
      if (crankAngle > wrap) crankAngle -= wrap;
      crankGroup.rotation.x = crankAngle;
      updateRunning(crankAngle);

      /* ---------------- 作業灯 ---------------- */
      workLightObj.intensity = lightOn ? 1.7 : 0.12;
      for (const bar of lightBars) {
        bar.traverse((obj) => {
          const mesh = obj as THREE.Mesh;
          if (!mesh.isMesh) return;
          forEachMaterial(mesh, (material) => {
            const std = material as THREE.MeshStandardMaterial;
            if (std.emissive) std.emissiveIntensity = lightOn ? 1.5 : 0.04;
            std.color.setHex(lightOn ? 0xfff2d8 : 0x3c434d);
          });
        });
      }

      /* ---------------- 章の工位（選択で発光 / ビーム） ---------------- */
      const pulse = 0.5 + 0.5 * Math.sin(elapsed * 3.2);
      for (const slot of stations) {
        const selected = slot.index === stationIndex;
        const ready = slot.index === 1;
        const accent = ready ? AMBER : CYAN;
        slot.cap.traverse((obj) => {
          const mesh = obj as THREE.Mesh;
          if (!mesh.isMesh) return;
          forEachMaterial(mesh, (material) => {
            const std = material as THREE.MeshStandardMaterial;
            std.color.setHex(selected ? accent : ready ? 0x8a6414 : 0x2f5f74);
            if (std.emissive) {
              std.emissive.setHex(accent);
              std.emissiveIntensity = selected ? 1.1 + 0.6 * pulse : ready ? 0.5 : 0.1;
            }
          });
        });
        forEachMaterial(slot.plate, (material) => {
          const basic = material as THREE.MeshBasicMaterial;
          basic.color.setHex(selected ? 0xffffff : 0x93a1b1);
        });
        slot.beam.visible = selected;
      }
    },

    dispose() {
      for (const texture of textures) texture.dispose();
      disposeObject(root);
      disposeMaterials(mats);
      disposeMaterials(extraMaterials);
    },
  };
}
