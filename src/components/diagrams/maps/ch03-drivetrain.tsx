import type { ComponentType } from 'react';
import {
  ClutchDiagram,
  TransmissionDiagram,
  AtDiagram,
  DiffDiagram,
} from '../ch03-drivetrain';

const DIAGRAMS: Record<string, ComponentType> = {
  'drive-clutch': ClutchDiagram,
  'drive-transmission': TransmissionDiagram,
  'drive-at': AtDiagram,
  'drive-diff': DiffDiagram,
};

export default DIAGRAMS;
