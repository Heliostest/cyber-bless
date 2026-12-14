import { useCallback, useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { InteractionVariant } from '@wbr/shared/interaction-variant';
import { recordTrial, type Trial } from './ab-verdict';

const variantKey = 'cyber-bless:interaction-variant';
export type DebugRequest = { variant: InteractionVariant; target?: string };
export type DebugReport = (session: number, sceneId: string | null, variant: InteractionVariant) => Promise<void>;

export function useDebugBridge(enabled: boolean, generation: { current: number }) {
  const [request, setRequest] = useState<DebugRequest>();
  const [visible, setVisible] = useState(false);
  const [storageError, setStorageError] = useState(false);
  const [current, setCurrent] = useState<{ session: number; trial?: Trial }>();
  const trials = useRef(new Map<string, Trial>());
  const writes = useRef(Promise.resolve());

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
  // outside the directory. Ignore callbacks from a replaced WebView.
  const report = useCallback<DebugReport>(async (session, sceneId, variant) => {
    if (!enabled || generation.current !== session) return;
    const trial = sceneId ? recordTrial(trials.current.get(sceneId), sceneId, variant) : undefined;
    if (trial) trials.current.set(trial.sceneId, trial);
    setCurrent({ session, trial });
    setRequest(old => old?.target === sceneId ? { variant: old.variant } : old);
  }, [enabled, generation]);

  if (!enabled) return undefined;
  const persist = (variant: InteractionVariant) => {
    writes.current = writes.current.then(() => AsyncStorage.setItem(variantKey, variant))
      .then(() => setStorageError(false), () => setStorageError(true));
  };
  const trial = current?.session === generation.current ? current.trial : undefined;
  return {
    request, report, visible, setVisible, storageError, trial,
    ready: current?.session === generation.current && !request?.target && (!trial || trial.currentVariant === request?.variant),
    /** Directory and next-scene entries always start on A, including a
     * re-entry into the scene that is already open. */
    jump(target: string) {
      setRequest(old => old && (target !== trial?.sceneId ? { variant: 'A', target } : { variant: 'A' }));
      setVisible(false);
      persist('A');
    },
    select(variant: InteractionVariant) {
      setRequest({ variant });
      setVisible(false);
      persist(variant);
    },
  };
}

export type DebugBridge = NonNullable<ReturnType<typeof useDebugBridge>>;
