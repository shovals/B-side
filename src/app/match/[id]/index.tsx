import { useRef, useState } from 'react';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useStore } from '../../../data/store';
import { useI18n } from '../../../i18n/I18n';
import { agreementCount } from '../../../lib/game';
import { C, NowPlaying, T, Unavailable } from '../../../components/ui';
import { SafetySheet } from '../../../components/SafetySheet';

export default function Chat() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { matches, profile, sendMessage } = useStore();
  const { t, loc, row, isRTL, text } = useI18n();
  const [draft, setDraft] = useState('');
  const [safetyOpen, setSafetyOpen] = useState(false);
  const [name, setName] = useState('');
  const list = useRef<FlatList>(null);

  const m = matches[id];
  const p = profile(id);

  // The sheet sits at the same place in both branches below, so React keeps its state:
  // after a block the match vanishes while the sheet is still showing "done".
  const sheet = (
    <SafetySheet
      visible={safetyOpen}
      profileId={id}
      name={name}
      onClose={() => setSafetyOpen(false)}
      onDone={() => (router.canGoBack() ? router.back() : router.replace('/matches'))}
    />
  );
  if (!m || !p) {
    return (
      <>
        {sheet}
        <Unavailable />
      </>
    );
  }

  const send = () => {
    const v = draft.trim();
    if (!v) return;
    sendMessage(id, v);
    setDraft('');
  };

  const game = m.game;
  const gameLabel = !game?.done
    ? t.playGame
    : game.theirs
      ? t.gameDone(agreementCount(game.mine, game.theirs), game.questions.length)
      : t.gameWaiting;

  return (
    <>
      {sheet}
      <SafeAreaView edges={['bottom']} style={{ flex: 1, backgroundColor: C.bg }}>
        <Stack.Screen
          options={{
            title: `${loc(p.name)} · ${p.match.percent}%`,
            headerRight: () => (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t.moreOptions}
                hitSlop={12}
                onPress={() => {
                  setName(loc(p.name));
                  setSafetyOpen(true);
                }}
                style={{ paddingHorizontal: 12 }}
              >
                <Text style={{ color: C.text, fontSize: 24, fontWeight: '900' }}>⋯</Text>
              </Pressable>
            ),
          }}
        />
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          keyboardVerticalOffset={90}
        >
          <Pressable
            onPress={() => router.push({ pathname: '/match/[id]/game', params: { id } })}
            style={({ pressed }) => [row, styles.gameBanner, pressed && { opacity: 0.8 }]}
          >
            <Text style={{ fontSize: 20 }}>🎸</Text>
            <T style={{ flex: 1, fontWeight: '700' }}>
              {t.gameTitle}: {gameLabel}
            </T>
            <Text style={{ color: C.muted, fontSize: 18 }}>{isRTL ? '‹' : '›'}</Text>
          </Pressable>

          <FlatList
            ref={list}
            data={m.messages}
            keyExtractor={(x) => x.id}
            contentContainerStyle={{ padding: 16, gap: 8, flexGrow: 1 }}
            onContentSizeChange={() => list.current?.scrollToEnd({ animated: true })}
            ListHeaderComponent={
              p.music.lastPlayed ? (
                <View style={{ gap: 8, marginBottom: 12 }}>
                  <NowPlaying label={t.lastPlayed} song={p.music.lastPlayed.name} artist={p.music.lastPlayed.artist} />
                  {m.messages.length === 0 && (
                    <T style={{ color: C.muted, fontSize: 13 }}>
                      {t.icebreaker(p.music.lastPlayed.name, p.music.lastPlayed.artist)}
                    </T>
                  )}
                </View>
              ) : undefined
            }
            renderItem={({ item }) => {
              if (item.from === 'system') {
                return (
                  <View style={styles.system}>
                    <Text style={styles.systemText}>{item.text}</Text>
                  </View>
                );
              }
              const mine = item.from === 'me';
              // Outgoing bubbles sit on the "end" side of the reading direction.
              const alignEnd = mine !== isRTL;
              return (
                <View
                  style={[styles.bubble, mine ? styles.mine : styles.theirs, { alignSelf: alignEnd ? 'flex-end' : 'flex-start' }]}
                >
                  <T style={{ color: mine ? '#fff' : C.text }}>{item.text}</T>
                </View>
              );
            }}
          />

          <View style={[row, styles.inputRow]}>
            <TextInput
              value={draft}
              onChangeText={setDraft}
              placeholder={t.chatPlaceholder}
              placeholderTextColor={C.muted}
              style={[styles.input, text]}
              onSubmitEditing={send}
              returnKeyType="send"
            />
            <Pressable accessibilityRole="button" accessibilityLabel={t.send} onPress={send} style={styles.sendBtn}>
              <Text style={{ color: '#fff', fontWeight: '800', fontSize: 18 }}>{isRTL ? '←' : '→'}</Text>
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </>
  );
}

const styles = StyleSheet.create({
  gameBanner: {
    gap: 10,
    alignItems: 'center',
    marginHorizontal: 16,
    marginTop: 8,
    padding: 12,
    borderRadius: 14,
    backgroundColor: '#2B2140',
    borderWidth: 1,
    borderColor: C.border,
  },
  bubble: { maxWidth: '80%', paddingVertical: 9, paddingHorizontal: 13, borderRadius: 18 },
  mine: { backgroundColor: C.accent },
  theirs: { backgroundColor: C.surface2 },
  system: {
    alignSelf: 'center',
    backgroundColor: C.surface,
    borderRadius: 12,
    paddingVertical: 6,
    paddingHorizontal: 12,
    marginVertical: 4,
  },
  systemText: { color: C.accent2, fontSize: 13, textAlign: 'center' },
  inputRow: { gap: 8, padding: 10, borderTopWidth: 1, borderTopColor: C.border, alignItems: 'center' },
  input: {
    flex: 1,
    backgroundColor: C.surface,
    borderRadius: 22,
    paddingHorizontal: 16,
    paddingVertical: 10,
    color: C.text,
    fontSize: 16,
  },
  sendBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center' },
});
