import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadPrompts } from './run.mjs';

const BENCH_DIR = dirname(fileURLToPath(import.meta.url));
export const GATE_MIN_SAVING = 0.15;

export function passes(text, mustInclude) {
  const haystack = (text || '').toLowerCase();
  return mustInclude.every((term) => haystack.includes(term.toLowerCase()));
}

export function median(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export function seededRandom(seed = 1) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function bootstrapMedianCI(values, { iterations = 2000, seed = 1 } = {}) {
  if (!values.length) return [null, null];
  const rand = seededRandom(seed);
  const medians = [];
  for (let i = 0; i < iterations; i++) {
    const sample = values.map(() => values[Math.floor(rand() * values.length)]);
    medians.push(median(sample));
  }
  medians.sort((a, b) => a - b);
  return [medians[Math.floor(iterations * 0.025)], medians[Math.floor(iterations * 0.975)]];
}

export function summarize(rows, prompts) {
  const byId = new Map(prompts.map((p) => [p.id, p]));
  const arms = {};
  for (const row of rows) {
    const prompt = byId.get(row.id);
    if (!prompt || typeof row.output_tokens !== 'number') continue;
    const arm = (arms[row.arm] ||= { tokens: [], passed: 0, total: 0 });
    arm.tokens.push(row.output_tokens);
    arm.total += 1;
    if (passes(row.text, prompt.must_include)) arm.passed += 1;
  }
  const summary = {};
  for (const [name, arm] of Object.entries(arms)) {
    summary[name] = {
      n: arm.total,
      median_output_tokens: median(arm.tokens),
      pass_rate: arm.total ? arm.passed / arm.total : 0,
      ci95: bootstrapMedianCI(arm.tokens),
    };
  }
  return summary;
}

export function shipGate(summary, minSaving = GATE_MIN_SAVING) {
  const skill = summary.skill;
  const concise = summary.concise;
  if (!skill || !concise) return { pass: false, saving: null, reason: 'needs both the skill and concise arms' };
  const saving = 1 - skill.median_output_tokens / concise.median_output_tokens;
  if (saving < minSaving) {
    return { pass: false, saving, reason: `skill saves ${(saving * 100).toFixed(1)}% vs "Answer concisely.", gate is ${minSaving * 100}%` };
  }
  if (skill.pass_rate < concise.pass_rate) {
    return { pass: false, saving, reason: 'skill pass rate is lower than "Answer concisely."' };
  }
  return { pass: true, saving, reason: 'gate passed' };
}

export function markdownRows(result) {
  return Object.entries(result.summary).map(([arm, s]) => {
    const ci = s.ci95[0] === null ? 'n/a' : `${s.ci95[0]}–${s.ci95[1]}`;
    return `| ${result.model} | ${arm} | ${s.median_output_tokens} | ${(s.pass_rate * 100).toFixed(1)}% | ${ci} | ${result.skill_version} | ${result.date} |`;
  });
}

export const TABLE_HEADER = [
  '| model | arm | median output tokens | pass rate | 95% CI | skill version | date |',
  '| --- | --- | --- | --- | --- | --- | --- |',
];

export function updateBenchmarkDoc(doc, newRows) {
  const start = '<!-- bench:start -->';
  const end = '<!-- bench:end -->';
  const i = doc.indexOf(start);
  const j = doc.indexOf(end);
  if (i < 0 || j < i) throw new Error('docs/benchmark.md has no bench markers');
  const existing = doc.slice(i + start.length, j).split('\n').filter((l) => l.startsWith('| ') && !l.startsWith('| model') && !l.startsWith('| ---'));
  const table = [...TABLE_HEADER, ...existing, ...newRows].join('\n');
  return `${doc.slice(0, i + start.length)}\n${table}\n${doc.slice(j)}`;
}

function main(argv) {
  const file = argv[0];
  if (!file || !existsSync(file)) {
    console.error('usage: node bench/score.mjs bench/raw/<file>.json');
    return 2;
  }
  const raw = JSON.parse(readFileSync(file, 'utf8'));
  const summary = summarize(raw.rows, loadPrompts());
  const gate = shipGate(summary);
  const result = { skill_version: raw.skill_version, provider: raw.provider, model: raw.model, date: raw.date, summary, gate };
  const resultsDir = join(BENCH_DIR, 'results');
  mkdirSync(resultsDir, { recursive: true });
  const base = join(resultsDir, `${raw.skill_version}-${raw.model.replace(/[^\w.-]+/g, '_')}`);
  writeFileSync(`${base}.json`, `${JSON.stringify(result, null, 2)}\n`);
  const rows = markdownRows(result);
  writeFileSync(`${base}.md`, `${[...TABLE_HEADER, ...rows].join('\n')}\n\nShip gate: ${gate.pass ? 'PASS' : 'FAIL'} — ${gate.reason}\n`);
  const doc = join(BENCH_DIR, '..', 'docs', 'benchmark.md');
  if (existsSync(doc)) writeFileSync(doc, updateBenchmarkDoc(readFileSync(doc, 'utf8'), rows));
  console.log(`${gate.pass ? 'PASS' : 'FAIL'}: ${gate.reason}`);
  return gate.pass ? 0 : 1;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2));
}
