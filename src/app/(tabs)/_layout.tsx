import { Redirect, Tabs } from 'expo-router';
import { Text, type ColorValue } from 'react-native';
import { useStore } from '../../data/store';
import { useI18n } from '../../i18n/I18n';
import { C } from '../../components/ui';

const icon = (glyph: string) =>
  function TabIcon({ color }: { color: ColorValue }) {
    return <Text style={{ color, fontSize: 20 }}>{glyph}</Text>;
  };

export default function TabsLayout() {
  const { me, matches } = useStore();
  const { t } = useI18n();
  if (!me) return <Redirect href="/" />;

  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: C.bg },
        headerTintColor: C.text,
        headerShadowVisible: false,
        sceneStyle: { backgroundColor: C.bg },
        tabBarStyle: { backgroundColor: C.surface, borderTopColor: C.border },
        tabBarActiveTintColor: C.accent,
        tabBarInactiveTintColor: C.muted,
      }}
    >
      <Tabs.Screen name="discover" options={{ title: t.tabDiscover, tabBarIcon: icon('◉') }} />
      <Tabs.Screen
        name="matches"
        options={{
          title: t.tabMatches,
          tabBarIcon: icon('♥'),
          tabBarBadge: Object.keys(matches).length || undefined,
        }}
      />
      <Tabs.Screen name="profile" options={{ title: t.tabProfile, tabBarIcon: icon('♪') }} />
    </Tabs>
  );
}
