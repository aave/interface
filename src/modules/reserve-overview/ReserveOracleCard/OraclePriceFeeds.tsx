import { ReserveOracle, ReserveOracleCappedRate, ReserveOracleFeed } from '@aave/graphql';
import { valueToBigNumber } from '@aave/math-utils';
import { Trans } from '@lingui/macro';
import { Box, Paper, Typography, useMediaQuery, useTheme } from '@mui/material';
import { ReactNode } from 'react';
import { ContentWithTooltip } from 'src/components/ContentWithTooltip';
import { LIST_CARDS_BELOW } from 'src/components/lists/listBreakpoints';
import { ListColumn } from 'src/components/lists/ListColumn';
import { ListHeaderTitle } from 'src/components/lists/ListHeaderTitle';
import { ListHeaderWrapper } from 'src/components/lists/ListHeaderWrapper';
import { ListItem } from 'src/components/lists/ListItem';
import { FormattedNumber } from 'src/components/primitives/FormattedNumber';
import { textCenterEllipsis } from 'src/helpers/text-center-ellipsis';
import { ReserveWithId } from 'src/hooks/app-data-provider/useAppDataProvider';
import { useRootStore } from 'src/store/root';

import { FeedSettings, FeedStatus, OracleLink, ProviderValue, TimeAgo } from './OracleParts';
import { formatOraclePrice } from './oracleUtils';

export const hasPriceFeedsTable = (oracle: ReserveOracle) =>
  oracle.feeds.length > 1 || (oracle.cappedRates?.length ?? 0) > 0;

// A feed answers in its quote's units: dollars for `BTC / USD`, BTC per WBTC for `WBTC / BTC`.
const FeedAnswer = ({ feed }: { feed: ReserveOracleFeed }) => {
  if (!feed.answer) return <>-</>;
  const pair = feed.description?.split('/').map((part) => part.trim()) ?? [];
  if (pair.length === 2 && pair[1] === 'USD') {
    return <>${formatOraclePrice(feed.answer.value)}</>;
  }
  return (
    <Box component="span" sx={{ display: 'inline-flex', flexWrap: 'wrap', columnGap: '0.25rem' }}>
      <FormattedNumber value={feed.answer.value} visibleDecimals={4} compact={false} variant="h5" />
      {pair.length === 2 && pair.join('/')}
    </Box>
  );
};

// A fifth decimal keeps a rate just under its cap apart from it.
const formatRate = (value: string) =>
  new Intl.NumberFormat('en-US', { minimumFractionDigits: 4, maximumFractionDigits: 5 }).format(
    Number(value)
  );

const CappedRateAnswer = ({ rate }: { rate: ReserveOracleCappedRate }) => {
  const capped = valueToBigNumber(rate.rate.value).gt(rate.maxRate.value);
  const growth = valueToBigNumber(rate.maxYearlyGrowth.value).multipliedBy(100).toFixed(2);
  const value = formatRate(rate.rate.value);
  const cap = formatRate(rate.maxRate.value);

  return (
    <Box
      component="span"
      sx={{ display: 'inline-flex', flexWrap: 'wrap', alignItems: 'center', columnGap: '0.25rem' }}
    >
      {capped ? cap : value}
      <ContentWithTooltip
        withoutHover
        placement="top"
        tooltipContent={
          capped ? (
            <Trans>
              The token reports {value}, above the cap, so the oracle uses the cap. It grows at most{' '}
              {growth}% a year.
            </Trans>
          ) : (
            <Trans>The highest rate the oracle uses. It grows at most {growth}% a year.</Trans>
          )
        }
      >
        <Typography variant="h5" color="fg-3" component="span" sx={{ whiteSpace: 'nowrap' }}>
          {capped ? <Trans>(Capped)</Trans> : <Trans>(Cap {cap})</Trans>}
        </Typography>
      </ContentWithTooltip>
    </Box>
  );
};

type PriceFeedRow = {
  key: string;
  name: ReactNode;
  provider: ReactNode;
  heartbeat: ReactNode;
  lastPrice: ReactNode;
  lastUpdate: ReactNode;
};

const usePriceFeedRows = (oracle: ReserveOracle, reserve: ReserveWithId): PriceFeedRow[] => {
  const currentNetworkConfig = useRootStore((store) => store.currentNetworkConfig);
  const nameLink = (address: string, description: string | null, linkName: string) => (
    <OracleLink
      href={currentNetworkConfig.explorerLinkBuilder({ address })}
      linkName={linkName}
      reserve={reserve}
    >
      {description ?? textCenterEllipsis(address, 6, 4)}
    </OracleLink>
  );

  return [
    ...oracle.feeds.map((feed) => ({
      key: feed.address,
      name: nameLink(feed.address, feed.description, 'Oracle Price Feed'),
      provider: oracle.provider ? (
        <ProviderValue provider={oracle.provider} reserve={reserve} />
      ) : (
        '-'
      ),
      heartbeat: <FeedSettings feed={feed} />,
      lastPrice: <FeedAnswer feed={feed} />,
      lastUpdate: feed.lastUpdatedAt ? (
        <FeedStatus feeds={[feed]} lastUpdatedAt={feed.lastUpdatedAt} short />
      ) : (
        '-'
      ),
    })),
    ...(oracle.cappedRates ?? []).map((rate) => ({
      key: rate.address,
      name: nameLink(rate.address, rate.description, 'Oracle Capped Rate'),
      provider: <Trans>Token Contract Read</Trans>,
      heartbeat: '-',
      lastPrice: <CappedRateAnswer rate={rate} />,
      lastUpdate: rate.lastChangedAt ? (
        <Typography variant="description" color="fg-3">
          <TimeAgo date={rate.lastChangedAt} />
        </Typography>
      ) : (
        '-'
      ),
    })),
  ];
};

const COLUMNS: { key: Exclude<keyof PriceFeedRow, 'key'>; title: ReactNode }[] = [
  { key: 'name', title: <Trans>Feed</Trans> },
  { key: 'provider', title: <Trans>Provider</Trans> },
  { key: 'heartbeat', title: <Trans>Heartbeat</Trans> },
  { key: 'lastPrice', title: <Trans>Last Price</Trans> },
  { key: 'lastUpdate', title: <Trans>Last Update</Trans> },
];

export const OraclePriceFeeds = ({
  oracle,
  reserve,
}: {
  oracle: ReserveOracle;
  reserve: ReserveWithId;
}) => {
  const { breakpoints } = useTheme();
  const showCards = useMediaQuery(breakpoints.down(LIST_CARDS_BELOW));
  const rows = usePriceFeedRows(oracle, reserve);

  return (
    <Paper variant="card" sx={{ overflow: 'hidden' }}>
      <Typography variant="h3" component="h2" sx={{ p: '1.5rem', pb: '1rem' }}>
        <Trans>Oracle Price Feeds</Trans>
      </Typography>

      {showCards ? (
        rows.map((row) => (
          <Box
            key={row.key}
            sx={{
              px: '1.5rem',
              py: '1rem',
              display: 'grid',
              gridTemplateColumns: 'auto 1fr',
              columnGap: '1rem',
              rowGap: '0.5rem',
              borderTop: '1px solid',
              borderColor: 'border-0',
            }}
          >
            {COLUMNS.map(({ key, title }) => (
              <Box key={key} sx={{ display: 'contents' }}>
                <Typography variant="description" color="fg-3">
                  {title}
                </Typography>
                <Typography variant="h5" component="div" sx={{ justifySelf: 'end' }}>
                  {row[key]}
                </Typography>
              </Box>
            ))}
          </Box>
        ))
      ) : (
        <>
          <ListHeaderWrapper px={5} sx={{ position: 'static' }}>
            {COLUMNS.map(({ key, title }) => (
              <ListColumn key={key} flex={key === 'name' ? 1.5 : 1}>
                <ListHeaderTitle>{title}</ListHeaderTitle>
              </ListColumn>
            ))}
          </ListHeaderWrapper>
          {rows.map((row) => (
            <ListItem key={row.key} px={5} minHeight={56}>
              {COLUMNS.map(({ key }) => (
                <ListColumn key={key} flex={key === 'name' ? 1.5 : 1}>
                  <Typography variant="h5" component="div">
                    {row[key]}
                  </Typography>
                </ListColumn>
              ))}
            </ListItem>
          ))}
        </>
      )}
    </Paper>
  );
};
