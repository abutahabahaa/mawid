export const CALENDAR_PROVIDER = Symbol('CALENDAR_PROVIDER');

export interface HijriDay {
  day: number;
  month: number;
  monthAr: string;
  monthEn: string;
  year: number;
  holidays: string[];
}

export interface CalendarProvider {
  getHijriDay(date: string): Promise<HijriDay | null>;
}
