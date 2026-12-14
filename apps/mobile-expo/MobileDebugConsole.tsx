import { useCallback, useEffect, useRef, useState } from 'react';
import {
  FlatList, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import type { SupportedLocale } from '@wbr/i18n/locales';
import type { TestFeedbackInfo } from '@wbr/runtime';
import type { InteractionVariant } from '@wbr/shared/interaction-variant';
import { buildVerdict, shareVerdictText, tags, verdicts, type Tag, type Verdict } from './ab-verdict';
import { createVerdictQueue, type PendingVerdict } from './ab-verdict-queue';
import { DebugTrigger, type TriggerStep } from './DebugTrigger';
import { DebugHint } from './DebugHint';
import { debugCopy, type DebugCopy } from './debug-copy';
import { nextScene, sceneTitle, searchScenes } from './debug-scenes';
import type { DebugBridge } from './use-debug-bridge';

function Button({ label, press, selected, disabled = false, primary = false }: {
  label: string; press(): void; selected?: boolean; disabled?: boolean; primary?: boolean;
}) {
  return <Pressable accessibilityRole="button" accessibilityState={{ selected, disabled }}
    disabled={disabled} onPress={press}
    style={({ pressed }) => [styles.button, primary && styles.primary, selected && styles.selected,
      disabled && styles.disabled, pressed && styles.pressed]}>
    <Text style={[styles.label, (selected || primary) && styles.emphasis]}>{label}</Text>
  </Pressable>;
}

function Directory({ locale, jump }: { locale: SupportedLocale; jump(id: string): void }) {
  const [query, setQuery] = useState('');
  const copy = debugCopy[locale];
  const scenes = searchScenes(locale, query);
  return <>
    <TextInput style={styles.input} value={query} onChangeText={setQuery} autoCorrect={false}
      autoCapitalize="none" returnKeyType="search" clearButtonMode="while-editing"
      placeholder={copy['debug.search']} accessibilityLabel={copy['debug.search']} placeholderTextColor="#86654e"/>
    <FlatList data={scenes} keyExtractor={item => item.id} keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag" ListEmptyComponent={<Text style={styles.detail}>{copy['debug.empty']}</Text>}
      renderItem={({ item }) => <Pressable accessibilityRole="button" onPress={() => jump(item.id)}
        style={({ pressed }) => [styles.scene, pressed && styles.pressed]}>
        <Text style={styles.heading}>{item.title}</Text>
        <Text style={styles.detail}>{item.id}</Text>
      </Pressable>}/>
  </>;
}

type Props = {
  bridge: DebugBridge;
  locale: SupportedLocale;
  info: TestFeedbackInfo;
  active: boolean;
  available: boolean;
};

export function MobileDebugConsole({ bridge, locale, info, active, available }: Props) {
  const { trial, visible, setVisible } = bridge;
  const copy = debugCopy[locale];
  const [directory, setDirectory] = useState(false);
  const [advanceToNext, setAdvanceToNext] = useState(false);
  const [verdict, setVerdict] = useState<Verdict>();
  const [selected, setSelected] = useState<Tag[]>([]);
  const [note, setNote] = useState('');
  const [status, setStatus] = useState<keyof DebugCopy>();
  const [sending, setSending] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [count, setCount] = useState(0);
  const submission = useRef<PendingVerdict | undefined>(undefined);
  const pendingNextOnClose = useRef(false);
  const wasVisible = useRef(visible);
  // This component mounts only in internal builds. Configuration stays in RN.
  const [queue] = useState(() => createVerdictQueue({
    url: process.env.EXPO_PUBLIC_AB_WEBHOOK_URL,
    token: process.env.EXPO_PUBLIC_AB_WEBHOOK_TOKEN,
    storage: AsyncStorage, fetch, onCount: setCount,
  }));

  const currentVariant = trial?.currentVariant ?? bridge.request?.variant ?? 'A';

  function edited() {
    submission.current = undefined;
    setSubmitted(false);
    setStatus(undefined);
  }
  useEffect(() => {
    pendingNextOnClose.current = false;
    setAdvanceToNext(false);
    setVerdict(undefined); setSelected([]); setNote(''); setDirectory(false);
  }, [trial?.sceneId]);
  useEffect(() => {
    if (currentVariant === 'A') {
      pendingNextOnClose.current = false;
      setAdvanceToNext(false);
    }
  }, [currentVariant]);
  useEffect(() => {
    if (wasVisible.current && !visible && pendingNextOnClose.current) {
      pendingNextOnClose.current = false;
      setAdvanceToNext(true);
    }
    wasVisible.current = visible;
  }, [visible]);
  useEffect(edited, [trial?.sceneId, trial?.currentVariant, locale]);
  useEffect(() => {
    if (!available && visible) {
      pendingNextOnClose.current = false;
      setVisible(false);
    }
  }, [available, visible, setVisible]);

  const retry = useCallback(async (manual = false) => {
    setRetrying(true);
    try {
      const { pending, sent } = await queue.retry();
      if (queue.configured && (manual || pending || sent)) {
        setStatus(pending ? 'debug.pending' : 'debug.retried');
      }
    } catch { setStatus('debug.storageError'); }
    finally { setRetrying(false); }
  }, [queue]);
  useEffect(() => { if (active) void retry(); }, [active, retry]);
  useEffect(() => { if (visible) void retry(); }, [visible, retry]);

  // Send, retries and the share sheet use one immutable snapshot until edited.
  function snapshot() {
    if (!trial || !verdict) return;
    const model = Platform.OS === 'android' ? Platform.constants.Model :
      Constants.platform?.ios?.model ?? Constants.platform?.ios?.platform;
    return submission.current ??= {
      id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      payload: buildVerdict({
        ...trial, sceneTitle: sceneTitle(locale, trial.sceneId), verdict, tags: selected, note,
      }, {
        ...info, model,
        osVersion: Platform.OS === 'android' ? Platform.constants.Release || info.osVersion : info.osVersion,
        appVersion: info.appVersion === 'unknown' ? Constants.expoConfig?.version ?? info.appVersion : info.appVersion,
      }),
    };
  }
  async function send() {
    const item = snapshot();
    if (!item || sending || submitted || !queue.configured) return;
    setSending(true);
    try {
      const result = await queue.send(item);
      if (submission.current === item) {
        setSubmitted(result !== 'unconfigured');
        setStatus(`debug.${result}`);
      }
    } catch { setStatus('debug.storageError'); }
    finally { setSending(false); }
  }
  async function share() {
    const item = snapshot();
    if (!item) return;
    try { await Share.share({ message: shareVerdictText(item.payload, copy) }); }
    catch { setStatus('debug.shareError'); }
  }

  if (!available) return null;
  const close = () => { setVisible(false); setDirectory(false); };
  const jumpTo = (id: string) => {
    pendingNextOnClose.current = false;
    setAdvanceToNext(false);
    setDirectory(false);
    bridge.jump(id);
  };
  const selectVariant = (variant: InteractionVariant) => {
    pendingNextOnClose.current = false;
    setAdvanceToNext(false);
    bridge.select(variant);
  };
  const upcoming = trial && nextScene(locale, trial.sceneId);
  const next = upcoming && {
    label: copy[upcoming.wrapped ? 'debug.nextWrap' : 'debug.next'].replace('{title}', upcoming.title),
    go() { jumpTo(upcoming.id); },
  };
  const step: TriggerStep = currentVariant === 'A' ? 'A' : advanceToNext && next ? 'next' : 'B';
  return <>
    <DebugTrigger copy={copy} ready={bridge.ready} hasScene={Boolean(trial)} next={next} step={step}
      renderHint={trigger => trial && <DebugHint key={`${trial.sceneId}:${trial.currentVariant}:${bridge.request?.run}`}
        trigger={trigger} sceneId={trial.sceneId} copy={copy}
        visible={active && bridge.ready && !visible && step !== 'next'}/>}
      switchToB={() => selectVariant('B')}
      openFeedback={() => {
        if (trial && step === 'B') pendingNextOnClose.current = true;
        setVisible(true);
      }}/>
    <Modal transparent animationType="fade" visible={visible} onRequestClose={close}>
      <SafeAreaView style={styles.scrim}>
        <KeyboardAvoidingView style={styles.sheet} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={styles.header}>
            <Text style={styles.title}>{directory ? copy['debug.directory'] : copy['debug.title']}</Text>
            <Button label={copy['debug.close']} press={close}/>
          </View>
          {directory ? <Directory locale={locale} jump={jumpTo}/> :
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.body}>
              <Button label={copy['debug.directory']} press={() => setDirectory(true)} primary/>
              {bridge.storageError && <Text style={styles.problem}>{copy['debug.variantError']}</Text>}
              {trial ? <>
                <View style={styles.card}>
                  <Text style={styles.heading}>{sceneTitle(locale, trial.sceneId)}</Text>
                  <Text style={styles.detail}>{trial.sceneId}</Text>
                  <View style={styles.row}>
                    {(['A', 'B'] as const).map(variant => <Button key={variant} label={copy[`debug.${variant}`]}
                      selected={trial.currentVariant === variant} press={() => selectVariant(variant)}/>)}
                  </View>
                  <Text style={styles.detail}>{copy['debug.tried']} · {trial.variantsTried.join(' / ')}</Text>
                  <Text style={styles.detail}>{copy['debug.switch']}</Text>
                  <Text style={styles.detail}>{copy['debug.flow']}</Text>
                </View>
                <Text style={styles.heading}>{copy['debug.verdict']}</Text>
                <View style={styles.row}>
                  {verdicts.map(value => <Button key={value} label={copy[`debug.verdict.${value}`]}
                    selected={verdict === value} press={() => { edited(); setVerdict(value); }}/>)}
                </View>
                <Text style={styles.heading}>{copy['debug.tags']}</Text>
                <View style={styles.row}>
                  {tags.map(tag => <Button key={tag} label={copy[`debug.tag.${tag}`]} selected={selected.includes(tag)}
                    press={() => {
                      edited();
                      setSelected(old => old.includes(tag) ? old.filter(item => item !== tag) : [...old, tag]);
                    }}/>)}
                </View>
                <TextInput multiline maxLength={2000} style={[styles.input, styles.note]} value={note}
                  accessibilityLabel={copy['debug.note']} placeholder={copy['debug.note']} placeholderTextColor="#86654e"
                  onChangeText={value => { edited(); setNote(value); }}/>
                <View style={styles.row}>
                  <Button label={copy[sending ? 'debug.busy' : 'debug.send']} press={send} primary
                    disabled={!verdict || sending || !queue.configured || submitted}/>
                  <Button label={copy['debug.share']} press={share} disabled={!verdict}/>
                </View>
                {next && <Button label={next.label} press={next.go}/>}
              </> : <Text style={styles.detail}>{copy['debug.start']}</Text>}
              {!queue.configured && <Text style={styles.problem}>{copy['debug.unconfigured']}</Text>}
              {status && <Text accessibilityLiveRegion="polite" style={styles.detail}>{copy[status]}</Text>}
              <Button label={`${copy[retrying && count ? 'debug.busy' : 'debug.retry']} (${count})`}
                press={() => void retry(true)} disabled={retrying || !count || !queue.configured}/>
            </ScrollView>}
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  </>;
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: '#34261d73', justifyContent: 'flex-end' },
  sheet: { height: '94%', backgroundColor: '#fcf3dd', marginHorizontal: 8, paddingHorizontal: 16,
    borderRadius: 26, borderWidth: 3, borderColor: '#fff9ec', gap: 10, overflow: 'hidden' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: 12 },
  title: { flex: 1, color: '#4a2a12', fontSize: 21, fontWeight: '900' },
  body: { gap: 12, paddingBottom: 24 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  card: { gap: 8, backgroundColor: '#fffaf0', padding: 14, borderRadius: 18 },
  heading: { fontSize: 17, fontWeight: '800', color: '#4a2a12' },
  detail: { fontSize: 14, lineHeight: 20, color: '#704527' },
  problem: { fontSize: 15, color: '#963c21', lineHeight: 21 },
  scene: { minHeight: 58, paddingVertical: 10, paddingHorizontal: 6, borderBottomWidth: 1, borderColor: '#e8d5ac' },
  input: { color: '#4a2a12', minHeight: 46, backgroundColor: '#fffdf5', fontSize: 16, padding: 12,
    borderColor: '#dfc79b', borderWidth: 1, borderRadius: 14 },
  note: { minHeight: 84, maxHeight: 160, textAlignVertical: 'top' },
  button: { minHeight: 44, flexShrink: 1, flexGrow: 1, paddingHorizontal: 14, paddingVertical: 9, alignItems: 'center',
    justifyContent: 'center', borderRadius: 22, backgroundColor: '#fffaf0', borderWidth: 2, borderColor: '#ecd7b1' },
  label: { color: '#633916', fontSize: 15, fontWeight: '700', textAlign: 'center' },
  primary: { backgroundColor: '#58decc', borderColor: '#a2efe1' },
  selected: { backgroundColor: '#a2efe1', borderColor: '#148779' },
  emphasis: { color: '#064a43', fontWeight: '900' },
  pressed: { opacity: 0.7 },
  disabled: { opacity: 0.45 },
});
