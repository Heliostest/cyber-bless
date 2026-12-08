import { spawn } from 'node:child_process';
import { watch } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = fileURLToPath(new URL('../', import.meta.url));
const workspaces = ['app', 'scenes', 'scene-runtime', 'gestures', 'shared', 'content', 'core', 'i18n', 'runtime'];
const watchedScripts = new Set(['widget-preview-capture.mjs', 'widget-preview-inputs.mjs', 'vite-rapier-wasm.mjs',
  'render-widget-previews.mjs', 'scene-testing-revisions.mjs', 'publish-scene-content.mjs', 'generate-widget-localization.mjs']);
const generated = new Set(['scene-testing-revisions.generated.ts', 'asset-paths.generated.ts', 'widget-copy-revision.generated.ts']);

/** Dev servers run the same one-shot CLI as manual regeneration. Edits arriving
 * during a capture schedule one more pass using the newly saved inputs. */
export function watchWidgetPreviews(root = projectRoot) {
  const watchers = [];
  let timer, child, pending = false, closed = false;

  function run() {
    if (closed || child) return;
    pending = false;
    child = spawn(process.execPath, [path.join(root, 'scripts/render-widget-previews.mjs')], {
      cwd: root, windowsHide: true, stdio: ['ignore', 'inherit', 'inherit'],
    });
    child.on('error', error => console.error('[widget previews]', error.message));
    child.once('close', code => {
      child = undefined;
      if (closed) return;
      if (code !== 0) console.error('[widget previews] Sync failed. See the render output above.');
      if (pending) schedule();
    });
  }

  function schedule() {
    pending = true;
    clearTimeout(timer);
    timer = setTimeout(run, 750);
    timer.unref();
  }

  function listen(directory, recursive, accepts) {
    const watcher = watch(path.join(root, directory), { recursive, persistent: false }, (_event, name) => {
      if (!name || accepts(name.replaceAll('\\', '/'))) schedule();
    });
    watchers.push(watcher);
  }

  // Watch parent directories of individual files so editor atomic renames still trigger updates.
  listen('.', false, name => name === 'package-lock.json');
  for (const workspace of workspaces) {
    listen(`packages/${workspace}`, false, name => name === 'package.json');
    listen(`packages/${workspace}/src`, true, name =>
      !/(?:\.test|\.spec)\.[^.]+$/.test(name) && !generated.has(name) && !(workspace === 'content' && name === 'bundled.ts'));
  }
  listen('scripts', false, name => watchedScripts.has(name));
  listen('scripts/widget-preview', true, () => true);
  listen('assets/environments', true, name => /\.(?:glb|hdr)$/i.test(name));
  listen('content/woodfish', true, () => true);
  listen('assets/woodfish', true, name => /\.glb$/i.test(name));

  function stop() {
    closed = true;
    clearTimeout(timer);
    for (const watcher of watchers) watcher.close();
    child?.kill();
    process.off('exit', stop);
  }
  process.once('exit', stop);
  schedule();
  return stop;
}
