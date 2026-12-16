import type { ComponentType } from 'react';
import {
  BatteryDiagram,
  ChargingDiagram,
  ControlDiagram,
  IgnitionDiagram,
  LightsDiagram,
} from '../ch06-electrical';

const DIAGRAMS: Record<string, ComponentType> = {
  'elec-battery': BatteryDiagram,
  'elec-charging': ChargingDiagram,
  'elec-ignition': IgnitionDiagram,
  'elec-lights': LightsDiagram,
  'elec-control': ControlDiagram,
};

export default DIAGRAMS;
