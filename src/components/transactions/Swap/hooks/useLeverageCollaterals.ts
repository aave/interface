import { useAppDataContext } from 'src/hooks/app-data-provider/useAppDataProvider';
import { useRootStore } from 'src/store/root';
import { isFeatureEnabled } from 'src/utils/marketsAndNetworksConfig';

import { isChainIdSupportedByCoWProtocol } from '../constants/cow.constants';
import { SwapType } from '../types';
import { SwapClosedReason, useSwapEligibility } from './useSwapEligibility';

const sameAddress = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/**
 * The supplied positions a leverage can start from in the open market. The backend only leverages
 * a position that already counts as collateral, and only through CoW, so a market without
 * liquidity swaps or CoW support has none.
 */
export const useLeverageCollaterals = () => {
  const { user } = useAppDataContext();
  const currentMarketData = useRootStore((store) => store.currentMarketData);
  const eligibility = useSwapEligibility(SwapType.Leverage);

  const marketSupported =
    !!isFeatureEnabled.liquiditySwap(currentMarketData) &&
    isChainIdSupportedByCoWProtocol(currentMarketData.chainId);

  const collaterals = marketSupported
    ? (user?.userReservesData ?? []).filter(
        (userReserve) =>
          userReserve.underlyingBalance !== '0' && userReserve.usageAsCollateralEnabledOnUser
      )
    : [];

  const findCollateral = (underlyingAsset: string) =>
    collaterals.find((userReserve) => sameAddress(userReserve.underlyingAsset, underlyingAsset));

  /** Same as the Your Supplies row: an inactive, paused or stETH reserve can't be swapped. */
  const isBlocked = (underlyingAsset: string) => {
    const reserve = findCollateral(underlyingAsset)?.reserve;
    return !reserve || !reserve.isActive || reserve.isPaused || reserve.symbol === 'stETH';
  };

  /** Why a leverage from this collateral can't start, or undefined when it can or is blocked. */
  const closedReason = (underlyingAsset: string): SwapClosedReason | undefined =>
    isBlocked(underlyingAsset) ? undefined : eligibility.closedReason(underlyingAsset);

  const canLeverage = (underlyingAsset: string) =>
    !isBlocked(underlyingAsset) && !eligibility.closedReason(underlyingAsset);

  const eligible = collaterals.filter((userReserve) => canLeverage(userReserve.underlyingAsset));

  return { marketSupported, collaterals, eligible, findCollateral, closedReason, canLeverage };
};
