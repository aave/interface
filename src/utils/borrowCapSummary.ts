import { valueToBigNumber } from '@aave/math-utils';
import { BigNumber } from 'bignumber.js';
import { DynamicBorrowCap } from 'src/hooks/useDynamicBorrowCap';

export type BorrowCapSummaryInput = {
  totalBorrowed: string;
  totalSupplied: string;
  /** Absolute max borrow cap; '0' means no cap. */
  maxCap: string;
  dynamicCap?: DynamicBorrowCap | null;
};

/** Which constraint sets the current borrow limit. */
export type BorrowLimitReason = 'dynamicCap' | 'maxCap' | 'liquidity';

export type BorrowCapSummary = {
  /** What borrowing is currently limited to: min(dynamic cap, max cap, supplied). */
  borrowLimit: BigNumber;
  availableToBorrow: BigNumber;
  limitedBy: BorrowLimitReason;
  /** Only set when the reserve has a dynamic cap. */
  next?: {
    availableToBorrow: BigNumber;
    /** Change in available-to-borrow once the cap is next raised. */
    increase: BigNumber;
  };
};

const clampZero = (value: BigNumber) => BigNumber.max(value, 0);

export const getBorrowCapSummary = ({
  totalBorrowed,
  totalSupplied,
  maxCap,
  dynamicCap,
}: BorrowCapSummaryInput): BorrowCapSummary => {
  const borrowed = valueToBigNumber(totalBorrowed);
  const supplied = valueToBigNumber(totalSupplied);
  const hasMaxCap = maxCap !== '0';
  const limits = [supplied];
  if (hasMaxCap) limits.push(valueToBigNumber(maxCap));
  const staticLimit = BigNumber.min(...limits);

  // On a tie, the more permanent constraint wins: a dynamic cap that has reached
  // the max cap won't rise any further, so it reads as "max cap".
  const dynamicLimit = dynamicCap ? valueToBigNumber(dynamicCap.currentCap) : undefined;
  const limitedBy: BorrowLimitReason =
    dynamicLimit && dynamicLimit.lt(staticLimit)
      ? 'dynamicCap'
      : hasMaxCap && valueToBigNumber(maxCap).lte(supplied)
      ? 'maxCap'
      : 'liquidity';

  const borrowLimit = dynamicLimit ? BigNumber.min(dynamicLimit, staticLimit) : staticLimit;
  const availableToBorrow = clampZero(borrowLimit.minus(borrowed));

  if (!dynamicCap) return { borrowLimit, availableToBorrow, limitedBy };

  // The next cap is set relative to what is borrowed at update time, so the
  // headroom it gives is stable with usage: min(step% of borrowed, max increase),
  // still bounded by the absolute cap and supplied liquidity.
  const step = BigNumber.min(
    borrowed.multipliedBy(dynamicCap.stepPercent).dividedBy(100),
    valueToBigNumber(dynamicCap.maxIncrease)
  );
  const nextLimit = BigNumber.min(borrowed.plus(step), ...limits);
  const nextAvailable = clampZero(nextLimit.minus(borrowed));

  return {
    borrowLimit,
    availableToBorrow,
    limitedBy,
    next: {
      availableToBorrow: nextAvailable,
      increase: nextAvailable.minus(availableToBorrow),
    },
  };
};
