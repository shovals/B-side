import { useEffect } from 'react';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useStore } from '../../../data/store';
import { useI18n } from '../../../i18n/I18n';
import { agreementCount } from '../../../lib/game';
import { Button, C, Loading, T, Unavailable } from '../../../components/ui';

export default function Game() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { matches, profile, startGame, answerGame } = useStore();
  const { t, loc, row } = useI18n();

  const m = matches[id];
  const p = profile(id);
  useEffect(() => {
    if (m && !m.game) startGame(id);
  }, [id, m, startGame]);

  const game = m?.game;
  if (!m || !p) return <Unavailable />;
  if (!game) return <Loading />;
  const name = loc(p.name);

  // Goes back to the chat if we came from it, otherwise opens it.
  const goToChat = () => router.dismissTo({ pathname: '/match/[id]', params: { id } });

  const theirAnswers = game.theirs;
  if (game.done && !theirAnswers) {
    return (
      <View style={[styles.root, { flex: 1, backgroundColor: C.bg, justifyContent: 'center' }]}>
        <Stack.Screen options={{ title: t.gameTitle }} />
        <Text style={{ fontSize: 48, textAlign: 'center' }}>⏳</Text>
        <T style={{ textAlign: 'center', fontSize: 18 }}>{t.waitingFor(name)}</T>
        <Button title={t.backToChat} onPress={goToChat} style={{ marginTop: 12 }} />
      </View>
    );
  }

  if (game.done && theirAnswers) {
    const n = agreementCount(game.mine, theirAnswers);
    return (
      <ScrollView style={{ backgroundColor: C.bg }} contentContainerStyle={styles.root}>
        <Stack.Screen options={{ title: t.gameResults }} />
        <Text style={styles.big}>
          {n}/{game.questions.length}
        </Text>
        <T style={{ textAlign: 'center', color: C.muted }}>{t.gameDone(n, game.questions.length)}</T>

        <View style={[row, styles.headRow]}>
          <T style={[styles.headCell, { flex: 1 }]}>{t.you}</T>
          <T style={[styles.headCell, { flex: 1 }]}>{name}</T>
          <View style={{ width: 28 }} />
        </View>
        {game.questions.map((q, i) => {
          const mine = game.mine[i] === 0 ? q.a : q.b;
          const theirs = theirAnswers[i] === 0 ? q.a : q.b;
          const same = mine === theirs;
          return (
            <View key={i} style={[row, styles.resultRow]} accessibilityLabel={same ? t.agree : t.disagree}>
              <T style={{ flex: 1, fontWeight: '600' }}>{mine}</T>
              <T style={{ flex: 1, fontWeight: '600' }}>{theirs}</T>
              <Text style={{ width: 28, textAlign: 'center', fontSize: 18, color: same ? C.good : C.accent }}>{same ? '✓' : '✕'}</Text>
            </View>
          );
        })}
        <Button title={t.backToChat} onPress={goToChat} style={{ marginTop: 12 }} />
      </ScrollView>
    );
  }

  const i = game.mine.length;
  const q = game.questions[i];
  return (
    <View style={[styles.root, { flex: 1, backgroundColor: C.bg }]}>
      <Stack.Screen options={{ title: t.gameTitle }} />
      <T style={{ color: C.muted, textAlign: 'center' }}>{t.gameIntro(name)}</T>
      <T style={styles.progress}>{t.gameQuestion(i + 1, game.questions.length)}</T>
      <View style={styles.progressBar}>
        <View style={[styles.progressFill, { width: `${(i / game.questions.length) * 100}%` }]} />
      </View>

      <View style={{ flex: 1, justifyContent: 'center', gap: 14 }}>
        <Option label={q.a} onPress={() => answerGame(id, 0)} />
        <Text style={styles.or}>{t.or}</Text>
        <Option label={q.b} onPress={() => answerGame(id, 1)} />
      </View>
    </View>
  );
}

function Option({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.option, pressed && { backgroundColor: C.accent, transform: [{ scale: 0.98 }] }]}
    >
      <Text style={styles.optionText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { padding: 20, gap: 12 },
  progress: { textAlign: 'center', fontWeight: '700' },
  progressBar: { height: 6, backgroundColor: C.surface2, borderRadius: 3, overflow: 'hidden' },
  progressFill: { height: 6, backgroundColor: C.accent },
  option: {
    paddingVertical: 34,
    borderRadius: 20,
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.border,
    alignItems: 'center',
  },
  optionText: { color: C.text, fontSize: 24, fontWeight: '800', textAlign: 'center' },
  or: { color: C.muted, textAlign: 'center', fontSize: 16, fontWeight: '700' },
  big: { color: C.accent, fontSize: 64, fontWeight: '900', textAlign: 'center' },
  headRow: { gap: 8, marginTop: 12 },
  headCell: { color: C.muted, fontSize: 13, fontWeight: '700' },
  resultRow: { gap: 8, backgroundColor: C.surface, padding: 12, borderRadius: 12, alignItems: 'center' },
});
