import { useMemo, useRef, useState } from 'react';
import { PanResponder, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { DebugCopy } from './debug-copy';

const size = 44;
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

export function DebugTrigger({ copy, ready, open }: { copy: DebugCopy; ready: boolean; open(): void }) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const left = insets.left + 4, right = width - insets.right - size - 4;
  const top = insets.top + 4, bottom = height - insets.bottom - size - 4;
  const [position, setPosition] = useState({ x: right, y: top + 64 });
  const x = clamp(position.x, left, right), y = clamp(position.y, top, bottom);
  const current = useRef({ x, y }), origin = useRef({ x, y });
  current.current = { x, y };
  // Only this 44pt box participates in touch handling. Capture a drag before
  // the child Pressable fires and dock it on the nearest side on release.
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
  // Keep the chosen position across the brief wait for a DOM acknowledgement.
  if (!ready) return null;
  return <View style={[styles.target, { left: x, top: y }]} {...responder.panHandlers}>
    <Pressable accessibilityRole="button" accessibilityLabel={copy['debug.title']} onPress={open} style={styles.button}>
      <Text style={styles.badge}>{copy['debug.button']}</Text>
    </Pressable>
  </View>;
}

const styles = StyleSheet.create({
  target: { position: 'absolute', width: size, height: size },
  button: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  badge: {
    backgroundColor: '#fff4d6', color: '#704021', fontWeight: '900', fontSize: 12,
    paddingHorizontal: 6, paddingVertical: 8, borderRadius: 18, overflow: 'hidden',
    borderWidth: 2, borderColor: '#dfac72',
  },
});
