import { readFileSync } from 'node:fs';
import path from 'node:path';

const storeLocales = {
  'zh-Hans': 'zh-Hans', 'zh-Hant': 'zh-Hant', en: 'en-US', ja: 'ja',
  ko: 'ko', es: 'es-ES', pt: 'pt-BR', fr: 'fr-FR',
};

function check(actual, expected, field) {
  if (!expected || actual !== expected) {
    throw Error(`${field}: expected "${expected}", got "${actual}"`);
  }
}

// The store title can include a descriptor. Only the brand goes under the app icon.
export function checkDisplayNameSources(repo) {
  const read = file => JSON.parse(readFileSync(path.join(repo, file), 'utf8'));
  const { expo } = read('apps/mobile-expo/app.json');
  const names = {};
  for (const [locale, storeLocale] of Object.entries(storeLocales)) {
    const { name: title } = read(`store/ios/${storeLocale}.json`);
    const short = title.split(' - ')[0];
    const native = read(`packages/i18n/src/catalogs/${locale}/native.json`);
    const app = read(`packages/i18n/src/catalogs/${locale}/app.json`);
    check(native['native.app.name'], short, `${locale} native.app.name`);
    check(app['app.App.8057d18116'], short, `${locale} in-app name`);
    check(app['app.App.eaec7bcc8e'], title, `${locale} in-app title`);
    check(expo.locales?.[locale], `./locales/${locale}.json`, `expo.locales.${locale}`);
    const { ios, android } = read(`apps/mobile-expo/locales/${locale}.json`);
    check(ios.CFBundleDisplayName, short, `${locale} iOS display name`);
    check(ios.CFBundleName, short, `${locale} iOS bundle name`);
    check(android.app_name, short, `${locale} Android app_name`);
    if (locale === 'zh-Hans') {
      check(expo.name, short, 'expo.name');
      check(read('apps/mobile-expo/eas.json').submit.production.ios.appName, title, 'EAS appName');
    }
    names[locale] = short;
  }
  return names;
}

export function assertPackagedDisplayNames(names, info, readStrings) {
  check(info.CFBundleDisplayName, names['zh-Hans'], 'IPA Info.plist CFBundleDisplayName');
  for (const [locale, name] of Object.entries(names)) {
    const file = `${locale}.lproj/InfoPlist.strings`;
    const strings = readStrings(file);
    for (const key of ['CFBundleDisplayName', 'CFBundleName']) {
      check(strings?.[key], name, `IPA ${file} ${key}`);
    }
  }
}
