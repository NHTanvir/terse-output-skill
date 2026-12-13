import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseSkill, estimateTokens, readSkill, readVersion, readTargets, renderAll, TOKEN_BUDGET } from '../scripts/lib.mjs';
import { checkFrontmatter, checkBudget, checkRules, checkDist, validate } from '../scripts/validate.mjs';

test('test_skill_frontmatter_valid', () => {
  const { frontmatter } = readSkill();
  assert.deepEqual(checkFrontmatter(frontmatter), []);
  assert.equal(frontmatter.name, 'terse-output');
  assert.ok(checkFrontmatter(null).length > 0);
  assert.ok(checkFrontmatter({ name: 'other', description: 'x' }).length > 0);
});

test('test_skill_body_under_250_tokens', () => {
  const { body } = readSkill();
  assert.ok(estimateTokens(body) <= TOKEN_BUDGET, `body is ${estimateTokens(body)} tokens`);
  assert.deepEqual(checkBudget(body), []);
  assert.equal(checkBudget('x'.repeat(1004)).length, 1);
});

test('test_required_rules_present', () => {
  const { body } = readSkill();
  assert.deepEqual(checkRules(body), []);
  const errors = checkRules('# Terse output\n- Be short.');
  for (const name of ['answer first', 'verbatim list', 'safety exception', 'off switch']) {
    assert.ok(errors.includes(`missing rule: ${name}`), name);
  }
});

test('test_dist_blocks_match_skill', () => {
  const { body } = readSkill();
  const version = readVersion();
  const targets = readTargets();
  assert.deepEqual(checkDist(body, version, targets), []);
  for (const [name, content] of Object.entries(renderAll(body, version, targets))) {
    assert.match(content, new RegExp(`<!-- terse-output:start v${version.replace(/\./g, '\\.')} -->`), name);
    assert.match(content, /<!-- terse-output:end -->\n$/, name);
    assert.ok(content.includes('"explain fully"'), name);
  }
  const dir = mkdtempSync(join(tmpdir(), 'terse-'));
  for (const t of targets) writeFileSync(join(dir, t.file), 'old');
  assert.equal(checkDist(body, version, targets, dir).length, targets.length);
});

test('build output is deterministic and validate passes', () => {
  const { body } = readSkill();
  const a = renderAll(body, '0.1.0', readTargets());
  const b = renderAll(body, '0.1.0', readTargets());
  assert.deepEqual(a, b);
  assert.deepEqual(validate(), []);
});

test('cursor target is an always-apply .mdc rule', () => {
  const mdc = readFileSync(new URL('../dist/terse-output.mdc', import.meta.url), 'utf8');
  assert.match(mdc, /^---\n[\s\S]*alwaysApply: true\n---\n/);
});

test('parseSkill handles CRLF and missing frontmatter', () => {
  const parsed = parseSkill('---\r\nname: x\r\ndescription: y\r\n---\r\n\r\nbody\r\n');
  assert.deepEqual(parsed.frontmatter, { name: 'x', description: 'y' });
  assert.equal(parsed.body, 'body');
  assert.equal(parseSkill('just text').frontmatter, null);
});
