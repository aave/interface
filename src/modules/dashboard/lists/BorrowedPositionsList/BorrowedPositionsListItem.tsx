import { ProtocolAction } from '@aave/contract-helpers';
import { ReserveIncentiveResponse } from '@aave/math-utils/dist/esm/formatters/incentive/calculate-reserve-incentives';
import { Trans } from '@lingui/macro';
import { Box, Button, useMediaQuery, useTheme } from '@mui/material';
import { IncentivesCard } from 'src/components/incentives/IncentivesCard';
import { LIST_CARDS_BELOW } from 'src/components/lists/listBreakpoints';
import { Row } from 'src/components/primitives/Row';
import {
  SwapClosedReason,
  useSwapEligibility,
} from 'src/components/transactions/Swap/hooks/useSwapEligibility';
import { SwapClosedTooltip } from 'src/components/transactions/Swap/shared/SwapClosedTooltip';
import { SwapType } from 'src/components/transactions/Swap/types';
import { useAppDataContext } from 'src/hooks/app-data-provider/useAppDataProvider';
import { useAssetCaps } from 'src/hooks/useAssetCaps';
import { useModalContext } from 'src/hooks/useModal';
import { useRootStore } from 'src/store/root';
import { mobileCardActionsSx } from 'src/utils/buttonStyles';
import { DashboardReserve } from 'src/utils/dashboardSortUtils';
import { assetCanBeBorrowedByUser } from 'src/utils/getMaxAmountAvailableToBorrow';
import { displayGhoForMintableMarket } from 'src/utils/ghoUtilities';
import { isFeatureEnabled } from 'src/utils/marketsAndNetworksConfig';
import { showExternalIncentivesTooltip } from 'src/utils/utils';
import { useShallow } from 'zustand/shallow';

import { ListAPRColumn, ListGhoAPRColumn } from '../ListAPRColumn';
import { ListButtonsColumn } from '../ListButtonsColumn';
import { ListItemWrapper } from '../ListItemWrapper';
import { ListMobileItemWrapper } from '../ListMobileItemWrapper';
import { ListValueColumn } from '../ListValueColumn';
import { ListValueRow } from '../ListValueRow';

export interface BorrowedPositionsListItem {
  item: DashboardReserve;
  disableEModeSwitch: boolean;
}

export const BorrowedPositionsListItem = ({
  item,
  disableEModeSwitch,
}: BorrowedPositionsListItem) => {
  const { borrowCap } = useAssetCaps();
  const [currentMarket, currentMarketData] = useRootStore(
    useShallow((state) => [state.currentMarket, state.currentMarketData])
  );
  const theme = useTheme();
  const showCards = useMediaQuery(theme.breakpoints.down(LIST_CARDS_BELOW));
  const { openBorrow, openRepay, openDebtSwitch } = useModalContext();
  const { user } = useAppDataContext();

  const reserve = item.reserve;

  const disableBorrow = !assetCanBeBorrowedByUser(reserve, user) || borrowCap.isMaxed;

  const disableRepay = !reserve.isActive || reserve.isPaused;

  const debtSwap = useSwapEligibility(SwapType.DebtSwap);
  const showSwitchButton = !!isFeatureEnabled.debtSwitch(currentMarketData);
  const switchBlocked =
    // NOTE: Disabled on v2 because borrowing is not possible
    currentMarket === 'proto_mainnet' ||
    currentMarket === 'proto_polygon' ||
    reserve.isPaused ||
    !reserve.isActive ||
    reserve.symbol == 'stETH' ||
    disableEModeSwitch;
  const switchClosedReason = switchBlocked
    ? undefined
    : debtSwap.closedReason(reserve.underlyingAsset);
  const disableSwitch = switchBlocked || !!switchClosedReason;

  const props: BorrowedPositionsListItemProps = {
    ...item,
    disableBorrow,
    disableSwitch,
    switchClosedReason,
    disableRepay,
    showSwitchButton,
    totalBorrows: item.variableBorrows,
    totalBorrowsUSD: item.variableBorrowsUSD,
    borrowAPY: Number(reserve.variableBorrowAPY),
    incentives: reserve.vIncentivesData,
    variableDebtTokenAddress: reserve.variableDebtTokenAddress,
    onDetbSwitchClick: () => {
      openDebtSwitch(reserve.underlyingAsset);
    },
    onOpenBorrow: () => {
      openBorrow(reserve.underlyingAsset, currentMarket, reserve.name, 'dashboard');
    },
    onOpenRepay: () => {
      openRepay(
        reserve.underlyingAsset,
        reserve.isFrozen,
        currentMarket,
        reserve.name,
        'dashboard'
      );
    },
  };

  if (showCards) {
    return <BorrowedPositionsListItemMobile {...props} />;
  } else {
    return <BorrowedPositionsListItemDesktop {...props} />;
  }
};

interface BorrowedPositionsListItemProps extends DashboardReserve {
  disableBorrow: boolean;
  disableSwitch: boolean;
  switchClosedReason: SwapClosedReason | undefined;
  disableRepay: boolean;
  showSwitchButton: boolean;
  borrowAPY: number;
  incentives: ReserveIncentiveResponse[] | undefined;
  onDetbSwitchClick: () => void;
  onOpenBorrow: () => void;
  onOpenRepay: () => void;
}

const BorrowedPositionsListItemDesktop = ({
  reserve,
  disableBorrow,
  disableSwitch,
  switchClosedReason,
  disableRepay,
  showSwitchButton,
  totalBorrows,
  totalBorrowsUSD,
  borrowAPY,
  variableDebtTokenAddress,
  incentives,
  onDetbSwitchClick,
  onOpenBorrow,
  onOpenRepay,
}: BorrowedPositionsListItemProps) => {
  const currentMarket = useRootStore((state) => state.currentMarket);

  const isGho = displayGhoForMintableMarket({
    symbol: reserve.symbol,
    currentMarket,
  });

  return (
    <ListItemWrapper
      symbol={reserve.symbol}
      iconSymbol={reserve.iconSymbol}
      name={reserve.name}
      detailsAddress={reserve.underlyingAsset}
      currentMarket={currentMarket}
      frozen={reserve.isFrozen}
      paused={reserve.isPaused}
      borrowEnabled={reserve.borrowingEnabled}
      data-cy={`dashboardBorrowedListItem_${reserve.symbol.toUpperCase()}`}
      showBorrowCapTooltips
      showExternalIncentivesTooltips={showExternalIncentivesTooltip(
        reserve.symbol,
        currentMarket,
        ProtocolAction.borrow
      )}
    >
      <ListValueColumn symbol={reserve.symbol} value={totalBorrows} subValue={totalBorrowsUSD} />

      {isGho ? (
        <ListGhoAPRColumn
          value={borrowAPY}
          market={currentMarket}
          protocolAction={ProtocolAction.borrow}
          address={variableDebtTokenAddress}
          incentives={incentives}
          symbol={reserve.symbol}
        />
      ) : (
        <ListAPRColumn
          value={borrowAPY}
          market={currentMarket}
          protocolAction={ProtocolAction.borrow}
          address={variableDebtTokenAddress}
          incentives={incentives}
          symbol={reserve.symbol}
        />
      )}

      <ListButtonsColumn>
        {showSwitchButton ? (
          <SwapClosedTooltip reason={switchClosedReason} symbol={reserve.symbol}>
            <Button
              size="small"
              disabled={disableSwitch}
              variant="contained"
              onClick={onDetbSwitchClick}
              data-cy={`swapButton`}
            >
              <Trans>Swap</Trans>
            </Button>
          </SwapClosedTooltip>
        ) : (
          <Button disabled={disableBorrow} variant="contained" onClick={onOpenBorrow} size="small">
            <Trans>Borrow</Trans>
          </Button>
        )}
        <Button disabled={disableRepay} variant="tertiary" onClick={onOpenRepay} size="small">
          <Trans>Repay</Trans>
        </Button>
      </ListButtonsColumn>
    </ListItemWrapper>
  );
};

const BorrowedPositionsListItemMobile = ({
  reserve,
  totalBorrows,
  totalBorrowsUSD,
  disableBorrow,
  showSwitchButton,
  disableSwitch,
  switchClosedReason,
  borrowAPY,
  incentives,
  variableDebtTokenAddress,
  disableRepay,
  onDetbSwitchClick,
  onOpenBorrow,
  onOpenRepay,
}: BorrowedPositionsListItemProps) => {
  const currentMarket = useRootStore((state) => state.currentMarket);

  const { symbol, iconSymbol, name } = reserve;

  return (
    <ListMobileItemWrapper
      symbol={symbol}
      iconSymbol={iconSymbol}
      name={name}
      underlyingAsset={reserve.underlyingAsset}
      currentMarket={currentMarket}
      frozen={reserve.isFrozen}
      borrowEnabled={reserve.borrowingEnabled}
      showBorrowCapTooltips
      showExternalIncentivesTooltips={showExternalIncentivesTooltip(
        symbol,
        currentMarket,
        ProtocolAction.borrow
      )}
    >
      <ListValueRow
        title={<Trans>Debt</Trans>}
        value={totalBorrows}
        subValue={totalBorrowsUSD}
        disabled={Number(totalBorrows) === 0}
      />

      <Row caption={<Trans>APY</Trans>} align="flex-start" captionVariant="description" mb={2}>
        <IncentivesCard
          value={borrowAPY}
          incentives={incentives}
          address={variableDebtTokenAddress}
          symbol={symbol}
          variant="h5"
          market={currentMarket}
          protocolAction={ProtocolAction.borrow}
        />
      </Row>

      <Box
        sx={{
          ...mobileCardActionsSx,
          display: 'grid',
          gridAutoFlow: 'column',
          gridAutoColumns: '1fr',
        }}
      >
        {showSwitchButton ? (
          <SwapClosedTooltip reason={switchClosedReason} symbol={symbol} fullWidth>
            <Button
              disabled={disableSwitch}
              variant="contained"
              fullWidth
              onClick={onDetbSwitchClick}
              data-cy={`swapButton`}
            >
              <Trans>Swap</Trans>
            </Button>
          </SwapClosedTooltip>
        ) : (
          <Button disabled={disableBorrow} variant="contained" onClick={onOpenBorrow} fullWidth>
            <Trans>Borrow</Trans>
          </Button>
        )}
        <Button disabled={disableRepay} variant="tertiary" onClick={onOpenRepay} fullWidth>
          <Trans>Repay</Trans>
        </Button>
      </Box>
    </ListMobileItemWrapper>
  );
};
