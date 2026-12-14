import { useCallback, useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { InteractionVariant } from '@wbr/shared/interaction-variant';
import { recordTrial, type Trial } from './ab-verdict';

const variantKey = 'cyber-bless:interaction-variant';
export type DebugRequest = { variant: InteractionVariant; target?: string; run?: number };
export type DebugReport = (
  session: number,
  sceneId: string | null,
  variant: InteractionVariant,
  run?: number,
) => Promise<void>;

export function useDebugBridge(enabled: boolean, generation: { current: number }) {
  const [request, setRequest] = useState<DebugRequest>();
  const [visible, setVisible] = useState(false);
  const [storageError, setStorageError] = useState(false);
  const [current, setCurrent] = useState<{ session: number; trial?: Trial; run?: number }>();
  const trials = useRef(new Map<string, Trial>());
  const writes = useRef(Promise.resolve());
  const runs = useRef(0);
  const latestRun = useRef<number | undefined>(undefined);

  useEffect(() => {
    if (!enabled) return;
    let disposed = false;
    void AsyncStorage.getItem(variantKey).then(value => {
      if (!disposed) setRequest({ variant: value === 'B' ? 'B' : 'A' });
    }).catch(() => {
      if (!disposed) { setStorageError(true); setRequest({ variant: 'A' }); }
    });
    return () => { disposed = true; };
  }, [enabled]);

  // Count only variants reported from a mounted route, including visits made
  // outside the directory. Ignore callbacks from a replaced WebView or an older run.
  const report = useCallback<DebugReport>(async (session, sceneId, variant, run) => {
    if (!enabled || generation.current !== session) return;
    if (run !== undefined && latestRun.current !== undefined && run < latestRun.current) return;
    const trial = sceneId ? recordTrial(trials.current.get(sceneId), sceneId, variant) : undefined;
    if (trial) trials.current.set(trial.sceneId, trial);
    setCurrent({ session, trial, run });
    setRequest(old => old?.target === sceneId && (run === undefined || old.run === run)
      ? { variant: old.variant, ...(old.run === undefined ? {} : { run: old.run }) }
      : old);
  }, [enabled, generation]);

  if (!enabled) return undefined;
  const persist = (variant: InteractionVariant) => {
    writes.current = writes.current.then(() => AsyncStorage.setItem(variantKey, variant))
      .then(() => setStorageError(false), () => setStorageError(true));
  };
  const nextRun = () => {
    const run = ++runs.current;
    latestRun.current = run;
    return run;
  };
  const trial = current?.session === generation.current ? current.trial : undefined;
  return {
    request, report, visible, setVisible, storageError, trial,
    ready: current?.session === generation.current
      && !request?.target
      && current.run === request?.run
      && (!trial || trial.currentVariant === request?.variant),
    /** Directory and next-scene entries always start fresh on A, including a
     * re-entry into the scene that is already open. */
    jump(target: string) {
      const run = nextRun();
      setRequest(old => old && (target !== trial?.sceneId ? { variant: 'A', target, run } : { variant: 'A', run }));
      setVisible(false);
      persist('A');
    },
    /** Entering A or B restarts the open ritual from the beginning. */
    select(variant: InteractionVariant) {
      const run = nextRun();
      setRequest({ variant, run });
      setVisible(false);
      persist(variant);
    },
  };
}

export type DebugBridge = NonNullable<ReturnType<typeof useDebugBridge>>;
