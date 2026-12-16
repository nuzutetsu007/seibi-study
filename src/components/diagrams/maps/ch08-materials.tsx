import type { ComponentType } from 'react';
import {
  FuelDiagram,
  OilDiagram,
  FluidsDiagram,
  MaterialsDiagram,
  LawDiagram,
} from '../ch08-materials';

const DIAGRAMS: Record<string, ComponentType> = {
  'mat-fuel': FuelDiagram,
  'mat-oil': OilDiagram,
  'mat-fluids': FluidsDiagram,
  'mat-materials': MaterialsDiagram,
  'mat-law': LawDiagram,
};

export default DIAGRAMS;
