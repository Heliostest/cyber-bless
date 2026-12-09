const fs = require('node:fs');
const path = require('node:path');
const { withDangerousMod, withXcodeProject } = require('expo/config-plugins');
const { APP_HIDDEN_SCENE_IDS } = require('../../../packages/core/src/daily-scenes.ts');

const marker = '// Blessing native widget card v1';
const hostView = '      WidgetsEntryView(entry: entry)';
const provider = 'WidgetsTimelineProvider(name: name)';

function adaptWidgetSource(source) {
  if (source.includes(marker)) return source;
  if (source.split(hostView).length !== 2 || source.split(provider).length !== 2 ||
      !source.includes('.configurationDisplayName(') || !source.includes('.description(')) {
    throw Error('Unsupported Expo Widgets SDK57 template: the native card requires review.');
  }
  const copy = JSON.parse(fs.readFileSync(path.join(__dirname, '../widget-copy.generated.json'), 'utf8'));
  const titles = Object.fromEntries(Object.entries(copy.titles).map(([locale, catalog]) => [
    locale, Object.fromEntries(Object.entries(catalog).filter(([id]) => !APP_HIDDEN_SCENE_IDS.includes(id))),
  ]));
  const native = Object.fromEntries(Object.entries(copy.native).map(([locale, catalog]) => [
    locale, Object.fromEntries(Object.entries(catalog).filter(([id]) => id.startsWith('native.widget.'))),
  ]));
  const card = fs.readFileSync(path.join(__dirname, 'BlessingWidget.swift'), 'utf8')
    .replace('__BLESSING_WIDGET_COPY__', Buffer.from(JSON.stringify({ native, titles }), 'utf8').toString('base64'));
  const catalog = 'BlessingWidgetCatalog.shared';
  const locale = catalog + '.localization(for: "system", tags: Locale.preferredLanguages).language';
  return source.replace('import SwiftUI', 'import SwiftUI\nimport Foundation\nimport ImageIO')
    .replace(provider, 'BlessingWidgetProvider()')
    .replace(hostView, '      BlessingWidgetCard(entry: entry)')
    .replace(/\.configurationDisplayName\([^\n]+\)/, '.configurationDisplayName(Text(verbatim: ' + catalog + '.text("native.widget.name", ' + locale + ')))')
    .replace(/\.description\([^\n]+\)/, '.description(Text(verbatim: ' + catalog + '.text("native.widget.description", ' + locale + ')))') +
    '\n' + marker + '\n' + card;
}

// Register before expo-widgets because dangerous mods run in reverse order.
const targetName = 'ExpoWidgetsTarget';
const bundleName = 'BlessingWidgetCovers.bundle';

function stageWidgetCovers(targetDirectory) {
  const source = path.join(__dirname, '../../../assets/widgets/today');
  const manifest = JSON.parse(fs.readFileSync(path.join(source, 'manifest.json'), 'utf8'));
  const destination = path.join(targetDirectory, bundleName);
  fs.mkdirSync(destination, { recursive: true });
  const expected = new Set(['Info.plist']);
  const sizes = ['small', 'medium', 'large'];
  for (const id of [...manifest.scenes.map(s => s.id), 'generic']) {
    if (!/^[a-z0-9-]+$/.test(id)) throw Error('Invalid widget resource ID: ' + id);
    for (const size of sizes) {
      const file = id + '-' + size + '.png';
      expected.add(file);
      fs.copyFileSync(path.join(source, file), path.join(destination, file));
    }
  }
  // This directory is generated exclusively for the extension. Remove an obsolete generated cover on repeat prebuild.
  for (const file of fs.readdirSync(destination)) {
    if (!expected.has(file) && /^[a-z0-9-]+-(small|medium|large)\.png$/.test(file)) fs.unlinkSync(path.join(destination, file));
  }
  const plist = require('@expo/plist').default;
  fs.writeFileSync(path.join(destination, 'Info.plist'), plist.build({ CFBundleIdentifier: 'com.helio.cyberbless.widget-covers',
    CFBundleName: 'BlessingWidgetCovers', CFBundlePackageType: 'BNDL', CFBundleInfoDictionaryVersion: '6.0', CFBundleVersion: '1' }));
  return destination;
}

function attachWidgetCovers(project) {
  const target = project.findTargetKey(targetName);
  const group = project.findPBXGroupKey({ name: targetName });
  if (!target || !group) throw Error('Expo Widget extension target or source group is absent');
  const targetPhases = project.pbxNativeTargetSection()[target].buildPhases;
  if (!targetPhases.some(ref => ref.comment === 'Resources')) project.addBuildPhase([], 'PBXResourcesBuildPhase', 'Resources', target);
  const phase = project.pbxResourcesBuildPhaseObj(target);
  if (phase.files.some(ref => ref.comment === bundleName + ' in Resources')) return;
  const bundle = project.addFile(bundleName, group);
  if (!bundle) throw Error('Cannot add widget covers to the extension Resources phase');
  bundle.target = target;
  bundle.uuid = project.generateUuid();
  bundle.group = 'Resources';
  project.addToPbxBuildFileSection(bundle);
  project.addToPbxResourcesBuildPhase(bundle);
}

module.exports = function withWidgetSceneVisibility(config) {
  if (!require('expo-widgets/package.json').version.startsWith('57.')) throw Error('Unsupported Expo Widgets SDK template');
  config = withXcodeProject(config, mod => { attachWidgetCovers(mod.modResults); return mod; });
  return withDangerousMod(config, ['ios', async config => {
    const directory = path.join(config.modRequest.platformProjectRoot, 'ExpoWidgetsTarget');
    const file = path.join(directory, 'BlessingToday.swift');
    fs.writeFileSync(file, adaptWidgetSource(fs.readFileSync(file, 'utf8')));
    stageWidgetCovers(directory);
    const plist = require('@expo/plist').default;
    const infoPath = path.join(directory, 'Info.plist');
    const info = plist.parse(fs.readFileSync(infoPath, 'utf8'));
    info.CFBundleLocalizations = ['zh-Hans', 'zh-Hant', 'en', 'ja', 'ko', 'es', 'pt', 'fr'];
    fs.writeFileSync(infoPath, plist.build(info));
    return config;
  }]);
};
module.exports.adaptWidgetSource = adaptWidgetSource;
module.exports.stageWidgetCovers = stageWidgetCovers;
module.exports.attachWidgetCovers = attachWidgetCovers;
