import { getClosedReason } from './holidays';

const day = (month: number, d: number) => ({ day: d, month, monthAr: '', monthEn: '', year: 1447, holidays: [] });

describe('getClosedReason', () => {
  it('closes on Eid al-Fitr days', () => {
    expect(getClosedReason(day(10, 1))).toBe('eid_fitr');
    expect(getClosedReason(day(10, 3))).toBe('eid_fitr');
    expect(getClosedReason(day(10, 4))).toBeNull();
  });

  it('closes on Eid al-Adha days', () => {
    expect(getClosedReason(day(12, 10))).toBe('eid_adha');
    expect(getClosedReason(day(12, 13))).toBe('eid_adha');
    expect(getClosedReason(day(12, 9))).toBeNull();
  });

  it('stays open when the calendar service is not available', () => {
    expect(getClosedReason(null)).toBeNull();
  });
});
