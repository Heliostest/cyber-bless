import type { SupportedLocale } from '@wbr/i18n/locales';
import zhHans from '../../packages/i18n/src/catalogs/zh-Hans/mobile-debug.json';
import zhHant from '../../packages/i18n/src/catalogs/zh-Hant/mobile-debug.json';
import en from '../../packages/i18n/src/catalogs/en/mobile-debug.json';
import ja from '../../packages/i18n/src/catalogs/ja/mobile-debug.json';
import ko from '../../packages/i18n/src/catalogs/ko/mobile-debug.json';
import es from '../../packages/i18n/src/catalogs/es/mobile-debug.json';
import pt from '../../packages/i18n/src/catalogs/pt/mobile-debug.json';
import fr from '../../packages/i18n/src/catalogs/fr/mobile-debug.json';
import { debugHints } from './debug-hints.generated';

// Keep JS-only tools out of the native widget fingerprint and avoid loading
// the full FormatJS scene catalogs in the React Native runtime.
export type DebugCopy = typeof zhHans;
export const debugCopy: Record<SupportedLocale, DebugCopy> = {
  'zh-Hans': zhHans, 'zh-Hant': zhHant, en, ja, ko, es, pt, fr,
};

export function debugHintCopy(copy: DebugCopy, sceneId: string) {
  const key = debugHints.get(sceneId);
  return {
    title: copy[key?.startsWith('debug.shared.') ? 'debug.hintShared' : 'debug.hintTitle'],
    body: copy[key ?? 'debug.hintEmpty'],
  };
}
