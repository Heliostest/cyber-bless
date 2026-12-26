import fs from 'node:fs';
import path from 'node:path';
import { assertNoForbiddenTokens } from '../catalog.mjs';

export function formatSrtTimestamp(seconds) {
  const clamped = Math.max(0, Number(seconds) || 0);
  const totalMs = Math.round(clamped * 1000);
  const ms = totalMs % 1000;
  const totalSec = Math.floor(totalMs / 1000);
  const s = totalSec % 60;
  const totalMin = Math.floor(totalSec / 60);
  const m = totalMin % 60;
  const h = Math.floor(totalMin / 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
}

export function splitEnglishSentences(narrative) {
  const protectedText = String(narrative ?? '')
    .trim()
    .replace(/\b(St|Mr|Mrs|Ms|Dr|Prof|Mt|No)\.\s+/g, '$1\u0000 ');

  const rawSentences = [];
  for (const paragraph of protectedText.split(/\n\s*\n/)) {
    const p = paragraph.trim();
    if (!p) continue;
    const parts = p
      .split(/(?<=[.!?]["”’)]?)\s+/)
      .map((s) => s.replaceAll('\u0000', '.').trim())
      .filter(Boolean);
    rawSentences.push(...parts);
  }
  return rawSentences;
}

export function splitChineseSentences(narrative) {
  const rawSentences = [];
  for (const paragraph of String(narrative ?? '').trim().split(/\n\s*\n/)) {
    const p = paragraph.trim();
    if (!p) continue;
    const parts = p
      .split(/(?<=[。！？][”’）)]?)/)
      .map((s) => s.trim())
      .filter(Boolean);
    rawSentences.push(...parts);
  }
  return rawSentences;
}

function wrapEnglishCue(text, maxLineChars = 44) {
  const words = text.split(/\s+/).filter(Boolean);
  const lines = [];
  let current = '';
  for (const w of words) {
    if (!current) {
      current = w;
    } else if (current.length + 1 + w.length <= maxLineChars) {
      current += ` ${w}`;
    } else {
      lines.push(current);
      current = w;
    }
  }
  if (current) lines.push(current);
  return lines.join('\n');
}

function wrapChineseCue(text, maxLineChars = 22) {
  if (text.length <= maxLineChars) return text;
  // Prefer breaking at Chinese comma/pause punctuation near the middle
  const clauses = text.split(/(?<=[，、；：])/).map((s) => s.trim()).filter(Boolean);
  if (clauses.length > 1) {
    const lines = [];
    let cur = '';
    for (const c of clauses) {
      if (!cur) cur = c;
      else if (cur.length + c.length <= maxLineChars + 2) cur += c;
      else {
        lines.push(cur);
        cur = c;
      }
    }
    if (cur) lines.push(cur);
    return lines.join('\n');
  }
  const chunks = [];
  for (let i = 0; i < text.length; i += maxLineChars) {
    chunks.push(text.slice(i, i + maxLineChars));
  }
  return chunks.join('\n');
}

/**
 * Generates an external UTF-8 `.srt` subtitle string aligned strictly within the
 * ritual body window `[bodyStartSec, bodyEndSec]` (never burned into the video).
 */
export function buildNarrativeSrt({
  narrative,
  locale = 'en',
  introSeconds = 1.8,
  bodyDurationSeconds = 12.0,
}) {
  assertNoForbiddenTokens(narrative, `srt.${locale}`);
  const sentences =
    locale === 'en' ? splitEnglishSentences(narrative) : splitChineseSentences(narrative);

  if (sentences.length === 0) {
    return '';
  }

  const windowStart = Number(introSeconds) + 0.16;
  const windowEnd = Number(introSeconds) + Math.max(2.0, Number(bodyDurationSeconds) - 0.18);
  const usableWindow = Math.max(1.5, windowEnd - windowStart);
  const gapSec = sentences.length > 1 ? 0.1 : 0;
  const totalSpeechBudget = Math.max(1.0, usableWindow - gapSec * (sentences.length - 1));

  const weights = sentences.map((s) => Math.max(8, s.length));
  const weightSum = weights.reduce((acc, v) => acc + v, 0) || 1;

  let cursor = windowStart;
  const blocks = sentences.map((sentence, index) => {
    const share = (weights[index] / weightSum) * totalSpeechBudget;
    const startSec = cursor;
    const endSec =
      index === sentences.length - 1 ? windowEnd : Math.min(windowEnd, cursor + share);
    cursor = endSec + gapSec;

    const wrapped =
      locale === 'en' ? wrapEnglishCue(sentence) : wrapChineseCue(sentence);

    return [
      String(index + 1),
      `${formatSrtTimestamp(startSec)} --> ${formatSrtTimestamp(endSec)}`,
      wrapped,
    ].join('\n');
  });

  return `${blocks.join('\n\n')}\n`;
}

export function writeRitualSubtitles({
  ritual,
  subtitlesDir,
  baseName,
  introSeconds = 1.8,
  bodyDurationSeconds = 12.0,
}) {
  fs.mkdirSync(subtitlesDir, { recursive: true });
  const enSrtPath = path.join(subtitlesDir, `${baseName}.en.srt`);
  const zhSrtPath = path.join(subtitlesDir, `${baseName}.zh-Hans.srt`);

  const enSrt = buildNarrativeSrt({
    narrative: ritual.enNarrative,
    locale: 'en',
    introSeconds,
    bodyDurationSeconds,
  });
  const zhSrt = buildNarrativeSrt({
    narrative: ritual.zhNarrative,
    locale: 'zh-Hans',
    introSeconds,
    bodyDurationSeconds,
  });

  fs.writeFileSync(enSrtPath, enSrt, 'utf8');
  fs.writeFileSync(zhSrtPath, zhSrt, 'utf8');

  return { enSrtPath, zhSrtPath };
}
