import type { ReactNode } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, I18nManager, Platform, View } from 'react-native';
import { SettingsProvider, useSettings } from '../data/settings';
import { useStore } from '../data/store';
import { DemoStoreProvider } from '../data/demoStore';
import { LiveStoreProvider } from '../data/liveStore';
import { supabaseConfigured } from '../data/supabase';
import { I18nProvider } from '../i18n/I18n';
import { C } from '../components/ui';

// The app mirrors its own layout per language (see src/i18n). Stop the OS from also
// mirroring it on phones set to Hebrew, which would flip everything back.
// The OS setting takes effect from the next launch if it was on.
if (Platform.OS !== 'web') {
  I18nManager.allowRTL(false);
  I18nManager.forceRTL(false);
}

function Spinner() {
  return (
    <View style={{ flex: 1, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center' }}>
      <ActivityIndicator color={C.accent} />
    </View>
  );
}

function DataLayer({ children }: { children: ReactNode }) {
  const { mode, epoch } = useSettings();
  // Remount on every mode change so the chosen store loads fresh.
  const key = `${mode}-${epoch}`;
  if (mode === 'live' && supabaseConfigured) return <LiveStoreProvider key={key}>{children}</LiveStoreProvider>;
  return <DemoStoreProvider key={key}>{children}</DemoStoreProvider>;
}

function Screens() {
  const { loaded } = useStore();
  if (!loaded) return <Spinner />;
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: C.bg },
        headerTintColor: C.text,
        headerShadowVisible: false,
        contentStyle: { backgroundColor: C.bg },
      }}
    >
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="setup" options={{ headerShown: false }} />
      <Stack.Screen name="pick" options={{ headerShown: false }} />
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
    </Stack>
  );
}

function Root() {
  const { loaded, lang } = useSettings();
  if (!loaded) return <Spinner />;
  return (
    <I18nProvider lang={lang}>
      <StatusBar style="light" />
      <DataLayer>
        <Screens />
      </DataLayer>
    </I18nProvider>
  );
}

export default function RootLayout() {
  return (
    <SettingsProvider>
      <Root />
    </SettingsProvider>
  );
}
