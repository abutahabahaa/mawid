const TZ = process.env.NEXT_PUBLIC_TIMEZONE ?? 'Asia/Hebron';

const loc = (lang: string) => (lang === 'ar' ? 'ar-PS-u-nu-latn' : 'en-GB');

export const fmtDate = (iso: string, lang = 'en') =>
  new Intl.DateTimeFormat(loc(lang), { timeZone: TZ, dateStyle: 'medium' }).format(new Date(iso));

export const fmtTime = (iso: string, lang = 'en') =>
  new Intl.DateTimeFormat(loc(lang), { timeZone: TZ, hour: '2-digit', minute: '2-digit' }).format(new Date(iso));

export const fmtDateTime = (iso: string, lang = 'en') => `${fmtDate(iso, lang)} · ${fmtTime(iso, lang)}`;

export const fmtMoney = (v: number, currency = 'ILS', lang = 'en') =>
  new Intl.NumberFormat(loc(lang), { style: 'currency', currency, maximumFractionDigits: 2 }).format(v);

export const ymd = (offsetDays = 0) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' })
    .format(new Date(Date.now() + offsetDays * 864e5));
