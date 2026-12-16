import type { ComponentType } from 'react';
import {
  CoolingDiagram,
  EngineStructureDiagram,
  FourStrokeDiagram,
  IntakeExhaustDiagram,
  LubricationDiagram,
} from './engine';

type DiagramMap = Record<string, ComponentType>;

/**
 * 新章节的图示放在 src/components/diagrams/maps/*.tsx，
 * 每个文件 `export default` 一个 { [diagramKey]: Component } 映射。
 * 多个内容 subagent 并行时互不冲突；汇总由这里自动完成。
 */
const mapModules = import.meta.glob<{ default: DiagramMap }>('./maps/*.tsx', { eager: true });

const engineDiagrams: DiagramMap = {
  'engine-four-stroke': FourStrokeDiagram,
  'engine-structure': EngineStructureDiagram,
  'engine-lubrication': LubricationDiagram,
  'engine-cooling': CoolingDiagram,
  'engine-intake-exhaust': IntakeExhaustDiagram,
};

/** 图示注册表：key = ReadingUnit.diagram，value = 手写 SVG React 组件。 */
export const DIAGRAMS: DiagramMap = Object.assign(
  {},
  engineDiagrams,
  ...Object.values(mapModules).map((mod) => mod.default ?? {}),
);
