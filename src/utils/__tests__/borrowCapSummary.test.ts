import { DynamicBorrowCap } from 'src/hooks/useDynamicBorrowCap';

import { getBorrowCapSummary } from '../borrowCapSummary';

const dynamicCap = (overrides: Partial<DynamicBorrowCap> = {}): DynamicBorrowCap => ({
  currentCap: '2721.72',
  stepPercent: 10,
  maxIncrease: '25',
  updateIntervalSeconds: 1800,
  nextUpdateAt: 0,
  ...overrides,
});

describe('getBorrowCapSummary', () => {
  it('limits by the max cap when there is no dynamic cap', () => {
    const summary = getBorrowCapSummary({
      totalBorrowed: '2700',
      totalSupplied: '4000',
      maxCap: '3000',
    });
    expect(summary.borrowLimit.toFixed()).toBe('3000');
    expect(summary.availableToBorrow.toFixed()).toBe('300');
    expect(summary.next).toBeUndefined();
  });

  it('limits by supplied liquidity when it is below the max cap', () => {
    const summary = getBorrowCapSummary({
      totalBorrowed: '2700',
      totalSupplied: '2800',
      maxCap: '3000',
    });
    expect(summary.borrowLimit.toFixed()).toBe('2800');
    expect(summary.availableToBorrow.toFixed()).toBe('100');
  });

  it('treats a max cap of 0 as uncapped', () => {
    const summary = getBorrowCapSummary({
      totalBorrowed: '10',
      totalSupplied: '50',
      maxCap: '0',
    });
    expect(summary.borrowLimit.toFixed()).toBe('50');
  });

  it('uses the dynamic cap and computes the next availability', () => {
    const summary = getBorrowCapSummary({
      totalBorrowed: '2700',
      totalSupplied: '4000',
      maxCap: '3000',
      dynamicCap: dynamicCap(),
    });
    expect(summary.borrowLimit.toFixed()).toBe('2721.72');
    expect(summary.availableToBorrow.toFixed()).toBe('21.72');
    // 10% of 2700 = 270, capped by max increase of 25
    expect(summary.next?.availableToBorrow.toFixed()).toBe('25');
    expect(summary.next?.increase.toFixed()).toBe('3.28');
  });

  it('uses the step percentage when it is below the max increase', () => {
    const summary = getBorrowCapSummary({
      totalBorrowed: '100',
      totalSupplied: '4000',
      maxCap: '3000',
      dynamicCap: dynamicCap({ currentCap: '102' }),
    });
    expect(summary.next?.availableToBorrow.toFixed()).toBe('10');
  });

  it('bounds the next availability by the max cap', () => {
    const summary = getBorrowCapSummary({
      totalBorrowed: '2990',
      totalSupplied: '4000',
      maxCap: '3000',
      dynamicCap: dynamicCap({ currentCap: '2995' }),
    });
    expect(summary.next?.availableToBorrow.toFixed()).toBe('10');
    expect(summary.next?.increase.toFixed()).toBe('5');
  });

  it('never reports negative availability', () => {
    const summary = getBorrowCapSummary({
      totalBorrowed: '3100',
      totalSupplied: '4000',
      maxCap: '3000',
      dynamicCap: dynamicCap({ currentCap: '2900' }),
    });
    expect(summary.availableToBorrow.toFixed()).toBe('0');
    expect(summary.next?.availableToBorrow.toFixed()).toBe('0');
  });

  describe('limitedBy', () => {
    it('is liquidity when supplied is the lowest limit', () => {
      expect(
        getBorrowCapSummary({ totalBorrowed: '10', totalSupplied: '50', maxCap: '100' }).limitedBy
      ).toBe('liquidity');
    });

    it('is liquidity when there is no max cap', () => {
      expect(
        getBorrowCapSummary({ totalBorrowed: '10', totalSupplied: '50', maxCap: '0' }).limitedBy
      ).toBe('liquidity');
    });

    it('is maxCap when the max cap is the lowest limit', () => {
      expect(
        getBorrowCapSummary({ totalBorrowed: '10', totalSupplied: '500', maxCap: '100' }).limitedBy
      ).toBe('maxCap');
    });

    it('is dynamicCap when the dynamic cap is below the other limits', () => {
      expect(
        getBorrowCapSummary({
          totalBorrowed: '2700',
          totalSupplied: '4000',
          maxCap: '3000',
          dynamicCap: dynamicCap(),
        }).limitedBy
      ).toBe('dynamicCap');
    });

    it('is maxCap when the dynamic cap has reached the max cap', () => {
      expect(
        getBorrowCapSummary({
          totalBorrowed: '2900',
          totalSupplied: '4000',
          maxCap: '3000',
          dynamicCap: dynamicCap({ currentCap: '3000' }),
        }).limitedBy
      ).toBe('maxCap');
    });
  });
});
