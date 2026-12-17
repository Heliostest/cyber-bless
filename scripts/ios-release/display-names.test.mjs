import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { assertPackagedDisplayNames, checkDisplayNameSources } from './display-names.mjs';

const names = {
  'zh-Hans': '一日一愿', 'zh-Hant': '一日一願', en: 'One Day, One Wish', ja: '一日一願',
  ko: '하루 한 소원', es: 'Un día, un deseo', pt: 'Um dia, um desejo', fr: 'Un jour, un vœu',
};

test('store, app, device and widget names agree in all eight locales', () => {
  assert.deepEqual(checkDisplayNameSources(fileURLToPath(new URL('../../', import.meta.url))), names);
  for (const [locale, name] of Object.entries(names)) {
    const native = JSON.parse(readFileSync(new URL(`../../packages/i18n/src/catalogs/${locale}/native.json`, import.meta.url)));
    assert.ok(native['native.widget.invitation'].includes(name), locale);
  }
});

const info = { CFBundleName: 'app', CFBundleDisplayName: names['zh-Hans'] };
const files = Object.fromEntries(Object.entries(names).map(([locale, name]) => [
  `${locale}.lproj/InfoPlist.strings`, { CFBundleDisplayName: name, CFBundleName: name },
]));

test('IPA requires the default display name but allows a technical executable name', () => {
  assertPackagedDisplayNames(names, info, file => files[file]);
  assert.throws(() => assertPackagedDisplayNames(names, { ...info, CFBundleDisplayName: 'old' },
    file => files[file]), /Info\.plist CFBundleDisplayName/);
});

test('IPA rejects missing, stale or partially updated localized names', () => {
  for (const invalid of [undefined, { CFBundleDisplayName: 'old' }, { ...files['fr.lproj/InfoPlist.strings'], CFBundleName: 'old' }]) {
    assert.throws(() => assertPackagedDisplayNames(names, info, file =>
      file === 'fr.lproj/InfoPlist.strings' ? invalid : files[file]), /fr\.lproj\/InfoPlist\.strings CFBundle/);
  }
});
