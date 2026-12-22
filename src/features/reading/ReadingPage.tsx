import { useCallback, useEffect, useMemo, useState } from 'react';
import { CHAPTERS } from '../../data/chapters';
import {
  getAllUnitProgress,
  getLastReadingUnit,
  saveLastReadingUnit,
  type LastReadingUnit,
  type UnitProgress,
} from '../../lib/db';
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

function formatRelativeTime(iso: string, now: Date = new Date()): string {
  const then = new Date(iso);
  const ms = now.getTime() - then.getTime();
  if (Number.isNaN(ms)) return '';
  if (ms < 60_000) return '刚刚';
  const minutes = Math.floor(ms / 60_000);
  if (minutes < 60) return `${minutes} 分钟前`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} 小时前`;
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfThen = new Date(then.getFullYear(), then.getMonth(), then.getDate()).getTime();
  const dayDiff = Math.round((startOfToday - startOfThen) / 86_400_000);
  if (dayDiff === 1) return '昨天';
  if (dayDiff < 7) return `${dayDiff} 天前`;
  return `${then.getMonth() + 1} 月 ${then.getDate()} 日`;
}

interface ResolvedReading {
  chapter: ReadingChapter;
  unit: ReadingUnit;
  index: number;
  total: number;
}

function resolveReadingUnit(reading: LastReadingUnit | null): ResolvedReading | null {
  if (!reading) return null;
  for (const chapter of CHAPTERS) {
    const units = sortUnits(chapter.units);
    const index = units.findIndex((unit) => unit.id === reading.unitId);
    if (index >= 0) {
      return { chapter, unit: units[index], index, total: units.length };
    }
  }
  return null;
}

interface ChapterSectionProps {
  chapter: ReadingChapter;
  progressMap: Record<string, UnitProgress>;
  lastUnitId: string | null;
  onOpenUnit: (unitId: string) => void;
}

function ChapterSection({ chapter, progressMap, lastUnitId, onOpenUnit }: ChapterSectionProps) {
  const { settings } = useSettings();
  const units = useMemo(() => sortUnits(chapter.units), [chapter.units]);
  const total = units.length;
  const done = units.filter((unit) => progressMap[unit.id]?.readDone).length;
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;
  const allDone = total > 0 && done === total;
  const lastIndex = lastUnitId ? units.findIndex((unit) => unit.id === lastUnitId) : -1;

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
            {lastIndex >= 0 && (
              <p className="reading-last-hint">
                <span className="reading-last-hint-label">上次读到</span>
                <span>
                  第 {lastIndex + 1} / {total} 单元 · {units[lastIndex].titleZh}
                </span>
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
              const isLast = unit.id === lastUnitId;
              const no = String(index + 1).padStart(2, '0');
              return (
                <li key={unit.id}>
                  <button
                    type="button"
                    className={`card reading-unit-card ${isLast ? 'reading-unit-card--last' : ''}`}
                    onClick={() => onOpenUnit(unit.id)}
                    aria-label={`${no} ${unit.titleZh}，${unit.minutes} 分钟${status === 'done' ? '，已完成' : ''}${isLast ? '，上次读到' : ''}`}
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
                        {isLast && <span className="amber reading-unit-done">上次读到</span>}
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
  const [lastReading, setLastReading] = useState<LastReadingUnit | null>(null);

  const refreshProgress = useCallback(() => {
    getAllUnitProgress()
      .then((map) => setProgressMap(map))
      .catch((err) => console.warn('[reading] 读取阅读进度失败', err));
  }, []);

  const refreshLastReading = useCallback(() => {
    getLastReadingUnit()
      .then((reading) => setLastReading(reading))
      .catch((err) => console.warn('[reading] 读取上次阅读位置失败', err));
  }, []);

  // 进入总览（含从阅读返回、切回 Tab）时刷新进度与上次阅读位置
  useEffect(() => {
    if (activeUnitId === null) {
      refreshProgress();
      refreshLastReading();
    }
  }, [activeUnitId, refreshProgress, refreshLastReading]);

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
    for (const chapter of CHAPTERS) {
      if (chapter.units.some((unit) => unit.id === unitId)) {
        saveLastReadingUnit(unitId, chapter.id)
          .then((reading) => setLastReading(reading))
          .catch((err) => console.warn('[reading] 保存上次阅读位置失败', err));
        break;
      }
    }
  }, []);

  const backToOverview = useCallback(() => {
    setActiveUnitId(null);
    window.scrollTo({ top: 0 });
    refreshProgress();
  }, [refreshProgress]);

  const resume = useMemo(() => resolveReadingUnit(lastReading), [lastReading]);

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
      {resume && (
        <button
          type="button"
          className="card reading-resume-card"
          onClick={() => openUnit(resume.unit.id)}
          aria-label={`继续上次阅读：${resume.chapter.titleZh}，第 ${resume.index + 1} / ${resume.total} 单元，${resume.unit.titleZh}`}
        >
          <span className="reading-resume-icon" aria-hidden="true">
            <svg
              viewBox="0 0 24 24"
              width="20"
              height="20"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M5 4l14 8-14 8z" />
            </svg>
          </span>
          <span className="reading-resume-main">
            <span className="reading-resume-kicker">
              <span>继续上次阅读</span>
              {lastReading && lastReading.openedAt && (
                <span className="muted">· {formatRelativeTime(lastReading.openedAt)}</span>
              )}
            </span>
            <span className="reading-resume-title">{resume.unit.titleZh}</span>
            <span className="reading-resume-meta">
              <span>
                {resume.chapter.titleZh} · 第 {resume.index + 1} / {resume.total} 单元
              </span>
            </span>
          </span>
          <span className="reading-resume-action" aria-hidden="true">
            继续 →
          </span>
        </button>
      )}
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
            lastUnitId={lastReading?.unitId ?? null}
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
