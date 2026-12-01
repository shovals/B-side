import { useState } from 'react';
import { Redirect, router } from 'expo-router';
import { KeyboardAvoidingView, Platform, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useStore } from '../data/store';
import { useI18n } from '../i18n/I18n';
import { Button, C, Chips, NowPlaying, T } from '../components/ui';
import { pending } from '../data/pending';

export default function Setup() {
  const { setMe } = useStore();
  const { t, text } = useI18n();
  const [name, setName] = useState(pending.name);
  const [bio, setBio] = useState('');

  const music = pending.music;
  if (!music) return <Redirect href="/" />;

  const done = () => {
    setMe({ name: name.trim(), bio: bio.trim(), music });
    pending.music = null;
    router.replace('/discover');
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
        <Button title={t.continue} onPress={done} disabled={!name.trim()} />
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
