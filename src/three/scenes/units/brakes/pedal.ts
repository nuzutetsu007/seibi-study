/**
 * 制动踏板总成（踏板臂 + 踏板面 + 推杆）。
 * 局部坐标：原点 = 踏板支点（枢轴），踏板臂向 -Y 垂下，推杆沿 +X 指向助力器 / 主缸。
 */
import * as THREE from 'three';
import { createBoxMesh, createCylinderMesh, type MaterialSet } from '../../../kit';

export interface PedalOptions {
  /** 踏板臂长度（支点 → 踏板面） */
  armLength?: number;
  /** 推杆长度（沿 +X） */
  rodLength?: number;
  /** 推杆半径 */
  rodRadius?: number;
  /** 踏板摆角（rad，最大） */
  swing?: number;
}

export interface PedalHandle {
  group: THREE.Group;
  /** 绕 Z 旋转的踏板臂（含踏板面） */
  arm: THREE.Group;
  /** 沿 +X 移动的推杆 */
  pushrod: THREE.Mesh;
  /** 踏板面 */
  pad: THREE.Mesh;
  /** t = 0..1（踩下量） */
  setPedal(t: number): void;
}

export function createBrakePedalAssembly(mats: MaterialSet, opts: PedalOptions = {}): PedalHandle {
  const armLength = opts.armLength ?? 0.5;
  const rodLength = opts.rodLength ?? 0.34;
  const rodRadius = opts.rodRadius ?? 0.028;
  const swing = opts.swing ?? 0.34;

  const group = new THREE.Group();
  group.name = 'brake-pedal-assembly';

  // 支架与枢轴
  group.add(
    createBoxMesh([0.16, 0.1, 0.2], mats.darkMetal, {
      position: [0, 0.06, 0],
      name: 'pedal-bracket',
    }),
  );
  group.add(
    createCylinderMesh(0.045, 0.045, 0.26, mats.steelDark, {
      position: [0, 0, 0],
      rotation: [Math.PI / 2, 0, 0],
      radialSegments: 12,
      name: 'pedal-pivot',
    }),
  );

  // 踏板臂（绕 Z 摆动）
  const arm = new THREE.Group();
  arm.name = 'pedal-arm';
  arm.add(
    createBoxMesh([0.05, armLength, 0.032], mats.steelDark, {
      position: [0, -armLength / 2, 0],
      name: 'pedal-lever',
    }),
  );
  const pad = createBoxMesh([0.08, 0.2, 0.18], mats.rubber, {
    position: [0.02, -armLength - 0.07, 0],
    name: 'pedal-pad',
  });
  arm.add(pad);
  group.add(arm);

  // 推杆（水平，指向 +X）
  const rodStart = 0.09;
  const pushrod = createCylinderMesh(rodRadius, rodRadius, rodLength, mats.chrome, {
    position: [rodStart + rodLength / 2, 0, 0],
    rotation: [0, 0, Math.PI / 2],
    radialSegments: 10,
    name: 'pushrod',
  });
  group.add(pushrod);
  const rodBaseX = rodStart + rodLength / 2;

  const setPedal = (t: number): void => {
    const v = Math.min(1, Math.max(0, Number.isFinite(t) ? t : 0));
    arm.rotation.z = v * swing; // +Z 旋转 → 踏板面朝 +X（前）推进
    pushrod.position.x = rodBaseX + v * 0.05;
  };
  setPedal(0);

  return { group, arm, pushrod, pad, setPedal };
}
