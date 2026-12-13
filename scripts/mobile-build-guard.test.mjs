import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { checkEasBuildArgs, verifyStoreBuild } from './mobile-build-guard.mjs';

const app = new URL('../apps/mobile-expo/', import.meta.url);
const require = createRequire(new URL('package.json', app));
const { EasJsonAccessor, EasJsonUtils } = createRequire(require.resolve('eas-cli/bin/run'))('@expo/eas-json');
const eas = EasJsonAccessor.fromProjectPath(fileURLToPath(app));

test('TestFlight debug inherits store signing, numbering and submission, with only the console enabled', async () => {
  const config = await eas.readAsync();
  assert.equal(config.cli.appVersionSource, 'remote');
  assert.equal(config.build['testflight-debug'].extends, 'production');
  const production = await EasJsonUtils.getBuildProfileAsync(eas, 'ios', 'production');
  const debug = await EasJsonUtils.getBuildProfileAsync(eas, 'ios', 'testflight-debug');
  assert.equal(debug.distribution, 'store');
  assert.equal(debug.autoIncrement, true);
  assert.equal(debug.environment, 'preview');
  assert.deepEqual(debug.env, { ...production.env, EXPO_PUBLIC_MOBILE_DEBUG_CONSOLE: '1' });
  const submit = await EasJsonUtils.getSubmitProfileAsync(eas, 'ios', 'testflight-debug');
  assert.deepEqual(submit, await EasJsonUtils.getSubmitProfileAsync(eas, 'ios', 'production'));
  assert.equal(submit.appleTeamId, debug.env.EXPO_APPLE_TEAM_ID);
  assert.equal(submit.bundleIdentifier, require('./app.json').expo.ios.bundleIdentifier);
  assert.ok(submit.ascAppId);
});

test('both resolved production profiles exclude internal settings, including platform overrides', async () => {
  for (const platform of ['ios', 'android']) {
    const production = await EasJsonUtils.getBuildProfileAsync(eas, platform, 'production');
    assert.equal(production.distribution, 'store');
    assert.equal(production.environment ?? 'production', 'production');
    for (const key of ['EXPO_PUBLIC_MOBILE_DEBUG_CONSOLE', 'EXPO_INTERNAL_UPDATES', 'EXPO_PUBLIC_AB_WEBHOOK_URL', 'EXPO_PUBLIC_AB_WEBHOOK_TOKEN']) {
      assert.equal(Object.hasOwn(production.env, key), false, key);
    }
    const preview = await EasJsonUtils.getBuildProfileAsync(eas, platform, 'preview');
    assert.equal(preview.env.EXPO_INTERNAL_UPDATES, '1');
  }
});

test('the two iOS auto-submit commands select different profiles through the guarded launcher', () => {
  const { scripts } = require('../../package.json');
  assert.equal(scripts['mobile:eas:ios:testflight'], 'node scripts/run-mobile-eas.mjs build -p ios --profile production --auto-submit');
  assert.equal(scripts['mobile:eas:ios:testflight:debug'], 'node scripts/run-mobile-eas.mjs build -p ios --profile testflight-debug --auto-submit');
  const launcher = readFileSync(new URL('run-mobile-eas.mjs', import.meta.url), 'utf8');
  assert.match(launcher, /checkEasBuildArgs\(args, process.env\)/);
  assert.match(launcher, /EXPO_NO_DOTENV:\s*'1'/);
});

test('ambient build flags cannot enable internal tools for explicit or default production', () => {
  for (const args of [[], ['--profile', 'production'], ['--profile=production'], ['-e', 'production']]) {
    const build = ['build', '-p', 'ios', ...args, '--auto-submit'];
    assert.doesNotThrow(() => checkEasBuildArgs(build, {}));
    for (const key of ['EXPO_PUBLIC_MOBILE_DEBUG_CONSOLE', 'EXPO_INTERNAL_UPDATES']) {
      assert.throws(() => checkEasBuildArgs(build, { [key]: '1' }), /production/);
    }
  }
  assert.doesNotThrow(() => checkEasBuildArgs(['build', '--profile', 'testflight-debug'], { EXPO_PUBLIC_MOBILE_DEBUG_CONSOLE: '1' }));
  assert.doesNotThrow(() => checkEasBuildArgs(['build', '--profile', 'preview'], { EXPO_INTERNAL_UPDATES: '1' }));
});

test('the EAS worker rejects production overrides and webhook credentials without printing their values', () => {
  assert.equal(require('./package.json').scripts['eas-build-pre-install'], 'node ../../scripts/mobile-build-guard.mjs');
  function run(profile, env) {
    const result = spawnSync(process.execPath, ['../../scripts/mobile-build-guard.mjs'], {
      cwd: app, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], env: { EAS_BUILD_PROFILE: profile, ...env },
    });
    assert.ifError(result.error);
    return result;
  }
  const debug = { EXPO_PUBLIC_MOBILE_DEBUG_CONSOLE: '1', EXPO_PUBLIC_AB_WEBHOOK_TOKEN: 'fake-test-only' };
  assert.equal(run('production', {}).status, 0);
  assert.equal(run('testflight-debug', debug).status, 0);
  assert.equal(run('testflight-debug', { EXPO_INTERNAL_UPDATES: '1' }).status, 1);
  for (const [key, value] of Object.entries({ ...debug, EXPO_INTERNAL_UPDATES: '1', EXPO_PUBLIC_AB_WEBHOOK_URL: 'https://example.invalid/hook' })) {
    const result = run('production', { [key]: value });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /production/);
    assert.doesNotMatch(result.stdout + result.stderr, /fake-test-only|example\.invalid/);
  }
});

test('upload guard rejects other applications, unsigned previews, unfinished builds and wrong platforms', () => {
  const expo = { extra:{eas:{projectId:'own-project'}}, ios:{bundleIdentifier:'own.bundle'}, android:{package:'own.bundle'} };
  const valid = { app:{id:'own-project'}, platform:'IOS', status:'FINISHED', appIdentifier:'own.bundle', distribution:'STORE' };
  assert.equal(verifyStoreBuild(valid,expo,'ios'),'own.bundle');
  assert.throws(() => verifyStoreBuild({ ...valid, buildProfile: 'testflight-debug' }, expo, 'ios'), /production/);
  for (const change of [{app:{id:'another-project'}},{platform:'ANDROID'},{status:'IN_PROGRESS'},{appIdentifier:'another.bundle'},{distribution:'INTERNAL'}])
    assert.throws(() => verifyStoreBuild({...valid,...change},expo,'ios'));
  assert.equal(verifyStoreBuild({...valid,platform:'ANDROID'},expo,'android'),'own.bundle');
});
