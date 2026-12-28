/**
 * 车库首页：章节卡片。
 * 学习内容与进度都来自 src/data/chapters 与 lib/db，不在这里造考点。
 * 传入 onOpenChapter / onOpenUnit 时可点击跳转（由 App 切到阅读页并打开对应章/单元）；
 * 未传入时仍可纯展示渲染。
 */
import type { ReadingChapter } from '../../types';
import type { UnitProgress } from '../../lib/db';
import { hasScene } from '../../three/scenes/registry';

interface ChapterCardProps {
  chapter: ReadingChapter;
  progressMap: Record<string, UnitProgress>;
  /** 打开对应章节目录（阅读页） */
  onOpenChapter?: (chapterId: string) => void;
  /** 直接打开某个阅读单元 */
  onOpenUnit?: (unitId: string) => void;
  /** 本章上次阅读的单元（用于「继续上次」） */
  resumeUnitId?: string;
}

export default function ChapterCard({
  chapter,
  progressMap,
  onOpenChapter,
  onOpenUnit,
  resumeUnitId,
}: ChapterCardProps) {
  const units = [...chapter.units].sort((a, b) => a.order - b.order);
  const total = units.length;
  const done = units.filter((unit) => progressMap[unit.id]?.readDone).length;
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;
  // 就绪状态据 hasScene() 动态判定：有任一单元有 3D 场景即视为「3D 対応」
  const sceneCount = units.filter((unit) => hasScene(unit.id)).length;
  const isReady = sceneCount > 0;
  const isFullyReady = isReady && sceneCount === total;

  const checkIds = new Set(units.flatMap((unit) => unit.checks.map((check) => check.id)));
  const checkTotal = checkIds.size;
  const checkDone = units.reduce((count, unit) => {
    const doneList = progressMap[unit.id]?.checksDone ?? [];
    return count + doneList.filter((id) => checkIds.has(id)).length;
  }, 0);

  const resumeUnit = resumeUnitId ? units.find((unit) => unit.id === resumeUnitId) : undefined;

  return (
    <li className={`garage-chapter${isReady ? ' is-ready' : ''}`}>
      <div className="garage-chapter-head">
        <span className="badge badge-amber mono">CH.{String(chapter.order).padStart(2, '0')}</span>
        {isFullyReady ? (
          <span className="badge badge-green">3D 対応</span>
        ) : isReady ? (
          <span className="badge badge-cyan">3D 対応中 {sceneCount}/{total}</span>
        ) : (
          <span className="badge">3D 制作中 · テキスト読書可</span>
        )}
        <span className="garage-chapter-meta mono">
          {done}/{total} 单元 · {pct}%
        </span>
      </div>

      <h3 className="garage-chapter-title">
        <span lang="ja">{chapter.titleJa}</span>
        <span className="garage-chapter-title-zh">{chapter.titleZh}</span>
      </h3>

      <p className="garage-chapter-summary">{chapter.summaryZh}</p>

      <div
        className="bar garage-chapter-bar"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        aria-label={`${chapter.titleZh} 阅读进度`}
      >
        <span style={{ width: `${pct}%` }} />
      </div>

      <ul className="garage-units">
        {units.map((unit) => {
          const unitDone = Boolean(progressMap[unit.id]?.readDone);
          const content = (
            <>
              <span className="garage-unit-no mono">{unit.order}</span>
              <span className="garage-unit-title">
                <span lang="ja">{unit.titleJa}</span>
                <span className="garage-unit-zh"> · {unit.titleZh}</span>
              </span>
            </>
          );
          return (
            <li
              key={unit.id}
              className={`garage-unit${unitDone ? ' is-done' : ''}${onOpenUnit ? ' is-clickable' : ''}`}
            >
              {onOpenUnit ? (
                <button
                  type="button"
                  className="garage-unit-hit"
                  onClick={() => onOpenUnit(unit.id)}
                  aria-label={`打开单元 ${unit.order}：${unit.titleZh}`}
                >
                  {content}
                </button>
              ) : (
                content
              )}
            </li>
          );
        })}
      </ul>

      <p className="garage-chapter-foot">
        <span className="mono">
          読後自測 {checkDone}/{checkTotal}
        </span>
        <span>·</span>
        <span>共 {total} 单元</span>
      </p>

      {(onOpenChapter || onOpenUnit) && (
        <div className="garage-chapter-actions">
          {onOpenChapter && (
            <button
              type="button"
              className={`btn btn-sm garage-chapter-open${isReady ? ' btn-primary' : ''}`}
              onClick={() => onOpenChapter(chapter.id)}
            >
              {isReady ? (
                <>
                  {isFullyReady ? '开始 3D 学习' : `开始 3D 学习（${sceneCount}/${total} 单元）`}{' '}
                  <span aria-hidden="true">→</span>
                </>
              ) : (
                <>
                  文本阅读 · 查看单元目录 <span aria-hidden="true">→</span>
                </>
              )}
            </button>
          )}
          {resumeUnit && onOpenUnit && (
            <button
              type="button"
              className="btn btn-sm btn-ghost garage-chapter-resume"
              onClick={() => onOpenUnit(resumeUnit.id)}
              aria-label={`继续上次阅读：${resumeUnit.titleZh}`}
            >
              继续上次：{resumeUnit.titleZh} <span aria-hidden="true">→</span>
            </button>
          )}
        </div>
      )}
    </li>
  );
}
