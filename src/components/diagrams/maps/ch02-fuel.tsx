import type { ComponentType } from 'react';
import {
  FuelSupplyDiagram,
  FuelEfiDiagram,
  FuelDieselDiagram,
  FuelExhaustDiagram,
  FuelPerformanceDiagram,
} from '../ch02-fuel';

const DIAGRAMS: Record<string, ComponentType> = {
  'fuel-supply': FuelSupplyDiagram,
  'fuel-efi': FuelEfiDiagram,
  'fuel-diesel': FuelDieselDiagram,
  'fuel-exhaust': FuelExhaustDiagram,
  'fuel-performance': FuelPerformanceDiagram,
};

export default DIAGRAMS;
