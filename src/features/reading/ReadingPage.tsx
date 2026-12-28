import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
import { hasScene } from '../../three/scenes/registry';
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

const STATUS_LABEL: Record<'done' | 'active' | 'todo', string> = {
  done: '已完成 ✓',
  active: '进行中',
  todo: '未开始',
};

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

interface UnitContext {
  chapter: ReadingChapter;
  unit: ReadingUnit;
  index: number;
  total: number;
  prevUnitId?: string;
  nextUnitId?: string;
}

function resolveUnit(unitId: string | null): UnitContext | null {
  if (!unitId) return null;
  for (const chapter of CHAPTERS) {
    const units = sortUnits(chapter.units);
    const index = units.findIndex((unit) => unit.id === unitId);
    if (index >= 0) {
      return {
        chapter,
        unit: units[index],
        index,
        total: units.length,
        prevUnitId: units[index - 1]?.id,
        nextUnitId: units[index + 1]?.id,
      };
    }
  }
  return null;
}

function resolveChapter(chapterId: string | null): ReadingChapter | null {
  if (!chapterId) return null;
  return CHAPTERS.find((chapter) => chapter.id === chapterId) ?? null;
}

function ProgressBar({ value, label }: { value: number; label: string }) {
  const pct = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div
      className="bar"
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct}
    >
      <span style={{ width: `${pct}%` }} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 章节总览                                                            */
/* ------------------------------------------------------------------ */

interface OverviewProps {
  progressMap: Record<string, UnitProgress>;
  lastReading: LastReadingUnit | null;
  resume: UnitContext | null;
  onOpenChapter: (chapterId: string) => void;
  onOpenUnit: (unitId: string) => void;
}

function Overview({
  progressMap,
  lastReading,
  resume,
  onOpenChapter,
  onOpenUnit,
}: OverviewProps) {
  const { settings } = useSettings();

  const allUnits = useMemo(() => CHAPTERS.flatMap((chapter) => chapter.units), []);
  const totalUnits = allUnits.length;
  const sceneUnits = allUnits.filter((unit) => hasScene(unit.id)).length;
  const readyChapters = CHAPTERS.filter((chapter) =>
    chapter.units.some((unit) => hasScene(unit.id)),
  ).length;
  const doneUnits = allUnits.filter((unit) => progressMap[unit.id]?.readDone).length;
  const totalPct = totalUnits > 0 ? (doneUnits / totalUnits) * 100 : 0;
  const startedUnits = allUnits.filter((unit) => {
    const p = progressMap[unit.id];
    return p && (p.readDone || p.pretestDone || p.checksDone.length > 0 || p.feynmanDone);
  }).length;

  return (
    <div className="reading reading-overview">
      <header className="reading-overview-head">
        <p className="reading-kicker mono">READING · 整備マニュアル</p>
        <h1 className="reading-page-title">
          <span lang="ja">読書</span>
          <span className="reading-page-title-sub">阅读</span>
        </h1>
        <p className="reading-page-lead muted">
          {readyChapters === 0
            ? '3D 场景正在制作中，全部单元可先读文本。'
            : sceneUnits >= totalUnits && totalUnits > 0
              ? '全部单元都支持 3D 教学（3D 対応）。'
              : `已有 ${sceneUnits} / ${totalUnits} 个单元（${readyChapters} / ${CHAPTERS.length} 章）支持 3D 教学；其余单元为文本阅读（3D 制作中）。`}{' '}
          每个单元按「予測 → 読解 → 自測 → 復述」的闭环学习，自测会自动进入 SRS 复习队列。
        </p>
      </header>

      <section className="card reading-total-card" aria-label="总进度">
        <div className="reading-total-main">
          <div className="reading-total-head">
            <span className="badge badge-amber">学習進捗</span>
            <span className="reading-total-fraction mono">
              {doneUnits} / {totalUnits} 单元
            </span>
          </div>
          <ProgressBar value={totalPct} label="全部阅读单元完成进度" />
          <p className="reading-total-meta muted">
            已开始 <span className="mono">{startedUnits}</span> 单元 · 已完成{' '}
            <span className="mono">{doneUnits}</span> 单元 · 全 {CHAPTERS.length} 章
          </p>
        </div>

        {resume ? (
          <button
            type="button"
            className="reading-resume-card"
            onClick={() => onOpenUnit(resume.unit.id)}
            aria-label={`继续上次阅读：${resume.chapter.titleZh}，第 ${resume.index + 1} / ${resume.total} 单元，${resume.unit.titleZh}`}
          >
            <span className="reading-resume-icon" aria-hidden="true">
              <svg
                viewBox="0 0 24 24"
                width="18"
                height="18"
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
                继续上次阅读
                {lastReading?.openedAt && (
                  <span className="muted"> · {formatRelativeTime(lastReading.openedAt)}</span>
                )}
              </span>
              <span className="reading-resume-title">{resume.unit.titleZh}</span>
              <span className="reading-resume-meta muted">
                {resume.chapter.titleZh} · 第 {resume.index + 1} / {resume.total} 单元
              </span>
            </span>
            <span className="reading-resume-action" aria-hidden="true">
              →
            </span>
          </button>
        ) : (
          <div className="reading-resume-empty muted">
            <span className="badge">还没有阅读记录</span>
            <span>从第 1 章开始，进入任意单元时会记住位置。</span>
          </div>
        )}
      </section>

      <h2 className="section-title">章节目录 · CHAPTERS</h2>
      {CHAPTERS.length === 0 ? (
        <div className="card reading-empty">
          <p className="reading-empty-title">章节准备中</p>
          <p className="muted reading-empty-desc">阅读内容正在整理，稍后回来看看。</p>
        </div>
      ) : (
        <div className="reading-chapter-grid">
          {CHAPTERS.map((chapter) => {
            const units = sortUnits(chapter.units);
            const total = units.length;
            const done = units.filter((unit) => progressMap[unit.id]?.readDone).length;
            const pct = total > 0 ? (done / total) * 100 : 0;
            const has3d = units.some((unit) => hasScene(unit.id));
            const chapterLast =
              lastReading?.chapterId === chapter.id
                ? units.find((unit) => unit.id === lastReading.unitId)
                : undefined;
            const latestInChapter = units
              .map((unit) => ({ unit, progress: progressMap[unit.id] }))
              .filter((entry) => entry.progress?.updatedAt)
              .sort((a, b) => b.progress!.updatedAt.localeCompare(a.progress!.updatedAt))[0];

            return (
              <article className="card reading-chapter-card" key={chapter.id} aria-label={chapter.titleZh}>
                <div className="reading-chapter-head">
                  <span className="badge badge-amber mono">
                    CH.{String(chapter.order).padStart(2, '0')}
                  </span>
                  {has3d ? (
                    <span className="badge badge-cyan">3D 対応</span>
                  ) : (
                    <span className="badge">3D 制作中（テキスト読書可）</span>
                  )}
                  {total > 0 && done === total && <span className="badge badge-green">全部完成 ✓</span>}
                </div>

                <h3 className="reading-chapter-ja" lang="ja">
                  <RubyText text={chapter.titleJa} ruby={settings.showFurigana} />
                </h3>
                <p className="reading-chapter-zh">{chapter.titleZh}</p>
                <p className="reading-chapter-summary muted">{chapter.summaryZh}</p>

                <div className="reading-chapter-progress">
                  <div className="reading-progress-row">
                    <span className="reading-progress-label">
                      已完成 <span className="mono">{done}</span> / <span className="mono">{total}</span>{' '}
                      单元
                    </span>
                    <span className="mono reading-progress-pct">{Math.round(pct)}%</span>
                  </div>
                  <ProgressBar value={pct} label={`${chapter.titleZh} 阅读进度`} />
                </div>

                <p className="reading-chapter-last muted">
                  {chapterLast && lastReading ? (
                    <>
                      <span className="reading-last-dot" aria-hidden="true" />
                      上次读到：<strong>{chapterLast.titleZh}</strong>
                      <span className="faint"> · {formatRelativeTime(lastReading.openedAt)}</span>
                    </>
                  ) : latestInChapter?.progress ? (
                    <>
                      <span className="reading-last-dot" aria-hidden="true" />
                      最近学习：<strong>{latestInChapter.unit.titleZh}</strong>
                      <span className="faint">
                        {' '}
                        · {formatRelativeTime(latestInChapter.progress.updatedAt)}
                      </span>
                    </>
                  ) : (
                    '上次读到：尚未开始'
                  )}
                </p>

                <button
                  type="button"
                  className="btn btn-primary reading-chapter-open"
                  onClick={() => onOpenChapter(chapter.id)}
                >
                  查看单元目录（{total}） <span aria-hidden="true">→</span>
                </button>
              </article>
            );
          })}
        </div>
      )}

      <p className="reading-loop-hint muted" aria-label="学习闭环">
        <span>予測</span>
        <span aria-hidden="true">→</span>
        <span>読解</span>
        <span aria-hidden="true">→</span>
        <span>自測</span>
        <span aria-hidden="true">→</span>
        <span>復述</span>
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 章节目录（单元列表）                                                */
/* ------------------------------------------------------------------ */

interface ChapterDirectoryProps {
  chapter: ReadingChapter;
  progressMap: Record<string, UnitProgress>;
  lastReading: LastReadingUnit | null;
  onBackOverview: () => void;
  onOpenUnit: (unitId: string) => void;
}

function ChapterDirectory({
  chapter,
  progressMap,
  lastReading,
  onBackOverview,
  onOpenUnit,
}: ChapterDirectoryProps) {
  const { settings } = useSettings();
  const units = useMemo(() => sortUnits(chapter.units), [chapter.units]);
  const total = units.length;
  const done = units.filter((unit) => progressMap[unit.id]?.readDone).length;
  const pct = total > 0 ? (done / total) * 100 : 0;
  const has3d = units.some((unit) => hasScene(unit.id));

  return (
    <div className="reading reading-chapter-view">
      <nav className="reading-nav-row" aria-label="阅读导航">
        <button type="button" className="btn btn-ghost btn-sm" onClick={onBackOverview}>
          <span aria-hidden="true">←</span> 返回章节总览
        </button>
      </nav>

      <header className="card reading-dir-head">
        <div className="reading-chapter-head">
          <span className="badge badge-amber mono">
            CH.{String(chapter.order).padStart(2, '0')}
          </span>
          {has3d ? (
            <span className="badge badge-cyan">3D 対応</span>
          ) : (
            <span className="badge">3D 制作中（テキスト読書可）</span>
          )}
        </div>
        <h1 className="reading-dir-title-ja" lang="ja">
          <RubyText text={chapter.titleJa} ruby={settings.showFurigana} />
        </h1>
        <p className="reading-dir-title-zh">{chapter.titleZh}</p>
        <p className="reading-dir-summary muted">{chapter.summaryZh}</p>

        <div className="reading-chapter-progress">
          <div className="reading-progress-row">
            <span className="reading-progress-label">
              已完成 <span className="mono">{done}</span> / <span className="mono">{total}</span> 单元
            </span>
            <span className="mono reading-progress-pct">{Math.round(pct)}%</span>
          </div>
          <ProgressBar value={pct} label={`${chapter.titleZh} 阅读进度`} />
        </div>
      </header>

      <h2 className="section-title">单元目录 · UNITS</h2>
      <div className="reading-unit-list">
        {units.map((unit, index) => {
          const status = unitStatus(unit, progressMap[unit.id]);
          const isLast = lastReading?.unitId === unit.id;
          return (
            <button
              type="button"
              key={unit.id}
              className={`reading-unit-row is-${status}${isLast ? ' is-last' : ''}`}
              onClick={() => onOpenUnit(unit.id)}
              aria-label={`打开单元 ${index + 1} / ${total}：${unit.titleZh}（${STATUS_LABEL[status]}）`}
            >
              <span className="reading-unit-no mono">{String(index + 1).padStart(2, '0')}</span>
              <span className="reading-unit-main">
                <span className="reading-unit-title-ja" lang="ja">
                  <RubyText text={unit.titleJa} ruby={settings.showFurigana} />
                </span>
                <span className="reading-unit-title-zh">{unit.titleZh}</span>
                <span className="reading-unit-meta muted">
                  约 {unit.minutes} 分钟
                  {unit.checks.length > 0 && ` · 読後チェック ${unit.checks.length} 問`}
                  {isLast && lastReading?.openedAt && ` · 上次 ${formatRelativeTime(lastReading.openedAt)}`}
                </span>
              </span>
              <span className="reading-unit-side">
                {isLast && <span className="badge badge-amber">上次读到</span>}
                {hasScene(unit.id) ? (
                  <span className="badge badge-cyan">3D</span>
                ) : (
                  <span className="badge">テキスト</span>
                )}
                <span
                  className={`badge ${
                    status === 'done'
                      ? 'badge-green'
                      : status === 'active'
                        ? 'badge-amber'
                        : ''
                  }`}
                >
                  {STATUS_LABEL[status]}
                </span>
                <span className="reading-unit-arrow" aria-hidden="true">
                  →
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 页面入口                                                            */
/* ------------------------------------------------------------------ */

/** 车库 → 阅读 的导航请求（nonce 递增，用于重复点击同一目标也能生效） */
export interface ReadingNavigation {
  nonce: number;
  kind: 'chapter' | 'unit';
  chapterId?: string;
  unitId?: string;
}

export interface ReadingPageProps {
  /** 由 App 传入的导航请求；为 null 时保持当前阅读状态 */
  navigation?: ReadingNavigation | null;
  /** 请求被应用后回调（App 可清空请求） */
  onNavigationConsumed?: (nonce: number) => void;
}

export default function ReadingPage({ navigation = null, onNavigationConsumed }: ReadingPageProps = {}) {
  const [chapterId, setChapterId] = useState<string | null>(null);
  const [unitId, setUnitId] = useState<string | null>(null);
  const [progressMap, setProgressMap] = useState<Record<string, UnitProgress>>({});
  const [lastReading, setLastReading] = useState<LastReadingUnit | null>(null);

  // 回到总览 / 章节目录时刷新进度与上次阅读位置（单元阅读页内不做无谓刷新）
  useEffect(() => {
    if (unitId !== null) return;
    let cancelled = false;
    getAllUnitProgress()
      .then((map) => {
        if (!cancelled) setProgressMap(map);
      })
      .catch((err) => console.warn('[reading] 读取阅读进度失败', err));
    getLastReadingUnit()
      .then((reading) => {
        if (!cancelled) setLastReading(reading);
      })
      .catch((err) => console.warn('[reading] 读取上次阅读位置失败', err));
    return () => {
      cancelled = true;
    };
  }, [unitId, chapterId]);

  const openUnit = useCallback((id: string) => {
    const ctx = resolveUnit(id);
    if (!ctx) return;
    setChapterId(ctx.chapter.id);
    setUnitId(id);
    window.scrollTo({ top: 0 });
    saveLastReadingUnit(id, ctx.chapter.id)
      .then((reading) => setLastReading(reading))
      .catch((err) => console.warn('[reading] 保存上次阅读位置失败', err));
  }, []);

  const openChapter = useCallback((id: string) => {
    setChapterId(id);
    setUnitId(null);
    window.scrollTo({ top: 0 });
  }, []);

  const backToChapter = useCallback(() => {
    setUnitId(null);
    window.scrollTo({ top: 0 });
  }, []);

  const backToOverview = useCallback(() => {
    setUnitId(null);
    setChapterId(null);
    window.scrollTo({ top: 0 });
  }, []);

  // 车库 → 阅读 的导航：组件常驻挂载（页面 section 仅切换 hidden），
  // 因此隐藏状态下也会收到请求；用 nonce 去重，避免重复点击同一目标被忽略。
  const handledNavNonce = useRef<number | null>(null);
  useEffect(() => {
    if (!navigation) return;
    if (handledNavNonce.current === navigation.nonce) return;
    handledNavNonce.current = navigation.nonce;
    if (navigation.kind === 'unit' && navigation.unitId) {
      openUnit(navigation.unitId);
    } else if (navigation.kind === 'chapter' && navigation.chapterId) {
      openChapter(navigation.chapterId);
    }
    onNavigationConsumed?.(navigation.nonce);
  }, [navigation, onNavigationConsumed, openUnit, openChapter]);

  const resume = useMemo(() => resolveUnit(lastReading?.unitId ?? null), [lastReading]);
  const active = useMemo(() => resolveUnit(unitId), [unitId]);
  const chapter = useMemo(() => resolveChapter(chapterId), [chapterId]);

  if (active) {
    return (
      <UnitReader
        key={active.unit.id}
        chapter={active.chapter}
        unit={active.unit}
        index={active.index}
        total={active.total}
        prevUnitId={active.prevUnitId}
        nextUnitId={active.nextUnitId}
        onBackChapter={backToChapter}
        onBackOverview={backToOverview}
        onOpenUnit={openUnit}
      />
    );
  }

  if (chapter) {
    return (
      <ChapterDirectory
        chapter={chapter}
        progressMap={progressMap}
        lastReading={lastReading}
        onBackOverview={backToOverview}
        onOpenUnit={openUnit}
      />
    );
  }

  return (
    <Overview
      progressMap={progressMap}
      lastReading={lastReading}
      resume={resume}
      onOpenChapter={openChapter}
      onOpenUnit={openUnit}
    />
  );
}
