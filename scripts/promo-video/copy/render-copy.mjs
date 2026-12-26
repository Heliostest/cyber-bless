import fs from 'node:fs';
import path from 'node:path';
import { assertBrandAndReplyCompliance, assertNoForbiddenTokens } from '../catalog.mjs';

function fillTemplate(template, vars) {
  return String(template).replace(/\{([a-zA-Z0-9_]+)\}/g, (_, key) =>
    Object.hasOwn(vars, key) ? String(vars[key]) : '',
  );
}

export function buildRitualCopyData({ ritual, copyTemplates, bookendsConfig }) {
  assertBrandAndReplyCompliance(bookendsConfig, copyTemplates);

  const enPostBody = fillTemplate(copyTemplates.postBody.enFormat, {
    enTitle: ritual.enTitle,
    enNarrative: ritual.enNarrative,
  }).trim();

  const zhPostBody = fillTemplate(copyTemplates.postBody.zhFormat, {
    zhTitle: ritual.zhTitle,
    zhNarrative: ritual.zhNarrative,
  }).trim();

  const enReply = copyTemplates.reply.enPrimary.trim();
  const zhReply = copyTemplates.reply.zhBackup.trim();

  const forbidden = copyTemplates.brand.forbiddenTokens ?? ['一日一念'];
  assertNoForbiddenTokens(enPostBody, `${ritual.id}.enPostBody`);
  assertNoForbiddenTokens(zhPostBody, `${ritual.id}.zhPostBody`);
  assertNoForbiddenTokens(enReply, `${ritual.id}.enReply`, forbidden);
  assertNoForbiddenTokens(zhReply, `${ritual.id}.zhReply`, forbidden);

  return {
    enPostBody,
    enReply,
    zhPostBody,
    zhReply,
  };
}

export function formatSingleRitualCopyMarkdown({
  ritual,
  baseName,
  copyData,
}) {
  return [
    `# ${ritual.enTitle} / ${ritual.zhTitle} (\`${ritual.id}\`)`,
    '',
    `- Deliverable Base: \`${baseName}\``,
    `- Stage: \`${ritual.stage}\` | Category: \`${ritual.category}\` | Steps: \`${ritual.steps}\``,
    '',
    '## 1. Post Body — English Primary (`@heliosthultra`)',
    '',
    copyData.enPostBody,
    '',
    '## 2. Reply Copy — English Primary (iOS Only)',
    '',
    copyData.enReply,
    '',
    '---',
    '',
    '## 3. 帖子正文 — 中文对照',
    '',
    copyData.zhPostBody,
    '',
    '## 4. 回复文案 — 中文备用（仅限 iOS）',
    '',
    copyData.zhReply,
    '',
  ].join('\n');
}

function escapeCsvCell(value) {
  const s = String(value ?? '');
  if (/[",\r\n]/.test(s)) {
    return `"${s.replaceAll('"', '""')}"`;
  }
  return s;
}

export function writeRitualCopyFile({
  ritual,
  baseName,
  copyDir,
  copyTemplates,
  bookendsConfig,
}) {
  fs.mkdirSync(copyDir, { recursive: true });
  const copyData = buildRitualCopyData({ ritual, copyTemplates, bookendsConfig });
  const md = formatSingleRitualCopyMarkdown({ ritual, baseName, copyData });
  const copyPath = path.join(copyDir, `${baseName}.md`);
  fs.writeFileSync(copyPath, md, 'utf8');
  return { copyPath, copyData };
}

export function writeBatchCopySummaries({
  items,
  outRoot,
  prefix = 'catalog',
}) {
  fs.mkdirSync(outRoot, { recursive: true });
  const mdPath = path.join(outRoot, `${prefix}-copy.md`);
  const csvPath = path.join(outRoot, `${prefix}-copy.csv`);

  const mdLines = [
    `# One Day, One Wish (一日一愿) — Promo Copy Bundle (${items.length} Rituals)`,
    '',
  ];

  const csvHeaders = [
    'order',
    'scene_id',
    'video_file',
    'en_srt_file',
    'zh_srt_file',
    'en_title',
    'zh_title',
    'en_post_body',
    'en_reply_ios',
    'zh_post_body',
    'zh_reply_ios',
  ];
  const csvRows = [csvHeaders.join(',')];

  for (const item of items) {
    mdLines.push(
      `## ${item.baseName} — ${item.ritual.enTitle} / ${item.ritual.zhTitle}`,
      '',
      '### Post Body (English Primary — `@heliosthultra`)',
      '',
      item.copyData.enPostBody,
      '',
      '### Reply (English Primary — iOS Only)',
      '',
      item.copyData.enReply,
      '',
      '### 帖子正文（中文对照）',
      '',
      item.copyData.zhPostBody,
      '',
      '### 回复文案（中文备用 — 仅限 iOS）',
      '',
      item.copyData.zhReply,
      '',
      '---',
      '',
    );

    csvRows.push(
      [
        item.order,
        item.ritual.id,
        `${item.baseName}.mp4`,
        `${item.baseName}.en.srt`,
        `${item.baseName}.zh-Hans.srt`,
        item.ritual.enTitle,
        item.ritual.zhTitle,
        item.copyData.enPostBody,
        item.copyData.enReply,
        item.copyData.zhPostBody,
        item.copyData.zhReply,
      ]
        .map(escapeCsvCell)
        .join(','),
    );
  }

  fs.writeFileSync(mdPath, mdLines.join('\n'), 'utf8');
  // Prepend UTF-8 BOM so Excel on Windows reads Chinese & English cleanly
  fs.writeFileSync(csvPath, `\uFEFF${csvRows.join('\r\n')}\r\n`, 'utf8');
  return { mdPath, csvPath };
}
