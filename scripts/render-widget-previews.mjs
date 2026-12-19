import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readdir, readFile, realpath, rename, rm, rmdir, writeFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { APP_HIDDEN_SCENE_IDS, builtInScenes, isSceneVisibleInApp, WISH_SCENE_IDS } from '../packages/core/src/daily-scenes.ts';
import { widgetLocalizationOutputs } from './generate-widget-localization.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const androidRoot = 'apps/mobile-expo/modules/blessing-widgets/android/src';
const dimensions = { small: [600, 600], medium: [1280, 600], large: [1200, 1200] };
const sizes = Object.keys(dimensions);
const pngHeader = Buffer.from('89504e470d0a1a0a', 'hex');
const digest = data => createHash('sha256').update(data).digest('hex');
const visibleScenes = builtInScenes.filter(isSceneVisibleInApp);
const json = value => JSON.stringify(value, null, 2) + '\n';
const imageName = (id, size) => id + '-' + size + '.png';
const coverFilenamePattern = /^[a-z0-9-]+-(small|medium|large)\.png$/;

async function readOptional(file) {
  try { return await readFile(file); }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
}

async function readRecord(file) {
  const bytes = await readOptional(file);
  try { return bytes && JSON.parse(bytes); }
  catch (error) { if (!(error instanceof SyntaxError)) throw error; }
}

async function replace(file, bytes) {
  await mkdir(path.dirname(file), { recursive: true });
  const temporary = file + '.' + randomUUID() + '.tmp';
  try {
    await writeFile(temporary, bytes);
    await rename(temporary, file);
  } finally { await rm(temporary, { force: true }); }
}

async function discardStaging(directory, sceneIds) {
  async function directories(parent) {
    try { return (await readdir(parent, { withFileTypes: true })).filter(entry => entry.isDirectory()); }
    catch (error) { if (error.code !== 'ENOENT') throw error; return []; }
  }
  async function removeEmpty(folder) {
    try { await rmdir(folder); }
    catch (error) { if (!['ENOENT', 'ENOTEMPTY', 'EEXIST'].includes(error.code)) throw error; }
  }
  for (const { name: id } of await directories(directory)) {
    if (!sceneIds.has(id) || !/^[a-z0-9-]+$/.test(id)) continue;
    const sceneDirectory = path.join(directory, id);
    const names = new Set(['record.json', ...sizes.map(size => imageName(id, size))]);
    for (const { name: revision } of await directories(sceneDirectory)) {
      if (!/^[a-f0-9]{64}$/.test(revision)) continue;
      const folder = path.join(sceneDirectory, revision);
      for (const entry of await readdir(folder, { withFileTypes: true })) {
        const name = entry.name.replace(/\.[a-f0-9-]{36}\.tmp$/, '');
        if (entry.isFile() && names.has(name)) await rm(path.join(folder, entry.name), { force: true });
      }
      await removeEmpty(folder);
    }
    await removeEmpty(sceneDirectory);
  }
  await removeEmpty(directory);
}

function matchesItem(bytes, item, id, size) {
  const [width, height] = dimensions[size];
  return item?.file === imageName(id, size) && item.webgl === true &&
    item.width === width && item.height === height && bytes?.length >= 24 &&
    bytes.subarray(0, 8).equals(pngHeader) && bytes.readUInt32BE(16) === width &&
    bytes.readUInt32BE(20) === height && item.sha256 === digest(bytes);
}

// Return verified sources per size. A surviving native copy can repair its damaged counterpart.
async function validSources(record, scene, inputRevision, paths) {
  if (record?.id !== scene.id || record.engine !== scene.engine || record.inputRevision !== inputRevision) return;
  const sources = {};
  for (const size of sizes) {
    for (const file of paths(size)) {
      if (matchesItem(await readOptional(file), record[size], scene.id, size)) { sources[size] = file; break; }
    }
    if (!sources[size]) return;
  }
  return { record, sources };
}

// The kernel releases this checkout-specific loopback lock even after a killed render.
export async function withWidgetPreviewLock(directory, run, waitMs = 3_600_000) {
  let canonical = await realpath(directory);
  if (process.platform === 'win32') canonical = canonical.toLowerCase();
  const port = 20000 + parseInt(digest(canonical).slice(0, 8), 16) % 20000;
  const deadline = Date.now() + waitMs;
  let waiting = false;
  while (true) {
    const lock = createServer(socket => socket.destroy());
    try {
      await new Promise((resolve, reject) => {
        lock.once('error', reject);
        lock.listen({ port, host: '127.0.0.1', exclusive: true }, resolve);
      });
    } catch (error) {
      if (error.code !== 'EADDRINUSE') throw error;
      if (Date.now() >= deadline) throw Error('Timed out waiting for widget preview lock on loopback port ' + port);
      if (!waiting) console.log('Waiting for the current widget preview render…');
      waiting = true;
      await delay(Math.min(500, Math.max(0, deadline - Date.now())));
      continue;
    }
    try { return await run(); }
    finally { await new Promise(resolve => lock.close(resolve)); }
  }
}

function catalogOutputs() {
  const outputs = widgetLocalizationOutputs();
  const quote = value => JSON.stringify(value).replaceAll('$', '\\$');
  const resource = (id, size) => `R.drawable.blessing_preview_${id.replaceAll('-', '_')}_${size}`;
  outputs.set(androidRoot + '/main/java/com/helio/blessingwidgets/WidgetCatalog.kt',
    `package com.helio.blessingwidgets\n\n// Generated by scripts/render-widget-previews.mjs; only public bundled metadata.\ninternal object WidgetCatalog {\n  val hiddenSceneIds = setOf(${APP_HIDDEN_SCENE_IDS.map(quote).join(', ')})\n  val scenes = mapOf(\n` +
    builtInScenes.map(scene => `    ${quote(scene.id)} to WidgetScene(${quote(scene.title)}, "${WISH_SCENE_IDS.includes(scene.id) ? 'wish' : 'blessing'}"),`).join('\n') +
    `\n  )\n\n  fun cover(key: String?, size: WidgetCoverSize): Int {\n    val covers = when (key) {\n` +
    visibleScenes.map(scene => `      ${quote(scene.id)} -> intArrayOf(${sizes.map(size => resource(scene.id, size)).join(', ')})`).join('\n') +
    `\n      else -> intArrayOf(${sizes.map(size => resource('generic', size)).join(', ')})\n    }\n    return covers[size.ordinal]\n  }\n}\n`);
  outputs.set(androidRoot + '/test/resources/widget-catalog.json', json(builtInScenes.map(scene => ({
    id: scene.id, title: scene.title, category: WISH_SCENE_IDS.includes(scene.id) ? 'wish' : 'blessing',
  }))));
  return outputs;
}

export async function refreshWidgetPreviews({
  directory = root, catalog = visibleScenes, inputs, capture, metadata = catalogOutputs,
  check = false, all = false,
}) {
  const output = path.join(directory, 'assets/widgets/today');
  const manifestFile = path.join(output, 'manifest.json');
  const manifest = await readRecord(manifestFile);
  const old = new Map((Array.isArray(manifest?.scenes) ? manifest.scenes : []).map(record => [record.id, record]));
  const revisions = await inputs();
  const selected = new Map();
  const pending = [];
  const destinations = (id, size) => [path.join(output, imageName(id, size))];
  const stagingRoot = path.join(directory, 'artifacts/widget-preview-staging');
  const stage = id => path.join(stagingRoot, id, revisions.get(id));

  for (const scene of catalog) {
    if (APP_HIDDEN_SCENE_IDS.includes(scene.id)) throw Error('Hidden scene must not be rendered as a widget preview: ' + scene.id);
    const revision = revisions.get(scene.id);
    if (!/^[a-f0-9]{64}$/.test(revision) || !/^[a-z0-9-]+$/.test(scene.id)) throw Error('Invalid widget preview input for ' + scene.id);
    let found;
    if (!all) {
      found = await validSources(old.get(scene.id), scene, revision, size => destinations(scene.id, size));
      if (!found && !check) {
        found = await validSources(await readRecord(path.join(stage(scene.id), 'record.json')), scene, revision,
          size => [path.join(stage(scene.id), imageName(scene.id, size))]);
      }
    }
    if (found) selected.set(scene.id, found);
    else pending.push(scene);
  }
  if (pending.length) {
    const ids = pending.map(s => s.id).join(', ');
    if (check) throw Error('Widget previews need rendering (' + pending.length + '): ' + ids);
    console.log('Rendering ' + pending.length + ' of ' + catalog.length + ' widget scenes: ' + ids);
    const records = new Map(pending.map(({ id, engine }) => [id, { id, engine, inputRevision: revisions.get(id) }]));
    async function stageImage(scene, size, bytes, item) {
      if (!sizes.includes(size) || !matchesItem(bytes, item, scene.id, size)) throw Error('Invalid widget capture: ' + scene.id + '/' + size);
      await replace(path.join(stage(scene.id), item.file), bytes);
      records.get(scene.id)[size] = item;
    }
    async function stageScene(scene) {
      const record = records.get(scene.id);
      const sources = {};
      for (const size of sizes) {
        if (!record[size]) throw Error('Incomplete widget capture: ' + scene.id + '/' + size);
        sources[size] = path.join(stage(scene.id), record[size].file);
      }
      await replace(path.join(stage(scene.id), 'record.json'), json(record));
      selected.set(scene.id, { record, sources });
    }
    let current;
    try {
      await capture(pending, stageImage, stageScene);
    } finally {
      // A live edit can also interrupt capture. Never reuse mixed images if those inputs are later restored.
      try { current = await inputs(); }
      finally {
        for (const { id } of pending) if (current?.get(id) !== revisions.get(id)) {
          await rm(path.join(stage(id), 'record.json'), { force: true });
        }
      }
    }
    if (catalog.some(({ id }) => current.get(id) !== revisions.get(id)) || current.size !== revisions.size) {
      throw Error('Widget preview inputs changed during capture. Run the renderer again.');
    }
  }

  let changed = 0;
  async function publish(file, contents) {
    const previous = await readOptional(file);
    if (typeof contents === 'string' ? previous?.toString().replaceAll('\r\n', '\n') === contents.replaceAll('\r\n', '\n') : previous?.equals(contents)) return;
    if (check) throw Error('Generated widget output differs: ' + path.relative(directory, file));
    await replace(file, contents);
    changed++;
  }

  const scenes = catalog.map(scene => {
    const entry = selected.get(scene.id);
    if (!entry) throw Error('Missing widget capture: ' + scene.id);
    return entry.record;
  });
  const nativeMetadata = metadata();
  // Publish only after every capture has succeeded, then switch the manifest last.
  for (const record of scenes) {
    for (const size of sizes) {
      const bytes = await readFile(selected.get(record.id).sources[size]);
      if (!matchesItem(bytes, record[size], record.id, size)) throw Error('Widget image changed before publishing: ' + record.id + '/' + size);
      const files = destinations(record.id, size);
      if (record.id === 'woodfish') files.push(...destinations('generic', size));
      for (const file of files) await publish(file, bytes);
    }
  }
  for (const [relative, contents] of nativeMetadata) await publish(path.join(directory, relative), contents);
  // Only filenames owned by the old manifest or stray preview PNGs are candidates for removal.
  for (const id of old.keys()) {
    if (selected.has(id) || !/^[a-z0-9-]+$/.test(id)) continue;
    if (check) throw Error('Removed scene still present in widget manifest: ' + id);
    for (const size of sizes) for (const file of destinations(id, size)) await rm(file, { force: true });
  }
  const expectedImages = new Set([
    ...scenes.flatMap(record => sizes.map(size => imageName(record.id, size))),
    ...(selected.has('woodfish') ? sizes.map(size => imageName('generic', size)) : []),
  ]);
  for (const entry of await readdir(output, { withFileTypes: true }).catch(error => error.code === 'ENOENT' ? [] : Promise.reject(error))) {
    if (!entry.isFile() || !coverFilenamePattern.test(entry.name) || expectedImages.has(entry.name)) continue;
    if (check) throw Error('Unexpected widget preview image: ' + entry.name);
    await rm(path.join(output, entry.name), { force: true });
    changed++;
  }
  const revision = digest(JSON.stringify(scenes));
  await publish(manifestFile, json({ renderer: 'project-threejs-scenes', revision, scenes }));
  if (!check) await discardStaging(stagingRoot, new Set([...old.keys(), ...selected.keys()]));
  console.log('Widget previews ' + (check ? 'checked' : 'ready') + ': ' + scenes.length + ' scenes, ' + pending.length + ' rendered, ' + changed + ' files updated.');
  return { rendered: pending.map(scene => scene.id), changed, revision };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  if (args.some(arg => !['--all', '--check'].includes(arg)) || (args.includes('--check') && args.includes('--all'))) {
    throw Error('Usage: node scripts/render-widget-previews.mjs [--all | --check]');
  }
  const { widgetPreviewInputs } = await import('./widget-preview-inputs.mjs');
  await withWidgetPreviewLock(root, () => refreshWidgetPreviews({
    all: args.includes('--all'), check: args.includes('--check'), inputs: () => widgetPreviewInputs({ scenes: visibleScenes }),
    capture: async (...captureArgs) => (await import('./widget-preview-capture.mjs')).captureWidgetScenes(...captureArgs),
  }));
}
