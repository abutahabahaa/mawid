import { Logger } from '@nestjs/common';
import { CalendarProvider, HijriDay } from './calendar-provider.interface';

export class AladhanCalendarProvider implements CalendarProvider {
  private readonly logger = new Logger(AladhanCalendarProvider.name);
  private cache = new Map<string, HijriDay>();

  constructor(private readonly apiUrl: string) {}

  async getHijriDay(date: string): Promise<HijriDay | null> {
    if (this.cache.has(date)) return this.cache.get(date)!;

    const [y, m, d] = date.split('-');
    try {
      const res = await fetch(`${this.apiUrl}/gToH/${d}-${m}-${y}`, { signal: AbortSignal.timeout(6000) });
      const body: any = await res.json();
      if (!res.ok || body.code !== 200) throw new Error(`HTTP ${res.status}`);

      const h = body.data.hijri;
      const result: HijriDay = {
        day: Number(h.day),
        month: Number(h.month.number),
        monthAr: h.month.ar,
        monthEn: h.month.en,
        year: Number(h.year),
        holidays: h.holidays ?? [],
      };
      this.cache.set(date, result);
      return result;
    } catch (err) {
      this.logger.warn(`Calendar API error: ${(err as Error).message}`);
      return null;
    }
  }
}
