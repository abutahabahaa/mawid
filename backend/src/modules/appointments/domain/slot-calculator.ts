import { dayOfWeek, zonedTimeToUtc } from '../../../common/utils/timezone';

export interface WorkWindow { startTime: string; endTime: string }
export interface BusyInterval { startAt: Date; endAt: Date }
export interface Slot { start: Date; end: Date }

export interface SlotQuery {
  date: string;
  timezone: string;
  windows: WorkWindow[];
  durationMinutes: number;
  busy: BusyInterval[];
  now: Date;
  stepMinutes?: number;
  minLeadMinutes?: number;
}

const overlaps = (aStart: number, aEnd: number, bStart: number, bEnd: number) => aStart < bEnd && bStart < aEnd;

// free slots = working hours - booked appointments - past times
export function computeAvailableSlots(q: SlotQuery): Slot[] {
  const step = (q.stepMinutes ?? 15) * 60000;
  const duration = q.durationMinutes * 60000;
  const earliest = q.now.getTime() + (q.minLeadMinutes ?? 60) * 60000;
  const busy = q.busy.map((b) => [b.startAt.getTime(), b.endAt.getTime()] as const);
  const result: Slot[] = [];

  for (const w of q.windows) {
    const winStart = zonedTimeToUtc(q.date, w.startTime, q.timezone).getTime();
    const winEnd = zonedTimeToUtc(q.date, w.endTime, q.timezone).getTime();
    for (let t = winStart; t + duration <= winEnd; t += step) {
      if (t < earliest) continue;
      if (busy.some(([bs, be]) => overlaps(t, t + duration, bs, be))) continue;
      result.push({ start: new Date(t), end: new Date(t + duration) });
    }
  }
  return result.sort((a, b) => a.start.getTime() - b.start.getTime());
}

// returns null if the time is ok, otherwise the reason
export function checkSlot(
  start: Date,
  durationMinutes: number,
  date: string,
  timezone: string,
  windows: WorkWindow[],
  busy: BusyInterval[],
  now: Date,
): string | null {
  const s = start.getTime();
  const e = s + durationMinutes * 60000;
  if (s <= now.getTime()) return 'The selected time is in the past';
  if (windows.length === 0) return `The provider does not work on this day (weekday ${dayOfWeek(date)})`;
  const inWindow = windows.some((w) =>
    s >= zonedTimeToUtc(date, w.startTime, timezone).getTime() &&
    e <= zonedTimeToUtc(date, w.endTime, timezone).getTime(),
  );
  if (!inWindow) return 'The selected time is outside the provider working hours';
  if (busy.some((b) => overlaps(s, e, b.startAt.getTime(), b.endAt.getTime()))) {
    return 'The provider already has an appointment at this time';
  }
  return null;
}
