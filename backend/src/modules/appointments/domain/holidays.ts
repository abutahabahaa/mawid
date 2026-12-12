import { HijriDay } from '../../integrations/calendar/calendar-provider.interface';

export type ClosedReason = 'eid_fitr' | 'eid_adha';

// The clinic is closed on Eid days:
export function getClosedReason(h: HijriDay | null): ClosedReason | null {
  if (!h) return null;
  if (h.month === 10 && h.day >= 1 && h.day <= 3) return 'eid_fitr';
  if (h.month === 12 && h.day >= 10 && h.day <= 13) return 'eid_adha';
  return null;
}
