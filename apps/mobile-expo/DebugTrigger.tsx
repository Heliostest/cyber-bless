import { Fragment, useMemo, useRef, useState, type ReactNode } from 'react';
import { PanResponder, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { DebugCopy } from './debug-copy';

const size = 44;
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

export type TriggerStep = 'A' | 'B' | 'next';

type Props = {
  copy: DebugCopy;
  ready: boolean;
  /** True while a ritual scene is currently open. */
  hasScene: boolean;
  /** Current automated check step shown in bold. */
  step: TriggerStep;
  /** Single tap while A is bold. */
  switchToB(): void;
  /** Single tap while B is bold, or when no scene is open yet. */
  openFeedback(): void;
  /** Present while a directory scene is open. */
  next?: { label: string; go(): void };
  /** Sibling overlay, outside the pill's drag responder. */
  renderHint?: (trigger: { top: number; bottom: number }) => ReactNode;
};

/** Single floating pill: A → (tap) B → (tap) feedback → (close) Next → (tap) next scene on A. */
export function DebugTrigger({ copy, ready, hasScene, step, switchToB, openFeedback, next, renderHint }: Props) {
  const { width, height: screen } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [boxWidth, setBoxWidth] = useState(next ? 88 : size);
  const left = insets.left + 4, right = Math.max(left, width - insets.right - boxWidth - 4);
  const top = insets.top + 4, bottom = Math.max(top, screen - insets.bottom - size - 4);
  const [side, setSide] = useState<'left' | 'right'>('right');
  const [dragX, setDragX] = useState<number>();
  const [rawY, setRawY] = useState(top + 64);
  const x = clamp(dragX ?? (side === 'left' ? left : right), left, right);
  const y = clamp(rawY, top, bottom);
  const current = useRef({ x, y }), origin = useRef({ x, y });
  current.current = { x, y };
  // Only this box participates in touch handling. Capture a drag before
  // the child Pressable fires and dock it on the nearest side on release.
  const responder = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponderCapture: (_, g) => Math.hypot(g.dx, g.dy) > 5,
    onPanResponderGrant: () => { origin.current = current.current; },
    onPanResponderMove: (_, g) => {
      setDragX(clamp(origin.current.x + g.dx, left, right));
      setRawY(clamp(origin.current.y + g.dy, top, bottom));
    },
    onPanResponderRelease: (_, g) => {
      const landedX = clamp(origin.current.x + g.dx, left, right);
      setSide(landedX < (left + right) / 2 ? 'left' : 'right');
      setDragX(undefined);
    },
    onPanResponderTerminate: (_, g) => {
      const landedX = clamp(origin.current.x + g.dx, left, right);
      setSide(landedX < (left + right) / 2 ? 'left' : 'right');
      setDragX(undefined);
    },
  }), [left, right, top, bottom]);

  const activeStep: TriggerStep = step === 'next' && next ? 'next' : step === 'B' ? 'B' : 'A';
  const segments: { id: TriggerStep; label: string }[] = [
    { id: 'A', label: 'A' },
    { id: 'B', label: 'B' },
    ...(next ? [{ id: 'next' as const, label: copy['debug.nextShort'] }] : []),
  ];
  const label = !hasScene
    ? copy['debug.title']
    : activeStep === 'next' && next
      ? next.label
      : copy[activeStep === 'B' ? 'debug.triggerB' : 'debug.triggerA'];

  function press() {
    if (!hasScene) { openFeedback(); return; }
    if (activeStep === 'A') { switchToB(); return; }
    if (activeStep === 'next' && next) { next.go(); return; }
    openFeedback();
  }

  // Keep the chosen position across the brief wait for a DOM acknowledgement.
  const button = ready && <View style={[styles.target, { left: x, top: y }]}
    onLayout={event => setBoxWidth(Math.max(size, Math.ceil(event.nativeEvent.layout.width)))}
    {...responder.panHandlers}>
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={press} style={styles.button}>
      <Text numberOfLines={1} style={styles.badge}>
        {segments.map((item, index) => <Fragment key={item.id}>
          {index > 0 && <Text style={styles.letter}>{'/'}</Text>}
          <Text style={[styles.letter, item.id === activeStep && styles.current]}>{item.label}</Text>
        </Fragment>)}
      </Text>
    </Pressable>
  </View>;
  return <>{button}{renderHint?.({ top: y, bottom: y + size })}</>;
}

const styles = StyleSheet.create({
  target: { position: 'absolute', zIndex: 1, minWidth: size, height: size },
  button: { minWidth: size, height: size, alignItems: 'center', justifyContent: 'center' },
  badge: {
    backgroundColor: '#fff4d6', color: '#704021', fontSize: 12, fontWeight: '900',
    paddingHorizontal: 9, paddingVertical: 8, borderRadius: 18, overflow: 'hidden',
    borderWidth: 2, borderColor: '#dfac72',
  },
  letter: { fontSize: 11, fontWeight: '400', color: '#a07a55' },
  current: { fontSize: 14, fontWeight: '900', color: '#4a2a12' },
});
