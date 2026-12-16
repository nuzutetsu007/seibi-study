import { useCallback, useEffect, useMemo, useState } from 'react';
import { CHAPTERS } from '../../data/chapters';
import { getAllUnitProgress, type UnitProgress } from '../../lib/db';
import { useSettings } from '../../lib/settings';
import type { ReadingChapter, ReadingUnit } from '../../types';
import { RubyText } from '../../components/RubyText';
import UnitReader from './UnitReader';
import './reading.css';

function sortUnits(units: ReadingUnit[]): ReadingUnit[] {
  return [...units].sort((a, b) => a.order - b.order);
}

function unitStatus(unit: ReadingUnit, progress?: UnitProgress): 'done' | 'active' | 'todo' {
  if (progress?.readDone) return 'done';
  if (progress && (progress.pretestDone || progress.checksDone.length > 0 || progress.feynmanDone)) {
    return 'active';
  }
  return 'todo';
}

interface ChapterSectionProps {
  chapter: ReadingChapter;
  progressMap: Record<string, UnitProgress>;
  onOpenUnit: (unitId: string) => void;
}

function ChapterSection({ chapter, progressMap, onOpenUnit }: ChapterSectionProps) {
  const { settings } = useSettings();
  const units = useMemo(() => sortUnits(chapter.units), [chapter.units]);
  const total = units.length;
  const done = units.filter((unit) => progressMap[unit.id]?.readDone).length;
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;
  const allDone = total > 0 && done === total;

  return (
    <section className="reading-chapter" aria-label={chapter.titleZh}>
      <div className="card reading-chapter-card">
        <div className="reading-chapter-head">
          <span className="badge badge-amber mono">
            CH.{String(chapter.order).padStart(2, '0')}
          </span>
          {allDone && (
            <span className="badge badge-green reading-celebrate" role="status">
              全部完成 ✓
            </span>
          )}
        </div>
        <p className="reading-chapter-ja" lang="ja">
          <RubyText text={chapter.titleJa} ruby={settings.showFurigana} />
        </p>
        <h2 className="reading-chapter-zh">{chapter.titleZh}</h2>
        <p className="reading-chapter-summary muted">{chapter.summaryZh}</p>

        {total > 0 && (
          <div className="reading-chapter-progress">
            <div className="reading-progress-row">
              <span className="reading-progress-label">
                已完成 <span className="mono">{done}</span> / <span className="mono">{total}</span> 单元
              </span>
              <span className="mono reading-progress-pct">{pct}%</span>
            </div>
            <div
              className="bar"
              role="progressbar"
              aria-label={`${chapter.titleZh} 阅读进度`}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={pct}
            >
              <span style={{ width: `${pct}%` }} />
            </div>
            {allDone && (
              <p className="reading-celebrate-text green" role="status">
                本章节全部读完，可以去自测和复习里巩固一下。
              </p>
            )}
          </div>
        )}
      </div>

      {total === 0 ? (
        <div className="card reading-empty">
          <p className="reading-empty-title">章节准备中</p>
          <p className="muted reading-empty-desc">单元内容正在整理，稍后回来看看。</p>
        </div>
      ) : (
        <>
          <h3 className="section-title">单元列表</h3>
          <ul className="reading-unit-list">
            {units.map((unit, index) => {
              const status = unitStatus(unit, progressMap[unit.id]);
              const no = String(index + 1).padStart(2, '0');
              return (
                <li key={unit.id}>
                  <button
                    type="button"
                    className="card reading-unit-card"
                    onClick={() => onOpenUnit(unit.id)}
                    aria-label={`${no} ${unit.titleZh}，${unit.minutes} 分钟${status === 'done' ? '，已完成' : ''}`}
                  >
                    <span className={`reading-unit-no mono reading-unit-no--${status}`} aria-hidden="true">
                      {no}
                    </span>
                    <span className="reading-unit-main">
                      <span className="reading-unit-title">{unit.titleZh}</span>
                      <span className="reading-unit-sub" lang="ja">
                        <RubyText text={unit.titleJa} ruby={settings.showFurigana} />
                      </span>
                      <span className="reading-unit-meta">
                        <span className="reading-unit-min muted">约 {unit.minutes} 分钟</span>
                        {status === 'done' && <span className="green reading-unit-done">✓ 已完成</span>}
                        {status === 'active' && <span className="amber reading-unit-done">进行中</span>}
                      </span>
                    </span>
                    <span className={`reading-unit-dot reading-unit-dot--${status}`} aria-hidden="true">
                      {status === 'done' ? '✓' : ''}
                    </span>
                    <svg
                      className="reading-unit-chevron"
                      viewBox="0 0 24 24"
                      width="18"
                      height="18"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M9 6l6 6-6 6" />
                    </svg>
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}

export default function ReadingPage() {
  const [activeUnitId, setActiveUnitId] = useState<string | null>(null);
  const [progressMap, setProgressMap] = useState<Record<string, UnitProgress>>({});

  const refreshProgress = useCallback(() => {
    getAllUnitProgress()
      .then((map) => setProgressMap(map))
      .catch((err) => console.warn('[reading] 读取阅读进度失败', err));
  }, []);

  // 进入总览（含从阅读返回、切回 Tab）时刷新进度
  useEffect(() => {
    if (activeUnitId === null) refreshProgress();
  }, [activeUnitId, refreshProgress]);

  const active = useMemo(() => {
    if (!activeUnitId) return null;
    for (const chapter of CHAPTERS) {
      const units = sortUnits(chapter.units);
      const index = units.findIndex((unit) => unit.id === activeUnitId);
      if (index >= 0) {
        return {
          chapter,
          unit: units[index],
          index,
          total: units.length,
          nextUnitId: units[index + 1]?.id,
        };
      }
    }
    return null;
  }, [activeUnitId]);

  const openUnit = useCallback((unitId: string) => {
    setActiveUnitId(unitId);
    window.scrollTo({ top: 0 });
  }, []);

  const backToOverview = useCallback(() => {
    setActiveUnitId(null);
    window.scrollTo({ top: 0 });
    refreshProgress();
  }, [refreshProgress]);

  if (active) {
    return (
      <UnitReader
        key={active.unit.id}
        chapter={active.chapter}
        unit={active.unit}
        index={active.index}
        total={active.total}
        onBack={backToOverview}
        onOpenUnit={openUnit}
      />
    );
  }

  return (
    <div className="reading reading-overview">
      {CHAPTERS.length === 0 ? (
        <div className="card reading-empty">
          <p className="reading-empty-title">章节准备中</p>
          <p className="muted reading-empty-desc">阅读内容正在整理，稍后回来看看。</p>
        </div>
      ) : (
        CHAPTERS.map((chapter) => (
          <ChapterSection
            key={chapter.id}
            chapter={chapter}
            progressMap={progressMap}
            onOpenUnit={openUnit}
          />
        ))
      )}

      <p className="reading-loop-hint muted" aria-label="学习闭环">
        <span>预判</span>
        <span className="reading-loop-arrow" aria-hidden="true">→</span>
        <span>阅读</span>
        <span className="reading-loop-arrow" aria-hidden="true">→</span>
        <span>自测</span>
        <span className="reading-loop-arrow" aria-hidden="true">→</span>
        <span>复述</span>
      </p>
    </div>
  );
}
