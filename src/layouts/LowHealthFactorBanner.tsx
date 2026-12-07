import { Trans } from '@lingui/macro';
import { Alert, Box, Button, Container } from '@mui/material';
import { pageBandSurfaceSx } from 'src/components/PageHeader/pageBandSx';
import { useAppDataContext } from 'src/hooks/app-data-provider/useAppDataProvider';
import { useModalContext } from 'src/hooks/useModal';
import { useRootStore } from 'src/store/root';
import { LOW_HEALTH_FACTOR_BANNER } from 'src/utils/events';
import { figVars } from 'src/utils/figmaColors';
import { isFeatureEnabled } from 'src/utils/marketsAndNetworksConfig';
import { useShallow } from 'zustand/shallow';

export const LOW_HEALTH_FACTOR_THRESHOLD = 1.25;

/**
 * Nudges users close to liquidation towards "Repay with collateral".
 * Uses only already-loaded user data: no extra requests.
 */
export const LowHealthFactorBanner = () => {
  const { user } = useAppDataContext();
  const { openRepay } = useModalContext();
  const [currentMarket, currentMarketData, trackEvent] = useRootStore(
    useShallow((store) => [store.currentMarket, store.currentMarketData, store.trackEvent])
  );

  if (!user || !currentMarketData.v3 || !isFeatureEnabled.collateralRepay(currentMarketData)) {
    return null;
  }

  const healthFactor = Number(user.healthFactor);
  if (healthFactor <= 0 || healthFactor >= LOW_HEALTH_FACTOR_THRESHOLD) return null;

  // Target the largest debt position
  const largestDebt = user.userReservesData
    .filter((r) => r.variableBorrows !== '0' && r.reserve.isActive && !r.reserve.isPaused)
    .sort((a, b) => Number(b.variableBorrowsUSD) - Number(a.variableBorrowsUSD))[0];
  if (!largestDebt) return null;

  // Repay with collateral needs a supplied asset different from the debt asset
  const hasOtherSupply = user.userReservesData.some(
    (r) =>
      r.scaledATokenBalance !== '0' && r.underlyingAsset !== largestDebt.reserve.underlyingAsset
  );
  if (!hasOtherSupply) return null;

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
          action={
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
                openRepay(
                  largestDebt.reserve.underlyingAsset,
                  largestDebt.reserve.isFrozen,
                  currentMarket,
                  largestDebt.reserve.name,
                  'low-hf-banner',
                  true
                );
              }}
            >
              <Trans>Repay with collateral</Trans>
            </Button>
          }
        >
          <Trans>
            Your health factor is low. You can use repay with collateral to reduce your debt and
            lower your liquidation risk.
          </Trans>
        </Alert>
      </Container>
    </Box>
  );
};
