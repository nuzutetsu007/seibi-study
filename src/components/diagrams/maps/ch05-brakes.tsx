import type { ComponentType } from 'react';
import {
  BrakeHydraulicDiagram,
  BrakeTypesDiagram,
  BrakeFluidDiagram,
  BrakeAbsDiagram,
} from '../ch05-brakes';

const DIAGRAMS: Record<string, ComponentType> = {
  'brake-hydraulic': BrakeHydraulicDiagram,
  'brake-types': BrakeTypesDiagram,
  'brake-fluid': BrakeFluidDiagram,
  'brake-abs': BrakeAbsDiagram,
};

export default DIAGRAMS;
