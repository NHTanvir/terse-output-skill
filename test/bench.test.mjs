import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildRequest, readResponse, callWithRetry, loadPrompts, main } from '../bench/run.mjs';
import { passes, median, summarize, shipGate, updateBenchmarkDoc, bootstrapMedianCI } from '../bench/score.mjs';

const fixture = JSON.parse(readFileSync(new URL('./fixtures/scored-run.json', import.meta.url), 'utf8'));
const quietLog = { log() {}, error() {} };

function mockFetch(responses) {
  const calls = [];
  const fn = async (url, init) => {
    calls.push({ url, init });
    const next = responses[Math.min(calls.length - 1, responses.length - 1)];
    return {
      ok: next.status === 200,
      status: next.status,
      json: async () => next.body,
      text: async () => JSON.stringify(next.body),
    };
  };
  fn.calls = calls;
  return fn;
}

test('test_prompts_jsonl_schema', () => {
  const prompts = loadPrompts();
  assert.equal(prompts.length, 60);
  assert.equal(new Set(prompts.map((p) => p.id)).size, 60);
  for (const p of prompts) {
    assert.equal(typeof p.prompt, 'string');
    assert.ok(p.prompt.length > 0, p.id);
    assert.ok(Array.isArray(p.must_include) && p.must_include.length >= 1 && p.must_include.length <= 3, p.id);
    assert.ok(p.must_include.every((t) => typeof t === 'string' && t.trim()), p.id);
  }
  const categories = new Set(prompts.map((p) => p.category));
  assert.deepEqual([...categories].sort(), ['debug', 'explain', 'git', 'review', 'shell']);
});

test('test_must_include_case_insensitive', () => {
  assert.ok(passes('Run GIT STASH first', ['git stash']));
  assert.ok(passes('use lsof -i :8080', ['LSOF', '8080']));
  assert.ok(!passes('use lsof', ['lsof', '8080']));
  assert.ok(!passes('', ['x']));
});

test('test_run_builds_anthropic_request', () => {
  const req = buildRequest({ provider: 'anthropic', model: 'm', key: 'k', system: 'S', prompt: 'P' });
  assert.equal(req.url, 'https://api.anthropic.com/v1/messages');
  assert.equal(req.init.method, 'POST');
  assert.equal(req.init.headers['x-api-key'], 'k');
  assert.equal(req.init.headers['anthropic-version'], '2023-06-01');
  const body = JSON.parse(req.init.body);
  assert.equal(body.model, 'm');
  assert.equal(body.system, 'S');
  assert.deepEqual(body.messages, [{ role: 'user', content: 'P' }]);
  assert.ok(body.max_tokens > 0);
  const noSystem = JSON.parse(buildRequest({ provider: 'anthropic', model: 'm', key: 'k', system: null, prompt: 'P' }).init.body);
  assert.equal('system' in noSystem, false);
});

test('test_run_builds_openai_request', () => {
  const req = buildRequest({ provider: 'openai', model: 'm', key: 'k', baseUrl: 'http://localhost:11434/v1/', system: 'S', prompt: 'P' });
  assert.equal(req.url, 'http://localhost:11434/v1/chat/completions');
  assert.equal(req.init.headers.authorization, 'Bearer k');
  const body = JSON.parse(req.init.body);
  assert.deepEqual(body.messages, [{ role: 'system', content: 'S' }, { role: 'user', content: 'P' }]);
});

test('test_run_reads_usage_output_tokens', () => {
  const a = readResponse('anthropic', { content: [{ type: 'text', text: 'hi' }], usage: { input_tokens: 9, output_tokens: 3 } });
  assert.deepEqual(a, { text: 'hi', outputTokens: 3 });
  const o = readResponse('openai', { choices: [{ message: { content: 'yo' } }], usage: { prompt_tokens: 9, completion_tokens: 4 } });
  assert.deepEqual(o, { text: 'yo', outputTokens: 4 });
});

test('test_run_without_key_exits_2', async () => {
  const fetchFn = mockFetch([{ status: 200, body: {} }]);
  const errors = [];
  const code = await main(['--model', 'm'], {}, fetchFn, { log() {}, error: (m) => errors.push(m) });
  assert.equal(code, 2);
  assert.equal(fetchFn.calls.length, 0);
  assert.match(errors[0], /ANTHROPIC_API_KEY/);
  const code2 = await main(['--provider', 'openai', '--model', 'm'], {}, fetchFn, quietLog);
  assert.equal(code2, 2);
  assert.equal(fetchFn.calls.length, 0);
});

test('run retries on 429 and stops on 401', async () => {
  const req = { url: 'u', init: {} };
  const ok = mockFetch([{ status: 429, body: {} }, { status: 200, body: { done: true } }]);
  assert.deepEqual(await callWithRetry(ok, req, { baseDelayMs: 0 }), { done: true });
  assert.equal(ok.calls.length, 2);
  const denied = mockFetch([{ status: 401, body: {} }]);
  await assert.rejects(callWithRetry(denied, req, { baseDelayMs: 0 }), /HTTP 401/);
  assert.equal(denied.calls.length, 1);
});

test('test_score_median_and_pass_rate', () => {
  assert.equal(median([3, 1, 2]), 2);
  assert.equal(median([4, 1, 2, 3]), 2.5);
  const s = summarize(fixture.rows, fixture.prompts);
  assert.equal(s.concise.median_output_tokens, 200);
  assert.equal(s.concise.pass_rate, 1);
  assert.equal(s.skill.median_output_tokens, 80);
  assert.equal(s.skill.pass_rate, 2 / 3);
  const [lo, hi] = bootstrapMedianCI([50, 80, 90]);
  assert.ok(lo >= 50 && hi <= 90 && lo <= hi);
  assert.deepEqual(bootstrapMedianCI([50, 80, 90]), [lo, hi]);
});

test('test_ship_gate_fails_below_15_percent', () => {
  const base = { concise: { median_output_tokens: 100, pass_rate: 0.9 } };
  assert.equal(shipGate({ ...base, skill: { median_output_tokens: 90, pass_rate: 0.9 } }).pass, false);
  assert.equal(shipGate({ ...base, skill: { median_output_tokens: 86, pass_rate: 0.9 } }).pass, false);
  assert.equal(shipGate({ ...base, skill: { median_output_tokens: 85, pass_rate: 0.9 } }).pass, true);
  const lowerQuality = shipGate({ ...base, skill: { median_output_tokens: 50, pass_rate: 0.8 } });
  assert.equal(lowerQuality.pass, false);
  assert.match(lowerQuality.reason, /pass rate/);
  assert.equal(shipGate(summarize(fixture.rows, fixture.prompts)).pass, false);
  assert.equal(shipGate({ skill: base.concise }).pass, false);
});

test('benchmark doc table is replaced between markers', () => {
  const doc = 'intro\n<!-- bench:start -->\n| model | arm |\n| --- | --- |\n| old | none | 1 |\n<!-- bench:end -->\nout\n';
  const next = updateBenchmarkDoc(doc, ['| new | skill | 2 |']);
  assert.match(next, /\| old \| none \| 1 \|\n\| new \| skill \| 2 \|\n<!-- bench:end -->/);
  assert.ok(next.startsWith('intro\n') && next.endsWith('out\n'));
  assert.throws(() => updateBenchmarkDoc('no markers', []), /markers/);
});
