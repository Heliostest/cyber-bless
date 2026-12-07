import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { getOwnAppStoreClient } from './app-store-client.mjs';

const root = new URL('../', import.meta.url);
const locales = ['zh-Hant', 'en-US', 'ja', 'ko', 'es-ES', 'pt-BR', 'fr-FR'];
const [reportDirectory, ...options] = process.argv.slice(2);
const write = options.includes('--apply');
const metadataOnly = options.includes('--metadata-only');
const chosenLocales = options.filter(value => value !== '--apply' && value !== '--metadata-only');
assert.ok(reportDirectory && chosenLocales.every(locale => locales.includes(locale)) &&
  new Set(chosenLocales).size === chosenLocales.length,
'Usage: node scripts/stage-store-localizations.mjs evidence-directory [--apply] [--metadata-only] [Apple locale ...]');
const targets = chosenLocales.length ? chosenLocales : locales;
const readJson = async file => JSON.parse(await readFile(new URL(file, root), 'utf8'));
const linkManifest = await readJson('store/notion/pages.json');

function verifiedUrl(locale, key) {
  const entry = linkManifest.localizations?.[locale]?.[key];
  assert.equal(entry?.anonymousAccessVerified, true, 'Verify public ' + key + ' page for ' + locale);
  const url = new URL(entry.publicUrl);
  assert.equal(url.origin, 'https://alive-resonance-9ba.notion.site');
  return url.href;
}

const expected = new Map(await Promise.all(targets.map(async locale => {
  const fields = await readJson('store/ios/' + locale + '.json');
  assert.equal(fields.locale, locale, 'Wrong local listing language');
  const { name, subtitle, description, keywords, promotionalText } = fields;
  for (const [field, value, maximum] of [
    ['name', name, 30], ['subtitle', subtitle, 30], ['description', description, 4000],
    ['promotionalText', promotionalText, 170],
  ]) {
    assert.ok(typeof value === 'string' && value.trim() && [...value].length <= maximum, locale + ' invalid ' + field);
  }
  assert.ok(typeof keywords === 'string' && keywords.trim() && Buffer.byteLength(keywords) <= 100, locale + ' invalid keywords');
  return [locale, {
    info: { name, subtitle, ...(!metadataOnly && { privacyPolicyUrl: verifiedUrl(locale, 'privacy') }) },
    version: { description, keywords, promotionalText, ...(!metadataOnly && { supportUrl: verifiedUrl(locale, 'support') }) },
  }];
})));

const client = await getOwnAppStoreClient();
assert.equal(client.appId, '6821271597');
assert.equal(client.ownApp.attributes.bundleId, 'com.helio.cyberbless');
assert.equal(client.ownApp.attributes.primaryLocale, 'zh-Hans');
const [infos, versions] = await Promise.all([
  client.request('/v1/apps/' + client.appId + '/appInfos?limit=50'),
  client.request('/v1/apps/' + client.appId + '/appStoreVersions?filter[platform]=IOS&limit=50'),
]);
const [info] = infos.data.filter(item => item.attributes.appStoreState === 'PREPARE_FOR_SUBMISSION');
const [version] = versions.data.filter(item => item.attributes.versionString === client.expo.version);
assert.equal(info?.attributes.appStoreState, 'PREPARE_FOR_SUBMISSION', 'Expected an editable iOS app-info draft');
assert.equal(version?.attributes.appStoreState, 'PREPARE_FOR_SUBMISSION', 'Expected an editable iOS version draft');
assert.equal(version.attributes.releaseType, 'MANUAL');

const resources = [
  { kind: 'info', plural: 'appInfoLocalizations', parent: 'appInfo', parentType: 'appInfos', parentId: info.id },
  { kind: 'version', plural: 'appStoreVersionLocalizations', parent: 'appStoreVersion', parentType: 'appStoreVersions', parentId: version.id },
];
const getLocales = ({ plural, parentType, parentId }) => client.request('/v1/' + parentType + '/' + parentId + '/' + plural + '?limit=200');
const getBuild = async () => {
  const build = (await client.request('/v1/appStoreVersions/' + version.id + '/build')).data;
  return build && { id: build.id, number: build.attributes.version };
};
const report = { startedAt: new Date().toISOString(), appId: client.appId, infoId: info.id, versionId: version.id,
  version: version.attributes.versionString, applied: write, metadataOnly, targets, changes: {}, verified: {} };
const runId = report.startedAt.replace(/[:.]/g, '-');
await mkdir(reportDirectory, { recursive: true });
const save = () => writeFile(path.join(reportDirectory, 'asc-localizations-' + runId + '.json'), JSON.stringify(report, null, 2) + '\n');
report.selectedBuild = await getBuild();
report.before = Object.fromEntries(await Promise.all(resources.map(async resource => [resource.kind, (await getLocales(resource)).data])));
await save();

const matches = (record, attributes) => record && Object.entries(attributes).every(([key, value]) => record.attributes[key] === value);
for (const locale of targets) {
  report.changes[locale] = {};
  for (const { kind, plural, parent, parentType, parentId } of resources) {
    const attributes = expected.get(locale)[kind];
    // Read before each write. Apple may create the counterpart localization automatically.
    const current = write ? (await getLocales({ plural, parentType, parentId })).data : report.before[kind];
    const existing = current.find(item => item.attributes.locale === locale);
    if (matches(existing, attributes)) {
      report.changes[locale][kind] = { action: 'reuse', id: existing.id };
    } else if (!write) {
      report.changes[locale][kind] = { action: existing ? 'would-update' : 'would-create' };
    } else {
      const data = existing
        ? { type: plural, id: existing.id, attributes }
        : { type: plural, attributes: { locale, ...attributes },
            relationships: { [parent]: { data: { type: parentType, id: parentId } } } };
      const endpoint = '/v1/' + plural + (existing ? '/' + existing.id : '');
      const result = (await client.request(endpoint, { method: existing ? 'PATCH' : 'POST', body: { data } })).data;
      assert.ok(matches(result, attributes), locale + ' ' + kind + ' response differs from requested fields');
      report.changes[locale][kind] = { action: existing ? 'updated' : 'created', id: result.id };
    }
    await save();
  }
}

if (write) {
  for (const resource of resources) {
    const saved = (await getLocales(resource)).data;
    for (const locale of targets) {
      const item = saved.find(entry => entry.attributes.locale === locale);
      assert.ok(matches(item, expected.get(locale)[resource.kind]), locale + ' ' + resource.kind + ' readback differs');
      (report.verified[locale] ??= {})[resource.kind] = item.id;
    }
    const primary = records => records.find(item => item.attributes.locale === 'zh-Hans');
    assert.deepEqual(primary(saved), primary(report.before[resource.kind]), 'Primary listing changed during write');
  }
  assert.deepEqual(await getBuild(), report.selectedBuild, 'Selected build changed during write');
}
report.finishedAt = new Date().toISOString();
await save();
console.log(JSON.stringify({ appId: report.appId, version: report.version, selectedBuild: report.selectedBuild,
  changes: report.changes, verified: report.verified, evidence: path.join(reportDirectory, 'asc-localizations-' + runId + '.json') }, null, 2));
