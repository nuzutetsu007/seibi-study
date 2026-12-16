import type { ComponentType } from 'react';
import {
  InspectFlowDiagram,
  InspectToolsDiagram,
  InspectMeasuringDiagram,
  InspectInstrumentsDiagram,
  InspectPracticalDiagram,
} from '../ch07-inspection';

const DIAGRAMS: Record<string, ComponentType> = {
  'inspect-flow': InspectFlowDiagram,
  'inspect-tools': InspectToolsDiagram,
  'inspect-measuring': InspectMeasuringDiagram,
  'inspect-instruments': InspectInstrumentsDiagram,
  'inspect-practical': InspectPracticalDiagram,
};

export default DIAGRAMS;
