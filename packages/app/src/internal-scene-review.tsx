import { useEffect, useRef } from 'react';
import { builtInScenes } from '@wbr/core/daily-scenes';
import { setInteractionVariant, type InteractionVariant } from '@wbr/shared/interaction-variant';
import { useApp } from './context';

export type SceneReviewControl = {
  variant: InteractionVariant;
  target?: string;
  /** Monotonic token so re-selecting the active scene or variant restarts from scratch too. */
  run?: number;
  onChange(sceneId: string | null, variant: InteractionVariant, run?: number): void;
};

const initialSubstepVariants: Record<string, string> = {
  'korean-bojagi-wrap': 'bojagi-step-0',
  crane: 'crane-fold-0',
  'st-brigids-cross': 'brigid-bundle-0',
  'phuang-malai': 'malai-cluster-0',
};

/** Native directory jumps and A/B switches start the ritual from scratch as a
 * plain replay, including development-only entries, without replacing the store. */
export function InternalSceneReview({ control, sceneId, busy, routeRun }: {
  control: SceneReviewControl;
  sceneId: string | null;
  busy: boolean;
  routeRun?: number;
}) {
  const { state, dispatch, active, go } = useApp();
  const { target, variant, run } = control;
  // Expo can replace callback proxies on any prop update.
  const report = useRef(control.onChange);
  report.current = control.onChange;

  const handledTarget = useRef<string | undefined>(undefined);
  const handledVariant = useRef<InteractionVariant>(variant);
  const handledRun = useRef<number | undefined>(undefined);
  const localRun = useRef(0);
  const pendingRoute = useRef<{ sceneId: string; routeRun: number } | undefined>(undefined);
  const lastReported = useRef<{ sceneId: string | null; variant: InteractionVariant; run?: number } | undefined>(undefined);

  useEffect(() => {
    setInteractionVariant(variant);
    if (!target) handledTarget.current = undefined;
    const targetChanged = !!target && handledTarget.current !== target;
    const runChanged = run !== undefined && handledRun.current !== run;
    const variantChanged = handledVariant.current !== variant;

    if (targetChanged || runChanged || variantChanged) {
      if (!active || busy) return;
      handledTarget.current = target;
      handledRun.current = run;
      handledVariant.current = variant;
      const nextSceneId = target ?? sceneId;
      const entry = nextSceneId ? builtInScenes.find(scene => scene.id === nextSceneId) : undefined;
      if (entry) {
        const record = state.sceneRecords.find(item => item.id === entry.id);
        const resetVariant = initialSubstepVariants[entry.id];
        if (resetVariant && record?.variant !== undefined && record.variant !== resetVariant) {
          dispatch({ type: 'scene.variant', id: entry.id, variant: resetVariant });
        }
        if ((record?.progress ?? 0) > 0 || (record?.strikes ?? 0) > 0) {
          dispatch({ type: 'scene.progress', id: entry.id, progress: 0 });
        }
        const nextRouteRun = ++localRun.current;
        pendingRoute.current = { sceneId: entry.id, routeRun: nextRouteRun };
        go({ page: 'scene', id: entry.id, entry, replay: true, run: nextRouteRun });
        return;
      }
      pendingRoute.current = undefined;
    }

    if (pendingRoute.current) {
      if (pendingRoute.current.sceneId !== sceneId || pendingRoute.current.routeRun !== routeRun) return;
      pendingRoute.current = undefined;
    }

    const previous = lastReported.current;
    if (!previous || previous.sceneId !== sceneId || previous.variant !== variant || previous.run !== run) {
      lastReported.current = { sceneId, variant, run };
      if (run === undefined) report.current(sceneId, variant);
      else report.current(sceneId, variant, run);
    }
  }, [target, variant, run, sceneId, routeRun, active, busy, state, dispatch, go]);

  return null;
}
