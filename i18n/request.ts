import { getRequestConfig } from 'next-intl/server';
import { headers } from 'next/headers';
import { resolveLocale } from '../lib/locale';

export default getRequestConfig(async () => {
  const requestHeaders = await headers();
  const selectedLocale = resolveLocale(requestHeaders.get('Accept-Language'));

  return {
    locale: selectedLocale,
    messages: (await import(`../messages/${selectedLocale}.json`)).default
  };
});
