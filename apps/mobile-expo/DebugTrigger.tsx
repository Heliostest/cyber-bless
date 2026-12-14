import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { PanResponder, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { InteractionVariant } from '@wbr/shared/interaction-variant';
import type { DebugCopy } from './debug-copy';

const size = 44, gap = 6;
/** Technical variant IDs, shown as-is in every locale. */
const variants: readonly InteractionVariant[] = ['A', 'B'];
/** A second tap within this window is a double tap. */
export const doubleTapMs = 300;
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

type Props = {
  copy: DebugCopy;
  ready: boolean;
  /** The variant the open scene is showing. */
  variant: InteractionVariant;
  /** Single tap while viewing A. */
  switchToB(): void;
  /** Single tap while viewing B, or a double tap on either variant. */
  openFeedback(): void;
  /** Present while a directory scene is open. */
  next?: { label: string; go(): void };
};

/** A → (tap) B → (tap) feedback; a double tap opens the feedback at once. */
export function DebugTrigger({ copy, ready, variant, switchToB, openFeedback, next }: Props) {
  const { width, height: screen } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const height = next ? size * 2 + gap : size;
  const left = insets.left + 4, right = width - insets.right - size - 4;
  const top = insets.top + 4, bottom = screen - insets.bottom - height - 4;
  const [position, setPosition] = useState({ x: right, y: top + 64 });
  const x = clamp(position.x, left, right), y = clamp(position.y, top, bottom);
  const current = useRef({ x, y }), origin = useRef({ x, y });
  current.current = { x, y };
  // Only this box participates in touch handling. Capture a drag before
  // the child Pressables fire and dock it on the nearest side on release.
  const responder = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponderCapture: (_, g) => Math.hypot(g.dx, g.dy) > 5,
    onPanResponderGrant: () => { origin.current = current.current; },
    onPanResponderMove: (_, g) => setPosition({
      x: clamp(origin.current.x + g.dx, left, right),
      y: clamp(origin.current.y + g.dy, top, bottom),
    }),
    onPanResponderRelease: () => setPosition(point => ({
      ...point, x: point.x < (left + right) / 2 ? left : right,
    })),
  }), [left, right, top, bottom]);

  // On A the first tap waits briefly so a second tap can skip straight to the
  // feedback. On B both gestures open it, so there is nothing to wait for.
  const pending = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const cancel = () => { clearTimeout(pending.current); pending.current = undefined; };
  useEffect(() => cancel, []);
  useEffect(cancel, [ready, variant]);
  const actions = useRef({ switchToB, openFeedback });
  actions.current = { switchToB, openFeedback };
  function press() {
    if (pending.current !== undefined) { cancel(); actions.current.openFeedback(); return; }
    if (variant === 'B') { actions.current.openFeedback(); return; }
    pending.current = setTimeout(() => { pending.current = undefined; actions.current.switchToB(); }, doubleTapMs);
  }

  // Keep the chosen position across the brief wait for a DOM acknowledgement.
  if (!ready) return null;
  return <View style={[styles.target, { left: x, top: y, height }]} {...responder.panHandlers}>
    <Pressable accessibilityRole="button" accessibilityLabel={copy[`debug.trigger${variant}`]}
      onPress={press} style={styles.button}>
      <Text style={styles.badge}>
        {variants.map((item, index) => <Fragment key={item}>
          {index > 0 && <Text style={styles.letter}>{'/'}</Text>}
          <Text style={[styles.letter, item === variant && styles.current]}>{item}</Text>
        </Fragment>)}
      </Text>
    </Pressable>
    {next && <Pressable accessibilityRole="button" accessibilityLabel={next.label} onPress={next.go}
      style={styles.button}>
      <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.badge, styles.next]}>{copy['debug.nextShort']}</Text>
    </Pressable>}
  </View>;
}

const styles = StyleSheet.create({
  target: { position: 'absolute', width: size, gap },
  button: { height: size, alignItems: 'center', justifyContent: 'center' },
  badge: {
    backgroundColor: '#fff4d6', color: '#704021', fontSize: 12, fontWeight: '900',
    paddingHorizontal: 5, paddingVertical: 8, borderRadius: 18, overflow: 'hidden',
    borderWidth: 2, borderColor: '#dfac72',
  },
  letter: { fontSize: 11, fontWeight: '400', color: '#a07a55' },
  current: { fontSize: 14, fontWeight: '900', color: '#4a2a12' },
  next: { maxWidth: size, paddingHorizontal: 3, fontSize: 11 },
});
