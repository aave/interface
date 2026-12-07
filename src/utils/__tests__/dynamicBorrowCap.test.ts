import { DynamicBorrowCap, getNextUpdateAt } from '../dynamicBorrowCap';

const cap = (nextUpdateAt: string | null, updateIntervalSeconds: number | null = 1800) =>
  ({ nextUpdateAt, updateIntervalSeconds } as unknown as DynamicBorrowCap);

const at = (iso: string) => Date.parse(iso);

describe('getNextUpdateAt', () => {
  it('returns null when no raise is scheduled', () => {
    expect(getNextUpdateAt(cap(null), at('2026-12-07T12:00:00Z'))).toBeNull();
  });

  it('returns the scheduled time while it is still in the future', () => {
    expect(getNextUpdateAt(cap('2026-12-07T12:20:00Z'), at('2026-12-07T12:00:00Z'))).toBe(
      at('2026-12-07T12:20:00Z')
    );
  });

  it('rolls an overdue raise forward to the next interval slot', () => {
    // 12:00 scheduled, 30 min interval, now 12:45 -> next slot 13:00.
    expect(getNextUpdateAt(cap('2026-12-07T12:00:00Z'), at('2026-12-07T12:45:00Z'))).toBe(
      at('2026-12-07T13:00:00Z')
    );
  });

  it('moves to the following slot when now lands exactly on the scheduled time', () => {
    expect(getNextUpdateAt(cap('2026-12-07T12:00:00Z'), at('2026-12-07T12:00:00Z'))).toBe(
      at('2026-12-07T12:30:00Z')
    );
  });

  it('keeps the scheduled time when there is no interval to roll by', () => {
    expect(getNextUpdateAt(cap('2026-12-07T12:00:00Z', null), at('2026-12-07T12:45:00Z'))).toBe(
      at('2026-12-07T12:00:00Z')
    );
  });
});
