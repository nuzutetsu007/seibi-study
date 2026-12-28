/**
 * 车库首页（`export default function GaragePage()`）。
 *
 * ・主视觉：<ThreeViewport definition={garageScene} />（3D 整備ガレージ）
 * ・右侧 / 下方：学习进度概览 + 8 章列表（来自 src/data/chapters）+ 阅读引导
 *
 * App 会传入 onOpenChapter / onOpenUnit 回调（切到阅读标签并打开对应章/单元）；
 * 未传入时页面仍可渲染（只展示，不做假跳转）。
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { ThreeViewport } from '../../three/ThreeViewport';
import { garageScene } from '../../three/scenes/garage';
import { hasScene } from '../../three/scenes/registry';
import { ALL_CHECKS, ALL_UNITS, CHAPTERS } from '../../data/chapters';
import { OFFICIAL_QUESTIONS } from '../../data/officialQuestions';
import {
  getAllUnitProgress,
  getLastReadingUnit,
  getQuestionStats,
  type LastReadingUnit,
  type QuestionStat,
  type UnitProgress,
} from '../../lib/db';
import ChapterCard from './ChapterCard';
import './garage.css';

export interface GaragePageProps {
  /** 切到阅读页并打开某章节目录 */
  onOpenChapter?: (chapterId: string) => void;
  /** 切到阅读页并直接打开某单元 */
  onOpenUnit?: (unitId: string) => void;
}

export default function GaragePage({ onOpenChapter, onOpenUnit }: GaragePageProps = {}) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [progressMap, setProgressMap] = useState<Record<string, UnitProgress>>({});
  const [questionStats, setQuestionStats] = useState<Record<string, QuestionStat>>({});
  const [lastReading, setLastReading] = useState<LastReadingUnit | null>(null);

  const refresh = useCallback(() => {
    getAllUnitProgress()
      .then((map) => setProgressMap(map))
      .catch((err) => console.warn('[garage] 读取阅读进度失败', err));
    getQuestionStats()
      .then((stats) => setQuestionStats(stats))
      .catch((err) => console.warn('[garage] 读取答题统计失败', err));
    getLastReadingUnit()
      .then((reading) => setLastReading(reading))
      .catch((err) => console.warn('[garage] 读取上次阅读位置失败', err));
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  // 切回「车库」标签时（页面 section 解除 hidden）重新读一次进度
  useEffect(() => {
    const el = rootRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver((entries) => {
      const entry = entries[entries.length - 1];
      if (entry?.isIntersecting) refresh();
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [refresh]);

  const totalUnits = ALL_UNITS.length;
  const totalChecks = ALL_CHECKS.length;
  const totalQuestions = OFFICIAL_QUESTIONS.length;
  const readUnits = ALL_UNITS.filter((unit) => progressMap[unit.id]?.readDone).length;
  const answeredQuestions = Object.keys(questionStats).length;
  const overallPct = totalUnits > 0 ? Math.round((readUnits / totalUnits) * 100) : 0;

  const firstChapter = CHAPTERS[0];
  // 3D 就绪状态动态化：全 8 章中有 3D 场景的单元数 / 章节数
  const sceneUnits = ALL_UNITS.filter((unit) => hasScene(unit.id)).length;
  const readyChapters = CHAPTERS.filter((chapter) =>
    chapter.units.some((unit) => hasScene(unit.id)),
  ).length;
  const firstChapterSceneUnits = firstChapter
    ? firstChapter.units.filter((unit) => hasScene(unit.id)).length
    : 0;
  const laterChapters = CHAPTERS.slice(1);
  const laterSceneUnits = laterChapters.reduce(
    (count, chapter) => count + chapter.units.filter((unit) => hasScene(unit.id)).length,
    0,
  );
  const laterTotalUnits = laterChapters.reduce((count, chapter) => count + chapter.units.length, 0);
  // 「其余章节」的叫法（第 2–8 章）按实际章节数动态生成
  const laterLabel =
    laterChapters.length > 1 ? `第 2–${laterChapters.length + 1} 章` : '其余章节';
  // 其余章节的主题短标签：取章节中文标题分段（去掉括号说明）
  const laterTopics = laterChapters
    .map((chapter) =>
      chapter.titleZh
        .replace(/（[^）]*）/g, '')
        .split('·')
        .map((part) => part.trim())
        .filter(Boolean)
        .join('/'),
    )
    .filter(Boolean);
  // 3D 覆盖范围的动态说明（第 1 章 + 其余章节）
  const coverageParts: string[] = [];
  if (firstChapter) {
    const firstTotal = firstChapter.units.length;
    coverageParts.push(
      firstChapterSceneUnits >= firstTotal
        ? `第 1 章「${firstChapter.titleJa}」${firstTotal} 个单元`
        : `第 1 章「${firstChapter.titleJa}」${firstChapterSceneUnits}/${firstTotal} 个单元`,
    );
  }
  if (laterChapters.length > 0) {
    coverageParts.push(
      laterSceneUnits >= laterTotalUnits
        ? `${laterLabel}共 ${laterTotalUnits} 个单元`
        : `${laterLabel} ${laterSceneUnits}/${laterTotalUnits} 个单元`,
    );
  }
  const coverageText = coverageParts.join('，');
  // 兼容旧版保存的 lastReading：单元/章节已不存在时忽略，不显示失效的「继续上次」
  const resumeUnit = lastReading ? ALL_UNITS.find((unit) => unit.id === lastReading.unitId) : undefined;
  const resumeChapter = resumeUnit
    ? CHAPTERS.find((chapter) => chapter.units.some((unit) => unit.id === resumeUnit.id))
    : undefined;

  return (
    <div className="garage" ref={rootRef}>
      <header className="garage-head">
        <h1 className="garage-title">
          <span lang="ja">3D 整備ガレージ</span>
          <span className="garage-title-zh">3D 车库 · 首页</span>
        </h1>
        <p className="garage-lead">
          整備スタディ 3D 的入口：可旋转的 3D 整备车间，中央整备台上是第 1 章的发动机剖面，手前 8
          个发光地标对应 8 章。
          {sceneUnits === 0
            ? '3D 场景正在制作中，可以先读文本。'
            : sceneUnits >= totalUnits
              ? `全部 ${totalUnits} 个单元已有 3D 场景。`
              : `目前已有 ${sceneUnits} / ${totalUnits} 个单元（${readyChapters} / ${CHAPTERS.length} 章）支持 3D 场景，其余单元可以先读文本。`}
        </p>
      </header>

      <div className="garage-hero">
        <div className="garage-hero-stage">
          <ThreeViewport definition={garageScene} className="garage-tv" />
        </div>

        <aside className="garage-hero-side">
          <section className="card garage-stats" aria-label="学习进度概览">
            <div className="garage-stats-head">
              <div className="garage-stats-title">学习进度</div>
              <div className="garage-stats-pct mono">{overallPct}%</div>
            </div>
            <div
              className="bar garage-stats-bar"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={overallPct}
              aria-label="总体阅读进度"
            >
              <span style={{ width: `${overallPct}%` }} />
            </div>
            <p className="garage-stats-note">
              已读完 {readUnits} / {totalUnits} 个阅读单元（共 {CHAPTERS.length} 章）。
            </p>

            <dl className="garage-stat-grid">
              <div className="garage-stat">
                <dt>单元</dt>
                <dd>
                  <span className="mono">
                    {readUnits}/{totalUnits}
                  </span>
                  <span className="garage-stat-unit">已读 / 全部</span>
                </dd>
              </div>
              <div className="garage-stat">
                <dt>刷题</dt>
                <dd>
                  <span className="mono">
                    {answeredQuestions}/{totalQuestions}
                  </span>
                  <span className="garage-stat-unit">已作答 / 题库</span>
                </dd>
              </div>
              <div className="garage-stat">
                <dt>阅读自测</dt>
                <dd>
                  <span className="mono">{totalChecks}</span>
                  <span className="garage-stat-unit">道 ○× 自测</span>
                </dd>
              </div>
              <div className="garage-stat">
                <dt>3D 场景</dt>
                <dd>
                  <span className="mono">{sceneUnits} 单元</span>
                  <span className="garage-stat-unit">
                    已有 3D / 共 {totalUnits} 单元
                  </span>
                </dd>
              </div>
            </dl>
          </section>

          <section className="card garage-hint" aria-label="开始学习">
            <div className="garage-hint-title">
              <span className="garage-hint-arrow" aria-hidden="true">
                ▸
              </span>
              开始学习
            </div>
            <p>
              点击章节卡片或单元即可直接进入阅读，也可切换到下方「阅读」标签。
              {sceneUnits === 0
                ? '3D 场景正在制作中，可以先读文本（正文与读后自测照常可用）。'
                : sceneUnits >= totalUnits
                  ? `全部 ${totalUnits} 个单元均已支持 3D 场景。`
                  : `已有 ${sceneUnits} / ${totalUnits} 个单元（${readyChapters} / ${CHAPTERS.length} 章）支持 3D 场景，其余单元可先读文本。`}
            </p>
            <ul className="garage-hint-list">
              <li>
                3D 覆盖：{coverageText}
                {laterTopics.length > 0 && laterSceneUnits > 0
                  ? `（${laterTopics.join('、')}）。`
                  : '。'}
              </li>
              <li>每个单元：3D 场景 + 正文 + 读后自测 + Feynman 复述。</li>
              <li>上方 3D 视口可拖动旋转 / 双指或滚轮缩放；「引导步骤」按顺序讲解车间里的每一处。</li>
              {readyChapters < CHAPTERS.length && (
                <li>
                  尚未上线 3D 的单元：3D 制作中 · テキスト読書可（正文与自测照常可读可做）。
                </li>
              )}
            </ul>
            {(onOpenChapter || onOpenUnit) && (
              <div className="garage-hint-actions">
                {onOpenChapter && firstChapter && (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm garage-hint-start"
                    onClick={() => onOpenChapter(firstChapter.id)}
                  >
                    {firstChapterSceneUnits > 0
                      ? `开始 3D 学习：第 1 章`
                      : `打开第 1 章：${firstChapter.titleZh}`}{' '}
                    <span aria-hidden="true">→</span>
                  </button>
                )}
                {onOpenUnit && resumeUnit && (
                  <button
                    type="button"
                    className="btn btn-sm garage-hint-resume"
                    onClick={() => onOpenUnit(resumeUnit.id)}
                    aria-label={`继续上次阅读：${resumeUnit.titleZh}`}
                  >
                    <span className="garage-hint-resume-label">继续上次阅读</span>
                    <span className="garage-hint-resume-title">{resumeUnit.titleZh}</span>
                    {resumeChapter && (
                      <span className="faint">CH.{String(resumeChapter.order).padStart(2, '0')}</span>
                    )}
                    <span aria-hidden="true">→</span>
                  </button>
                )}
              </div>
            )}
          </section>
        </aside>
      </div>

      <h2 className="section-title">全部章节 · 8 章</h2>
      <ol className="garage-chapter-list">
        {CHAPTERS.map((chapter) => {
          const chapterResume =
            lastReading?.chapterId === chapter.id &&
            chapter.units.some((unit) => unit.id === lastReading.unitId)
              ? lastReading.unitId
              : undefined;
          return (
            <ChapterCard
              key={chapter.id}
              chapter={chapter}
              progressMap={progressMap}
              onOpenChapter={onOpenChapter}
              onOpenUnit={onOpenUnit}
              resumeUnitId={chapterResume}
            />
          );
        })}
      </ol>
    </div>
  );
}
