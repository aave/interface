import { Trans } from '@lingui/macro';
import { Alert, Box, Button, Container } from '@mui/material';
import { useRouter } from 'next/router';
import { ReactNode } from 'react';
import { pageBandSurfaceSx } from 'src/components/PageHeader/pageBandSx';
import { ROUTES } from 'src/components/primitives/Link';
import { useAppDataContext } from 'src/hooks/app-data-provider/useAppDataProvider';
import { useModalContext } from 'src/hooks/useModal';
import { useOtherMarketsAtRisk } from 'src/hooks/useOtherMarketsAtRisk';
import { useRootStore } from 'src/store/root';
import { LOW_HEALTH_FACTOR_BANNER } from 'src/utils/events';
import { figVars } from 'src/utils/figmaColors';
import {
  AtRiskMarket,
  getHealthFactorBannerState,
  isHealthFactorAtRisk,
} from 'src/utils/healthFactorWarning';
import { CustomMarket, isFeatureEnabled } from 'src/utils/marketsAndNetworksConfig';
import { useShallow } from 'zustand/shallow';

const formatMarketList = (markets: AtRiskMarket[]) => markets.map((m) => m.title).join(', ');

/**
 * Warns users close to liquidation, on the market being viewed and on their other V3 markets.
 * The viewed market uses already-loaded user data; other markets come from the Aave API.
 */
export const LowHealthFactorBanner = () => {
  const { user } = useAppDataContext();
  const { openRepay } = useModalContext();
  const router = useRouter();
  const otherMarketsAtRisk = useOtherMarketsAtRisk();
  const [currentMarket, currentMarketData, setCurrentMarket, trackEvent] = useRootStore(
    useShallow((store) => [
      store.currentMarket,
      store.currentMarketData,
      store.setCurrentMarket,
      store.trackEvent,
    ])
  );

  const userReserves = user?.userReservesData ?? [];
  const healthFactor = Number(user?.healthFactor);
  const currentMarketAtRisk =
    !!currentMarketData.v3 &&
    isHealthFactorAtRisk({
      healthFactor,
      collateralSymbols: userReserves
        .filter((r) => r.usageAsCollateralEnabledOnUser && r.scaledATokenBalance !== '0')
        .map((r) => r.reserve.symbol),
      debtSymbols: userReserves
        .filter((r) => r.variableBorrows !== '0')
        .map((r) => r.reserve.symbol),
    });

  const state = getHealthFactorBannerState(currentMarketAtRisk, otherMarketsAtRisk);
  if (state.kind === 'none') return null;

  // Target the largest debt position
  const largestDebt = userReserves
    .filter((r) => r.variableBorrows !== '0' && r.reserve.isActive && !r.reserve.isPaused)
    .sort((a, b) => Number(b.variableBorrowsUSD) - Number(a.variableBorrowsUSD))[0];

  const openRepayForLargestDebt = (withCollateral: boolean) => {
    if (!largestDebt) return;
    openRepay(
      largestDebt.reserve.underlyingAsset,
      largestDebt.reserve.isFrozen,
      currentMarket,
      largestDebt.reserve.name,
      'low-hf-banner',
      withCollateral
    );
  };

  const viewMarket = (market: AtRiskMarket<CustomMarket>) => {
    trackEvent(LOW_HEALTH_FACTOR_BANNER.VIEW_MARKET_CLICK, {
      market: currentMarket,
      targetMarket: market.marketId,
      healthFactor: market.healthFactor,
    });
    setCurrentMarket(market.marketId, true);
    router.push(`${ROUTES.dashboard}?marketName=${market.marketId}`);
  };

  let message: ReactNode;
  let action: ReactNode = null;

  if (state.kind === 'current') {
    if (!isFeatureEnabled.collateralRepay(currentMarketData) || !largestDebt) return null;
    // Repay with collateral needs a supplied asset different from the debt asset
    const hasOtherSupply = userReserves.some(
      (r) =>
        r.scaledATokenBalance !== '0' && r.underlyingAsset !== largestDebt.reserve.underlyingAsset
    );
    if (!hasOtherSupply) return null;

    message = (
      <Trans>
        Your health factor is low. You can use repay with collateral to reduce your debt and lower
        your liquidation risk.
      </Trans>
    );
    action = (
      <Button
        variant="contained"
        size="small"
        onClick={() => {
          trackEvent(LOW_HEALTH_FACTOR_BANNER.REPAY_WITH_COLLATERAL_CLICK, {
            market: currentMarket,
            asset: largestDebt.reserve.underlyingAsset,
            assetName: largestDebt.reserve.name,
            healthFactor,
          });
          openRepayForLargestDebt(true);
        }}
      >
        <Trans>Repay with collateral</Trans>
      </Button>
    );
  } else if (state.kind === 'currentAndOthers') {
    const name = currentMarketData.marketTitle;
    const others = formatMarketList(state.others);
    message = (
      <Trans>
        This market ({name}) has a critically low health factor, along with {others}. Repay your
        debt now to lower your liquidation risk.
      </Trans>
    );
    if (largestDebt) {
      action = (
        <Button
          variant="contained"
          size="small"
          onClick={() => {
            trackEvent(LOW_HEALTH_FACTOR_BANNER.REPAY_NOW_CLICK, {
              market: currentMarket,
              asset: largestDebt.reserve.underlyingAsset,
              assetName: largestDebt.reserve.name,
              healthFactor,
            });
            openRepayForLargestDebt(false);
          }}
        >
          <Trans>Repay now</Trans>
        </Button>
      );
    }
  } else {
    const target = state.kind === 'singleOther' ? state.market : state.markets[0];
    const title = target.title;
    if (state.kind === 'singleOther') {
      message = (
        <Trans>
          Your {title} Market health factor is critically low. You should reduce your debt, or add
          additional collateral to lower your liquidation risk.
        </Trans>
      );
    } else {
      const markets = formatMarketList(state.markets);
      message = (
        <Trans>
          You have several markets with a critically low health factor, including {markets}.
        </Trans>
      );
    }
    action = (
      <Button variant="contained" size="small" onClick={() => viewMarket(target)}>
        <Trans>View {title} Market</Trans>
      </Button>
    );
  }

  return (
    // Full-width band in the same surface as the page header band so no grey strip shows
    <Box sx={pageBandSurfaceSx}>
      <Container sx={{ pt: { xs: 3, xsm: 4 }, pb: 0 }}>
        <Alert
          severity="warning"
          sx={{
            // Same card surface as the "Earn into sGHO" banner (SavingsGhoBanner)
            alignItems: 'center',
            borderRadius: '0.75rem',
            border: '1px solid',
            borderColor: 'border-1',
            background: figVars['table-bg'],
            boxShadow: `0px 2px 4px 0px ${figVars['shadow-low']}`,
            color: 'fg-1',
            // MUI adds 4px top padding to the action slot, which pushes the button off-centre
            '.MuiAlert-action': { p: 0, my: 0, alignSelf: 'center', alignItems: 'center' },
          }}
          action={action}
        >
          {message}
        </Alert>
      </Container>
    </Box>
  );
};
