import { zonedTimeToUtc } from '../../../common/utils/timezone';
import { checkSlot, computeAvailableSlots } from './slot-calculator';

const TZ = 'Asia/Hebron';
const DATE = '2030-01-06'; // a Sunday, winter time (UTC+2)
const NOW = new Date('2030-01-01T00:00:00Z');
const at = (hm: string) => zonedTimeToUtc(DATE, hm, TZ);

describe('computeAvailableSlots (business rule: free booking times)', () => {
  it('splits a working window into slots of the service duration', () => {
    const slots = computeAvailableSlots({
      date: DATE, timezone: TZ, now: NOW, durationMinutes: 30, stepMinutes: 30,
      windows: [{ startTime: '09:00', endTime: '11:00' }], busy: [],
    });
    expect(slots).toHaveLength(4);
    expect(slots[0].start.toISOString()).toBe('2030-01-06T07:00:00.000Z'); // 09:00 local = 07:00 UTC
    expect(slots[3].end.toISOString()).toBe('2030-01-06T09:00:00.000Z');
  });

  it('removes slots that overlap an existing appointment', () => {
    const slots = computeAvailableSlots({
      date: DATE, timezone: TZ, now: NOW, durationMinutes: 30, stepMinutes: 30,
      windows: [{ startTime: '09:00', endTime: '11:00' }],
      busy: [{ startAt: at('09:30'), endAt: at('10:15') }],
    });
    expect(slots.map((s) => s.start.getTime())).toEqual([at('09:00').getTime(), at('10:30').getTime()]);
  });

  it('does not offer a slot that would run past the end of the shift', () => {
    const slots = computeAvailableSlots({
      date: DATE, timezone: TZ, now: NOW, durationMinutes: 45, stepMinutes: 15,
      windows: [{ startTime: '09:00', endTime: '10:00' }], busy: [],
    });
    expect(slots.map((s) => s.start.getTime())).toEqual([at('09:00').getTime(), at('09:15').getTime()]);
  });

  it('hides slots in the past and within the minimum lead time', () => {
    const slots = computeAvailableSlots({
      date: DATE, timezone: TZ, now: at('09:10'), minLeadMinutes: 60, durationMinutes: 30, stepMinutes: 30,
      windows: [{ startTime: '09:00', endTime: '12:00' }], busy: [],
    });
    expect(slots[0].start.getTime()).toBe(at('10:30').getTime());
  });

  it('combines several shifts and returns them sorted', () => {
    const slots = computeAvailableSlots({
      date: DATE, timezone: TZ, now: NOW, durationMinutes: 60, stepMinutes: 60,
      windows: [{ startTime: '14:00', endTime: '16:00' }, { startTime: '09:00', endTime: '10:00' }], busy: [],
    });
    expect(slots.map((s) => s.start.getTime())).toEqual([at('09:00'), at('14:00'), at('15:00')].map((d) => d.getTime()));
  });
});

describe('checkSlot (booking validation)', () => {
  const windows = [{ startTime: '09:00', endTime: '13:00' }];

  it('accepts a free time inside working hours', () => {
    expect(checkSlot(at('10:00'), 30, DATE, TZ, windows, [], NOW)).toBeNull();
  });
  it('rejects times outside working hours', () => {
    expect(checkSlot(at('12:45'), 30, DATE, TZ, windows, [], NOW)).toMatch(/outside/);
  });
  it('rejects double booking', () => {
    expect(checkSlot(at('10:00'), 30, DATE, TZ, windows, [{ startAt: at('10:15'), endAt: at('10:45') }], NOW)).toMatch(/already has/);
  });
  it('rejects past times', () => {
    expect(checkSlot(at('10:00'), 30, DATE, TZ, windows, [], new Date('2031-01-01'))).toMatch(/past/);
  });
  it('rejects days without working hours', () => {
    expect(checkSlot(at('10:00'), 30, DATE, TZ, [], [], NOW)).toMatch(/does not work/);
  });
});
