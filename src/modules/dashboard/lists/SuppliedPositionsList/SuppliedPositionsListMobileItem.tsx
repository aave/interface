import { ProtocolAction } from '@aave/contract-helpers';
import { Trans } from '@lingui/macro';
import { Box } from '@mui/material';
import { useAppDataContext } from 'src/hooks/app-data-provider/useAppDataProvider';
import { useAssetCaps } from 'src/hooks/useAssetCaps';
import { useRootStore } from 'src/store/root';
import { mobileCardActionsSx } from 'src/utils/buttonStyles';
import { DashboardReserve } from 'src/utils/dashboardSortUtils';
import { showExternalIncentivesTooltip } from 'src/utils/utils';

import { IncentivesCard } from '../../../../components/incentives/IncentivesCard';
import { Row } from '../../../../components/primitives/Row';
import { useModalContext } from '../../../../hooks/useModal';
import { ListItemUsedAsCollateral } from '../ListItemUsedAsCollateral';
import { ListMobileItemWrapper } from '../ListMobileItemWrapper';
import { ListValueRow } from '../ListValueRow';
import { SuppliedPositionActions } from './SuppliedPositionActions';

export const SuppliedPositionsListMobileItem = ({
  reserve,
  underlyingBalance,
  underlyingBalanceUSD,
  usageAsCollateralEnabledOnUser,
  underlyingAsset,
}: DashboardReserve) => {
  const { user } = useAppDataContext();
  const currentMarket = useRootStore((state) => state.currentMarket);
  const { openCollateralChange } = useModalContext();
  const { debtCeiling } = useAssetCaps();
  const {
    symbol,
    iconSymbol,
    name,
    supplyAPY,
    isIsolated,
    aIncentivesData,
    aTokenAddress,
    isPaused,
  } = reserve;

  // Check if asset has non-zero liquidation threshold (base or in user's e-mode)
  const userEMode = reserve.eModes?.find((e) => e.id === user?.userEmodeCategoryId);
  const hasLiquidationThreshold =
    reserve.reserveLiquidationThreshold !== '0' ||
    !!(user?.isInEmode && userEMode?.collateralEnabled);

  const canBeEnabledAsCollateral = user
    ? !debtCeiling.isMaxed &&
      hasLiquidationThreshold &&
      ((!reserve.isIsolated && !user.isInIsolationMode) ||
        user.isolatedReserve?.underlyingAsset === reserve.underlyingAsset ||
        (reserve.isIsolated && user.totalCollateralMarketReferenceCurrency === '0'))
    : false;

  const handleCollateralChange = () =>
    openCollateralChange(
      underlyingAsset,
      currentMarket,
      reserve.name,
      'dashboard',
      usageAsCollateralEnabledOnUser
    );
  const rowOpensCollateralChange = canBeEnabledAsCollateral && !isPaused && !isIsolated;

  return (
    <ListMobileItemWrapper
      symbol={symbol}
      iconSymbol={iconSymbol}
      name={name}
      underlyingAsset={underlyingAsset}
      currentMarket={currentMarket}
      frozen={reserve.isFrozen}
      showSupplyCapTooltips
      showDebtCeilingTooltips
      showExternalIncentivesTooltips={showExternalIncentivesTooltip(
        reserve.symbol,
        currentMarket,
        ProtocolAction.supply
      )}
    >
      <ListValueRow
        title={<Trans>Supply balance</Trans>}
        value={Number(underlyingBalance)}
        subValue={Number(underlyingBalanceUSD)}
        disabled={Number(underlyingBalance) === 0}
      />

      <Row
        caption={<Trans>Supply APY</Trans>}
        align="flex-start"
        captionVariant="description"
        mb={2}
      >
        <IncentivesCard
          value={Number(supplyAPY)}
          incentives={aIncentivesData}
          address={aTokenAddress}
          symbol={symbol}
          variant="h5"
          market={currentMarket}
          protocolAction={ProtocolAction.supply}
        />
      </Row>

      <Row
        caption={<Trans>Used as collateral</Trans>}
        align={isIsolated ? 'flex-start' : 'center'}
        captionVariant="description"
        mb={2}
        {...(rowOpensCollateralChange && {
          onClick: handleCollateralChange,
          sx: { cursor: 'pointer' },
        })}
      >
        <ListItemUsedAsCollateral
          disabled={reserve.isPaused}
          isIsolated={isIsolated}
          usageAsCollateralEnabledOnUser={usageAsCollateralEnabledOnUser}
          canBeEnabledAsCollateral={canBeEnabledAsCollateral}
          onToggleSwitch={handleCollateralChange}
        />
      </Row>

      <Box sx={mobileCardActionsSx}>
        <SuppliedPositionActions
          reserve={reserve}
          underlyingAsset={underlyingAsset}
          usageAsCollateralEnabledOnUser={usageAsCollateralEnabledOnUser}
          mobile
        />
      </Box>
    </ListMobileItemWrapper>
  );
};
