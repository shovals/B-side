import { createContext, useContext, useMemo, type ReactNode } from 'react';
import type { TextStyle, ViewStyle } from 'react-native';
import type { Lang, Localized } from '../lib/types';
import { strings, type Strings } from './strings';

/**
 * Direction is handled per language inside the app (not with I18nManager.forceRTL),
 * so switching Hebrew <-> English is instant and doesn't need an app restart.
 */
type I18n = {
  lang: Lang;
  t: Strings;
  isRTL: boolean;
  /** Use for horizontal layouts: flexDirection that follows reading direction. */
  row: ViewStyle;
  /** Use on Text: aligns and sets writing direction. */
  text: TextStyle;
  loc: (l: Localized) => string;
};

const Ctx = createContext<I18n | null>(null);

export function I18nProvider({ lang, children }: { lang: Lang; children: ReactNode }) {
  const value = useMemo<I18n>(() => {
    const isRTL = lang === 'he';
    return {
      lang,
      t: strings[lang] as Strings,
      isRTL,
      row: { flexDirection: isRTL ? 'row-reverse' : 'row' },
      text: { textAlign: isRTL ? 'right' : 'left', writingDirection: isRTL ? 'rtl' : 'ltr' },
      loc: (l) => l[lang],
    };
  }, [lang]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useI18n(): I18n {
  const v = useContext(Ctx);
  if (!v) throw new Error('useI18n outside I18nProvider');
  return v;
}
