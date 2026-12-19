import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, readdir, readFile, writeFile, stat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { APP_HIDDEN_SCENE_IDS, builtInScenes, isSceneVisibleInApp } from '../packages/core/src/daily-scenes.ts';
import { SCENE_ICON_IDS } from '../packages/app/src/scene-icon-assets.ts';
import { bundledWoodfishModel } from './publish-scene-content.mjs';
const root = fileURLToPath(new URL('../', import.meta.url));
const app = path.join(root, 'apps/mobile-expo');
const require = createRequire(path.join(app, 'package.json'));
const parent = path.join(root, 'artifacts');
await mkdir(parent, { recursive: true });
const task = await mkdtemp(path.join(parent, 'eas-archive-'));
const source = path.join(task, 'source');
const npmCli = process.env.npm_execpath;
if (!npmCli) throw Error('Run through npm run mobile:archive:verify so the current npm CLI is reused');
function run(cli, args, cwd) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [cli, ...args], { cwd, env: { ...process.env, CI: '1', EXPO_NO_TELEMETRY: '1' }, stdio: 'inherit' });
    child.on('error', reject);
    child.on('exit', code => code === 0 ? resolve() : reject(Error(`${args.join(' ')} failed: ${code}`)));
  });
}
await run(require.resolve('eas-cli/bin/run'), ['build:inspect', '-p', 'ios', '-s', 'archive', '-o', source], app);
for (const file of ['package-lock.json', 'scripts/prepare-app-assets.mjs', 'scripts/stage-android-widget-covers.mjs', 'content/woodfish/bundled.json',
  'assets/fonts/OFL.txt', 'assets/fonts/nunito-OFL.txt', `assets/${bundledWoodfishModel}`, 'apps/mobile-expo/assets/icon.png',
  'apps/mobile-expo/widget-sync.ts', 'apps/mobile-expo/widgets/TodayWidget.tsx',
  'apps/mobile-expo/plugins/withWidgetSceneVisibility.cjs', 'apps/mobile-expo/plugins/BlessingWidget.swift', 'assets/widgets/today/manifest.json',
  'apps/mobile-expo/plugins/withBlessingWidgets.cjs', 'apps/mobile-expo/modules/blessing-widgets/expo-module.config.json',
  'apps/mobile-expo/modules/blessing-widgets/android/build.gradle',
  'apps/mobile-expo/modules/blessing-widgets/android/src/main/AndroidManifest.xml',
  'apps/mobile-expo/modules/blessing-widgets/android/src/main/java/com/helio/blessingwidgets/TodayRitualWidget.kt',
  'apps/mobile-expo/modules/blessing-widgets/android/src/main/res/xml/blessing_today_widget_info.xml',
  'apps/mobile-expo/modules/blessing-widgets/android/src/main/res/drawable/blessing_widget_generic.xml',
  'packages/core/src/daily-scenes.ts', 'packages/core/src/widgets.ts', 'packages/runtime/src/projected-storage.ts']) {
  if (!(await stat(path.join(source, file))).size) throw Error(`Missing archive input: ${file}`);
}
const previews = JSON.parse(await readFile(path.join(source, 'assets/widgets/today/manifest.json'), 'utf8'));
const visibleSceneIds = builtInScenes.filter(isSceneVisibleInApp).map(scene => scene.id).sort();
if (JSON.stringify(previews.scenes.map(scene => scene.id).sort()) !== JSON.stringify(visibleSceneIds)) {
  throw Error('Archive widget cover manifest does not match visible app scenes');
}
for (const id of SCENE_ICON_IDS) {
  const file = `assets/scene-icons/soft3d/${id}.webp`;
  const expected = createHash('sha256').update(await readFile(path.join(root, file))).digest('hex');
  const actual = createHash('sha256').update(await readFile(path.join(source, file))).digest('hex');
  if (actual !== expected) throw Error(`Archive scene illustration differs: ${file}`);
}
const expectedSourceCovers = new Set();
for (const scene of previews.scenes) for (const size of ['small', 'medium', 'large']) {
  const expected = scene[size].sha256;
  const file = `assets/widgets/today/${scene[size].file}`;
  expectedSourceCovers.add(scene[size].file);
  const actual = createHash('sha256').update(await readFile(path.join(source, file))).digest('hex');
  if (actual !== expected) throw Error(`Archive widget cover differs: ${file}`);
}
for (const size of ['small', 'medium', 'large']) {
  const expected = previews.scenes.find(scene => scene.id === 'woodfish')[size].sha256;
  const name = `generic-${size}.png`;
  const file = `assets/widgets/today/${name}`;
  expectedSourceCovers.add(name);
  const actual = createHash('sha256').update(await readFile(path.join(source, file))).digest('hex');
  if (actual !== expected) throw Error(`Archive generic cover differs: ${file}`);
}
const archivedSourceCovers = (await readdir(path.join(source, 'assets/widgets/today'))).filter(name => name.endsWith('.png'));
if (JSON.stringify(archivedSourceCovers.sort()) !== JSON.stringify([...expectedSourceCovers].sort())) {
  throw Error('Archive widget source directory contains unexpected or missing PNG covers');
}
const androidDrawableDir = path.join(source, 'apps/mobile-expo/modules/blessing-widgets/android/src/main/res/drawable-nodpi');
if (await stat(androidDrawableDir).then(() => true, () => false)) {
  throw Error('Archive should not carry duplicated Android drawable-nodpi widget covers; generate them from assets/widgets/today');
}
await run(npmCli, ['ci'], source);
await run(npmCli, ['run', 'assets:prepare', '-w', '@wbr/mobile'], source);
const expectedAndroidCovers = new Map();
for (const scene of previews.scenes) for (const size of ['small', 'medium', 'large']) {
  expectedAndroidCovers.set(`blessing_preview_${scene.id.replaceAll('-', '_')}_${size}.png`, scene[size].sha256);
}
for (const size of ['small', 'medium', 'large']) {
  const expected = previews.scenes.find(scene => scene.id === 'woodfish')[size].sha256;
  expectedAndroidCovers.set(`blessing_preview_generic_${size}.png`, expected);
}
const generatedAndroidCovers = (await readdir(androidDrawableDir)).filter(name => name.endsWith('.png'));
if (JSON.stringify(generatedAndroidCovers.sort()) !== JSON.stringify([...expectedAndroidCovers.keys()].sort())) {
  throw Error('Generated Android widget cover set does not match visible scenes and generic fallback');
}
for (const [name, expected] of expectedAndroidCovers) {
  const actual = createHash('sha256').update(await readFile(path.join(androidDrawableDir, name))).digest('hex');
  if (actual !== expected) throw Error(`Generated Android widget cover differs: ${name}`);
}
for (const hiddenId of APP_HIDDEN_SCENE_IDS) {
  if (generatedAndroidCovers.some(name => name.startsWith(`blessing_preview_${hiddenId.replaceAll('-', '_')}_`))) {
    throw Error(`Generated Android widget covers must not include hidden scene: ${hiddenId}`);
  }
}
await run(npmCli, ['run', 'mobile:verify'], source);
const evidence = JSON.parse(await readFile(path.join(source, 'artifacts/mobile-verification/latest.json'), 'utf8'));
await writeFile(path.join(parent, 'eas-archive-latest.json'), JSON.stringify({ at: new Date().toISOString(), source, ...evidence }, null, 2) + '\n');
console.log(`EAS upload archive installed and both platforms exported in a clean directory: ${source}`);
