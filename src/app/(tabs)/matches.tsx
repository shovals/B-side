import { router } from 'expo-router';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { useStore } from '../../data/store';
import { useI18n } from '../../i18n/I18n';
import { agreementCount } from '../../lib/game';
import { Avatar, C, T } from '../../components/ui';

export default function Matches() {
  const { matches, profile } = useStore();
  const { t, loc, row } = useI18n();
  const list = Object.values(matches).sort((a, b) => b.createdAt - a.createdAt);

  if (!list.length) {
    return (
      <View style={styles.empty}>
        <T style={{ color: C.muted, textAlign: 'center' }}>{t.noMatches}</T>
      </View>
    );
  }

  return (
    <FlatList
      style={{ backgroundColor: C.bg }}
      contentContainerStyle={{ padding: 16, gap: 10 }}
      data={list}
      keyExtractor={(m) => m.profileId}
      renderItem={({ item: m }) => {
        const p = profile(m.profileId);
        if (!p) return null;
        const lastMsg = [...m.messages].reverse().find((x) => x.from !== 'system');
        const g = m.game;
        const status = !g?.done
          ? t.gameNotPlayed
          : g.theirs
            ? t.gameDone(agreementCount(g.mine, g.theirs), g.questions.length)
            : t.gameWaiting;
        return (
          <Pressable
            onPress={() => router.push({ pathname: '/match/[id]', params: { id: m.profileId } })}
            style={({ pressed }) => [row, styles.item, pressed && { opacity: 0.7 }]}
          >
            <Avatar name={loc(p.name)} color={p.color} />
            <View style={{ flex: 1, gap: 2 }}>
              <View style={[row, { justifyContent: 'space-between' }]}>
                <T style={styles.name}>{loc(p.name)}</T>
                <T style={styles.pct}>{p.match.percent}%</T>
              </View>
              <T style={styles.sub} numberOfLines={1}>
                {lastMsg ? lastMsg.text : status}
              </T>
            </View>
          </Pressable>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  empty: { flex: 1, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center', padding: 24 },
  item: { gap: 12, alignItems: 'center', backgroundColor: C.surface, borderRadius: 16, padding: 12 },
  name: { fontSize: 17, fontWeight: '700' },
  pct: { color: C.accent, fontWeight: '800' },
  sub: { color: C.muted, fontSize: 14 },
});
