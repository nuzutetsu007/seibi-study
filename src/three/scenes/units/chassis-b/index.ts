/**
 * chassis-b 共享 helper 入口（chassis-03 / chassis-04 / chassis-05 专用）。
 * 本目录不参与 scenes/registry.ts 的自动注册（glob 只扫 ./units/*.ts）。
 */
export {
  createDetailedWheel,
  type DetailedWheelHandle,
  type DetailedWheelOptions,
  type DetailedWheelPartIds,
} from './wheel';
export {
  createChassisFrame,
  createGuideLine,
  createRod,
  setRod,
  type ChassisFrameOptions,
} from './rods';
