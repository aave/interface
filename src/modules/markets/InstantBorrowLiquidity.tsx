import { Trans } from '@lingui/macro';
import { Box, Divider, Typography } from '@mui/material';
import { ReactNode } from 'react';
import { ContentWithTooltip } from 'src/components/ContentWithTooltip';
import { FormattedNumber } from 'src/components/primitives/FormattedNumber';
import { Link } from 'src/components/primitives/Link';
import { NoData } from 'src/components/primitives/NoData';
import { ReserveSubheader } from 'src/components/ReserveSubheader';
import { ReserveWithId } from 'src/hooks/app-data-provider/useAppDataProvider';
import { useCurrentTimestamp } from 'src/hooks/useCurrentTimestamp';
import { DYNAMIC_BORROW_CAP_LEARN_MORE_URL, DynamicBorrowCap } from 'src/hooks/useDynamicBorrowCap';
import { BorrowCapSummary, getBorrowCapSummary } from 'src/utils/borrowCapSummary';
import { formatDuration } from 'src/utils/formatDuration';

export type InstantBorrowLiquidityData = {
  summary: BorrowCapSummary;
  dynamicCap: DynamicBorrowCap | null;
};

/** What can be borrowed right now, or undefined when borrowing is unavailable. */
export const getInstantBorrowLiquidity = (
  reserve: ReserveWithId,
  dynamicCap: DynamicBorrowCap | null
): InstantBorrowLiquidityData | undefined => {
  const borrowInfo = reserve.borrowInfo;
  if (
    !borrowInfo ||
    borrowInfo.borrowingState === 'DISABLED' ||
    reserve.isFrozen ||
    reserve.isPaused
  ) {
    return undefined;
  }

  return {
    dynamicCap,
    summary: getBorrowCapSummary({
      totalBorrowed: borrowInfo.total.amount.value,
      totalSupplied: reserve.supplyInfo.total.value,
      maxCap: borrowInfo.borrowCap.amount.value,
      dynamicCap,
    }),
  };
};

interface InstantBorrowLiquidityProps {
  reserve: ReserveWithId;
  /** Undefined when the reserve can't be borrowed from right now. */
  data?: InstantBorrowLiquidityData;
}

const Row = ({ label, value }: { label: ReactNode; value: ReactNode }) => (
  <Box
    sx={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: '1.5rem',
      minHeight: '2.25rem',
    }}
  >
    <Typography variant="description" color="fg-3">
      {label}
    </Typography>
    <Typography variant="h5" color="fg-1" noWrap>
      {value}
    </Typography>
  </Box>
);

const TokenAmount = ({ value, symbol }: { value: string; symbol: string }) => (
  <>
    <FormattedNumber value={value} compact variant="h5" /> {symbol}
  </>
);

const HoverCard = ({
  reserve,
  data: { summary, dynamicCap },
}: {
  reserve: ReserveWithId;
  data: InstantBorrowLiquidityData;
}) => {
  // Only mounted while the card is open, so the countdown ticks only then.
  const timestamp = useCurrentTimestamp(15);
  const now = timestamp ? timestamp * 1000 : Date.now();
  const symbol = reserve.underlyingToken.symbol;
  const availableNow = (
    <Row
      label={<Trans>Available to borrow now</Trans>}
      value={<TokenAmount value={summary.availableToBorrow.toFixed()} symbol={symbol} />}
    />
  );

  const content = {
    dynamicCap: {
      title: <Trans>Dynamic Borrow Cap</Trans>,
      description: (
        <>
          <Trans>
            The {symbol} borrow cap rises automatically as borrowing grows, up to the max cap.
          </Trans>{' '}
          <Link href={DYNAMIC_BORROW_CAP_LEARN_MORE_URL} sx={{ color: 'fg-1', fontWeight: 500 }}>
            <Trans>Learn more</Trans>
          </Link>
        </>
      ),
      rows: (
        <>
          {availableNow}
          {dynamicCap && summary.next && (
            <Row
              label={
                <Trans>
                  Available in{' '}
                  <Box component="span" sx={{ color: 'fg-1', fontWeight: 500 }}>
                    {formatDuration(dynamicCap.nextUpdateAt - now)}
                  </Box>
                </Trans>
              }
              value={
                <TokenAmount value={summary.next.availableToBorrow.toFixed()} symbol={symbol} />
              }
            />
          )}
        </>
      ),
    },
    liquidity: {
      title: <Trans>Limited by liquidity</Trans>,
      description: (
        <Trans>
          This is what is left to borrow from {symbol} deposits. It won&apos;t increase until more
          users supply or borrowers repay.
        </Trans>
      ),
      rows: availableNow,
    },
    maxCap: {
      title: <Trans>Limited by maximum cap</Trans>,
      description: (
        <Trans>
          Borrowing in this market is limited by its maximum borrow cap. Once that is reached, no
          more can be borrowed until borrowers repay.
        </Trans>
      ),
      rows: (
        <>
          {availableNow}
          <Row
            label={<Trans>Maximum cap limit</Trans>}
            value={
              <TokenAmount
                value={reserve.borrowInfo?.borrowCap.amount.value ?? '0'}
                symbol={symbol}
              />
            }
          />
        </>
      ),
    },
  }[summary.limitedBy];

  return (
    <Box sx={{ minWidth: '18rem' }}>
      <Typography variant="h5" color="fg-1">
        {content.title}
      </Typography>
      <Typography variant="caption" color="fg-2" component="p" sx={{ mt: '0.5rem' }}>
        {content.description}
      </Typography>
      <Divider sx={{ my: '0.5rem' }} />
      {content.rows}
    </Box>
  );
};

export const InstantBorrowLiquidity = ({ reserve, data }: InstantBorrowLiquidityProps) => {
  if (!data) return <NoData variant="h5" />;

  const amount = data.summary.availableToBorrow;

  return (
    <>
      <ContentWithTooltip
        openOnHover
        withoutHover
        variant="card"
        placement="bottom"
        tooltipContent={<HoverCard reserve={reserve} data={data} />}
      >
        <FormattedNumber
          compact
          value={amount.toFixed()}
          variant="h5"
          sx={{
            textDecorationLine: 'underline',
            textDecorationStyle: 'dotted',
            textDecorationColor: (theme) => theme.palette['fg-5'],
            textUnderlinePosition: 'from-font',
          }}
        />
      </ContentWithTooltip>
      <ReserveSubheader value={amount.multipliedBy(reserve.usdExchangeRate).toFixed()} />
    </>
  );
};
