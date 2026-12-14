import { builtInScenes } from '@wbr/core/daily-scenes';
import type { SupportedLocale } from '@wbr/i18n/locales';
import nativeCopy from './widget-copy.generated.json';

export function sceneTitle(locale: SupportedLocale, id: string) {
  const titles: Record<string, string> = nativeCopy.titles[locale];
  return titles[id] ?? id;
}

/** The directory order (all of `builtInScenes`, ignoring any search filter).
 * The last scene wraps to the first so a test pass can continue around. */
export function nextScene(locale: SupportedLocale, id: string) {
  const index = builtInScenes.findIndex(scene => scene.id === id);
  if (index < 0) return undefined;
  const next = builtInScenes[(index + 1) % builtInScenes.length];
  return { id: next.id, title: sceneTitle(locale, next.id), wrapped: index === builtInScenes.length - 1 };
}

const normalize = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export function searchScenes(locale: SupportedLocale, query: string) {
  const terms = normalize(query.trim()).split(/\s+/);
  return builtInScenes.map(({ id }) => ({ id, title: sceneTitle(locale, id) }))
    .filter(scene => {
      const text = normalize(scene.title + ' ' + scene.id);
      return terms.every(term => text.includes(term));
    });
}
