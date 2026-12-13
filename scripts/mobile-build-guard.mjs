import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

// Check both the invoking shell and the EAS worker, where project/account
// variables have been merged with the selected profile. Never log their values.
export function assertMobileBuildEnvironment(profile, env) {
  if (profile !== 'production' && profile !== 'testflight-debug') return;
  if (env.EXPO_INTERNAL_UPDATES === '1') {
    throw Error(`EXPO_INTERNAL_UPDATES must be disabled for ${profile}`);
  }
  if (profile === 'production') {
    if (env.EXPO_PUBLIC_MOBILE_DEBUG_CONSOLE === '1') {
      throw Error('EXPO_PUBLIC_MOBILE_DEBUG_CONSOLE must be disabled for production');
    }
    if (env.EXPO_PUBLIC_AB_WEBHOOK_URL || env.EXPO_PUBLIC_AB_WEBHOOK_TOKEN) {
      throw Error('Remove A/B webhook variables from the production build environment');
    }
  }
}

export function checkEasBuildArgs(args, env) {
  if (args[0] !== 'build') return;
  const { values: { profile } } = parseArgs({
    args: args.slice(1), strict: false,
    options: { profile: { type: 'string', short: 'e', default: 'production' } },
  });
  assertMobileBuildEnvironment(profile, env);
}

// eas-build-pre-install runs before dependencies are available.
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  assertMobileBuildEnvironment(process.env.EAS_BUILD_PROFILE ?? 'production', process.env);
}

export function verifyStoreBuild(build, expo, platform) {
  if (build.buildProfile === 'testflight-debug') {
    throw Error('TestFlight debug builds cannot use the production submit script');
  }
  const identifier = platform === 'ios' ? expo.ios.bundleIdentifier : expo.android.package;
  if (build.app?.id !== expo.extra.eas.projectId || build.platform?.toLowerCase() !== platform ||
      build.status !== 'FINISHED' || build.appIdentifier !== identifier || build.distribution !== 'STORE') {
    throw Error('Build does not match the configured app, platform, finished state or store distribution');
  }
  return identifier;
}
