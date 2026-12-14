import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, chmod, link, rm, realpath } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import webhook from './ab-webhook.cjs';
import { releaseBundleSettings } from './internal-update-mode.mjs';

const require = createRequire(import.meta.url);
const fixture = 'fixture-only-12345678';
const root = fileURLToPath(new URL('../../apps/mobile-expo/', import.meta.url));

test('token file is single-line, private, and errors never reveal file content', async t => {
  const dir = await realpath(await mkdtemp(path.join(os.tmpdir(), 'ab-test-')));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const file = path.join(dir, 'token');
  const reject = () => assert.throws(() => webhook.readToken(file),
    error => /private single-line/.test(error.message) && !error.message.includes(fixture));
  reject();
  for (const raw of ['', '  ', fixture + '\nsecond-line', fixture + ' ', fixture + '\0', '\uFEFF' + fixture]) {
    await writeFile(file, raw, { mode: 0o600 });
    reject();
  }
  for (const ending of ['', '\n', '\r\n']) {
    await writeFile(file, fixture + ending);
    assert.equal(webhook.readToken(file), fixture);
  }
  if (process.getuid) {
    await chmod(file, 0o644);
    reject();
    await chmod(file, 0o600);
  }
  await link(file, path.join(dir, 'alias'));
  reject();
});

test('only the Mac internal iOS console gets both bindings through the real Expo transformer', async t => {
  const temp = await mkdtemp(path.join(os.tmpdir(), 'ab-hermes-'));
  t.after(() => rm(temp, { recursive: true, force: true }));
  const platform = { win32: 'win64-bin/hermesc.exe', darwin: 'osx-bin/hermesc', linux: 'linux64-bin/hermesc' };
  const hermes = path.resolve(root, '../../node_modules/hermes-compiler/hermesc', platform[process.platform]);
  const keys = ['WBR_MAC_AB_INTERNAL', 'EXPO_PUBLIC_MOBILE_DEBUG_CONSOLE', 'EXPO_INTERNAL_UPDATES',
    'EXPO_NO_DOTENV', 'EXPO_PUBLIC_AB_WEBHOOK_TOKEN', 'EXPO_PUBLIC_AB_WEBHOOK_URL'];
  const configPath = require.resolve('../../apps/mobile-expo/metro.config.js');
  t.after(() => { delete require.cache[configPath]; });
  for (const key of keys) {
    const before = process.env[key];
    t.after(() => { if (before === undefined) delete process.env[key]; else process.env[key] = before; });
    delete process.env[key];
  }
  const filename = path.join(root, 'MobileDebugConsole.tsx');
  const input = { filename, src: readFileSync(filename, 'utf8'),
    options: { platform: 'ios', dev: false, projectRoot: root, enableBabelRCLookup: true } };
  for (const internalUpdates of [true, false]) {
    const flags = releaseBundleSettings({ internalUpdates });
    assert.ok(flags.every(item => !/WEBHOOK|http|fixture/i.test(item)));
    for (const flag of flags) {
      const [key, value] = flag.split('=');
      process.env[key] = value;
    }
    delete require.cache[configPath];
    const config = require(configPath);
    const transformer = require(config.transformer.babelTransformerPath);
    let reads = 0;
    const load = () => { reads++; return fixture; };
    const transform = args => {
      const { ast } = transformer.transform(args, load);
      const { code } = require('@babel/generator').default(ast);
      const out = path.join(temp, 'console.hbc');
      execFileSync(hermes, ['-O', '-emit-binary', '-out', out, '-'], { input: code, windowsHide: true });
      return readFileSync(out);
    };
    const native = transform(input);
    assert.equal(reads, internalUpdates ? 1 : 0);
    assert.equal(native.includes(fixture), internalUpdates);
    assert.equal(native.includes('https://ab.heliosoft.win/'), internalUpdates);
    assert.equal(process.env.EXPO_PUBLIC_AB_WEBHOOK_TOKEN, undefined);
    assert.deepEqual(webhook.verifyBundle(native, internalUpdates, load),
      { debugConsoleEnabled: internalUpdates, webhookVerified: true });
    if (!internalUpdates) {
      assert.equal(reads, 0);
      continue;
    }
    assert.deepEqual(config.cacheStores, []);
    const web = transform({ ...input, options: { ...input.options, platform: 'web' } });
    assert.ok(!web.includes(fixture) && !web.includes(webhook.endpoint));
    assert.equal(reads, 2);
    assert.throws(() => transform({ ...input, src: 'export const disabled = true' }), /bindings/);
    process.env.EXPO_PUBLIC_MOBILE_DEBUG_CONSOLE = '0';
    assert.throws(() => transform(input), /console enabled/);
  }
});

test('signed bundle check rejects wrong mode, missing or changed credentials without disclosure', () => {
  const load = () => fixture;
  const check = (contents, enabled) => assert.throws(() => webhook.verifyBundle(Buffer.from(contents), enabled, load),
    error => /frozen A\/B/.test(error.message) && !error.message.includes(fixture));
  check(webhook.endpoint + fixture, false);
  check(webhook.endpoint + 'other', true);
  check(fixture, true);
  check('', true);
});
