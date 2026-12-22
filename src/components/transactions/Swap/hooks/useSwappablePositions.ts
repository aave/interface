import {
  ComputedReserveData,
  ExtendedFormattedUser,
  useAppDataContext,
} from 'src/hooks/app-data-provider/useAppDataProvider';
import { isAssetHidden, SMALL_BALANCE_THRESHOLD } from 'src/modules/dashboard/lists/constants';
import { useRootStore } from 'src/store/root';
import { isFeatureEnabled } from 'src/utils/marketsAndNetworksConfig';

import { SwappableToken, SwapType } from '../types';
import { useSwapEligibility } from './useSwapEligibility';

/** In an e-mode with a single borrowable asset there is no other debt to swap to. */
export const isDebtSwapBlockedByEMode = (
  user: ExtendedFormattedUser | undefined,
  reserves: ComputedReserveData[]
) =>
  !!user?.isInEmode &&
  reserves.filter((reserve) =>
    reserve.eModes.find((e) => e.id === user.userEmodeCategoryId && e.borrowingEnabled)
  ).length < 2;

/**
 * The supplies or borrows a swap can start from in the open market, by the same rules as the
 * dashboard rows. Used when the swap is opened without a position.
 */
export const useSwappablePositions = (swapType: SwapType.CollateralSwap | SwapType.DebtSwap) => {
  const { user, reserves } = useAppDataContext();
  const currentMarketData = useRootStore((store) => store.currentMarketData);
  const currentMarket = useRootStore((store) => store.currentMarket);
  const eligibility = useSwapEligibility(swapType);

  const isDebt = swapType === SwapType.DebtSwap;
  const marketSupported = isDebt
    ? !!isFeatureEnabled.debtSwitch(currentMarketData)
    : !!isFeatureEnabled.liquiditySwap(currentMarketData);
  const debtSwapBlocked =
    isDebt &&
    // Borrowing is not possible on v2
    (currentMarket === 'proto_mainnet' ||
      currentMarket === 'proto_polygon' ||
      isDebtSwapBlockedByEMode(user, reserves));

  const eligible =
    marketSupported && !debtSwapBlocked
      ? (user?.userReservesData ?? []).filter(
          ({ reserve, underlyingAsset, underlyingBalanceUSD, variableBorrows }) =>
            (isDebt
              ? variableBorrows !== '0'
              : Number(underlyingBalanceUSD) >= SMALL_BALANCE_THRESHOLD) &&
            !isAssetHidden(currentMarket, underlyingAsset) &&
            reserve.isActive &&
            !reserve.isPaused &&
            reserve.symbol !== 'stETH' &&
            eligibility.canOpen(underlyingAsset)
        )
      : [];

  const canSwap = (underlyingAsset: string) =>
    eligible.some(
      (position) => position.underlyingAsset.toLowerCase() === underlyingAsset.toLowerCase()
    );

  return { marketSupported, eligible, canSwap };
};

const usdValue = (token: SwappableToken) => Number(token.balance) * Number(token.usdPrice ?? 0);

export const sortByUsdValue = (tokens: SwappableToken[]) =>
  [...tokens].sort((a, b) => usdValue(b) - usdValue(a));

/**
 * The source picker hides the asset picked as destination, so a default destination the user has
 * no position in keeps every position pickable.
 */
export const preferTokensOutside = (tokens: SwappableToken[], positions: SwappableToken[]) => {
  const outside = tokens.filter(
    (token) =>
      !positions.some(
        (position) =>
          position.underlyingAddress.toLowerCase() === token.underlyingAddress.toLowerCase()
      )
  );
  return outside.length ? outside : tokens;
};
