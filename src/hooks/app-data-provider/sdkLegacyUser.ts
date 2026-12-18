import type { UserReserveDataHumanized } from '@aave/contract-helpers';
import type {
  Market,
  MarketUserReserveBorrowPosition,
  MarketUserReserveSupplyPosition,
} from '@aave/graphql';
import { formatUserSummary, RAY } from '@aave/math-utils';
import { EmodeCategory } from 'src/helpers/types';
import type { ExtendedFormattedUser } from 'src/hooks/pool/useExtendedUserSummaryAndIncentives';
import type { FormattedReservesAndIncentives } from 'src/hooks/pool/usePoolFormattedReserves';
import { formatUserYield } from 'src/hooks/pool/useUserYield';
import { reserveSortFn } from 'src/store/poolSelectors';
import { getEmodeAdjustedReserves } from 'src/utils/hfUtils';

import {
  SDK_MARKET_REFERENCE_CURRENCY_DECIMALS,
  SDK_MARKET_REFERENCE_PRICE_IN_USD,
  SdkLegacyReserve,
} from './sdkLegacyReserves';

/**
 * The user's eMode category, or undefined when the backend can't tell: it reports whether eMode
 * is on, and the category only through reserves that the category lists.
 */
export const sdkUserEmodeCategoryId = (market: Market): number | undefined => {
  if (!market.userState) return undefined;
  if (!market.userState.eModeEnabled) return 0;
  return [...market.supplyReserves, ...market.borrowReserves].find(
    (reserve) => reserve.userState?.emode
  )?.userState?.emode?.categoryId;
};

/**
 * Backend balances are already accrued, so they go in as scaled balances against a unit index
 * with no interest: the math-utils summary then returns them as they are.
 */
export const sdkLegacyUserReserves = (
  reserves: { id: string; underlyingAsset: string }[],
  supplies: MarketUserReserveSupplyPosition[],
  borrows: MarketUserReserveBorrowPosition[],
  user: string
): UserReserveDataHumanized[] =>
  reserves.map((reserve) => {
    const supply = supplies.find(
      (position) => position.currency.address.toLowerCase() === reserve.underlyingAsset
    );
    const borrow = borrows.find(
      (position) => position.currency.address.toLowerCase() === reserve.underlyingAsset
    );
    return {
      // The RPC format, `${chainId}-${user}-${underlyingAsset}-${poolAddressesProvider}`.
      id: reserve.id.replace(
        reserve.underlyingAsset,
        `${user.toLowerCase()}-${reserve.underlyingAsset}`
      ),
      underlyingAsset: reserve.underlyingAsset,
      scaledATokenBalance: supply?.balance.amount.raw ?? '0',
      usageAsCollateralEnabledOnUser: supply?.isCollateral ?? false,
      scaledVariableDebt: borrow?.debt.amount.raw ?? '0',
    };
  });

/**
 * A unit index with no interest, so formatUserSummary (here and in the modals' simulations)
 * returns the backend balances as they are. The legacy type is kept for its callers; none
 * reads the other fields the backend leaves out.
 */
export const withUnitIndexes = (reserve: SdkLegacyReserve) =>
  ({
    ...reserve,
    liquidityIndex: RAY.toFixed(),
    variableBorrowIndex: RAY.toFixed(),
    liquidityRate: '0',
    variableBorrowRate: '0',
    lastUpdateTimestamp: 0,
  } as unknown as FormattedReservesAndIncentives);

/** The legacy user object, built with the same math-utils path as the RPC one. */
export const sdkLegacyUser = ({
  reserves,
  eModes,
  supplies,
  borrows,
  user,
  userEmodeCategoryId,
  marketTitle,
  currentTimestamp,
}: {
  reserves: FormattedReservesAndIncentives[];
  eModes: Record<number, EmodeCategory>;
  supplies: MarketUserReserveSupplyPosition[];
  borrows: MarketUserReserveBorrowPosition[];
  user: string;
  userEmodeCategoryId: number;
  marketTitle: string;
  currentTimestamp: number;
}): ExtendedFormattedUser => {
  const summary = formatUserSummary({
    currentTimestamp,
    marketReferencePriceInUsd: SDK_MARKET_REFERENCE_PRICE_IN_USD,
    marketReferenceCurrencyDecimals: SDK_MARKET_REFERENCE_CURRENCY_DECIMALS,
    userReserves: sdkLegacyUserReserves(reserves, supplies, borrows, user),
    formattedReserves: getEmodeAdjustedReserves(reserves, userEmodeCategoryId, eModes),
    userEmodeCategoryId,
  });
  // Claimable RewardsController incentives come only from RPC; claims read them there.
  const summaryAndIncentives = { ...summary, calculatedUserIncentives: {} };
  const userYield = formatUserYield(reserves, summaryAndIncentives, undefined, marketTitle);
  return {
    ...summaryAndIncentives,
    userEmodeCategoryId,
    isInEmode: userEmodeCategoryId !== 0,
    userReservesData: summaryAndIncentives.userReservesData.sort((a, b) =>
      reserveSortFn(a.reserve, b.reserve)
    ),
    earnedAPY: userYield.earnedAPY,
    debtAPY: userYield.debtAPY,
    netAPY: userYield.netAPY,
  };
};
