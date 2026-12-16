import type { ComponentType } from 'react';
import {
  CoolingDiagram,
  EngineStructureDiagram,
  FourStrokeDiagram,
  IntakeExhaustDiagram,
  LubricationDiagram,
} from './engine';

/**
 * 图示注册表：key = ReadingUnit.diagram，value = 手写 SVG React 组件。
 */
export const DIAGRAMS: Record<string, ComponentType> = {
  'engine-four-stroke': FourStrokeDiagram,
  'engine-structure': EngineStructureDiagram,
  'engine-lubrication': LubricationDiagram,
  'engine-cooling': CoolingDiagram,
  'engine-intake-exhaust': IntakeExhaustDiagram,
};
