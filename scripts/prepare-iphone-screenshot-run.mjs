import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = fileURLToPath(new URL('../', import.meta.url));
const sourceTag = process.env.WBR_SCREENSHOT_SOURCE_TAG;
const output = process.argv[2];
const selected = process.argv.slice(3);
const samples = {
  'zh-Hans': ['和家人去公园走走', '把准备好的想法说清楚', '每天留一点时间阅读'],
  'zh-Hant': ['和家人到公園走走', '把準備好的想法說清楚', '每天留一點時間閱讀'],
  'en-US': ['Take a walk with my family', 'Share my ideas with confidence', 'Make a little time to read every day'],
  ja: ['家族と公園を散歩する', '考えたことを落ち着いて伝える', '毎日本を読む時間をつくる'],
  ko: ['가족과 공원 산책하기', '준비한 생각을 차분히 전하기', '매일 잠깐이라도 책 읽기'],
  'es-ES': ['Pasear por el parque en familia', 'Expresar mis ideas con calma', 'Reservar un rato para leer cada día'],
  'pt-BR': ['Passear no parque com a família', 'Compartilhar minhas ideias com calma', 'Reservar um tempo para ler todo dia'],
  'fr-FR': ['Me promener au parc en famille', 'Présenter mes idées sereinement', 'Me réserver un moment pour lire chaque jour'],
};
const appLocales = { 'en-US': 'en', 'es-ES': 'es', 'pt-BR': 'pt', 'fr-FR': 'fr' };
assert.ok(output && selected.length && selected.every(locale => Object.hasOwn(samples, locale)),
  'Usage: node scripts/prepare-iphone-screenshot-run.mjs output locale [locale ...]');
await mkdir(output, { recursive: true });

const bundled = await build({
  absWorkingDir: root,
  stdin: { contents: "export * from './packages/core/src/index.ts'; export { builtInScenes, WISH_SCENE_IDS, isSceneVisibleInApp } from './packages/core/src/daily-scenes.ts';", resolveDir: root, loader: 'ts' },
  bundle: true, write: false, platform: 'node', format: 'esm', logLevel: 'silent',
});
const core = await import('data:text/javascript;base64,' + Buffer.from(bundled.outputFiles[0].contents).toString('base64'));
const saveKey = 'cyber-bless:personal:v1';
const valueFilename = createHash('md5').update(saveKey, 'utf8').digest('hex');
const previousDay = new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString().slice(0, 10);
const at = minute => previousDay + 'T12:' + String(minute).padStart(2, '0') + ':00.000Z';
const opening = ['woodfish', 'furin-wind-chime', 'crane'];
const categories = ['life', 'work', 'study'];

function fictionalSave(locale, wishTitles) {
  let state = core.restore(null, { locale, sound: false, haptics: false, reducedMotion: true });
  const dispatch = action => { state = core.reduce(state, action); };
  dispatch({ type: 'settings.locale', value: locale });
  dispatch({ type: 'opening.start', sceneIds: opening });
  opening.forEach((id, index) => {
    const entry = core.builtInScenes.find(scene => scene.id === id && core.isSceneVisibleInApp(scene));
    assert.ok(entry, 'Missing visible scene ' + id);
    const { title, engine, revision, manifestUrl } = entry;
    dispatch({ type: 'scene.visit', entry: { id, title, engine, revision, manifestUrl }, at: at(index) });
    dispatch({ type: 'scene.progress', id, progress: core.sceneStepCount(entry), ...(id === 'woodfish' ? { strikes: 18 } : {}) });
    dispatch({ type: 'opening.collect', sceneId: id, at: at(index + 4) });
  });
  dispatch({ type: 'opening.finish', day: previousDay, at: at(12) });
  wishTitles.forEach((title, index) => {
    dispatch({ type: 'wish.create', id: 'sample-wish-' + index, title, intention: '', category: categories[index], returnMethod: 'kindness', at: at(20 + index) });
  });
  dispatch({ type: 'wish.realize', id: 'sample-wish-1', at: at(26) });
  dispatch({ type: 'wish.realize', id: 'sample-wish-0', at: at(27) });
  dispatch({ type: 'wish.fulfill', id: 'sample-wish-0', method: 'kindness', noteId: 'sample-note-0', text: wishTitles[0], at: at(28) });
  assert.equal(state.settings.locale, locale);
  assert.equal(state.opening.status, 'complete');
  assert.equal(state.collectibles.filter(item => item.kind === 'scene').length, 3);
  assert.equal(state.wishes.length, wishTitles.length);
  const raw = JSON.stringify(state, null, 2) + '\n';
  assert.deepEqual(core.restore(raw), state);
  assert.ok(raw.length > 1024, 'The native fixture uses the large-value AsyncStorage representation.');
  return raw;
}

const escapeRegex = text => text.replace(/[.*+?^$\{\}()|[\]\\]/g, '\\$&');
const exact = text => '^' + escapeRegex(text) + '$';
const startsWith = text => '^' + escapeRegex(text) + '.*$';
for (const locale of selected) {
  const appLocale = appLocales[locale] ?? locale;
  const catalog = Object.assign({}, ...await Promise.all(['app', 'scenes', 'common'].map(async group => {
    const file = `packages/i18n/src/catalogs/${appLocale}/${group}.json`;
    const data = sourceTag
      ? execFileSync('git', ['show', `${sourceTag}:${file}`], { cwd: root, encoding: 'utf8' })
      : await readFile(path.join(root, file), 'utf8');
    return JSON.parse(data);
  })));
  const label = key => {
    assert.ok(catalog[key], 'Missing screenshot selector ' + locale + '/' + key);
    return catalog[key];
  };
  const check = (value, timeout = 25000) => '- extendedWaitUntil:\n    visible: ' + JSON.stringify(exact(value)) + '\n    timeout: ' + timeout;
  const tap = value => '- tapOn: ' + JSON.stringify(exact(value));
  const tab = (key, heading, x) => [
    '- tapOn:', '    text: ' + JSON.stringify(exact(label(key))),
    '    retryTapIfNoChange: true', '    optional: true', '- waitForAnimationToEnd',
    '- runFlow:', '    when:', '      notVisible: ' + JSON.stringify(exact(label(heading))),
    '    commands:', '      - tapOn:', '          point: "' + x + '%,91%"',
    '          retryTapIfNoChange: true', check(label(heading)),
  ].join('\n');
  const screenshot = view => '- takeScreenshot: "${CAPTURE_OUTPUT}/' + view + '"';
  const saving = JSON.stringify(exact(label('app.App.6bdb443509')));
  const saveFailed = JSON.stringify(exact(label('app.App.520b00e114')));
  const retrySave = JSON.stringify(exact(label('app.App.917e750405')));
  const waitForSaving = [
    '- extendedWaitUntil:', '    notVisible: ' + saving, '    timeout: 10000',
    '- runFlow:', '    when:', '      visible: ' + saveFailed,
    '    commands:', '      - tapOn:', '          text: ' + retrySave,
    '- extendedWaitUntil:', '    notVisible: ' + saveFailed, '    timeout: 10000',
    '- extendedWaitUntil:', '    notVisible: ' + saving, '    timeout: 10000',
  ].join('\n');
  const scrollTo = value => {
    const selector = JSON.stringify(startsWith(value));
    return [
      '- scrollUntilVisible:', '    element:', '      text: ' + selector,
      '    direction: DOWN', '    centerElement: true', '    timeout: 15000',
      '- waitForAnimationToEnd',
      '- tapOn:', '    text: ' + selector, '    retryTapIfNoChange: true',
    ].join('\n');
  };
  const flow = [
    'appId: com.helio.cyberbless', '---', check(label('app.home.b3316549e4'), 75000),
    '- waitForAnimationToEnd', waitForSaving, screenshot('01-today'),
    tab('app.App.af9bcac427', 'app.pages.2ee4af5d58', 39), waitForSaving, screenshot('02-wishes'),
    tab('app.App.5c9cf5e0dd', 'app.home.b3316549e4', 16), scrollTo(label('scene.furin-wind-chime.title.58a5465b')),
    check(label('scene.close-inspection.action.3fc7e0e1')), waitForSaving,
    '- waitForAnimationToEnd', screenshot('03-windchime'),
    tap(label('app.App.572cf45ba4')), scrollTo(label('scene.crane.title.d9dc79bc')),
    check(label('scene.crane.scene.foldTap.3d402fbf')), waitForSaving, '- waitForAnimationToEnd', screenshot('04-crane'),
    tap(label('app.App.572cf45ba4')), tab('app.App.9faac7ca6c', 'app.pages.9d310664e5', 62),
    '- waitForAnimationToEnd', waitForSaving, screenshot('05-world'),
  ].join('\n') + '\n';
  const directory = path.join(output, locale);
  await mkdir(directory, { recursive: true });
  await writeFile(path.join(directory, 'capture.yaml'), flow);
  await writeFile(path.join(directory, 'manifest.json'), JSON.stringify({ [saveKey]: null }) + '\n');
  let fixture;
  try { fixture = fictionalSave(appLocale, samples[locale]); }
  catch (error) { throw Error(`${locale} screenshot fixture: ${error.message}`); }
  await writeFile(path.join(directory, valueFilename), fixture);
}
