import { Trans } from '@lingui/macro';
import { useQueryClient } from '@tanstack/react-query';
import { useAppDataContext } from 'src/hooks/app-data-provider/useAppDataProvider';
import { useRootStore } from 'src/store/root';
import { TokenInfo } from 'src/ui-config/TokenList';
import { useShallow } from 'zustand/shallow';

import { invalidateAppStateForSwap } from '../../helpers/shared';
import { useLeverageCollaterals } from '../../hooks/useLeverageCollaterals';
import { useSwapEligibility } from '../../hooks/useSwapEligibility';
import { SwappableToken, SwapParams, SwapType } from '../../types';
import { BaseSwapModalContent } from './BaseSwapModalContent';
import { getTokensFrom as getSuppliedTokens } from './CollateralSwapModalContent';
import { getTokensTo as getBorrowableTokens } from './DebtSwapModalContent';

const usdValue = (token: SwappableToken) => Number(token.balance) * Number(token.usdPrice ?? 0);

/**
 * Leverages a supplied collateral: a flash loan of the chosen debt asset buys more of it. The
 * order is inverted, the first input is the collateral bought and the second the debt drawn.
 *
 * Opened from a position, that position is the collateral. Opened without one, the user picks it
 * among the collaterals that can be leveraged, starting from the largest.
 */
export const LeverageModalContent = ({ underlyingAsset }: { underlyingAsset?: string }) => {
  const { user, reserves } = useAppDataContext();
  const currentNetworkConfig = useRootStore((store) => store.currentNetworkConfig);
  const [account, chainId, currentMarket] = useRootStore(
    useShallow((store) => [store.account, store.currentChainId, store.currentMarket])
  );
  const queryClient = useQueryClient();
  const chainIdForTokens = currentNetworkConfig.wagmiChain.id;

  const baseTokens: TokenInfo[] = reserves.map((reserve) => ({
    address: reserve.underlyingAsset,
    symbol: reserve.symbol,
    logoURI: `/icons/tokens/${reserve.iconSymbol.toLowerCase()}.svg`,
    chainId: chainIdForTokens,
    name: reserve.name,
    decimals: reserve.decimals,
  }));
  const eligibility = useSwapEligibility(SwapType.Leverage);
  const { canLeverage } = useLeverageCollaterals();
  const suppliedTokens = getSuppliedTokens(user, baseTokens, chainId);
  const collateralTokens = underlyingAsset
    ? // Only the position the user opened the flow from is leveraged.
      eligibility.sources(
        suppliedTokens.filter(
          (token) => token.underlyingAddress.toLowerCase() === underlyingAsset.toLowerCase()
        )
      )
    : eligibility
        .sources(suppliedTokens.filter((token) => canLeverage(token.underlyingAddress)))
        .sort((a, b) => usdValue(b) - usdValue(a));
  const collateralToken = collateralTokens[0];
  // The swap inputs filter this list again whenever the user picks another collateral.
  const debtTokens = getBorrowableTokens(
    user,
    reserves,
    chainIdForTokens,
    currentMarket,
    currentNetworkConfig
  );
  const borrowableTokens = eligibility.destinations(debtTokens, collateralToken);
  const notCollateral = (token: SwappableToken, collaterals: SwappableToken[]) =>
    !collaterals.some(
      (collateral) =>
        collateral.underlyingAddress.toLowerCase() === token.underlyingAddress.toLowerCase()
    );
  // The collateral picker hides the debt asset, so a debt asset that is not one of the user's
  // collaterals keeps every collateral pickable.
  const defaultDebtToken =
    borrowableTokens.find((token) => notCollateral(token, collateralTokens)) ??
    borrowableTokens.find((token) =>
      notCollateral(token, collateralToken ? [collateralToken] : [])
    );

  const invalidateAppState = () => {
    invalidateAppStateForSwap({
      swapType: SwapType.Leverage,
      chainId,
      account,
      queryClient,
    });
  };

  const findUserReserve = (address?: string) =>
    user?.userReservesData.find(
      (userReserve) => userReserve.underlyingAsset.toLowerCase() === address?.toLowerCase()
    );

  const params: Partial<SwapParams> = {
    swapType: SwapType.Leverage,
    allowLimitOrders: false,
    // The swap inputs move the reserves and the debt list along when another collateral is picked.
    forcedInputToken: underlyingAsset ? collateralToken : undefined,
    selectedInputToken: underlyingAsset ? undefined : collateralToken,
    suggestedDefaultInputToken: collateralToken,
    suggestedDefaultOutputToken: defaultDebtToken,
    invalidateAppState,
    sourceTokens: collateralTokens,
    destinationTokens: debtTokens,
    showSwitchInputAndOutputAssetsButton: false,
    showOutputBalance: true,
    outputBalanceTitle: 'Available',
    chainId: chainIdForTokens,
    titleTokenPostfix: 'position',
    sourceReserve: findUserReserve(collateralToken?.underlyingAddress),
    destinationReserve: findUserReserve(defaultDebtToken?.underlyingAddress),
    resultScreenTokensFromTitle: <Trans>Collateral added</Trans>,
    resultScreenTokensToTitle: <Trans>Debt drawn</Trans>,
    resultScreenSuccessDescription: (
      <Trans>You&apos;ve successfully leveraged your position.</Trans>
    ),

    inputInputTitleSell: 'Supply',
    outputInputTitleSell: 'Borrow',
    inputInputTitleBuy: 'Supply',
    outputInputTitleBuy: 'Borrow',
  };

  return <BaseSwapModalContent params={params} />;
};
