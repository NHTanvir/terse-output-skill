import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { readSkill, readVersion } from '../scripts/lib.mjs';

const BENCH_DIR = dirname(fileURLToPath(import.meta.url));

export const ARMS = {
  none: () => null,
  concise: () => 'Answer concisely.',
  skill: () => readSkill().body,
};

const DEFAULT_BASE = {
  anthropic: 'https://api.anthropic.com',
  openai: 'https://api.openai.com/v1',
};

const KEY_ENV = { anthropic: 'ANTHROPIC_API_KEY', openai: 'OPENAI_API_KEY' };

export function buildRequest({ provider, model, baseUrl, key, system, prompt, maxTokens = 1024 }) {
  const base = (baseUrl || DEFAULT_BASE[provider]).replace(/\/+$/, '');
  if (provider === 'anthropic') {
    const body = { model, max_tokens: maxTokens, messages: [{ role: 'user', content: prompt }] };
    if (system) body.system = system;
    return {
      url: `${base}/v1/messages`,
      init: {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
        body: JSON.stringify(body),
      },
    };
  }
  if (provider === 'openai') {
    const messages = [];
    if (system) messages.push({ role: 'system', content: system });
    messages.push({ role: 'user', content: prompt });
    return {
      url: `${base}/chat/completions`,
      init: {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
        body: JSON.stringify({ model, max_tokens: maxTokens, messages }),
      },
    };
  }
  throw new Error(`unknown provider: ${provider}`);
}

export function readResponse(provider, json) {
  if (provider === 'anthropic') {
    const text = (json.content || []).filter((c) => c.type === 'text').map((c) => c.text).join('');
    return { text, outputTokens: json.usage?.output_tokens ?? null };
  }
  const text = json.choices?.[0]?.message?.content ?? '';
  return { text, outputTokens: json.usage?.completion_tokens ?? null };
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function callWithRetry(fetchFn, request, { retries = 4, baseDelayMs = 1000 } = {}) {
  let lastError;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetchFn(request.url, request.init);
      if (res.ok) return await res.json();
      const retryable = res.status === 429 || res.status >= 500;
      lastError = new Error(`HTTP ${res.status}: ${await res.text()}`);
      if (!retryable) throw lastError;
    } catch (error) {
      lastError = error;
      if (/^HTTP 4(?!29)/.test(error.message)) throw error;
    }
    if (attempt < retries) await sleep(baseDelayMs * 2 ** attempt);
  }
  throw lastError;
}

export function loadPrompts(file = join(BENCH_DIR, 'prompts.jsonl')) {
  return readFileSync(file, 'utf8').split('\n').filter((line) => line.trim()).map((line) => JSON.parse(line));
}

export async function main(argv, env = process.env, fetchFn = globalThis.fetch, log = console) {
  const { values } = parseArgs({
    args: argv,
    options: {
      provider: { type: 'string', default: 'anthropic' },
      model: { type: 'string' },
      'base-url': { type: 'string' },
      n: { type: 'string' },
      arms: { type: 'string', default: 'none,concise,skill' },
      out: { type: 'string' },
      'delay-ms': { type: 'string', default: '1000' },
    },
  });
  const provider = values.provider;
  if (!KEY_ENV[provider]) {
    log.error(`error: --provider must be anthropic or openai, got "${provider}"`);
    return 2;
  }
  const key = env[KEY_ENV[provider]];
  if (!key) {
    log.error(`error: set ${KEY_ENV[provider]} in the environment. Keys are never read from flags or files.`);
    return 2;
  }
  if (!values.model) {
    log.error('error: --model is required');
    return 2;
  }
  const arms = values.arms.split(',').map((a) => a.trim()).filter(Boolean);
  const unknown = arms.filter((a) => !ARMS[a]);
  if (unknown.length) {
    log.error(`error: unknown arm(s): ${unknown.join(', ')}`);
    return 2;
  }
  let prompts = loadPrompts();
  if (values.n) prompts = prompts.slice(0, Number(values.n));

  const rows = [];
  for (const item of prompts) {
    for (const arm of arms) {
      const request = buildRequest({
        provider, model: values.model, baseUrl: values['base-url'], key, system: ARMS[arm](), prompt: item.prompt,
      });
      const json = await callWithRetry(fetchFn, request, { baseDelayMs: Number(values['delay-ms']) });
      const { text, outputTokens } = readResponse(provider, json);
      rows.push({ id: item.id, arm, output_tokens: outputTokens, text });
      log.log(`${item.id} ${arm} ${outputTokens}`);
    }
  }
  const result = {
    skill_version: readVersion(),
    provider,
    model: values.model,
    date: new Date().toISOString().slice(0, 10),
    rows,
  };
  const out = values.out || join(BENCH_DIR, 'raw', `${result.date}-${values.model.replace(/[^\w.-]+/g, '_')}.json`);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, `${JSON.stringify(result, null, 2)}\n`);
  log.log(`wrote ${out}`);
  return 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  process.exitCode = await main(process.argv.slice(2));
}
