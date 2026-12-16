import { ProtocolAction } from '@aave/contract-helpers';
import { ArrowCircleDownIcon, TrendingUpIcon } from '@heroicons/react/outline';
import { Trans } from '@lingui/macro';
import { Button, ListItemText, Menu, MenuItem, SvgIcon } from '@mui/material';
import { useState } from 'react';
import { DotsHorizontalIcon } from 'src/components/icons/DotsHorizontalIcon';
import { isChainIdSupportedByCoWProtocol } from 'src/components/transactions/Swap/constants/cow.constants';
import { useSwapEligibility } from 'src/components/transactions/Swap/hooks/useSwapEligibility';
import { SwapClosedTooltip } from 'src/components/transactions/Swap/shared/SwapClosedTooltip';
import { SwapType } from 'src/components/transactions/Swap/types';
import { useAppDataContext } from 'src/hooks/app-data-provider/useAppDataProvider';
import { useAssetCaps } from 'src/hooks/useAssetCaps';
import { useModalContext } from 'src/hooks/useModal';
import { useRootStore } from 'src/store/root';
import { iconButtonSx } from 'src/utils/buttonStyles';
import { DashboardReserve } from 'src/utils/dashboardSortUtils';
import { GENERAL } from 'src/utils/events';
import { showExternalIncentivesTooltip } from 'src/utils/utils';
import { useShallow } from 'zustand/shallow';

import { ListColumn } from '../../../../components/lists/ListColumn';
import { isFeatureEnabled } from '../../../../utils/marketsAndNetworksConfig';
import { ListAPRColumn } from '../ListAPRColumn';
import { ListButtonsColumn } from '../ListButtonsColumn';
import { ListItemUsedAsCollateral } from '../ListItemUsedAsCollateral';
import { ListItemWrapper } from '../ListItemWrapper';
import { ListValueColumn } from '../ListValueColumn';

export const SuppliedPositionsListItem = ({
  reserve,
  underlyingBalance,
  underlyingBalanceUSD,
  usageAsCollateralEnabledOnUser,
  underlyingAsset,
}: DashboardReserve) => {
  const { user } = useAppDataContext();
  const { isIsolated, aIncentivesData, aTokenAddress, isFrozen, isActive, isPaused } = reserve;
  const { openSupply, openWithdraw, openCollateralChange, openCollateralSwap, openLeverage } =
    useModalContext();
  const { debtCeiling } = useAssetCaps();
  const [trackEvent, currentMarketData, currentMarket] = useRootStore(
    useShallow((store) => [store.trackEvent, store.currentMarketData, store.currentMarket])
  );

  const showSwitchButton = isFeatureEnabled.liquiditySwap(currentMarketData);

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

  const collateralSwap = useSwapEligibility(SwapType.CollateralSwap);
  const leverage = useSwapEligibility(SwapType.Leverage);
  const swapBlocked = !isActive || isPaused || reserve.symbol == 'stETH';
  const swapClosedReason = swapBlocked ? undefined : collateralSwap.closedReason(underlyingAsset);
  const leverageClosedReason = swapBlocked ? undefined : leverage.closedReason(underlyingAsset);
  const disableSwap = swapBlocked || !!swapClosedReason;
  const disableLeverage = swapBlocked || !!leverageClosedReason;
  // The backend only leverages a position that already counts as collateral, and only through CoW.
  const showLeverageButton =
    showSwitchButton &&
    usageAsCollateralEnabledOnUser &&
    isChainIdSupportedByCoWProtocol(currentMarketData.chainId);

  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const extraActionsOpen = Boolean(anchorEl);
  const extraButtonId = `supplied-extra-button-${underlyingAsset}`;
  const extraMenuId = `supplied-item-extra-menu-${underlyingAsset}`;
  const disableWithdraw = !isActive || isPaused;
  const disableSupply = !isActive || isFrozen || isPaused;

  return (
    <ListItemWrapper
      symbol={reserve.symbol}
      iconSymbol={reserve.iconSymbol}
      name={reserve.name}
      detailsAddress={underlyingAsset}
      currentMarket={currentMarket}
      frozen={reserve.isFrozen}
      paused={isPaused}
      data-cy={`dashboardSuppliedListItem_${reserve.symbol.toUpperCase()}_${
        canBeEnabledAsCollateral && usageAsCollateralEnabledOnUser ? 'Collateral' : 'NoCollateral'
      }`}
      showSupplyCapTooltips
      showDebtCeilingTooltips
      showExternalIncentivesTooltips={showExternalIncentivesTooltip(
        reserve.symbol,
        currentMarket,
        ProtocolAction.supply
      )}
    >
      <ListValueColumn
        symbol={reserve.iconSymbol}
        value={Number(underlyingBalance)}
        subValue={Number(underlyingBalanceUSD)}
        disabled={Number(underlyingBalance) === 0}
      />

      <ListAPRColumn
        value={Number(reserve.supplyAPY)}
        market={currentMarket}
        protocolAction={ProtocolAction.supply}
        address={aTokenAddress}
        incentives={aIncentivesData}
        symbol={reserve.symbol}
      />

      <ListColumn>
        <ListItemUsedAsCollateral
          disabled={reserve.isPaused}
          isIsolated={isIsolated}
          usageAsCollateralEnabledOnUser={usageAsCollateralEnabledOnUser}
          canBeEnabledAsCollateral={canBeEnabledAsCollateral}
          onToggleSwitch={() => {
            openCollateralChange(
              underlyingAsset,
              currentMarket,
              reserve.name,
              'dashboard',
              usageAsCollateralEnabledOnUser
            );
          }}
          data-cy={`collateralStatus`}
        />
      </ListColumn>

      <ListButtonsColumn>
        {showSwitchButton ? (
          <SwapClosedTooltip reason={swapClosedReason} symbol={reserve.symbol}>
            <Button
              size="small"
              disabled={disableSwap}
              variant="contained"
              onClick={() => {
                // track

                trackEvent(GENERAL.OPEN_MODAL, {
                  modal: 'Swap Collateral',
                  market: currentMarket,
                  assetName: reserve.name,
                  asset: underlyingAsset,
                });
                openCollateralSwap(underlyingAsset);
              }}
              data-cy={`swapButton`}
            >
              <Trans>Swap</Trans>
            </Button>
          </SwapClosedTooltip>
        ) : (
          <Button
            size="small"
            disabled={disableSupply}
            variant="contained"
            onClick={() => openSupply(underlyingAsset, currentMarket, reserve.name, 'dashboard')}
          >
            <Trans>Supply</Trans>
          </Button>
        )}
        {!showLeverageButton ? (
          <Button
            size="small"
            disabled={disableWithdraw}
            variant="tertiary"
            onClick={() => {
              openWithdraw(underlyingAsset, currentMarket, reserve.name, 'dashboard');
            }}
          >
            <Trans>Withdraw</Trans>
          </Button>
        ) : (
          <>
            <Button
              id={extraButtonId}
              sx={iconButtonSx}
              size="small"
              variant="tertiary"
              onClick={(event) => setAnchorEl(event.currentTarget)}
              aria-controls={extraActionsOpen ? extraMenuId : undefined}
              aria-haspopup="true"
              aria-expanded={extraActionsOpen ? 'true' : undefined}
              data-cy="suppliedExtraActionsButton"
            >
              <DotsHorizontalIcon sx={{ fontSize: 20, color: 'fg-3' }} />
            </Button>
            <Menu
              id={extraMenuId}
              anchorEl={anchorEl}
              open={extraActionsOpen}
              MenuListProps={{
                'aria-labelledby': extraButtonId,
                sx: { py: 0 },
              }}
              onClose={() => setAnchorEl(null)}
              keepMounted={true}
              PaperProps={{ sx: { minWidth: '120px', py: 0 } }}
            >
              <MenuItem
                sx={{ gap: 2 }}
                disabled={disableWithdraw}
                onClick={() => {
                  setAnchorEl(null);
                  openWithdraw(underlyingAsset, currentMarket, reserve.name, 'dashboard');
                }}
                data-cy="withdrawButton"
              >
                <SvgIcon fontSize="small">
                  <ArrowCircleDownIcon />
                </SvgIcon>
                <ListItemText>
                  <Trans>Withdraw</Trans>
                </ListItemText>
              </MenuItem>
              <SwapClosedTooltip reason={leverageClosedReason} symbol={reserve.symbol} fullWidth>
                <MenuItem
                  sx={{ gap: 2 }}
                  disabled={disableLeverage}
                  onClick={() => {
                    setAnchorEl(null);
                    trackEvent(GENERAL.OPEN_MODAL, {
                      modal: 'Leverage',
                      market: currentMarket,
                      assetName: reserve.name,
                      asset: underlyingAsset,
                    });
                    openLeverage(underlyingAsset);
                  }}
                  data-cy="leverageButton"
                >
                  <SvgIcon fontSize="small">
                    <TrendingUpIcon />
                  </SvgIcon>
                  <ListItemText>
                    <Trans>Leverage</Trans>
                  </ListItemText>
                </MenuItem>
              </SwapClosedTooltip>
            </Menu>
          </>
        )}
      </ListButtonsColumn>
    </ListItemWrapper>
  );
};
