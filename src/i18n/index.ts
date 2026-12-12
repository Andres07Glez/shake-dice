import { getLocales, useLocales, type Locale } from 'expo-localization';

import { en } from './en';
import { es, type Strings } from './es';

/** Idiomas de la app. Cualquier otro idioma del teléfono se muestra en inglés. */
export const LANGUAGES = { es, en } as const;
export type Language = keyof typeof LANGUAGES;

export const FALLBACK_LANGUAGE: Language = 'en';

const isLanguage = (code: string | null | undefined): code is Language =>
  code != null && Object.hasOwn(LANGUAGES, code);

/** Idioma de la app para una lista de preferencias del dispositivo (la primera que soportemos). */
export function pickLanguage(locales: readonly Pick<Locale, 'languageCode'>[]): Language {
  for (const { languageCode } of locales) {
    if (isLanguage(languageCode)) return languageCode;
  }
  return FALLBACK_LANGUAGE;
}

/** Textos para código que no es un componente (reglas, formatos). Lee el idioma del dispositivo. */
export const getStrings = (): Strings => LANGUAGES[pickLanguage(getLocales())];

/** Textos para un componente: se vuelven a pedir si el usuario cambia el idioma del teléfono (Android). */
export function useStrings(): Strings {
  return LANGUAGES[pickLanguage(useLocales())];
}

export type { Strings };
