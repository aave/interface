import { BorrowLimit } from '@aave/graphql';
import { DynamicBorrowCap } from 'src/utils/dynamicBorrowCap';

import { BorrowCapSummaryInput, getBorrowCapSummary } from '../borrowCapSummary';

const tokenAmount = (value: string) =>
  ({ amount: { value } } as unknown as DynamicBorrowCap['maxCap']);

const dynamicCap = ({
  maxCap = '3000',
  maxNextCap = null,
}: { maxCap?: string; maxNextCap?: string | null } = {}): DynamicBorrowCap =>
  ({
    maxCap: tokenAmount(maxCap),
    maxNextCap: maxNextCap === null ? null : tokenAmount(maxNextCap),
  } as unknown as DynamicBorrowCap);

const input = (overrides: Partial<BorrowCapSummaryInput> = {}): BorrowCapSummaryInput => ({
  totalBorrowed: '2700',
  availableLiquidity: '1300',
  borrowCap: '3000',
  instantBorrowLiquidity: { amount: '300', limitedBy: BorrowLimit.BORROW_CAP },
  ...overrides,
});

describe('getBorrowCapSummary', () => {
  it('takes available to borrow from the backend', () => {
    const summary = getBorrowCapSummary(input());
    expect(summary.availableToBorrow.toFixed()).toBe('300');
    expect(summary.borrowLimit.toFixed()).toBe('3000');
    expect(summary.next).toBeUndefined();
  });

  it('limits by liquidity when it is below the borrow cap', () => {
    const summary = getBorrowCapSummary(
      input({
        availableLiquidity: '100',
        instantBorrowLiquidity: { amount: '100', limitedBy: BorrowLimit.LIQUIDITY },
      })
    );
    expect(summary.borrowLimit.toFixed()).toBe('2800');
    expect(summary.limitedBy).toBe('liquidity');
  });

  it('treats a borrow cap of 0 as uncapped', () => {
    const summary = getBorrowCapSummary(
      input({
        borrowCap: '0',
        instantBorrowLiquidity: { amount: '1300', limitedBy: BorrowLimit.LIQUIDITY },
      })
    );
    expect(summary.borrowLimit.toFixed()).toBe('4000');
  });

  it('computes the next availability from maxNextCap', () => {
    const summary = getBorrowCapSummary(
      input({
        borrowCap: '2721.72',
        instantBorrowLiquidity: { amount: '21.72', limitedBy: BorrowLimit.BORROW_CAP },
        dynamicCap: dynamicCap({ maxNextCap: '2725' }),
      })
    );
    expect(summary.borrowLimit.toFixed()).toBe('2721.72');
    expect(summary.next?.availableToBorrow.toFixed()).toBe('25');
    expect(summary.next?.increase.toFixed()).toBe('3.28');
  });

  it('bounds the next availability by liquidity', () => {
    const summary = getBorrowCapSummary(
      input({
        availableLiquidity: '10',
        borrowCap: '2705',
        instantBorrowLiquidity: { amount: '5', limitedBy: BorrowLimit.BORROW_CAP },
        dynamicCap: dynamicCap({ maxNextCap: '2800' }),
      })
    );
    expect(summary.next?.availableToBorrow.toFixed()).toBe('10');
    expect(summary.next?.increase.toFixed()).toBe('5');
  });

  it('has no next availability when no raise is possible', () => {
    const summary = getBorrowCapSummary(input({ dynamicCap: dynamicCap({ maxNextCap: null }) }));
    expect(summary.next).toBeUndefined();
  });

  it('never reports negative next availability', () => {
    const summary = getBorrowCapSummary(
      input({
        totalBorrowed: '3100',
        instantBorrowLiquidity: { amount: '0', limitedBy: BorrowLimit.BORROW_CAP },
        dynamicCap: dynamicCap({ maxNextCap: '2900' }),
      })
    );
    expect(summary.next?.availableToBorrow.toFixed()).toBe('0');
  });

  describe('limitedBy', () => {
    it('is liquidity for LIQUIDITY', () => {
      expect(
        getBorrowCapSummary(
          input({ instantBorrowLiquidity: { amount: '1', limitedBy: BorrowLimit.LIQUIDITY } })
        ).limitedBy
      ).toBe('liquidity');
    });

    it('is maxCap for BORROW_CAP without a dynamic cap', () => {
      expect(getBorrowCapSummary(input()).limitedBy).toBe('maxCap');
    });

    it('is dynamicCap for BORROW_CAP when the cap is below the dynamic max', () => {
      expect(
        getBorrowCapSummary(input({ borrowCap: '2721.72', dynamicCap: dynamicCap() })).limitedBy
      ).toBe('dynamicCap');
    });

    it('is maxCap when the dynamic cap has reached its max', () => {
      expect(getBorrowCapSummary(input({ dynamicCap: dynamicCap() })).limitedBy).toBe('maxCap');
    });

    it.each([
      BorrowLimit.FROZEN,
      BorrowLimit.PAUSED,
      BorrowLimit.INACTIVE,
      BorrowLimit.BORROWING_DISABLED,
    ])('is unavailable for %s, with no next availability', (limitedBy) => {
      const summary = getBorrowCapSummary(
        input({
          instantBorrowLiquidity: { amount: '0', limitedBy },
          dynamicCap: dynamicCap({ maxNextCap: '2800' }),
        })
      );
      expect(summary.limitedBy).toBe('unavailable');
      expect(summary.next).toBeUndefined();
    });
  });
});
