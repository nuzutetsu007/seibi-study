import type { ComponentType } from 'react';
import {
  ChassisFrameDiagram,
  ChassisSuspensionDiagram,
  ChassisTireDiagram,
  ChassisAlignmentDiagram,
  ChassisSteeringDiagram,
} from '../ch04-chassis';

const DIAGRAMS: Record<string, ComponentType> = {
  'chassis-frame': ChassisFrameDiagram,
  'chassis-suspension': ChassisSuspensionDiagram,
  'chassis-tire': ChassisTireDiagram,
  'chassis-alignment': ChassisAlignmentDiagram,
  'chassis-steering': ChassisSteeringDiagram,
};

export default DIAGRAMS;
