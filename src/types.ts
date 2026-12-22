/**
 * 共享数据类型。所有 feature、内容模块和存储层都依赖这里的契约。
 *
 * 日语文本的振假名约定：用 `漢字《かんじ》` 标记，由 <RubyText /> 渲染成 <ruby>。
 * 例：`冷却水《れいきゃくすい》の温度《おんど》`
 */

export interface VocabItem {
  /** 日文术语原文（如 ラジエータ / 冷却水） */
  term: string;
  /** 假名读音（汉字词必填；片假名词可省略） */
  kana?: string;
  /** 中文释义 */
  zh: string;
  /** 英文原词（外来语/片假名优先填写） */
  en?: string;
  /** 可选补充说明（辨析、记忆点） */
  note?: string;
}

export interface ChoiceOption {
  ja: string;
  /** 中文翻译（仅旧题保留；刷题界面按考试要求只显示日文原文，不使用此字段） */
  zh?: string;
}

export type QuestionSource = 'tokutei-1' | 'tokutei-2' | 'jica-3kyu';

export type QuestionKind = 'ox' | 'choice';

export interface QuizQuestion {
  /** t1-01…t1-30（1号○×）、t2-01…t2-40（2号4択）、新增 JICA 过去问 ○× 见各自前缀 */
  id: string;
  kind: QuestionKind;
  source: QuestionSource;
  /** 原题编号 */
  no: number;
  topicJa: string;
  topicZh: string;
  /** 纯日文题干（可含 `漢字《かんじ》` 标记） */
  stemJa: string;
  /** 中文翻译（仅旧题保留；刷题界面按考试要求只显示日文原文，不使用此字段） */
  stemZh?: string;
  /** 出处标签（如 'JICA 令和3年1回 ガソリン'），用于元信息显示 */
  sourceLabel?: string;
  /** 图的关键字，对应 src/data/figures.ts 的 FIGURES；无图省略 */
  figure?: string;
  /** kind === 'choice' 时必填，4 个选项 */
  choices?: ChoiceOption[];
  /** ox: 1 = ○（正确）, 0 = ✕（错误）；choice: 正确选项的 0-based 索引 */
  answer: number;
  explanationJa: string;
  explanationZh: string;
  /** 本题技能词汇（至少 1 个） */
  vocab: VocabItem[];
  /** 1 易 / 2 中 / 3 难（可选，用于排序） */
  difficulty?: 1 | 2 | 3;
}

export interface RecallCheck {
  /** 全局唯一，如 'engine-01-c1'（SRS 卡片 id 会加前缀 'c:'） */
  id: string;
  kind: QuestionKind;
  stemJa: string;
  stemZh: string;
  choices?: ChoiceOption[];
  /** ox: 1 = ○, 0 = ✕；choice: 0-based 索引 */
  answer: number;
  explanationJa?: string;
  explanationZh: string;
  vocab?: VocabItem[];
}

/** 交互式图示的类型：Canvas 动画 / 状态机推演 / 游戏化练习 */
export type InteractiveKind = 'canvas' | 'state' | 'game';

/**
 * 阅读单元的交互式图示配置。
 * key 对应 src/components/interactives/ 的 INTERACTIVE 注册表；
 * 具体组件放在 src/components/interactives/maps/<chapter>.tsx，`export default` 一个
 * `Record<string, ComponentType<InteractiveProps>>`。
 */
export interface InteractiveSpec {
  kind: InteractiveKind;
  /** 注册表 key，如 'engine-four-stroke' */
  key: string;
  captionJa?: string;
  captionZh?: string;
  /** 可选：交互后弹哪道已有 check 做校验（不填则用该单元 checks[0]） */
  checkId?: string;
}

export interface ReadingUnit {
  /** 如 'engine-01'，章节内唯一 */
  id: string;
  order: number;
  titleJa: string;
  titleZh: string;
  /** 预计阅读时间（分钟） */
  minutes: number;
  /** 图示关键字，对应 src/components/diagrams/index.tsx 的 DIAGRAMS；无图省略 */
  diagram?: string;
  diagramCaptionJa?: string;
  diagramCaptionZh?: string;
  /** 可选交互式图示（Canvas/状态机）；由 key 关联注册表，不填则只显示静态图示 */
  interactive?: InteractiveSpec;
  /** 日文正文：段落之间用空行（\n\n）分隔；支持 `漢字《かんじ》` 标记 */
  bodyJa: string;
  /** 中文译文：段落之间用空行分隔，与日文段落一一对应 */
  bodyZh: string;
  /** 读前预判（不要求答对，只为激活记忆） */
  pretest: {
    stemJa: string;
    stemZh: string;
    /** true = ○, false = ✕ */
    answer: boolean;
    explanationZh: string;
  };
  /** 读后自测：2 道 ○×，答完进入 SRS 复习队列 */
  checks: RecallCheck[];
  /** 费曼复述 */
  feynman: {
    promptJa: string;
    promptZh: string;
    keyPoints: string[];
  };
  keywords: VocabItem[];
}

export interface ReadingChapter {
  id: string;
  order: number;
  titleJa: string;
  titleZh: string;
  summaryZh: string;
  units: ReadingUnit[];
}
