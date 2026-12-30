import { API_ETH_MOCK_ADDRESS } from '@aave/contract-helpers';
import { BigNumberValue, USD_DECIMALS, valueToBigNumber } from '@aave/math-utils';
import { Trans } from '@lingui/macro';
import { Alert, Divider, Typography } from '@mui/material';
import { useState } from 'react';
import { StyledTxModalToggleButton } from 'src/components/StyledToggleButton';
import { StyledTxModalToggleGroup } from 'src/components/StyledToggleButtonGroup';
import { ConnectWalletButton } from 'src/components/WalletConnection/ConnectWalletButton';
import {
  ComputedReserveData,
  useAppDataContext,
} from 'src/hooks/app-data-provider/useAppDataProvider';
import { useWalletBalances } from 'src/hooks/app-data-provider/useWalletBalances';
import { useWeb3Context } from 'src/libs/hooks/useWeb3Context';
import { useRootStore } from 'src/store/root';
import {
  assetCanBeBorrowedByUser,
  getMaxAmountAvailableToBorrow,
} from 'src/utils/getMaxAmountAvailableToBorrow';
import { getMaxAmountAvailableToSupply } from 'src/utils/getMaxAmountAvailableToSupply';
import { amountToUsd } from 'src/utils/utils';
import { useShallow } from 'zustand/shallow';

import { useReserveActionState } from '../../hooks/useReserveActionState';
import { ReservePositionCard, ReservePositionCardSkeleton } from './ReservePositionCard';
import { YourLoansCard } from './YourLoansCard';
import { YourSuppliesCard } from './YourSuppliesCard';

const amountToUSD = (
  amount: BigNumberValue,
  formattedPriceInMarketReferenceCurrency: string,
  marketReferencePriceInUsd: string
) => {
  return valueToBigNumber(amount)
    .multipliedBy(formattedPriceInMarketReferenceCurrency)
    .multipliedBy(marketReferencePriceInUsd)
    .shiftedBy(-USD_DECIMALS)
    .toString();
};

interface ReserveActionsProps {
  reserve: ComputedReserveData;
}

export const ReserveActions = ({ reserve }: ReserveActionsProps) => {
  const [nativeSelected, setNativeSelected] = useState(false);

  const { currentAccount } = useWeb3Context();
  const [currentNetworkConfig, currentMarketData, minRemainingBaseTokenBalance] = useRootStore(
    useShallow((store) => [
      store.currentNetworkConfig,
      store.currentMarketData,
      store.poolComputed.minRemainingBaseTokenBalance,
    ])
  );
  const { user, loading: loadingReserves, marketReferencePriceInUsd } = useAppDataContext();
  const { walletBalances, loading: loadingWalletBalance } = useWalletBalances(currentMarketData);
  const { baseAssetSymbol } = currentNetworkConfig;
  // Derived from the reserve, so it stays right when the page moves on to another asset.
  const isNativeAsset = reserve.isWrappedBaseAsset && nativeSelected;
  const selectedAsset = isNativeAsset ? baseAssetSymbol : reserve.symbol;
  let balance = walletBalances[reserve.underlyingAsset];
  if (isNativeAsset) {
    balance = walletBalances[API_ETH_MOCK_ADDRESS.toLowerCase()];
  }

  let maxAmountToBorrow = '0';
  let maxAmountToSupply = '0';

  if (user) {
    maxAmountToBorrow = getMaxAmountAvailableToBorrow(reserve, user).toString();

    maxAmountToSupply = getMaxAmountAvailableToSupply(
      balance?.amount || '0',
      reserve,
      reserve.underlyingAsset,
      minRemainingBaseTokenBalance
    ).toString();
  }

  const maxAmountToBorrowUsd = amountToUsd(
    maxAmountToBorrow,
    reserve.formattedPriceInMarketReferenceCurrency,
    marketReferencePriceInUsd
  ).toString();

  const maxAmountToSupplyUsd = amountToUSD(
    maxAmountToSupply,
    reserve.formattedPriceInMarketReferenceCurrency,
    marketReferencePriceInUsd
  ).toString();

  const { disableSupplyButton, disableBorrowButton, supplyAlerts, borrowAlerts } =
    useReserveActionState({
      balance: balance?.amount || '0',
      maxAmountToSupply: maxAmountToSupply.toString(),
      maxAmountToBorrow: maxAmountToBorrow.toString(),
      reserve,
    });

  if (!currentAccount) {
    return <ConnectWallet />;
  }

  if (loadingReserves || loadingWalletBalance) {
    return <ActionsSkeleton />;
  }

  const userReserve = user?.userReservesData.find(
    (r) => r.underlyingAsset === reserve.underlyingAsset
  );

  // The native supply flow on this page can supply the wrapped base asset's
  // underlying as native ETH (mock address) when the toggle selects it.
  const supplyUnderlyingAsset = isNativeAsset
    ? API_ETH_MOCK_ADDRESS.toLowerCase()
    : reserve.underlyingAsset;

  const isBlocked = reserve.isFrozen || reserve.isPaused;
  const hasDebt = Number(userReserve?.variableBorrows ?? 0) > 0;
  // An asset nobody can borrow has no loans to talk about, unless the user already has one.
  const showLoans =
    hasDebt ||
    (!isBlocked && (reserve.borrowingEnabled || assetCanBeBorrowedByUser(reserve, user)));

  return (
    <>
      <YourSuppliesCard
        reserve={reserve}
        symbol={selectedAsset}
        supplyUnderlyingAsset={supplyUnderlyingAsset}
        availableToSupply={isBlocked ? '0' : maxAmountToSupply}
        availableToSupplyUsd={isBlocked ? '0' : maxAmountToSupplyUsd}
        walletBalance={balance?.amount || '0'}
        disableSupply={disableSupplyButton}
        warning={
          reserve.isPaused ? <PauseWarning /> : reserve.isFrozen ? <FrozenWarning /> : undefined
        }
        assetSelector={
          reserve.isWrappedBaseAsset && (
            <WrappedBaseAssetSelector
              assetSymbol={reserve.symbol}
              baseAssetSymbol={baseAssetSymbol}
              selectedAsset={selectedAsset}
              setSelectedAsset={(asset) => setNativeSelected(asset === baseAssetSymbol)}
            />
          )
        }
        alerts={!isBlocked && supplyAlerts}
      />
      {showLoans && (
        <YourLoansCard
          reserve={reserve}
          symbol={selectedAsset}
          availableToBorrow={isBlocked ? '0' : maxAmountToBorrow}
          availableToBorrowUsd={isBlocked ? '0' : maxAmountToBorrowUsd}
          disableBorrow={disableBorrowButton}
          alerts={!isBlocked && borrowAlerts}
        />
      )}
    </>
  );
};

const PauseWarning = () => {
  return (
    <Alert sx={{ width: '100%', mb: 0 }} severity="error">
      <Trans>Because this asset is paused, no actions can be taken until further notice</Trans>
    </Alert>
  );
};

const FrozenWarning = () => {
  return (
    <Alert sx={{ width: '100%', mb: 0 }} severity="error">
      <Trans>
        Since this asset is frozen, it can&apos;t be supplied or borrowed. You can still withdraw or
        repay an existing position.
      </Trans>
    </Alert>
  );
};

const ActionsSkeleton = () => (
  <>
    <ReservePositionCardSkeleton title={<Trans>Your Supplies</Trans>} />
    <ReservePositionCardSkeleton title={<Trans>Your Loans</Trans>} />
  </>
);

const ConnectWallet = () => {
  return (
    <ReservePositionCard title={<Trans>Your Position</Trans>}>
      <Divider sx={{ mt: '1.25rem' }} />
      <Typography sx={{ mt: '1.5rem', mb: 6 }} color="fg-2">
        <Trans>Please connect a wallet to view your personal information here.</Trans>
      </Typography>
      <ConnectWalletButton />
    </ReservePositionCard>
  );
};

const WrappedBaseAssetSelector = ({
  assetSymbol,
  baseAssetSymbol,
  selectedAsset,
  setSelectedAsset,
}: {
  assetSymbol: string;
  baseAssetSymbol: string;
  selectedAsset: string;
  setSelectedAsset: (value: string) => void;
}) => {
  return (
    <StyledTxModalToggleGroup
      color="primary"
      value={selectedAsset}
      exclusive
      onChange={(_, value) => value && setSelectedAsset(value)}
      sx={{ mb: 4 }}
    >
      <StyledTxModalToggleButton value={assetSymbol}>
        <Typography variant="h5">{assetSymbol}</Typography>
      </StyledTxModalToggleButton>

      <StyledTxModalToggleButton value={baseAssetSymbol}>
        <Typography variant="h5">{baseAssetSymbol}</Typography>
      </StyledTxModalToggleButton>
    </StyledTxModalToggleGroup>
  );
};
