import type { TestFeedbackInfo } from '@wbr/runtime';
import type { InteractionVariant } from '@wbr/shared/interaction-variant';
import type { DebugCopy } from './debug-copy';

export const verdicts = ['B', 'A', 'same', 'both-bad'] as const;
export const tags = ['touch-tolerance', 'action-hint', 'gesture-recognition', 'success-criteria', 'interaction-logic'] as const;
export type Verdict = typeof verdicts[number];
export type Tag = typeof tags[number];
export type Trial = {
  sceneId: string;
  currentVariant: InteractionVariant;
  variantsTried: InteractionVariant[];
};

export function recordTrial(previous: Trial | undefined, sceneId: string, variant: InteractionVariant): Trial {
  const tried = previous?.sceneId === sceneId ? previous.variantsTried : [];
  return { sceneId, currentVariant: variant, variantsTried: [...new Set([...tried, variant])] };
}

export function buildVerdict(
  input: Trial & { sceneTitle: string; verdict: Verdict; tags?: Tag[]; note?: string },
  info: TestFeedbackInfo & { model?: string },
  now = new Date(),
) {
  return {
    kind: 'cyber-bless-ab-verdict' as const,
    sceneId: input.sceneId,
    sceneTitle: input.sceneTitle,
    verdict: input.verdict,
    tags: [...new Set(input.tags)],
    note: input.note?.trim() ?? '',
    variantsTried: [...new Set([...input.variantsTried, input.currentVariant])],
    currentVariant: input.currentVariant,
    device: {
      platform: info.platform,
      osVersion: info.osVersion ?? 'unknown',
      ...(info.model ? { model: info.model } : {}),
    },
    appVersion: info.appVersion,
    commit: info.updateSourceCommit ?? null,
    timestamp: now.toISOString(),
  };
}

export type VerdictPayload = ReturnType<typeof buildVerdict>;

export function shareVerdictText(payload: VerdictPayload, copy: DebugCopy): string {
  const { device, sceneTitle, sceneId, verdict, currentVariant, variantsTried } = payload;
  return [
    `${copy['debug.title']} · ${sceneTitle} (${sceneId})`,
    copy[`debug.verdict.${verdict}`],
    `${copy['debug.variant']} · ${currentVariant}`,
    `${copy['debug.tried']} · ${variantsTried.join(' / ')}`,
    payload.tags.map(tag => copy[`debug.tag.${tag}`]).join(' · '),
    payload.note,
    [device.platform, device.osVersion, device.model].filter(Boolean).join(' '),
    [copy['debug.version'], payload.appVersion, payload.commit].filter(Boolean).join(' · '),
    payload.timestamp,
  ].filter(Boolean).join('\n');
}
