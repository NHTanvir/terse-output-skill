import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, readSkill, readVersion, readTargets, renderAll } from './lib.mjs';

const distDir = join(ROOT, 'dist');
mkdirSync(distDir, { recursive: true });
const files = renderAll(readSkill().body, readVersion(), readTargets());
for (const [name, content] of Object.entries(files)) {
  writeFileSync(join(distDir, name), content);
  console.log(`wrote dist/${name}`);
}
