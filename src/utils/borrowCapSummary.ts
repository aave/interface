import { BorrowLimit } from '@aave/graphql';
import { valueToBigNumber } from '@aave/math-utils';
import { BigNumber } from 'bignumber.js';
import { ReserveWithId } from 'src/hooks/app-data-provider/useAppDataProvider';
import { DynamicBorrowCap } from 'src/utils/dynamicBorrowCap';

export type BorrowCapSummaryInput = {
  totalBorrowed: string;
  /** The pool's available liquidity (borrowInfo.availableLiquidity). */
  availableLiquidity: string;
  /** Live borrow cap; '0' means no cap. With a dynamic cap this is the current dynamic cap. */
  borrowCap: string;
  /** borrowInfo.instantBorrowLiquidity, computed by the backend. */
  instantBorrowLiquidity: { amount: string; limitedBy: BorrowLimit };
  dynamicCap?: DynamicBorrowCap | null;
};

/** Which constraint sets the current borrow limit. */
export type BorrowLimitReason = 'dynamicCap' | 'maxCap' | 'liquidity' | 'unavailable';

export type BorrowCapSummary = {
  /** What borrowing is currently limited to: min(borrow cap, borrowed + available liquidity). */
  borrowLimit: BigNumber;
  availableToBorrow: BigNumber;
  limitedBy: BorrowLimitReason;
  /** Only set when the reserve has a dynamic cap that can be raised. */
  next?: {
    availableToBorrow: BigNumber;
    /** Change in available-to-borrow once the cap is next raised. */
    increase: BigNumber;
  };
};

const clampZero = (value: BigNumber) => BigNumber.max(value, 0);

const toReason = (
  limitedBy: BorrowLimit,
  borrowCap: string,
  dynamicCap: DynamicBorrowCap | null | undefined
): BorrowLimitReason => {
  switch (limitedBy) {
    case BorrowLimit.LIQUIDITY:
      return 'liquidity';
    case BorrowLimit.BORROW_CAP:
      // A dynamic cap that has reached its max won't rise any further, so it reads as "max cap".
      return dynamicCap &&
        valueToBigNumber(borrowCap).lt(valueToBigNumber(dynamicCap.maxCap.amount.value))
        ? 'dynamicCap'
        : 'maxCap';
    default:
      return 'unavailable';
  }
};

export const getBorrowCapSummary = ({
  totalBorrowed,
  availableLiquidity,
  borrowCap,
  instantBorrowLiquidity,
  dynamicCap,
}: BorrowCapSummaryInput): BorrowCapSummary => {
  const borrowed = valueToBigNumber(totalBorrowed);
  const liquidityLimit = borrowed.plus(availableLiquidity);
  const borrowLimit =
    borrowCap === '0' ? liquidityLimit : BigNumber.min(valueToBigNumber(borrowCap), liquidityLimit);
  const availableToBorrow = valueToBigNumber(instantBorrowLiquidity.amount);
  const limitedBy = toReason(instantBorrowLiquidity.limitedBy, borrowCap, dynamicCap);

  const maxNextCap = dynamicCap?.maxNextCap?.amount.value;
  if (!maxNextCap || limitedBy === 'unavailable') {
    return { borrowLimit, availableToBorrow, limitedBy };
  }

  // maxNextCap is the backend's upper bound on the next cap: it already accounts
  // for the step, min/max increase, max cap and supply cap.
  const nextAvailable = clampZero(
    BigNumber.min(valueToBigNumber(maxNextCap), liquidityLimit).minus(borrowed)
  );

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

/** Summary inputs straight from a reserve's borrow info. */
export const borrowCapSummaryInput = (
  borrowInfo: NonNullable<ReserveWithId['borrowInfo']>
): BorrowCapSummaryInput => ({
  totalBorrowed: borrowInfo.total.amount.value,
  availableLiquidity: borrowInfo.availableLiquidity.amount.value,
  borrowCap: borrowInfo.borrowCap.amount.value,
  instantBorrowLiquidity: {
    amount: borrowInfo.instantBorrowLiquidity.amount.amount.value,
    limitedBy: borrowInfo.instantBorrowLiquidity.limitedBy,
  },
  dynamicCap: borrowInfo.dynamicCap,
});
