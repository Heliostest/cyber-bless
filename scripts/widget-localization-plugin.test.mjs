import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';
const require = createRequire(import.meta.url);
const { adaptWidgetSource } = require('../apps/mobile-expo/plugins/withWidgetSceneVisibility.cjs');

test('release card reads the Expo timeline and trusted localized titles without a persisted JS layout', () => {
  const template = 'import SwiftUI\ninternal import ExpoWidgets\nStaticConfiguration(kind: name, provider: WidgetsTimelineProvider(name: name)) { entry in\n      WidgetsEntryView(entry: entry)\n    }\n    .configurationDisplayName("Today")\n    .description("Today")';
  const adapted = adaptWidgetSource(template);
  assert.match(adapted, /BlessingWidgetCard\(entry: entry\)/);
  assert.match(adapted, /__expo_widgets_BlessingToday_timeline/);
  assert.match(adapted, /Locale\.preferredLanguages/);
  assert.match(adapted, /entry\.fields\["localePreference"\]/);
  assert.doesNotMatch(adapted, /WidgetsDynamicView|WidgetsEntryView|evaluateLayout\(|__expo_widgets_BlessingToday_layout/);
  assert.ok(adapted.includes('containerBackground(for: .widget)'));
  assert.ok(adapted.includes('CGImageSourceCreateThumbnailAtIndex'));
  const payload = adapted.match(/let data = Data\(base64Encoded: "([^"]+)"\)!/)[1];
  const localized = JSON.parse(Buffer.from(payload, 'base64'));
  assert.equal(localized.titles.en.crane, 'Fold a Paper Crane');
  assert.equal(localized.titles.en['paper-pinwheel'], undefined);
  assert.equal(Object.keys(localized.titles).length, 8);
  assert.equal(adaptWidgetSource(adapted), adapted);
});

test('unsupported upstream source fails explicitly instead of silently losing the native card', () => {
  assert.throws(() => adaptWidgetSource('struct ChangedTemplate {}'), /Unsupported Expo Widgets SDK57 template/);
});

test('real Expo prebuild adds the cover bundle to the extension resource phase only, including repeated generation', async () => {
  const path = require('node:path');
  const tar = require('tar');
  const template = path.join(path.dirname(require.resolve('expo/package.json')), 'template.tgz');
  const chunks = [];
  await tar.t({ file: template, onReadEntry(entry) {
    if (entry.path === 'package/ios/HelloWorld.xcodeproj/project.pbxproj') entry.on('data', data => chunks.push(data));
  } });
  const project = require('xcode').project('project.pbxproj');
  project.hash = require('xcode/lib/parser/pbxproj').parse(Buffer.concat(chunks).toString());
  const expo = path.dirname(require.resolve('expo-widgets/package.json'));
  const addTarget = require(path.join(expo, 'plugin/build/ios/xcode/withTargetXcodeProject.js')).default;
  const addCard = require('../apps/mobile-expo/plugins/withWidgetSceneVisibility.cjs');
  const targetName = 'ExpoWidgetsTarget', bundle = 'BlessingWidgetCovers.bundle', ios = path.resolve('ios');
  const config = addTarget(addCard({ name: 'Blessing', slug: 'blessing', version: '1.0.2' }), {
    targetName, bundleIdentifier: 'com.helio.cyberbless.widgets', deploymentTarget: '16.4',
    getFileUris: () => ['index.swift', 'BlessingToday.swift'].map(f => path.join(ios, targetName, f)),
  });
  await config.mods.ios.xcodeproj({ ...config, modResults: project, modRequest: { platform: 'ios', modName: 'xcodeproj', platformProjectRoot: ios } });
  addCard.attachWidgetCovers(project);
  const restored = require('xcode').project('project.pbxproj');
  restored.hash = require('xcode/lib/parser/pbxproj').parse(project.writeSync());
  const extension = restored.findTargetKey(targetName);
  const files = restored.pbxResourcesBuildPhaseObj(extension).files.filter(f => f.comment === bundle + ' in Resources');
  assert.equal(files.length, 1);
  assert.ok(!restored.pbxResourcesBuildPhaseObj(restored.getFirstTarget().uuid).files.some(f => f.comment?.includes(bundle)));
  const file = restored.pbxBuildFileSection()[files[0].value].fileRef;
  const group = restored.pbxGroupByName(targetName);
  assert.ok(group.children.some(ref => ref.value === file));
  assert.equal(restored.pbxFileReferenceSection()[file].path.replaceAll('"', ''), bundle);
});

test('the native copy language and date region follow the same supported preference', { skip: process.platform !== 'darwin' }, () => {
  const template = 'import SwiftUI\nStaticConfiguration(kind: name, provider: WidgetsTimelineProvider(name: name)) { entry in\n      WidgetsEntryView(entry: entry)\n    }\n.configurationDisplayName("Today")\n.description("Today")';
  const swift = adaptWidgetSource(template);
  const catalog = swift.slice(swift.indexOf('private struct BlessingWidgetCatalog:'), swift.indexOf('private struct BlessingWidgetEntry:'));
  const cases = [
    ['system', ['de-DE', 'en-US'], 'en', 'en-US'], ['system', ['de-DE', 'fr-CA'], 'fr', 'fr-CA'],
    ['system', ['de-DE'], 'en', 'en'], ['system', ['zh-Hans-TW'], 'zh-Hans', 'zh-Hans-TW'],
    ['system', ['zh-Hant-CN'], 'zh-Hant', 'zh-Hant-CN'], ['system', ['zh-HK'], 'zh-Hant', 'zh-HK'],
    ['system', ['zh-CN'], 'zh-Hans', 'zh-CN'], ['zh-Hant', ['en-US'], 'zh-Hant', 'zh-Hant'],
    ['en', ['fr-CA'], 'en', 'en'], ['system', ['en/bad', 'ja-JP'], 'ja', 'ja-JP'],
  ];
  const checks = cases.map(([preference, tags, language, formatTag]) => {
    const args = 'for: ' + JSON.stringify(preference) + ', tags: ' + JSON.stringify(tags);
    return 'precondition(BlessingWidgetCatalog.shared.localization(' + args + ') == (' + JSON.stringify(language) + ', ' + JSON.stringify(formatTag) + '))';
  });
  require('node:child_process').execFileSync('swift', ['-'], { input: ['import Foundation', catalog, ...checks].join('\n'), timeout: 60000 });
});
