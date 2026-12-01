import { useCallback, useRef, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useStore, type Candidate } from '../../data/store';
import { useI18n } from '../../i18n/I18n';
import { SwipeDeck, type SwipeDeckHandle } from '../../components/SwipeDeck';
import { Avatar, Button, C, T } from '../../components/ui';
import { SafetySheet } from '../../components/SafetySheet';

export default function Discover() {
  const { candidates, swipe, resetDeck, me, kind, error } = useStore();
  const { t, loc, row } = useI18n();
  const deck = useRef<SwipeDeckHandle | null>(null);
  const [matched, setMatched] = useState<Candidate | null>(null);
  // The sheet stays mounted and only toggles `visible`: unmounting a Modal mid-animation
  // leaves a stray copy behind on web. `safetyTarget` keeps the name while it fades out.
  const [safetyOpen, setSafetyOpen] = useState(false);
  const [safetyTarget, setSafetyTarget] = useState<Candidate | null>(null);
  const openSafety = (c: Candidate) => {
    setSafetyTarget(c);
    setSafetyOpen(true);
  };

  // In live mode, look for people who joined since the last load whenever this tab is opened.
  useFocusEffect(
    useCallback(() => {
      if (kind === 'live') resetDeck();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [kind]),
  );

  const onSwipe = (id: string, dir: 'like' | 'pass') => {
    const card = candidates.find((c) => c.id === id) ?? null;
    void swipe(id, dir).then((isMatch) => {
      if (isMatch) setMatched(card);
    });
  };

  return (
    <View style={styles.root}>
      {error && (
        <T style={{ color: C.accent, fontSize: 13, marginBottom: 8 }}>
          {t.somethingWrong}: {error}
        </T>
      )}
      {candidates.length ? (
        <>
          <SwipeDeck cards={candidates} onSwipe={onSwipe} onMore={openSafety} ref={deck} />
          <View style={[row, styles.actions]}>
            <RoundBtn label="✕" color={C.bad} a11y={t.pass} onPress={() => deck.current?.swipe('pass')} />
            <RoundBtn label="♥" color={C.accent} a11y={t.like} onPress={() => deck.current?.swipe('like')} />
          </View>
        </>
      ) : (
        <View style={styles.empty}>
          <T style={{ color: C.muted, textAlign: 'center' }}>{kind === 'live' ? t.deckEmptyLive : t.deckEmpty}</T>
          <Button title={kind === 'live' ? t.refresh : t.resetDeck} variant="secondary" onPress={resetDeck} />
        </View>
      )}

      <SafetySheet
        visible={safetyOpen}
        profileId={safetyTarget?.id ?? ''}
        name={safetyTarget ? loc(safetyTarget.name) : ''}
        onClose={() => setSafetyOpen(false)}
      />

      <Modal visible={!!matched} transparent animationType="fade" onRequestClose={() => setMatched(null)}>
        {matched && (
          <View style={styles.overlay}>
            <View style={styles.matchBox}>
              <Text style={styles.matchTitle}>{t.itsAMatch}</Text>
              <View style={[row, { gap: 16, justifyContent: 'center' }]}>
                <Avatar name={me?.name ?? '?'} color={C.accent} size={72} />
                <Avatar name={loc(matched.name)} color={matched.color} size={72} />
              </View>
              <T style={{ textAlign: 'center', color: C.muted }}>{t.matchBody(loc(matched.name))}</T>
              <Text style={styles.matchPct}>
                {matched.match.percent}% {t.musicMatch}
              </Text>
              <Button
                title={t.playGame}
                onPress={() => {
                  const id = matched.id;
                  setMatched(null);
                  router.push({ pathname: '/match/[id]/game', params: { id } });
                }}
              />
              <Button title={t.keepSwiping} variant="ghost" onPress={() => setMatched(null)} />
            </View>
          </View>
        )}
      </Modal>
    </View>
  );
}

function RoundBtn({ label, color, a11y, onPress }: { label: string; color: string; a11y: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11y}
      onPress={onPress}
      style={({ pressed }) => [styles.round, { borderColor: color }, pressed && { transform: [{ scale: 0.92 }] }]}
    >
      <Text style={{ color, fontSize: 28, fontWeight: '800' }}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg, padding: 16, paddingBottom: 8 },
  actions: { justifyContent: 'center', gap: 36, paddingVertical: 14 },
  round: {
    width: 68,
    height: 68,
    borderRadius: 34,
    borderWidth: 2,
    backgroundColor: C.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16 },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.75)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  matchBox: { backgroundColor: C.surface, borderRadius: 24, padding: 24, gap: 16, width: '100%', maxWidth: 400 },
  matchTitle: { color: C.accent, fontSize: 34, fontWeight: '900', textAlign: 'center' },
  matchPct: { color: C.accent2, fontSize: 18, fontWeight: '700', textAlign: 'center' },
});
