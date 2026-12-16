/**
 * 构建期翻译脚本共用工具：调用本机 llama-server（OpenAI 兼容接口）。
 * 默认端点：http://127.0.0.1:8080/v1/chat/completions（Hy-MT3-1.8B 专用翻译模型）。
 *
 * 运行方式（Node 26 原生执行 TS）：
 *   node scripts/xxx.ts
 */

export const LLAMA_ENDPOINT =
  process.env.LLAMA_URL ?? 'http://127.0.0.1:8080/v1/chat/completions';
export const LLAMA_MODEL = process.env.LLAMA_MODEL ?? 'local';

interface ChatCompletionResponse {
  choices?: { message?: { content?: string } }[];
  error?: { message?: string };
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** 日文 → 简体中文。仅用于技术文本翻译，输出纯译文。 */
export async function translateJaToZh(text: string, retries = 3): Promise<string> {
  const input = text.trim();
  if (!input) return '';

  const body = {
    model: LLAMA_MODEL,
    temperature: 0.2,
    top_p: 0.6,
    top_k: 20,
    repeat_penalty: 1.05,
    max_tokens: Math.min(2048, Math.max(256, input.length * 3)),
    messages: [
      {
        role: 'user',
        content: `Translate the following Japanese automotive maintenance text into Simplified Chinese. Keep technical terms accurate and natural. Output only the translation, without explanations or quotes.\n\n${input}`,
      },
    ],
  };

  let lastError: unknown;
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const res = await fetch(LLAMA_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        throw new Error(`LLAMA HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
      }
      const data = (await res.json()) as ChatCompletionResponse;
      const out = data.choices?.[0]?.message?.content?.trim();
      if (!out) throw new Error(`LLAMA empty response: ${JSON.stringify(data).slice(0, 200)}`);
      return out;
    } catch (err) {
      lastError = err;
      if (attempt < retries) await sleep(600 * attempt);
    }
  }
  throw new Error(
    `translateJaToZh failed after ${retries} attempts: ${lastError instanceof Error ? lastError.message : String(lastError)}`,
  );
}

/** 顺序批量翻译（llama-server 单实例，串行最稳；需要时可用 concurrency 控制并发）。 */
export async function translateBatch(
  items: string[],
  options: { concurrency?: number; onProgress?: (done: number, total: number) => void } = {},
): Promise<string[]> {
  const concurrency = Math.max(1, options.concurrency ?? 1);
  const results: string[] = new Array(items.length).fill('');
  let next = 0;
  let done = 0;

  async function worker(): Promise<void> {
    while (next < items.length) {
      const index = next++;
      results[index] = await translateJaToZh(items[index]);
      done++;
      options.onProgress?.(done, items.length);
    }
  }

  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, () => worker()));
  return results;
}

// 允许直接运行做连通性检查：node scripts/llama.ts "日文"
if (import.meta.url === `file://${process.argv[1]}`) {
  const input = process.argv[2] ?? '冷却水の温度が低いときは、サーモスタットが閉じて冷却水の流れを止める。';
  const out = await translateJaToZh(input);
  console.log(out);
}
