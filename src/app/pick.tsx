import { useMemo, useState } from 'react';
import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useI18n } from '../i18n/I18n';
import { Button, C, T } from '../components/ui';
import { CATALOG } from '../data/catalog';
import { pending } from '../data/pending';

const MIN = 3;
const MAX = 10;

/** Fallback for people without Spotify: build a ranked artist list by hand. */
export default function Pick() {
  const { t, row, text } = useI18n();
  const [picked, setPicked] = useState<string[]>([]);
  const [query, setQuery] = useState('');
  const [song, setSong] = useState('');
  const [artist, setArtist] = useState('');

  const all = useMemo(() => [...CATALOG.keys()].sort((a, b) => a.localeCompare(b)), []);
  const shown = all.filter((n) => n.toLowerCase().includes(query.trim().toLowerCase()));

  const toggle = (name: string) =>
    setPicked((p) => (p.includes(name) ? p.filter((x) => x !== name) : p.length >= MAX ? p : [...p, name]));

  const done = () => {
    pending.music = {
      source: 'manual',
      topArtists: picked.map((n) => CATALOG.get(n)!),
      lastPlayed: song.trim() ? { name: song.trim(), artist: artist.trim() } : null,
    };
    pending.name = '';
    router.push('/setup');
  };

  return (
    <SafeAreaView style={styles.root}>
      <T style={styles.title}>{t.pickTitle}</T>
      <T style={{ color: C.muted }}>{t.pickHint(picked.length)}</T>

      {picked.length > 0 && (
        <View style={[row, styles.wrap]}>
          {picked.map((n, i) => (
            <Pressable key={n} onPress={() => toggle(n)} style={[styles.chip, styles.chipOn]}>
              <Text style={styles.chipTextOn}>
                {i + 1}. {n} ✕
              </Text>
            </Pressable>
          ))}
        </View>
      )}

      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder={t.search}
        placeholderTextColor={C.muted}
        style={[styles.input, text]}
      />
      <ScrollView style={{ flex: 1 }} contentContainerStyle={[row, styles.wrap]}>
        {shown
          .filter((n) => !picked.includes(n))
          .map((n) => (
            <Pressable key={n} onPress={() => toggle(n)} style={({ pressed }) => [styles.chip, pressed && { opacity: 0.6 }]}>
              <Text style={styles.chipText}>{n}</Text>
            </Pressable>
          ))}
      </ScrollView>

      <T style={styles.label}>{t.nowListening}</T>
      <View style={[row, { gap: 8 }]}>
        <TextInput value={song} onChangeText={setSong} placeholder={t.songName} placeholderTextColor={C.muted} style={[styles.input, text, { flex: 1, minWidth: 0, width: 0 }]} />
        <TextInput value={artist} onChangeText={setArtist} placeholder={t.artistName} placeholderTextColor={C.muted} style={[styles.input, text, { flex: 1, minWidth: 0, width: 0 }]} />
      </View>

      <Button title={t.continue} onPress={done} disabled={picked.length < MIN} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg, padding: 20, gap: 12 },
  title: { fontSize: 28, fontWeight: '800' },
  label: { color: C.muted, fontSize: 14, fontWeight: '600' },
  wrap: { flexWrap: 'wrap', gap: 8 },
  chip: { paddingVertical: 8, paddingHorizontal: 12, borderRadius: 999, backgroundColor: C.surface2, borderWidth: 1, borderColor: C.border },
  chipOn: { backgroundColor: '#3A1F2C', borderColor: C.accent },
  chipText: { color: C.text, fontSize: 14 },
  chipTextOn: { color: C.accent, fontSize: 14, fontWeight: '700' },
  input: {
    backgroundColor: C.surface,
    borderColor: C.border,
    borderWidth: 1,
    borderRadius: 12,
    color: C.text,
    fontSize: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
});
