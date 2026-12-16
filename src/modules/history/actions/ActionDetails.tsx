import { ArrowNarrowRightIcon } from '@heroicons/react/outline';
import { Trans } from '@lingui/macro';
import { Alert, Box, SvgIcon, Typography } from '@mui/material';
import { formatUnits } from 'ethers/lib/utils';
import {
  StatusCancelledIcon,
  StatusExpiredIcon,
  StatusFilledIcon,
  StatusInProgressIcon,
} from 'src/components/icons/StatusIcons';
import { DarkTooltip } from 'src/components/infoTooltips/DarkTooltip';
import { FormattedNumber } from 'src/components/primitives/FormattedNumber';
import { TokenIcon } from 'src/components/primitives/TokenIcon';
import {
  isOrderCancelled,
  isOrderExpired,
  isOrderFilled,
  isOrderLoading,
} from 'src/components/transactions/Swap/helpers/cow';
import { swapTypesThatRequiresInvertedQuote } from 'src/components/transactions/Swap/hooks/useSwapQuote';

import {
  ActionName,
  CowSwapSubset,
  hasAmount,
  hasCollateralReserve,
  hasSrcOrDestToken,
  isSDKTransaction,
  TransactionHistoryItem,
  transactionHistoryItemTypeToSwapType,
  TransactionHistoryItemUnion,
} from '../types';

interface ActionDetailsProps {
  transaction: TransactionHistoryItemUnion;
  iconSize?: string;
}

// The tokens hug the arrow between them; the status badge keeps a wider gap from the pair.
const BADGE_SX = { ml: 4.5 };

export const ActionTextMap = ({ action }: { action: ActionName }) => {
  switch (action) {
    // SDK transactions
    case ActionName.UserSupplyTransaction:
      return <Trans>Supply</Trans>;
    case ActionName.UserWithdrawTransaction:
      return <Trans>Withdraw</Trans>;
    case ActionName.UserBorrowTransaction:
      return <Trans>Borrow</Trans>;
    case ActionName.UserRepayTransaction:
      return <Trans>Repay</Trans>;
    case ActionName.UserUsageAsCollateralTransaction:
      return <Trans>Collateral usage</Trans>;
    case ActionName.UserLiquidationCallTransaction:
      return <Trans>Liquidation</Trans>;

    // Swap transactions
    case ActionName.Swap:
      return <Trans>Swap</Trans>;
    case ActionName.CollateralSwap:
      return <Trans>Collateral Swap</Trans>;
    case ActionName.DebtSwap:
      return <Trans>Debt Swap</Trans>;
    case ActionName.RepayWithCollateral:
      return <Trans>Repay with Collateral</Trans>;
    case ActionName.WithdrawAndSwap:
      return <Trans>Withdraw and Swap</Trans>;
    case ActionName.Leverage:
      return <Trans>Leverage</Trans>;

    default:
      return <Trans>Unknown</Trans>;
  }
};

export const ActionDetails = ({ transaction, iconSize = '16px' }: ActionDetailsProps) => {
  if (isSDKTransaction(transaction) && hasAmount(transaction)) {
    const { amount, reserve } = transaction;
    const action = transaction.__typename;

    const isPositive = action === 'UserSupplyTransaction' || action === 'UserRepayTransaction';
    const symbol = isPositive ? '+' : '−';

    return (
      <Box sx={{ display: 'flex', alignItems: 'center' }}>
        <TokenIcon symbol={reserve.underlyingToken.symbol} sx={{ fontSize: iconSize }} />
        <Typography variant="h5" color="fg-1" sx={{ ml: 1, mb: 0.5 }}>
          {symbol}
        </Typography>
        <DarkTooltip
          wrap
          title={
            <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
              <Typography variant="h5">${amount.usd}</Typography>
              <Box sx={{ display: 'flex' }}>
                <FormattedNumber value={amount.amount.value} variant="h5" sx={{ mr: 1 }} />
                <Typography variant="h5">{reserve.underlyingToken.symbol}</Typography>
              </Box>
            </Box>
          }
          arrow
          placement="top"
        >
          <Box>
            <FormattedNumber
              value={amount.amount.value}
              variant="h5"
              color="fg-1"
              compact
              compactThreshold={100000}
              sx={{ mr: 1 }}
            />
          </Box>
        </DarkTooltip>
        <DarkTooltip
          title={
            <Typography variant="h5">
              {reserve.underlyingToken.name} ({reserve.underlyingToken.symbol})
            </Typography>
          }
          arrow
          placement="top"
        >
          <Typography variant="h5" color="fg-1">
            {reserve.underlyingToken.symbol}
          </Typography>
        </DarkTooltip>
      </Box>
    );
  }

  // For SDK liquidation transactions
  if (isSDKTransaction(transaction) && hasCollateralReserve(transaction)) {
    const { collateral, debtRepaid } = transaction;

    return (
      <Box sx={{ display: 'inline-flex', alignItems: 'center' }}>
        <Box sx={{ display: 'flex', flexDirection: 'column' }} pr={2}>
          <Typography variant="caption" color="fg-2">
            <Trans>Liquidated collateral</Trans>
          </Typography>
          <Box sx={{ display: 'inline-flex', alignItems: 'center' }}>
            <TokenIcon
              symbol={collateral.reserve.underlyingToken.symbol}
              sx={{ fontSize: iconSize, pr: 0.5 }}
            />
            <Typography variant="h5" color="fg-1" sx={{ ml: 1, mb: 0.5 }}>
              −
            </Typography>
            <DarkTooltip
              wrap
              title={
                <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                  <Typography variant="h5">${collateral.amount!.usd}</Typography>
                  <Box sx={{ display: 'flex' }}>
                    <FormattedNumber
                      value={collateral.amount!.amount.value}
                      variant="h5"
                      sx={{ mr: 1 }}
                    />
                    <Typography variant="h5">
                      {collateral.reserve.underlyingToken.symbol}
                    </Typography>
                  </Box>
                </Box>
              }
              arrow
              placement="top"
            >
              <Box>
                <FormattedNumber
                  value={collateral.amount!.amount.value}
                  variant="h5"
                  color="fg-1"
                  sx={{ mr: 1 }}
                  compact
                  compactThreshold={100000}
                />
              </Box>
            </DarkTooltip>
            <Typography variant="h5" color="fg-1">
              {collateral.reserve.underlyingToken.symbol}
            </Typography>
          </Box>
        </Box>

        <SvgIcon sx={{ fontSize: '14px' }}>
          <ArrowNarrowRightIcon />
        </SvgIcon>

        <Box sx={{ display: 'flex', flexDirection: 'column' }} pl={2}>
          <Typography variant="caption" color="fg-2">
            <Trans>Covered debt</Trans>
          </Typography>
          <Box sx={{ display: 'inline-flex', alignItems: 'center' }}>
            <TokenIcon
              symbol={debtRepaid.reserve.underlyingToken.symbol}
              sx={{ fontSize: iconSize, pr: 0.5 }}
            />
            <Typography variant="h5" color="fg-1" sx={{ ml: 1, mb: 0.5 }}>
              +
            </Typography>
            <DarkTooltip
              wrap
              title={
                <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                  <Typography variant="h5">${debtRepaid.amount.usd}</Typography>
                  <Box sx={{ display: 'flex' }}>
                    <FormattedNumber
                      value={debtRepaid.amount.amount.value}
                      variant="h5"
                      sx={{ mr: 1 }}
                    />
                    <Typography variant="h5">
                      {debtRepaid.reserve.underlyingToken.symbol}
                    </Typography>
                  </Box>
                </Box>
              }
              arrow
              placement="top"
            >
              <Box>
                <FormattedNumber
                  value={debtRepaid.amount.amount.value}
                  variant="h5"
                  color="fg-1"
                  sx={{ mr: 1 }}
                  compact
                  compactThreshold={100000}
                />
              </Box>
            </DarkTooltip>
            <Typography variant="h5" color="fg-1">
              {debtRepaid.reserve.underlyingToken.symbol}
            </Typography>
          </Box>
        </Box>
      </Box>
    );
  }

  // For UserUsageAsCollateralTransaction transactions
  if (
    isSDKTransaction(transaction) &&
    transaction.__typename === 'UserUsageAsCollateralTransaction'
  ) {
    const { enabled, reserve } = transaction;

    return (
      <Box sx={{ display: 'inline-flex', alignItems: 'center' }}>
        <Typography variant="description" color="fg-1">
          <Trans>Collateralization</Trans>
        </Typography>
        {enabled ? (
          <Typography variant="subheader1" color="success.main" sx={{ px: 0.75 }}>
            <Trans>enabled</Trans>
          </Typography>
        ) : (
          <Typography variant="subheader1" color="error.main" sx={{ px: 0.75 }}>
            <Trans>disabled</Trans>
          </Typography>
        )}
        <Typography variant="description" color="fg-1" sx={{ mr: 0.5 }}>
          <Trans>for</Trans>
        </Typography>
        <TokenIcon symbol={reserve.underlyingToken.symbol} sx={{ fontSize: iconSize }} />
        <DarkTooltip
          title={
            <Typography variant="h5">
              {reserve.underlyingToken.name} ({reserve.underlyingToken.symbol})
            </Typography>
          }
          arrow
          placement="top"
        >
          <Typography variant="h5" color="fg-1" sx={{ ml: 1 }}>
            {reserve.underlyingToken.symbol}
          </Typography>
        </DarkTooltip>
      </Box>
    );
  }

  // For swap transactions with token pairs (CoW and ParaSwap)
  if (hasSrcOrDestToken(transaction)) {
    const swapType = transactionHistoryItemTypeToSwapType(transaction.action);
    const areInputsInverted = swapType && swapTypesThatRequiresInvertedQuote.includes(swapType);
    const data = transaction as TransactionHistoryItem<CowSwapSubset>;
    const swapTx = !areInputsInverted
      ? data
      : {
          ...data,
          underlyingSrcToken: data.underlyingDestToken,
          underlyingDestToken: data.underlyingSrcToken,
          srcAToken: data.destAToken,
          destAToken: data.srcAToken,
          srcAmount: data.destAmount,
          destAmount: data.srcAmount,
        };

    const formattedCowSwapSrcToken = swapTx.underlyingSrcToken;
    const formattedCowSwapDestToken = swapTx.underlyingDestToken;

    return (
      <Box sx={{ display: 'flex', alignItems: 'center', height: '100%' }}>
        <Box sx={{ display: 'flex', alignItems: 'center' }} pr={2}>
          <TokenIcon
            symbol={formattedCowSwapSrcToken.symbol}
            sx={{ fontSize: iconSize }}
            aToken={!!swapTx.srcAToken}
          />
          <DarkTooltip
            title={
              <Typography variant="h5">
                {formatUnits(swapTx.srcAmount, swapTx.underlyingSrcToken.decimals)}{' '}
                {formattedCowSwapSrcToken.symbol}
              </Typography>
            }
            arrow
            placement="top"
            enterTouchDelay={100}
            leaveTouchDelay={500}
          >
            <Box>
              <FormattedNumber
                value={formatUnits(swapTx.srcAmount, swapTx.underlyingSrcToken.decimals)}
                variant="h5"
                color="fg-1"
                sx={{ mr: 1, ml: 1 }}
                visibleDecimals={2}
              />
            </Box>
          </DarkTooltip>
          <DarkTooltip
            title={
              <Typography variant="h5">
                {formattedCowSwapSrcToken.name} ({formattedCowSwapSrcToken.symbol})
              </Typography>
            }
            arrow
            placement="top"
          >
            <Typography variant="h5" color="fg-1">
              {formattedCowSwapSrcToken.symbol}
            </Typography>
          </DarkTooltip>
        </Box>
        <SvgIcon sx={{ fontSize: '14px' }}>
          <ArrowNarrowRightIcon />
        </SvgIcon>
        <Box sx={{ display: 'flex', alignItems: 'center' }} pl={2}>
          <TokenIcon
            symbol={formattedCowSwapDestToken.symbol}
            sx={{ fontSize: iconSize }}
            aToken={!!swapTx.destAToken}
          />
          <DarkTooltip
            title={
              <Typography variant="h5">
                {formatUnits(swapTx.destAmount, swapTx.underlyingDestToken.decimals)}{' '}
                {formattedCowSwapDestToken.symbol}
              </Typography>
            }
            arrow
            placement="top"
            enterTouchDelay={100}
            leaveTouchDelay={500}
          >
            <Box>
              <FormattedNumber
                value={formatUnits(swapTx.destAmount, swapTx.underlyingDestToken.decimals)}
                variant="h5"
                color="fg-1"
                visibleDecimals={2}
                sx={{ mr: 1, ml: 1 }}
              />
            </Box>
          </DarkTooltip>
          <DarkTooltip
            title={
              <Typography variant="h5">
                {formattedCowSwapDestToken.name} ({formattedCowSwapDestToken.symbol})
              </Typography>
            }
            arrow
            placement="top"
          >
            <Typography variant="h5" color="fg-1">
              {formattedCowSwapDestToken.symbol}
            </Typography>
          </DarkTooltip>
        </Box>

        {/* Status. Cancelled and expired share a branch but not a chip: one is the error orange
            with a cross, the other the neutral grey with a clock. */}
        {isOrderLoading(swapTx.status) && (
          <Alert variant="badge" severity="warning" icon={<StatusInProgressIcon />} sx={BADGE_SX}>
            <Trans>In Progress</Trans>
          </Alert>
        )}
        {isOrderFilled(swapTx.status) && (
          <Alert variant="badge" severity="success" icon={<StatusFilledIcon />} sx={BADGE_SX}>
            <Trans>Filled</Trans>
          </Alert>
        )}
        {isOrderCancelled(swapTx.status) && (
          <Alert variant="badge" severity="error" icon={<StatusCancelledIcon />} sx={BADGE_SX}>
            <Trans>Cancelled</Trans>
          </Alert>
        )}
        {isOrderExpired(swapTx.status) && (
          <Alert variant="badge" severity="info" icon={<StatusExpiredIcon />} sx={BADGE_SX}>
            <Trans>Expired</Trans>
          </Alert>
        )}
      </Box>
    );
  }

  // FALLBACK
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
      <Typography variant="h5" color="fg-2">
        <Trans>Transaction details not available</Trans>
      </Typography>
    </Box>
  );
};
