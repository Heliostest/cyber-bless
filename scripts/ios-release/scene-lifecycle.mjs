import { execFileSync } from 'node:child_process';

export function readIOSInfoPlist(source) {
  const file = typeof source === 'string' ? source : '-';
  const json = execFileSync('/usr/bin/plutil', ['-convert', 'json', '-o', '-', '--', file], {
    encoding: 'utf8',
    input: typeof source === 'string' ? undefined : source,
  });
  return JSON.parse(json);
}

export function assertIOSSceneLifecycle(info, label) {
  const configurations = info?.UIApplicationSceneManifest?.UISceneConfigurations?.UIWindowSceneSessionRoleApplication;
  if (!Array.isArray(configurations) || configurations.length === 0 ||
      !configurations.every(scene => typeof scene?.UISceneDelegateClassName === 'string' && /^[^\s]+$/.test(scene.UISceneDelegateClassName))) {
    throw Error(`${label} lacks a configured UIKit UIScene delegate for application windows.`);
  }
  return configurations.map(scene => scene.UISceneDelegateClassName);
}
