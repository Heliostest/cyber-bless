import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { builtInScenes, isSceneVisibleInApp } from '../packages/core/src/daily-scenes.ts';
import { DEFAULT_TREE_METHOD } from '../packages/scene-runtime/src/environment-defaults.ts';
import { getEnvironmentProfile } from '../packages/scene-runtime/src/environment-profiles.ts';
import { resolveTreeModelSet } from '../packages/scene-runtime/src/tree-models.ts';
import { getSceneTreeDefault } from '../packages/scene-runtime/src/tree-profiles.ts';
import { bundledWoodfishModel } from './publish-scene-content.mjs';
import { computeSceneTestingRevisions } from './scene-testing-revisions.mjs';

const projectRoot = fileURLToPath(new URL('../', import.meta.url));
const engineRegistry = 'packages/app/src/scene-engines.ts';
const moduleRegistry = 'packages/scenes/src/registry.ts';
const woodfishContent = 'packages/app/src/content.tsx';

// A registry imports the entire catalog. Only its selected branch and the
// modules loaded by that branch are inputs to a particular screenshot.
async function loaderBranches(root, file) {
  const source = (await readFile(path.join(root, file), 'utf8')).replace(/\r\n?/g, '\n');
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
  const branches = new Map();
  function visit(node) {
    const key = file === engineRegistry && ts.isPropertyAssignment(node) ? node.name
      : file === moduleRegistry && ts.isCaseClause(node) ? node.expression : null;
    if (key && ts.isStringLiteralLike(key)) {
      const roots = [];
      function findImport(child) {
        if (ts.isCallExpression(child) && child.expression.kind === ts.SyntaxKind.ImportKeyword) {
          const specifier = child.arguments[0];
          if (!ts.isStringLiteralLike(specifier) || !specifier.text.startsWith('.')) {
            throw Error(`Unsupported widget scene loader: ${file} ${key.text}`);
          }
          roots.push(path.posix.join(path.posix.dirname(file), specifier.text));
        }
        ts.forEachChild(child, findImport);
      }
      findImport(node);
      if (roots.length) branches.set(key.text, { source: node.getText(tree), roots });
    } else ts.forEachChild(node, visit);
  }
  visit(tree);
  return branches;
}

async function stylesheets(root, entry, files = new Set()) {
  if (files.has(entry)) return files;
  files.add(entry);
  const css = await readFile(path.join(root, entry), 'utf8');
  for (const match of css.matchAll(/@import\s+(?:url\(\s*)?["'](\.[^"']+)["']/g)) {
    await stylesheets(root, path.posix.join(path.posix.dirname(entry), match[1]), files);
  }
  return files;
}

function environmentAssets(id) {
  const profile = getEnvironmentProfile(id);
  if (!profile) return [];
  const sky = profile.night ? 'kloppenheim-02-night-1k.hdr' : 'kloppenheim-06-sky-1k.hdr';
  const trees = resolveTreeModelSet(DEFAULT_TREE_METHOD, getSceneTreeDefault(id));
  return ['assets/environments/' + sky, ...Object.values(trees).map(file => 'assets/environments/trees/' + file)];
}

/** A fresh calculation uses authored files on disk, including uncommitted changes. */
export async function widgetPreviewInputs({ root = projectRoot, scenes = builtInScenes.filter(isSceneVisibleInApp) } = {}) {
  const [engines, modules, css, lock] = await Promise.all([
    loaderBranches(root, engineRegistry), loaderBranches(root, moduleRegistry),
    stylesheets(root, 'packages/app/src/style.css'), readFile(path.join(root, 'package-lock.json'), 'utf8'),
  ]);
  const externalVersions = Object.fromEntries(Object.entries(JSON.parse(lock).packages)
    .filter(([key]) => /^node_modules\/(?:@[^/]+\/)?[^/]+$/.test(key))
    .map(([key, value]) => [key.slice('node_modules/'.length), { version: value.version, integrity: value.integrity }]));

  const configured = scenes.map(({ id, engine }) => {
    const loader = engines.get(engine);
    const module = modules.get(id);
    const woodfish = engine === 'woodfish@1';
    if (!loader || (!woodfish && !module)) throw Error(`Missing widget scene loader: ${id} (${engine})`);
    return {
      id, metadata: { engine, loader: loader.source, module: module?.source },
      roots: [...loader.roots, ...(woodfish
        ? [woodfishContent, 'scripts/publish-scene-content.mjs', 'content/woodfish/bundled.json', `assets/${bundledWoodfishModel}`]
        : [...module.roots, 'packages/scenes/src/scene-localization.ts']), ...environmentAssets(id)],
    };
  });
  // The capture entry imports woodfish content alongside the procedural
  // engines. Split off the capture-only graph so woodfish assets stay local.
  const captureFiles = new Set();
  const shared = await computeSceneTestingRevisions({
    root, scenes: [{ id: 'capture' }], externalVersions,
    sharedRoots: ['scripts/widget-preview/scene.ts', 'scripts/widget-preview-capture.mjs', 'packages/scene-runtime/src/index.ts'],
    sharedLeafRoots: ['scripts/widget-preview/index.html', ...css],
    barriers: [woodfishContent, 'scripts/publish-scene-content.mjs', 'packages/scene-runtime/src/asset-paths.generated.ts'],
    assetsForScene: (_scene, files) => { for (const file of files) captureFiles.add(file); return []; },
  });
  const revisions = await computeSceneTestingRevisions({
    root, externalVersions, barriers: [...captureFiles, 'packages/scene-runtime/src/asset-paths.generated.ts', 'packages/content/src/bundled.ts'],
    scenes: configured.map(scene => ({ ...scene, metadata: { ...scene.metadata, capture: shared.capture } })),
  });
  return new Map(Object.entries(revisions));
}
