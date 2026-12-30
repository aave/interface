import { Trans } from '@lingui/macro';
import { Box, Typography } from '@mui/material';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/router';
import { useEffect, useState } from 'react';
import { StyledTxModalToggleButton } from 'src/components/StyledToggleButton';
import { StyledTxModalToggleGroup } from 'src/components/StyledToggleButtonGroup';
import {
  ComputedReserveData,
  ReserveWithId,
  useAppDataContext,
} from 'src/hooks/app-data-provider/useAppDataProvider';
import { AssetCapsProvider } from 'src/hooks/useAssetCaps';
import { AssetCapsProviderSDK } from 'src/hooks/useAssetCapsSDK';
import { MainLayout } from 'src/layouts/MainLayout';
import { isAssetHidden } from 'src/modules/dashboard/lists/constants';
import { ReserveActions } from 'src/modules/reserve-overview/ReserveActions';
import { ReserveConfigurationWrapper } from 'src/modules/reserve-overview/ReserveConfigurationWrapper';
import { ReserveLeverageCard } from 'src/modules/reserve-overview/ReserveLeverageCard';
import { ReserveTopDetailsWrapper } from 'src/modules/reserve-overview/ReserveTopDetailsWrapper';
import { V4MigrationAssetCard } from 'src/modules/v4Migration/V4MigrationAssetCard';
import { useRootStore } from 'src/store/root';

import { ContentContainer } from '../src/components/ContentContainer';

const SavingsGhoDepositModal = dynamic(() =>
  import('../src/components/transactions/SavingsGho/SavingsGhoDepositModal').then(
    (module) => module.SavingsGhoDepositModal
  )
);
const SavingsGhoWithdrawModal = dynamic(() =>
  import('../src/components/transactions/SavingsGho/SavingsGhoWithdrawModal').then(
    (module) => module.SavingsGhoWithdrawModal
  )
);
const StakeModal = dynamic(() =>
  import('../src/components/transactions/Stake/StakeModal').then((module) => module.StakeModal)
);
const StakeCooldownModal = dynamic(() =>
  import('../src/components/transactions/StakeCooldown/StakeCooldownModal').then(
    (module) => module.StakeCooldownModal
  )
);
const UnStakeModal = dynamic(() =>
  import('../src/components/transactions/UnStake/UnStakeModal').then(
    (module) => module.UnStakeModal
  )
);

export default function ReserveOverview() {
  const router = useRouter();
  const { supplyReserves, reserves } = useAppDataContext();
  const underlyingAsset = (router.query.underlyingAsset as string)?.toLowerCase();

  const [mode, setMode] = useState<'overview' | 'actions' | ''>('overview');
  const trackEvent = useRootStore((store) => store.trackEvent);
  const currentMarket = useRootStore((store) => store.currentMarket);

  const reserveHidden = !!underlyingAsset && isAssetHidden(currentMarket, underlyingAsset);

  useEffect(() => {
    if (router.isReady && reserveHidden) {
      router.replace('/markets');
    }
  }, [router, reserveHidden]);

  //With SDK
  const reserve = supplyReserves.find((reserve) => {
    return reserve.underlyingToken.address.toLowerCase() === underlyingAsset?.toLowerCase();
  }) as ReserveWithId;

  //With Reserves
  const reserveLegacy = reserves.find((reserve) => {
    return reserve.underlyingAsset.toLowerCase() === underlyingAsset?.toLowerCase();
  }) as ComputedReserveData;
  const [pageEventCalled, setPageEventCalled] = useState(false);

  useEffect(() => {
    if (!pageEventCalled && reserve && reserve.underlyingToken.symbol && underlyingAsset) {
      trackEvent('Page Viewed', {
        'Page Name': 'Reserve Overview',
        Reserve: reserve.underlyingToken.symbol,
        Asset: underlyingAsset,
      });
      setPageEventCalled(true);
    }
  }, [trackEvent, reserve, underlyingAsset, pageEventCalled]);

  const isOverview = mode === 'overview';

  if (reserveHidden) {
    return null;
  }

  return (
    <AssetCapsProviderSDK asset={reserve}>
      <ReserveTopDetailsWrapper
        underlyingAsset={underlyingAsset}
        onShowOracle={() => setMode('overview')}
      />

      <ContentContainer>
        <Box
          sx={{
            display: { xs: 'flex', lg: 'none' },
            mb: '1.5rem',
          }}
        >
          <StyledTxModalToggleGroup
            color="primary"
            value={mode}
            exclusive
            onChange={(_, value) => setMode(value)}
            sx={{ width: { xs: '100%', xsm: '359px' } }}
          >
            <StyledTxModalToggleButton value="overview" disabled={mode === 'overview'}>
              <Typography variant="subheader1">
                <Trans>Overview</Trans>
              </Typography>
            </StyledTxModalToggleButton>
            <StyledTxModalToggleButton value="actions" disabled={mode === 'actions'}>
              <Typography variant="subheader1">
                <Trans>Your Position</Trans>
              </Typography>
            </StyledTxModalToggleButton>
          </StyledTxModalToggleGroup>
        </Box>

        <Box sx={{ display: 'flex' }}>
          {/** Main status and configuration panel*/}
          <Box
            sx={{
              display: { xs: !isOverview ? 'none' : 'block', lg: 'block' },
              width: { xs: '100%', lg: 'auto' },
              flex: { lg: 1 },
              minWidth: { lg: 0 },
              mr: { xs: 0, lg: '2.5rem' },
            }}
          >
            <ReserveConfigurationWrapper reserve={reserve} />
          </Box>

          {/** Right panel with actions*/}
          <Box
            sx={{
              display: { xs: isOverview ? 'none' : 'block', lg: 'block' },
              width: { xs: '100%', lg: '400px' },
              flexShrink: 0,
            }}
          >
            {/* Wrapped in AssetCapsProvider to provide the data using legacy method to avoid braking actions */}
            <AssetCapsProvider asset={reserveLegacy}>
              <ReserveActions reserve={reserveLegacy} />
            </AssetCapsProvider>
            {reserveLegacy && (
              <>
                <ReserveLeverageCard reserve={reserveLegacy} />
                <V4MigrationAssetCard underlyingAsset={reserveLegacy.underlyingAsset} />
              </>
            )}
          </Box>
        </Box>
      </ContentContainer>
    </AssetCapsProviderSDK>
  );
}

ReserveOverview.getLayout = function getLayout(page: React.ReactElement) {
  return (
    <MainLayout>
      {page}
      <StakeModal />
      <StakeCooldownModal />
      <UnStakeModal />
      <SavingsGhoDepositModal />
      <SavingsGhoWithdrawModal />
    </MainLayout>
  );
};
