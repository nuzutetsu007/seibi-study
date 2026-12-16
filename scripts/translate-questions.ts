/**
 * 官方例題の日本語フィールドを本機 Llama（Hy-MT3-1.8B）で簡体中文に翻訳する。
 *
 * 使い方（Node 26 原生执行 TS）：
 *   node scripts/translate-questions.ts
 *     → src/data/officialQuestions.json のうち空/未設定の zh フィールドだけを翻訳して書き戻す（再実行可能）
 *   node scripts/translate-questions.ts --force --out /tmp/opencode/llama-draft.json
 *     → 全フィールドを翻訳し、校対用ドラフトを別ファイルに出力（リポジトリの確定データは上書きしない）
 *
 * 注意：Llama は翻訳専用モデルで、自動車用語の誤訳（例：サーモスタット→「热继电器」）がある。
 * 生成された中文は必ず人手で校対し、最終版を officialQuestions.json に反映すること。
 */
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { QuizQuestion } from '../src/types.ts';
import { translateBatch } from './llama.ts';

interface Task {
  questionIndex: number;
  field: string;
  ja: string;
  apply: (questions: QuizQuestion[], zh: string) => void;
}

const here = dirname(fileURLToPath(import.meta.url));
const defaultJsonPath = resolve(here, '../src/data/officialQuestions.json');

function parseArgs(argv: string[]): {
  input: string;
  out: string;
  force: boolean;
  concurrency: number;
  limit?: number;
} {
  let input = defaultJsonPath;
  let out = defaultJsonPath;
  let force = false;
  let concurrency = 2;
  let limit: number | undefined;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--force') force = true;
    else if (arg === '--input') input = resolve(argv[++i]);
    else if (arg === '--out') out = resolve(argv[++i]);
    else if (arg === '--concurrency') concurrency = Math.max(1, Number(argv[++i]) || 1);
    else if (arg === '--limit') limit = Math.max(1, Number(argv[++i]) || 1);
    else throw new Error(`Unknown argument: ${arg}`);
  }
  return { input, out, force, concurrency, limit };
}

function needsTranslation(zh: unknown): boolean {
  return typeof zh !== 'string' || zh.trim() === '' || zh.trim().startsWith('TODO');
}

function collectTasks(questions: QuizQuestion[], force: boolean): Task[] {
  const tasks: Task[] = [];
  questions.forEach((q, questionIndex) => {
    const add = (field: string, ja: string, current: unknown, apply: Task['apply']) => {
      if (!ja.trim()) return;
      if (force || needsTranslation(current)) {
        tasks.push({ questionIndex, field, ja, apply });
      }
    };

    add('stemZh', q.stemJa, q.stemZh, (qs, zh) => {
      qs[questionIndex].stemZh = zh;
    });

    q.choices?.forEach((choice, choiceIndex) => {
      add(`choices[${choiceIndex}].zh`, choice.ja, choice.zh, (qs, zh) => {
        const target = qs[questionIndex].choices?.[choiceIndex];
        if (target) target.zh = zh;
      });
    });

    add('explanationZh', q.explanationJa, q.explanationZh, (qs, zh) => {
      qs[questionIndex].explanationZh = zh;
    });
  });
  return tasks;
}

async function main(): Promise<void> {
  const { input, out, force, concurrency, limit } = parseArgs(process.argv.slice(2));
  const raw = await readFile(input, 'utf8');
  const questions = JSON.parse(raw) as QuizQuestion[];

  let tasks = collectTasks(questions, force);
  if (limit !== undefined) tasks = tasks.slice(0, limit);

  if (tasks.length === 0) {
    console.log('すべての zh フィールドは入力済みです（--force で全件再翻訳できます）。');
    return;
  }

  console.log(`Llama 翻訳開始: ${tasks.length} フィールド（concurrency=${concurrency}）`);
  const results = await translateBatch(
    tasks.map((task) => task.ja),
    {
      concurrency,
      onProgress: (done, total) => {
        if (done % 10 === 0 || done === total) console.log(`  ${done}/${total}`);
      },
    },
  );

  results.forEach((zh, i) => tasks[i].apply(questions, zh.trim()));

  await writeFile(out, `${JSON.stringify(questions, null, 2)}\n`, 'utf8');
  console.log(`${tasks.length} フィールドを翻訳して ${out} に出力しました。`);
  console.log('注意: Llama は専門用語を誤訳することがあります。必ず人手で校対してください。');
}

await main();
