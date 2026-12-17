import { ProtocolAction } from '@aave/contract-helpers';
import { Trans } from '@lingui/macro';
import { Box, Button, Typography } from '@mui/material';
import { useRouter } from 'next/router';
import { BorrowableOnlyInEModeTooltip } from 'src/components/infoTooltips/BorrowableOnlyInEModeTooltip';
import { OffboardingTooltip } from 'src/components/infoTooltips/OffboardingToolTip';
import { RenFILToolTip } from 'src/components/infoTooltips/RenFILToolTip';
import { SpkAirdropTooltip } from 'src/components/infoTooltips/SpkAirdropTooltip';
import { SuperFestTooltip } from 'src/components/infoTooltips/SuperFestTooltip';
import { IsolatedEnabledBadge } from 'src/components/isolationMode/IsolatedBadge';
import { NoData } from 'src/components/primitives/NoData';
import { ReserveSubheader } from 'src/components/ReserveSubheader';
import { AssetsBeingOffboarded } from 'src/components/Warnings/OffboardingWarning';
import { useRootStore } from 'src/store/root';
import { fetchIconSymbolAndName } from 'src/ui-config/reservePatches';
import { getBorrowableOnlyInEModeLabels } from 'src/utils/borrowableOnlyInEMode';
import { MARKETS } from 'src/utils/events';
import { showExternalIncentivesTooltip } from 'src/utils/utils';
import { useShallow } from 'zustand/shallow';

import { IncentivesCard } from '../../components/incentives/IncentivesCard';
import { AMPLToolTip } from '../../components/infoTooltips/AMPLToolTip';
import { ListColumn } from '../../components/lists/ListColumn';
import { ListItem } from '../../components/lists/ListItem';
import { FormattedNumber } from '../../components/primitives/FormattedNumber';
import { Link, ROUTES } from '../../components/primitives/Link';
import { TokenIcon } from '../../components/primitives/TokenIcon';
import { InstantBorrowLiquidity } from './InstantBorrowLiquidity';
import { ReserveWithProtocolIncentives } from './MarketAssetsList';
import { showBorrowingDisabledNote } from './utils/borrowingDisabled';
import { V4Rate } from './V4Rate';

export const MarketAssetsListItem = ({ ...reserve }: ReserveWithProtocolIncentives) => {
  const router = useRouter();
  const [trackEvent, currentMarket] = useRootStore(
    useShallow((store) => [store.trackEvent, store.currentMarket])
  );
  const offboardingDiscussion =
    AssetsBeingOffboarded[currentMarket]?.[reserve.underlyingToken.symbol];
  const externalIncentivesTooltipsSupplySide = showExternalIncentivesTooltip(
    reserve.underlyingToken.symbol,
    currentMarket,
    ProtocolAction.supply
  );
  const externalIncentivesTooltipsBorrowSide = showExternalIncentivesTooltip(
    reserve.underlyingToken.symbol,
    currentMarket,
    ProtocolAction.borrow
  );
  const { iconSymbol, name } = fetchIconSymbolAndName({
    underlyingAsset: reserve.underlyingToken.address,
    symbol: reserve.underlyingToken.symbol,
    name: reserve.underlyingToken.name,
  });

  const displayIconSymbol =
    iconSymbol?.toLowerCase() !== reserve.underlyingToken.symbol.toLowerCase()
      ? iconSymbol
      : reserve.underlyingToken.symbol;

  const borrowableOnlyInEModeLabels = getBorrowableOnlyInEModeLabels(reserve);

  return (
    <ListItem
      px={5}
      minHeight={76}
      onClick={() => {
        trackEvent(MARKETS.DETAILS_NAVIGATION, {
          type: 'Row',
          assetName: reserve.underlyingToken.name,
          asset: reserve.underlyingToken.address.toLowerCase(),
          market: currentMarket,
        });
        router.push(
          ROUTES.reserveOverview(reserve.underlyingToken.address.toLowerCase(), currentMarket)
        );
      }}
      sx={{ cursor: 'pointer' }}
      button
      data-cy={`marketListItemListItem_${reserve.underlyingToken.symbol.toUpperCase()}`}
    >
      <ListColumn isRow minWidth={240} maxWidth={280}>
        <TokenIcon symbol={displayIconSymbol} fontSize="large" />
        <Box sx={{ pl: 3.5, overflow: 'hidden' }}>
          <Typography variant="subheader1" noWrap>
            {name || reserve.underlyingToken.name}
          </Typography>

          <Typography variant="description" color="fg-3" noWrap>
            {reserve.underlyingToken.symbol}
            {reserve.isolationModeConfig?.canBeCollateral && (
              <span style={{ marginLeft: '8px' }}>
                <IsolatedEnabledBadge />
              </span>
            )}
          </Typography>
        </Box>
        {reserve.underlyingToken.symbol === 'AMPL' && <AMPLToolTip />}
        {reserve.underlyingToken.symbol === 'renFIL' && <RenFILToolTip />}
        {offboardingDiscussion && <OffboardingTooltip discussionLink={offboardingDiscussion} />}
      </ListColumn>

      <ListColumn>
        <FormattedNumber compact value={reserve.size.amount.value} variant="h5" />
        <ReserveSubheader value={reserve.size.usd} />
      </ListColumn>

      <ListColumn>
        <IncentivesCard
          value={reserve.supplyInfo.apy.value}
          incentives={reserve.supplyProtocolIncentives}
          address={reserve.aToken.address}
          symbol={reserve.underlyingToken.symbol}
          variant="h5"
          tooltip={
            <>
              {externalIncentivesTooltipsSupplySide.superFestRewards && <SuperFestTooltip />}
              {externalIncentivesTooltipsSupplySide.spkAirdrop && <SpkAirdropTooltip />}
            </>
          }
          market={currentMarket}
          protocolAction={ProtocolAction.supply}
        />
        <V4Rate value={reserve.v4Rates?.supplyApy} />
      </ListColumn>

      <ListColumn>
        {reserve.borrowInfo && Number(reserve.borrowInfo.total.amount.value) > 0 ? (
          <>
            <FormattedNumber
              compact
              value={Number(reserve.borrowInfo?.total.amount.value)}
              variant="h5"
            />{' '}
            <ReserveSubheader value={String(reserve.borrowInfo?.total.usd)} />
          </>
        ) : (
          <NoData variant={'h5'} />
        )}
      </ListColumn>

      <ListColumn>
        <IncentivesCard
          value={
            Number(reserve.borrowInfo?.total.amount.value) > 0
              ? String(reserve.borrowInfo?.apy.value)
              : '-1'
          }
          incentives={reserve.borrowProtocolIncentives}
          address={reserve.vToken.address}
          symbol={reserve.underlyingToken.symbol}
          variant="h5"
          tooltip={
            <>
              {externalIncentivesTooltipsBorrowSide.superFestRewards && <SuperFestTooltip />}
              {externalIncentivesTooltipsBorrowSide.spkAirdrop && <SpkAirdropTooltip />}
            </>
          }
          market={currentMarket}
          protocolAction={ProtocolAction.borrow}
        />
        {showBorrowingDisabledNote(reserve) && <ReserveSubheader value={'Disabled'} />}
        {borrowableOnlyInEModeLabels.length > 0 && <BorrowableOnlyInEModeTooltip />}
        <V4Rate value={reserve.v4Rates?.borrowApy} />
      </ListColumn>

      <ListColumn>
        <InstantBorrowLiquidity reserve={reserve} data={reserve.instantBorrowLiquidity} />
      </ListColumn>

      <ListColumn align="right" minWidth={95} maxWidth={95}>
        <Button
          variant="tertiary"
          component={Link}
          href={ROUTES.reserveOverview(
            reserve.underlyingToken.address.toLowerCase(),
            currentMarket
          )}
          onClick={() =>
            trackEvent(MARKETS.DETAILS_NAVIGATION, {
              type: 'Button',
              assetName: reserve.underlyingToken.name,
              asset: reserve.underlyingToken.address.toLowerCase(),
              market: currentMarket,
            })
          }
        >
          <Trans>Details</Trans>
        </Button>
      </ListColumn>
    </ListItem>
  );
};
