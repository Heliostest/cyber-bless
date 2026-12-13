import { builtInScenes } from '@wbr/core/daily-scenes';
import type { SupportedLocale } from '@wbr/i18n/locales';
import nativeCopy from './widget-copy.generated.json';

export function sceneTitle(locale: SupportedLocale, id: string) {
  const titles: Record<string, string> = nativeCopy.titles[locale];
  return titles[id] ?? id;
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
