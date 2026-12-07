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
import {
  BorrowCapSummary,
  borrowCapSummaryInput,
  BorrowLimitReason,
  getBorrowCapSummary,
} from 'src/utils/borrowCapSummary';
import {
  DYNAMIC_BORROW_CAP_LEARN_MORE_URL,
  DynamicBorrowCap,
  getNextUpdateAt,
} from 'src/utils/dynamicBorrowCap';
import { formatDuration } from 'src/utils/formatDuration';

export type InstantBorrowLiquidityData = {
  summary: BorrowCapSummary & { limitedBy: Exclude<BorrowLimitReason, 'unavailable'> };
  dynamicCap: DynamicBorrowCap | null;
};

/** What can be borrowed right now, or undefined when borrowing is unavailable. */
export const getInstantBorrowLiquidity = (
  reserve: ReserveWithId
): InstantBorrowLiquidityData | undefined => {
  const borrowInfo = reserve.borrowInfo;
  if (!borrowInfo) return undefined;

  const summary = getBorrowCapSummary(borrowCapSummaryInput(borrowInfo));
  // Frozen, paused, inactive or borrowing disabled: nothing can be borrowed.
  if (summary.limitedBy === 'unavailable') return undefined;

  return {
    summary: { ...summary, limitedBy: summary.limitedBy },
    dynamicCap: borrowInfo.dynamicCap ?? null,
  };
};

type HoverCardVariant = InstantBorrowLiquidityData['summary']['limitedBy'];

/**
 * Which hover card to show, if any:
 * - the dynamic cap card while the dynamic cap is the limit, since it will rise;
 * - the liquidity or max cap card once nothing is left to borrow;
 * - otherwise the dynamic cap card for reserves with a dynamic cap, and no card for the rest.
 */
const getHoverCardVariant = ({
  summary,
  dynamicCap,
}: InstantBorrowLiquidityData): HoverCardVariant | undefined => {
  if (summary.limitedBy === 'dynamicCap') return 'dynamicCap';
  if (summary.availableToBorrow.lte(0)) return summary.limitedBy;
  return dynamicCap ? 'dynamicCap' : undefined;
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

const LearnMore = () => (
  <Link href={DYNAMIC_BORROW_CAP_LEARN_MORE_URL} sx={{ color: 'fg-1', fontWeight: 500 }}>
    <Trans>Learn more</Trans>
  </Link>
);

const HoverCard = ({
  reserve,
  variant,
  data: { summary, dynamicCap },
}: {
  reserve: ReserveWithId;
  variant: HoverCardVariant;
  data: InstantBorrowLiquidityData;
}) => {
  // Only mounted while the card is open, so the countdown ticks only then.
  const timestamp = useCurrentTimestamp(15);
  const now = timestamp ? timestamp * 1000 : Date.now();
  const symbol = reserve.underlyingToken.symbol;
  const nextUpdateAt = dynamicCap ? getNextUpdateAt(dynamicCap, now) : null;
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
          <LearnMore />
        </>
      ),
      rows: (
        <>
          {availableNow}
          {nextUpdateAt !== null && summary.next && (
            <Row
              label={
                <Trans>
                  Available in{' '}
                  <Box component="span" sx={{ color: 'fg-1', fontWeight: 500 }}>
                    {formatDuration(nextUpdateAt - now)}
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
      title: <Trans>Liquidity Limited</Trans>,
      description: (
        <>
          <Trans>
            Borrowing is currently limited by available {symbol} liquidity. More liquidity needs to
            enter the market before additional {symbol} can be borrowed.
          </Trans>{' '}
          <LearnMore />
        </>
      ),
      rows: availableNow,
    },
    maxCap: {
      title: <Trans>Maximum borrow cap reached</Trans>,
      description: (
        <>
          <Trans>
            The maximum borrow cap has been reached. Additional borrowing capacity will only become
            available if the maximum cap is increased.
          </Trans>{' '}
          <LearnMore />
        </>
      ),
      rows: availableNow,
    },
  }[variant];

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
  const variant = getHoverCardVariant(data);

  return (
    <>
      {variant ? (
        <ContentWithTooltip
          openOnHover
          withoutHover
          variant="card"
          placement="bottom"
          tooltipContent={<HoverCard reserve={reserve} variant={variant} data={data} />}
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
      ) : (
        <FormattedNumber compact value={amount.toFixed()} variant="h5" />
      )}
      <ReserveSubheader value={amount.multipliedBy(reserve.usdExchangeRate).toFixed()} />
    </>
  );
};
