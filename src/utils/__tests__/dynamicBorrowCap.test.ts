import { DynamicBorrowCap, getNextUpdateAt } from '../dynamicBorrowCap';

const cap = (nextUpdateAt: string | null) => ({ nextUpdateAt } as unknown as DynamicBorrowCap);

describe('getNextUpdateAt', () => {
  it('returns null when no raise is scheduled', () => {
    expect(getNextUpdateAt(cap(null))).toBeNull();
  });

  it('returns null for an unparseable timestamp', () => {
    expect(getNextUpdateAt(cap('not a date'))).toBeNull();
  });

  it('returns the scheduled time as ms, even when it is in the past', () => {
    expect(getNextUpdateAt(cap('2020-01-01T00:00:00Z'))).toBe(Date.parse('2020-01-01T00:00:00Z'));
  });
});
