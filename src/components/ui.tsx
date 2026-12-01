import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { Stack, router } from 'expo-router';
import { useI18n } from '../i18n/I18n';
import { useSettings } from '../data/settings';

export const C = {
  bg: '#0E0C14',
  surface: '#1A1724',
  surface2: '#262236',
  border: '#352F4A',
  text: '#F4F1FA',
  muted: '#A39DB5',
  accent: '#FF5E7E',
  accent2: '#FFC857',
  good: '#4FD1A5',
  bad: '#8A8398',
};

/** Text that follows the current language direction. */
export function T({ style, children, numberOfLines }: { style?: StyleProp<TextStyle>; children: ReactNode; numberOfLines?: number }) {
  const { text } = useI18n();
  return (
    <Text style={[styles.text, text, style]} numberOfLines={numberOfLines}>
      {children}
    </Text>
  );
}

export function Button({
  title,
  onPress,
  variant = 'primary',
  disabled,
  loading,
  style,
}: {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'ghost';
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.btn,
        variant === 'primary' && { backgroundColor: C.accent },
        variant === 'secondary' && { backgroundColor: C.surface2, borderColor: C.border, borderWidth: 1 },
        (pressed || disabled) && { opacity: 0.6 },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={C.text} />
      ) : (
        <Text style={[styles.btnText, variant === 'ghost' && { color: C.muted }]}>{title}</Text>
      )}
    </Pressable>
  );
}

export function Avatar({ name, color, size = 56 }: { name: string; color: string; size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: '#fff', fontSize: size * 0.42, fontWeight: '700' }}>{name.slice(0, 1)}</Text>
    </View>
  );
}

export function Chip({ label, tone = 'default' }: { label: string; tone?: 'default' | 'accent' }) {
  return (
    <View style={[styles.chip, tone === 'accent' && { backgroundColor: '#3A1F2C', borderColor: C.accent }]}>
      <Text style={[styles.chipText, tone === 'accent' && { color: C.accent }]}>{label}</Text>
    </View>
  );
}

export function Chips({ items, tone, max = 6 }: { items: string[]; tone?: 'default' | 'accent'; max?: number }) {
  const { row } = useI18n();
  return (
    <View style={[row, { flexWrap: 'wrap', gap: 6 }]}>
      {items.slice(0, max).map((x) => (
        <Chip key={x} label={x} tone={tone} />
      ))}
    </View>
  );
}

/** Album-art placeholder + song: the icebreaker block. */
export function NowPlaying({ song, artist, label }: { song: string; artist: string; label: string }) {
  const { row } = useI18n();
  return (
    <View style={[row, styles.np]}>
      <View style={styles.npArt}>
        <Text style={{ fontSize: 22 }}>♪</Text>
      </View>
      <View style={{ flex: 1 }}>
        <T style={styles.npLabel}>{label}</T>
        <T style={styles.npSong} numberOfLines={1}>
          {song}
        </T>
        <T style={styles.npArtist} numberOfLines={1}>
          {artist}
        </T>
      </View>
    </View>
  );
}

/** Shown while a screen's data is still arriving (e.g. right after a reload in live mode). */
export function Loading() {
  return (
    <View style={{ flex: 1, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center' }}>
      <Stack.Screen options={{ title: '' }} />
      <ActivityIndicator color={C.accent} />
    </View>
  );
}

/** For a chat/game whose match is gone (blocked, reported, or the other side left). */
export function Unavailable() {
  const { t } = useI18n();
  return (
    <View style={{ flex: 1, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24 }}>
      <Stack.Screen options={{ title: '' }} />
      <T style={{ color: C.muted, textAlign: 'center' }}>{t.conversationGone}</T>
      <Button title={t.back} variant="secondary" onPress={() => (router.canGoBack() ? router.back() : router.replace('/matches'))} />
    </View>
  );
}

export function LanguageToggle() {
  const { t, lang } = useI18n();
  const { setLang } = useSettings();
  return (
    <Pressable accessibilityRole="button" onPress={() => setLang(lang === 'he' ? 'en' : 'he')} style={styles.lang}>
      <Text style={styles.langText}>{t.language}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  text: { color: C.text, fontSize: 15 },
  btn: { paddingVertical: 14, paddingHorizontal: 20, borderRadius: 14, alignItems: 'center', justifyContent: 'center', minHeight: 50 },
  btnText: { color: C.text, fontSize: 16, fontWeight: '700' },
  chip: { paddingVertical: 5, paddingHorizontal: 10, borderRadius: 999, backgroundColor: C.surface2, borderWidth: 1, borderColor: C.border },
  chipText: { color: C.text, fontSize: 13 },
  np: { gap: 12, alignItems: 'center', backgroundColor: C.surface2, borderRadius: 14, padding: 10 },
  npArt: { width: 52, height: 52, borderRadius: 8, backgroundColor: C.accent2, alignItems: 'center', justifyContent: 'center' },
  npLabel: { color: C.accent2, fontSize: 12, fontWeight: '700', textTransform: 'uppercase' },
  npSong: { fontSize: 16, fontWeight: '700' },
  npArtist: { color: C.muted, fontSize: 14 },
  lang: { paddingVertical: 6, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1, borderColor: C.border },
  langText: { color: C.text, fontSize: 13, fontWeight: '600' },
});
