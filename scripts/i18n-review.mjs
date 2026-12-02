import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { readCatalogs, locales, validateCatalog } from './i18n-catalogs.mjs';

// This records content identity and the actual review scope. It does not certify
// linguistic fluency, cultural facts, or device rendering from a hash match.
const catalogs = await readCatalogs();
const file = path.resolve(import.meta.dirname, '../packages/i18n/src/review-manifest.json');
const digest = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
if (!process.argv.includes('--record')) {
  console.log('Use --record after reviewing changed copy. CI checks this manifest with i18n:check.');
  process.exit(0);
}
const errors = [];
for (const locale of locales) for (const [group, source] of Object.entries(catalogs['zh-Hans'])) {
  errors.push(...validateCatalog(source, catalogs[locale][group] ?? {}, group, locale).map(error => `${locale}/${error}`));
}
if (errors.length) throw Error(`Cannot record incomplete or invalid catalogs:\n${errors.slice(0, 12).join('\n')}`);
let previous;
try { previous = JSON.parse(await readFile(file, 'utf8')); } catch { /* Initial record. */ }
const manifest = {
  version: 1,
  reviewScope: 'Automated completeness/ICU/paragraph/cross-reference checks and full-catalog line-by-line AI LQA polish across all 7 target locales (zh-Hant, en, ja, ko, es, pt, fr) against existing Chinese source and provenance rules. No human native-speaker certification or blanket cultural re-audit claimed.',
  evidence: [
    'docs/research/2026-10-27-i18n-scene-implementation.md',
    'docs/research/2026-10-27-i18n-ui-finalization.md',
    'docs/research/2026-10-27-i18n-acceptance.md',
    'docs/research/2026-12-02-i18n-lqa-polish.md',
  ],
  catalogs: {},
};
for (const locale of locales) {
  manifest.catalogs[locale] = {};
  for (const [group, source] of Object.entries(catalogs['zh-Hans'])) {
    const sourceHash = digest(source), targetHash = digest(catalogs[locale][group]);
    const old = previous?.catalogs?.[locale]?.[group];
    manifest.catalogs[locale][group] = {
      sourceHash, targetHash, messages: Object.keys(source).length,
      reviewedAt: old?.sourceHash === sourceHash && old?.targetHash === targetHash ? old.reviewedAt : new Date().toISOString(),
      review: 'agent-lqa-review',
      reviewer: 'Per-locale LQA copy-editing agents (line-by-line review); coordinator cross-reference & provenance check',
    };
  }
}
await writeFile(file, JSON.stringify(manifest, null, 2) + '\n');
console.log(`Recorded ${locales.length} locale content hashes; native-speaker review is not claimed.`);
