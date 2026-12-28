/**
 * chassis-b 共享 helper：低多边形车轮（轮胎 / 胎面花纹 / 胎侧 / 轮辋 / 螺母 / 平衡块，
 * 可选剖面结构：空气、カーカス、ビード）。
 *
 * 结构：group（摆位 / 缩放）→ spin（自转 rotation.z）→ 各零件。
 * 零件 partId 默认：tire / tread / sidewall / wheel / wheel-nut / balance-weight / carcass / bead，
 * 可以用 partIds 覆盖（例如 chassis-05 把车轮统一映射到 road-wheel）。
 */
import * as THREE from 'three';
import {
  createBoxMesh,
  createCylinderMesh,
  createSphereMesh,
  createTorusMesh,
  setPartId,
  type MaterialSet,
  type Vec3Tuple,
} from '../../../kit';

export interface DetailedWheelPartIds {
  tire?: string;
  tread?: string;
  sidewall?: string;
  wheel?: string;
  nut?: string;
  balance?: string;
  carcass?: string;
  bead?: string;
}

export interface DetailedWheelOptions {
  radius?: number;
  width?: number;
  mats: MaterialSet;
  /** 胎面花纹块数量（0 = 不画） */
  treadBlocks?: number;
  /** 轮辋辐条数量（0 = 不画） */
  rimSpokes?: number;
  /** 是否生成剖面内部结构（默认 true） */
  section?: boolean;
  /** 是否生成偏摩耗标记（默认 true） */
  wear?: boolean;
  /** 是否生成平衡块（默认 true） */
  balanceWeight?: boolean;
  partIds?: DetailedWheelPartIds;
  name?: string;
}

export interface DetailedWheelHandle {
  /** 外层组（摆位用） */
  group: THREE.Group;
  /** 自转组（rotation.z） */
  spin: THREE.Group;
  radius: number;
  width: number;
  /** 剖面显示（隐藏胎面 / 胎侧，显示空气 / カーカス / ビード） */
  setCutaway(on: boolean): void;
  /** 偏摩耗标记显示（剖面模式下自动隐藏） */
  setWear(on: boolean): void;
}

const DEFAULT_IDS: Required<DetailedWheelPartIds> = {
  tire: 'tire',
  tread: 'tread',
  sidewall: 'sidewall',
  wheel: 'wheel',
  nut: 'wheel-nut',
  balance: 'balance-weight',
  carcass: 'carcass',
  bead: 'bead',
};

export function createDetailedWheel(opts: DetailedWheelOptions): DetailedWheelHandle {
  const R = opts.radius ?? 0.42;
  const W = opts.width ?? 0.26;
  const mats = opts.mats;
  const pid: Required<DetailedWheelPartIds> = { ...DEFAULT_IDS, ...(opts.partIds ?? {}) };
  const spinAxis: Vec3Tuple = [Math.PI / 2, 0, 0]; // 圆柱 Y 轴 → Z（轮轴）

  const group = new THREE.Group();
  group.name = opts.name ?? 'wheel';
  const spin = new THREE.Group();
  spin.name = 'wheel-spin';
  group.add(spin);

  /* ---------------- 轮胎本体 ---------------- */
  const tire = createCylinderMesh(R, R, W, mats.rubber, {
    rotation: spinAxis,
    radialSegments: 24,
    name: 'tire',
  });
  setPartId(tire, pid.tire);
  spin.add(tire);

  /* ---------------- 胎面花纹块（块间留沟槽） ---------------- */
  const blockCount = Math.max(0, Math.round(opts.treadBlocks ?? 14));
  const tread = new THREE.Group();
  tread.name = 'tread';
  setPartId(tread, pid.tread);
  for (let i = 0; i < blockCount; i++) {
    const a = (i / blockCount) * Math.PI * 2;
    const r = R + 0.008;
    tread.add(
      createBoxMesh([R * 0.32, 0.05, W * 0.86], mats.rubber, {
        position: [Math.cos(a) * r, Math.sin(a) * r, 0],
        rotation: [0, 0, a - Math.PI / 2],
        name: 'tread-block',
      }),
    );
  }
  spin.add(tread);

  /* ---------------- サイドウォール（胎侧环） ---------------- */
  const sidewall = new THREE.Group();
  sidewall.name = 'sidewall';
  setPartId(sidewall, pid.sidewall);
  for (const s of [-1, 1]) {
    sidewall.add(
      createTorusMesh(R * 0.8, 0.04, mats.rubber, {
        position: [0, 0, s * (W / 2 - 0.02)],
        radialSegments: 8,
        tubularSegments: 24,
        name: 'sidewall-ring',
      }),
    );
  }
  spin.add(sidewall);

  /* ---------------- ホイール（轮辋 / 辐条 / 轮毂 / 螺母 / 平衡块） ---------------- */
  const rimR = R * 0.62;
  const rim = new THREE.Group();
  rim.name = 'rim';
  setPartId(rim, pid.wheel);
  rim.add(
    createCylinderMesh(rimR, rimR, W * 0.8, mats.aluminum, {
      rotation: spinAxis,
      radialSegments: 20,
      name: 'rim-barrel',
    }),
  );
  rim.add(
    createCylinderMesh(rimR * 1.04, rimR * 1.04, W * 0.86, mats.chrome, {
      rotation: spinAxis,
      radialSegments: 20,
      openEnded: true,
      name: 'rim-lip',
    }),
  );
  const spokeCount = Math.max(0, Math.round(opts.rimSpokes ?? 5));
  for (let i = 0; i < spokeCount; i++) {
    const a = (i / spokeCount) * Math.PI * 2 + Math.PI / 6;
    const rMid = rimR * 0.5;
    rim.add(
      createBoxMesh([rimR * 0.3, rimR * 0.95, W * 0.42], mats.aluminum, {
        position: [Math.cos(a) * rMid, Math.sin(a) * rMid, 0],
        rotation: [0, 0, a - Math.PI / 2],
        name: 'rim-spoke',
      }),
    );
  }
  rim.add(
    createCylinderMesh(R * 0.2, R * 0.2, W * 1.04, mats.steelDark, {
      rotation: spinAxis,
      radialSegments: 14,
      name: 'hub',
    }),
  );
  const nuts = new THREE.Group();
  nuts.name = 'wheel-nuts';
  setPartId(nuts, pid.nut);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + Math.PI / 10;
    const lx = Math.cos(a) * rimR * 0.44;
    const ly = Math.sin(a) * rimR * 0.44;
    for (const s of [-1, 1]) {
      nuts.add(
        createSphereMesh(R * 0.045, mats.steelDark, {
          position: [lx, ly, s * W * 0.44],
          segments: 6,
          name: 'lug-nut',
        }),
      );
    }
  }
  rim.add(nuts);
  if (opts.balanceWeight !== false) {
    const a = -Math.PI * 0.72;
    const bw = createBoxMesh([R * 0.12, R * 0.07, W * 0.22], mats.steelDark, {
      position: [Math.cos(a) * rimR * 1.1, Math.sin(a) * rimR * 1.1, W * 0.28],
      rotation: [0, 0, a - Math.PI / 2],
      name: 'balance-weight',
    });
    setPartId(bw, pid.balance);
    rim.add(bw);
  }
  spin.add(rim);

  /* ---------------- 偏摩耗标记（片肩部，警示色） ---------------- */
  const hasWear = opts.wear !== false;
  const wearMesh = createTorusMesh(R * 1.0, 0.032, mats.warning, {
    position: [0, 0, W * 0.3],
    arc: Math.PI * 0.62,
    rotation: [0, 0, Math.PI * 0.1],
    radialSegments: 6,
    tubularSegments: 16,
    name: 'wear-patch',
  });
  wearMesh.visible = false;
  setPartId(wearMesh, pid.tread);
  if (hasWear) spin.add(wearMesh);

  /* ---------------- 剖面内部（空气 / カーカス / ビード） ---------------- */
  const hasSection = opts.section !== false;
  const cutaway = new THREE.Group();
  cutaway.name = 'cutaway';
  cutaway.visible = false;
  if (hasSection) {
    const cutShell = createCylinderMesh(R, R, W, mats.cutaway, {
      rotation: spinAxis,
      radialSegments: 24,
      openEnded: true,
      name: 'cut-tire-shell',
    });
    setPartId(cutShell, pid.tire);
    cutaway.add(cutShell);
    cutaway.add(
      createCylinderMesh(R * 0.7, R * 0.7, W * 0.56, mats.glass, {
        rotation: spinAxis,
        radialSegments: 20,
        name: 'cut-air',
      }),
    );
    const carcass = new THREE.Group();
    carcass.name = 'carcass';
    setPartId(carcass, pid.carcass);
    for (const s of [-1, 1]) {
      carcass.add(
        createTorusMesh(R * 0.84, 0.014, mats.chrome, {
          position: [0, 0, s * W * 0.26],
          radialSegments: 6,
          tubularSegments: 24,
          name: 'carcass-ply',
        }),
      );
    }
    cutaway.add(carcass);
    const bead = new THREE.Group();
    bead.name = 'bead';
    setPartId(bead, pid.bead);
    for (const s of [-1, 1]) {
      bead.add(
        createTorusMesh(rimR * 1.02, 0.028, mats.steelDark, {
          position: [0, 0, s * W * 0.44],
          radialSegments: 6,
          tubularSegments: 20,
          name: 'bead-ring',
        }),
      );
    }
    cutaway.add(bead);
    spin.add(cutaway);
  }

  let cutawayOn = false;
  let wearOn = false;
  const apply = (): void => {
    if (hasSection) cutaway.visible = cutawayOn;
    tire.visible = !cutawayOn;
    tread.visible = !cutawayOn;
    sidewall.visible = !cutawayOn;
    wearMesh.visible = hasWear && wearOn && !cutawayOn;
  };

  return {
    group,
    spin,
    radius: R,
    width: W,
    setCutaway(on: boolean): void {
      cutawayOn = on;
      apply();
    },
    setWear(on: boolean): void {
      wearOn = on;
      apply();
    },
  };
}
