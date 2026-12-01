import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Lang } from '../lib/types';

/**
 * Device-level settings that outlive a profile: language, and which data
 * source the app is running on.
 *   demo: fictional users, everything on this device
 *   live: real users through Supabase
 *   null: not signed up yet
 */
export type Mode = 'demo' | 'live' | null;

type Settings = {
  loaded: boolean;
  lang: Lang;
  mode: Mode;
  /** Bumped on every setMode, so the data layer reloads even if the mode didn't change. */
  epoch: number;
  setLang: (l: Lang) => void;
  setMode: (m: Mode) => void;
};

const KEY = 'bside:settings';
const Ctx = createContext<Settings | null>(null);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [loaded, setLoaded] = useState(false);
  const [lang, setLang] = useState<Lang>('he');
  const [mode, setModeState] = useState<Mode>(null);
  const [epoch, setEpoch] = useState(0);
  const setMode = (m: Mode) => {
    setModeState(m);
    setEpoch((e) => e + 1);
  };

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((raw) => {
        if (!raw) return;
        const v = JSON.parse(raw);
        if (v.lang === 'he' || v.lang === 'en') setLang(v.lang);
        if (v.mode === 'demo' || v.mode === 'live') setModeState(v.mode);
      })
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, []);

  useEffect(() => {
    if (loaded) AsyncStorage.setItem(KEY, JSON.stringify({ lang, mode })).catch(() => {});
  }, [lang, mode, loaded]);

  return <Ctx.Provider value={{ loaded, lang, mode, epoch, setLang, setMode }}>{children}</Ctx.Provider>;
}

export function useSettings(): Settings {
  const v = useContext(Ctx);
  if (!v) throw new Error('useSettings outside SettingsProvider');
  return v;
}
