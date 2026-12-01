import { useState } from 'react';
import { Redirect } from 'expo-router';
import { KeyboardAvoidingView, Platform, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AVATAR_COLORS } from '../data/store';
import { useSettings } from '../data/settings';
import { saveDemoMe } from '../data/demoStore';
import { createLiveProfile } from '../data/liveStore';
import { useI18n } from '../i18n/I18n';
import { Button, C, Chips, NowPlaying, T } from '../components/ui';
import { pending } from '../data/pending';

export default function Setup() {
  const { setMode } = useSettings();
  const { t, text } = useI18n();
  const [name, setName] = useState(pending.name);
  const [bio, setBio] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [color] = useState(() => AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)]);

  const music = pending.music;
  if (!music) return <Redirect href="/" />;

  // Switching the mode reloads the data layer, and the welcome screen then sends us to Discover.
  const done = async () => {
    const me = { name: name.trim(), bio: bio.trim(), color, music };
    setSaving(true);
    setError(null);
    try {
      if (pending.target === 'live') await createLiveProfile(me);
      else await saveDemoMe(me);
      pending.music = null;
      setMode(pending.target);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.root}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, gap: 20 }}>
        <T style={styles.title}>{t.setupTitle}</T>

        <View style={{ gap: 8 }}>
          <T style={styles.label}>{t.yourName}</T>
          <TextInput value={name} onChangeText={setName} style={[styles.input, text]} placeholderTextColor={C.muted} autoFocus />
        </View>
        <View style={{ gap: 8 }}>
          <T style={styles.label}>{t.yourBio}</T>
          <TextInput
            value={bio}
            onChangeText={setBio}
            style={[styles.input, text]}
            placeholder={t.bioPlaceholder}
            placeholderTextColor={C.muted}
            maxLength={80}
          />
        </View>

        <View style={{ gap: 8 }}>
          <T style={styles.label}>{t.topArtists}</T>
          <Chips items={music.topArtists.map((a) => a.name)} max={8} />
        </View>
        {music.lastPlayed && <NowPlaying label={t.lastPlayed} song={music.lastPlayed.name} artist={music.lastPlayed.artist} />}

        <View style={{ flex: 1 }} />
        {error && (
          <T style={{ color: C.accent }}>
            {t.somethingWrong}: {error}
          </T>
        )}
        <Button title={t.continue} onPress={done} disabled={!name.trim()} loading={saving} />
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg, padding: 24 },
  title: { fontSize: 28, fontWeight: '800' },
  label: { color: C.muted, fontSize: 14, fontWeight: '600' },
  input: {
    backgroundColor: C.surface,
    borderColor: C.border,
    borderWidth: 1,
    borderRadius: 12,
    color: C.text,
    fontSize: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
});
