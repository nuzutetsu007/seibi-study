/**
 * chassis-b 共享 helper 入口（chassis-03 / chassis-04 / chassis-05 专用）。
 * 本目录不参与 scenes/registry.ts 的自动注册（glob 只扫 ./units/*.ts）。
 *
 * 静的な形状（車輪 / 車架 / ガイド線 / 床グリッド / ボルト類）はすべて
 * Sculta モデル（models/scenes/chassis-0x.sculta）へ移した。
 * ここに残しているのは three.js 側で毎フレーム動かす必要がある補助だけ：
 *  - setRod … タイロッド（両端が毎フレーム動くリンク）の伸縮
 */
export { setRod } from './rods';
