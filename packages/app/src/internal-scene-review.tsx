import { useEffect, useRef } from 'react';
import { builtInScenes } from '@wbr/core/daily-scenes';
import { setInteractionVariant, type InteractionVariant } from '@wbr/shared/interaction-variant';
import { useApp } from './context';

export type SceneReviewControl = {
  variant: InteractionVariant;
  target?: string;
  onChange(sceneId: string | null, variant: InteractionVariant): void;
};

/** A native directory jump is a replay, including for development-only entries.
 * Do not reset checkpoints, replace the store, or relax player navigation rules. */
export function InternalSceneReview({ control, sceneId, busy }: {
  control: SceneReviewControl;
  sceneId: string | null;
  busy: boolean;
}) {
  const { active, go } = useApp();
  const { target, variant } = control;
  // Expo can replace callback proxies on any prop update.
  const report = useRef(control.onChange);
  report.current = control.onChange;
  useEffect(() => setInteractionVariant(variant), [variant]);
  useEffect(() => report.current(sceneId, variant), [sceneId, variant]);

  const handled = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (!target) { handled.current = undefined; return; }
    if (!active || busy || handled.current === target) return;
    handled.current = target;
    const entry = builtInScenes.find(scene => scene.id === target);
    if (entry && target !== sceneId) go({ page: 'scene', id: entry.id, entry, replay: true });
  }, [target, sceneId, active, busy, go]);
  return null;
}
