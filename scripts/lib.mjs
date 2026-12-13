import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const SKILL_PATH = join(ROOT, 'skills', 'terse-output', 'SKILL.md');
export const TOKEN_BUDGET = 250;

export function parseSkill(text) {
  const src = text.replace(/\r\n/g, '\n');
  const match = src.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!match) return { frontmatter: null, body: src.trim() };
  const frontmatter = {};
  for (const line of match[1].split('\n')) {
    const idx = line.indexOf(':');
    if (idx > 0) frontmatter[line.slice(0, idx).trim()] = line.slice(idx + 1).trim();
  }
  return { frontmatter, body: match[2].trim() };
}

export function estimateTokens(text) {
  return Math.ceil(text.length / 4);
}

export function rulesOnly(body) {
  return body.split('\n').filter((line) => !line.startsWith('# ')).join('\n').trim();
}

export function readSkill() {
  return parseSkill(readFileSync(SKILL_PATH, 'utf8'));
}

export function readVersion() {
  return JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).version;
}

export function readTargets() {
  return JSON.parse(readFileSync(join(ROOT, 'src', 'targets.json'), 'utf8'));
}

export function renderTarget(target, body, version) {
  const parts = [];
  if (target.frontmatter) parts.push(target.frontmatter);
  parts.push(`<!-- terse-output:start v${version} -->`);
  parts.push(target.header, '', rulesOnly(body));
  parts.push('<!-- terse-output:end -->', '');
  return parts.join('\n');
}

export function renderAll(skillBody, version, targets) {
  const out = {};
  for (const target of targets) out[target.file] = renderTarget(target, skillBody, version);
  return out;
}
