import { useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { debugHintCopy, type DebugCopy } from './debug-copy';

// The parent keys this component by the trial, so hiding the overlay for
// feedback or a background transition preserves the tester's dismissal.
export function DebugHint({ sceneId, copy, visible, trigger }: {
  sceneId: string; copy: DebugCopy; visible: boolean;
  trigger: { top: number; bottom: number };
}) {
  const [dismissed, setDismissed] = useState(false);
  const [height, setHeight] = useState(0);
  const { height: screen } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  if (dismissed || !visible) return null;
  const { title, body } = debugHintCopy(copy, sceneId);
  // Fit below the pill when possible, otherwise sit just above it on either
  // docked side. Only the close button intercepts scene gestures.
  const safeBottom = insets.bottom + 8;
  const fitsBelow = trigger.bottom + 8 <= screen - safeBottom - height;
  const fitsAbove = trigger.top - 8 - height >= insets.top;
  return <View pointerEvents="box-none" onLayout={event => setHeight(event.nativeEvent.layout.height)}
    style={[styles.banner, {
      left: insets.left + 12, right: insets.right + 12,
      bottom: fitsBelow || !fitsAbove ? safeBottom : screen - trigger.top + 8,
    }]}>
    <View pointerEvents="none" style={styles.copy}>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.body}>{body}</Text>
    </View>
    <Pressable accessibilityRole="button" accessibilityLabel={copy['debug.hintClose']}
      onPress={() => setDismissed(true)} style={styles.close}>
      <Text style={styles.cross}>×</Text>
    </Pressable>
  </View>;
}

const styles = StyleSheet.create({
  banner: { position: 'absolute', flexDirection: 'row', alignItems: 'flex-start',
    backgroundColor: '#fffaf0', borderColor: '#dfac72', borderWidth: 1, borderRadius: 16 },
  copy: { flex: 1, paddingLeft: 14, paddingVertical: 10, gap: 3 },
  title: { color: '#08695d', fontSize: 14, fontWeight: '800' },
  body: { color: '#4a2a12', fontSize: 15, lineHeight: 21 },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  cross: { color: '#704021', fontSize: 24 },
});
