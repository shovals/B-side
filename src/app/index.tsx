import { useEffect } from 'react';
import { Redirect, router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useStore } from '../data/store';
import { useI18n } from '../i18n/I18n';
import { Button, C, LanguageToggle, T } from '../components/ui';
import { useSpotifyLogin } from '../music/spotify';
import { DEMO_ME_MUSIC } from '../data/demoUsers';
import { pending } from '../data/pending';
import { supabaseConfigured } from '../data/supabase';

export default function Welcome() {
  const { me } = useStore();
  const { t, row } = useI18n();
  const spotify = useSpotifyLogin();

  useEffect(() => {
    if (spotify.state.status === 'done') {
      pending.music = spotify.state.music;
      pending.name = spotify.state.displayName;
      pending.target = supabaseConfigured ? 'live' : 'demo';
      router.push('/setup');
    }
  }, [spotify.state]);

  if (me) return <Redirect href="/discover" />;

  const tryDemo = () => {
    pending.music = DEMO_ME_MUSIC;
    pending.name = '';
    pending.target = 'demo';
    router.push('/setup');
  };

  const pickManually = () => {
    pending.target = supabaseConfigured ? 'live' : 'demo';
    router.push('/pick');
  };

  return (
    <SafeAreaView style={styles.root}>
      <View style={[row, { justifyContent: 'flex-end' }]}>
        <LanguageToggle />
      </View>
      <View style={styles.hero}>
        <Text style={styles.logo}>◉ B-Side</Text>
        <T style={styles.tagline}>{t.tagline}</T>
      </View>
      <View style={{ gap: 12 }}>
        <Button
          title={t.connectSpotify}
          onPress={spotify.login}
          disabled={!spotify.configured || !spotify.ready}
          loading={spotify.state.status === 'loading'}
        />
        {!spotify.configured && <T style={styles.note}>{t.spotifyNotConfigured}</T>}
        {spotify.state.status === 'error' && (
          <T style={[styles.note, { color: C.accent }]}>
            {t.spotifyError}: {spotify.state.message}
          </T>
        )}
        <Button title={t.pickArtists} variant="secondary" onPress={pickManually} />
        <Button title={t.tryDemo} variant="ghost" onPress={tryDemo} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg, padding: 24, justifyContent: 'space-between' },
  hero: { alignItems: 'center', gap: 12 },
  logo: { color: C.accent, fontSize: 44, fontWeight: '900', letterSpacing: -1 },
  tagline: { color: C.muted, fontSize: 17, textAlign: 'center' },
  note: { color: C.muted, fontSize: 13, textAlign: 'center' },
});
