export const SUPPORTED_LOCALES = [
  'en', 'zh', 'zh-TW', 'zh-HK', 'ja', 'ko', 'fr', 'de', 'es', 'pt',
  'ru', 'ar', 'hi', 'it', 'nl', 'tr', 'pl', 'vi', 'th', 'id',
] as const;

/**
 * The UI locale for a request, from its Accept-Language header.
 *
 * Shared by next-intl (i18n/request.ts) and the edge cache (lib/edgeCache.ts):
 * a cached page is keyed by this value, so both must agree exactly on it.
 */
export function resolveLocale(acceptLanguage: string | null): string {
  // Only the first, most preferred language is considered.
  let browserLocale = acceptLanguage ? acceptLanguage.split(',')[0] : 'en';

  if (browserLocale.startsWith('zh')) {
    // zh-TW and zh-HK have their own messages; every other Chinese variant uses zh.
    if (browserLocale !== 'zh-TW' && browserLocale !== 'zh-HK') {
      browserLocale = 'zh';
    }
  } else {
    browserLocale = browserLocale.split('-')[0];
  }

  return (SUPPORTED_LOCALES as readonly string[]).includes(browserLocale) ? browserLocale : 'en';
}
