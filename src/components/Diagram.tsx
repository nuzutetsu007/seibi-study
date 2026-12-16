import { DIAGRAMS } from './diagrams';

interface DiagramProps {
  name: string;
}

/** 按 key 渲染图示；找不到时给一个低调的占位，不打断页面。 */
export function Diagram({ name }: DiagramProps) {
  const Component = DIAGRAMS[name];
  if (!Component) {
    return (
      <div className="diagram-missing" role="img" aria-label={`図: ${name}`}>
        図 {name}
      </div>
    );
  }
  return (
    <div className="diagram-svg">
      <Component />
    </div>
  );
}
