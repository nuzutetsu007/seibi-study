/**
 * mat-04 / mat-05 共享的「元数据」（材料样品架的层架高度、样品 / 涂装层类型）。
 *
 * 道具的静态几何体已迁到 Sculta 模型（models/scenes/mat-04.sculta / mat-05.sculta）；
 * 这里只保留场景定义（hotspot 位置、参数选项）还需要引用的数值与类型。
 */

/** mat-04：材料样品 */
export type SpecimenKind =
  | 'steel'
  | 'castIron'
  | 'aluminum'
  | 'copper'
  | 'rubber'
  | 'plastic'
  | 'glass';

/** mat-04：涂装三层 */
export type PaintLayerKey = 'primer' | 'mid' | 'top';

/** 材料样品架的几何参数（层架面 = shelfYs 对应的高度） */
export const SAMPLE_RACK = {
  width: 2.7,
  depth: 0.5,
  shelfYs: [0.62, 1.16],
} as const;
