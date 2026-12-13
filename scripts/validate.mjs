import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ROOT, TOKEN_BUDGET, estimateTokens, readSkill, readVersion, readTargets, renderAll,
} from './lib.mjs';

export const REQUIRED_RULES = [
  { name: 'answer first', pattern: /first sentence/i },
  { name: 'no preamble', pattern: /no greeting/i },
  { name: 'verbatim list', pattern: /code, commands, paths, error text, numbers and units verbatim/i },
  { name: 'safety exception', pattern: /full sentences for security warnings/i },
  { name: 'one question', pattern: /at most one question/i },
  { name: 'off switch', pattern: /"explain fully"/i },
];

export function checkFrontmatter(frontmatter) {
  const errors = [];
  if (!frontmatter) return ['SKILL.md has no frontmatter block'];
  if (frontmatter.name !== 'terse-output') errors.push('frontmatter name must be "terse-output"');
  if (!frontmatter.description) errors.push('frontmatter description is missing');
  else if (frontmatter.description.length > 1024) errors.push('frontmatter description is over 1024 characters');
  return errors;
}

export function checkBudget(body, budget = TOKEN_BUDGET) {
  const tokens = estimateTokens(body);
  return tokens <= budget ? [] : [`SKILL.md body is about ${tokens} tokens, budget is ${budget}`];
}

export function checkRules(body) {
  return REQUIRED_RULES.filter((rule) => !rule.pattern.test(body)).map((rule) => `missing rule: ${rule.name}`);
}

export function checkDist(body, version, targets, distDir = join(ROOT, 'dist')) {
  const errors = [];
  for (const [name, expected] of Object.entries(renderAll(body, version, targets))) {
    const file = join(distDir, name);
    if (!existsSync(file)) errors.push(`dist/${name} is missing, run npm run build`);
    else if (readFileSync(file, 'utf8').replace(/\r\n/g, '\n') !== expected) errors.push(`dist/${name} is stale, run npm run build`);
  }
  return errors;
}

export function validate() {
  const { frontmatter, body } = readSkill();
  return [
    ...checkFrontmatter(frontmatter),
    ...checkBudget(body),
    ...checkRules(body),
    ...checkDist(body, readVersion(), readTargets()),
  ];
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const errors = validate();
  if (errors.length) {
    for (const error of errors) console.error(`error: ${error}`);
    process.exit(1);
  }
  console.log(`ok: SKILL.md is about ${estimateTokens(readSkill().body)} tokens, dist in sync`);
}
