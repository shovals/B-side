import { ScrollView, StyleSheet, View } from 'react-native';
import { useStore } from '../../data/store';
import { useI18n } from '../../i18n/I18n';
import { Avatar, Button, C, Chips, LanguageToggle, NowPlaying, T } from '../../components/ui';

export default function Profile() {
  const { me, logout, blocked, unblock } = useStore();
  const { t, row } = useI18n();
  if (!me) return null;
  const genres = [...new Set(me.music.topArtists.flatMap((a) => a.genres))];

  return (
    <ScrollView style={{ backgroundColor: C.bg }} contentContainerStyle={styles.root}>
      <View style={[row, { alignItems: 'center', gap: 14 }]}>
        <Avatar name={me.name} color={C.accent} size={72} />
        <View style={{ flex: 1 }}>
          <T style={styles.name}>{me.name}</T>
          {!!me.bio && <T style={{ color: C.muted }}>{me.bio}</T>}
        </View>
        <LanguageToggle />
      </View>

      <T style={styles.section}>{t.myMusic}</T>
      <T style={{ color: C.muted }}>
        {t.source}: {{ spotify: t.sourceSpotify, manual: t.sourceManual, demo: t.sourceDemo }[me.music.source]}
      </T>
      {me.music.lastPlayed && <NowPlaying label={t.lastPlayed} song={me.music.lastPlayed.name} artist={me.music.lastPlayed.artist} />}

      <T style={styles.section}>{t.topArtists}</T>
      <Chips items={me.music.topArtists.map((a) => a.name)} max={20} tone="accent" />
      {genres.length > 0 && <Chips items={genres} max={20} />}

      {blocked.length > 0 && (
        <>
          <T style={styles.section}>{t.blockedUsers}</T>
          {blocked.map((b) => (
            <View key={b.id} style={[row, styles.blockedRow]}>
              <T style={{ flex: 1 }}>{b.name || '—'}</T>
              <Button title={t.unblock} variant="secondary" onPress={() => void unblock(b.id)} style={styles.unblockBtn} />
            </View>
          ))}
        </>
      )}

      <Button
        title={t.logout}
        variant="ghost"
        style={{ marginTop: 24 }}
        onPress={() => void logout()}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { padding: 20, gap: 14 },
  name: { fontSize: 24, fontWeight: '800' },
  blockedRow: { alignItems: 'center', gap: 12, backgroundColor: C.surface, borderRadius: 12, padding: 10 },
  unblockBtn: { paddingVertical: 8, minHeight: 0 },
  section: { fontSize: 13, color: C.muted, fontWeight: '700', textTransform: 'uppercase', marginTop: 10 },
});
