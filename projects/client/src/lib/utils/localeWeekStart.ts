type WeekInfo = { readonly firstDay?: number };
type LocaleWeekInfo = { getWeekInfo?: () => WeekInfo; weekInfo?: WeekInfo };

/**
 * The first day of the week (Sunday = 0) for the first language in an `Accept-Language` header, from the locale's week
 * info (Monday is 1 and Sunday 7 there). Sunday when there is no language or the runtime can't tell.
 */
export function localeWeekStart(languages: string | null | undefined): number {
  const tag = languages?.split(',')[0]?.split(';')[0]?.trim().replaceAll('_', '-');
  if (!tag || tag === '*') return 0;
  try {
    const locale = new Intl.Locale(tag) as Intl.Locale & LocaleWeekInfo;
    const firstDay = (locale.getWeekInfo?.() ?? locale.weekInfo)?.firstDay;
    return firstDay !== undefined && firstDay >= 1 && firstDay <= 7 ? firstDay % 7 : 0;
  } catch {
    return 0;
  }
}
