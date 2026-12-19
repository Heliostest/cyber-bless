import { createRequire } from 'node:module';
import { readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { stageAndroidWidgetCovers } = require('../apps/mobile-expo/plugins/withWidgetSceneVisibility.cjs');

export function stageAndroidCovers(targetDirectory) {
  return stageAndroidWidgetCovers(targetDirectory);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const target = process.argv[2] ? path.resolve(process.argv[2]) : undefined;
  const destination = stageAndroidCovers(target);
  const count = readdirSync(destination).filter(name => name.endsWith('.png')).length;
  console.log(`Staged ${count} Android widget cover drawables from assets/widgets/today.`);
}
