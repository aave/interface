import {
  ReserveOracle,
  ReserveOracleAdministration,
  ReserveOracleKind,
  ReserveOracleOwnerKind,
} from '@aave/graphql';
import { Trans } from '@lingui/macro';
import { Box, Divider, Skeleton, Stack, Typography } from '@mui/material';
import dayjs from 'dayjs';
import { ReactNode } from 'react';
import { FormattedNumber } from 'src/components/primitives/FormattedNumber';
import { textCenterEllipsis } from 'src/helpers/text-center-ellipsis';
import { ReserveWithId } from 'src/hooks/app-data-provider/useAppDataProvider';
import { useReserveOracle } from 'src/hooks/useReserveOracle';
import { useRootStore } from 'src/store/root';

import { ReserveCard } from '../ReserveCard';
import {
  FeedSettings,
  FeedStatus,
  InfoLabel,
  LogoValue,
  OracleLink,
  ProviderValue,
} from './OracleParts';
import { hasPriceFeedsTable, OraclePriceFeeds } from './OraclePriceFeeds';
import {
  formatOraclePrice,
  getLatestFeedUpdate,
  getOracleAdministrations,
  usdPriceDecimals,
} from './oracleUtils';

export const ORACLE_CARD_ID = 'oracle-configuration';

const SAFE_ICON = '/icons/other/safe.png';

const DETAILS_GRID = {
  display: 'grid',
  gridTemplateColumns: { xs: '1fr', xsm: 'repeat(2, 1fr)', md: 'repeat(3, 1fr)' },
  columnGap: '2.5rem',
  rowGap: '1.25rem',
};

const OracleStatus = ({ oracle }: { oracle: ReserveOracle }) => {
  if (oracle.kind === ReserveOracleKind.Fixed) {
    return (
      <Typography variant="base" color="fg-3">
        <Trans>Fixed price oracle</Trans>
      </Typography>
    );
  }
  if (oracle.kind === ReserveOracleKind.Manual) {
    return (
      <InfoLabel label={<Trans>Manually controlled oracle</Trans>}>
        <Trans>The price is set by the oracle administrator or governance.</Trans>
      </InfoLabel>
    );
  }
  // The API's lastUpdatedAt is the oldest feed; the card shows the newest.
  const lastUpdatedAt = getLatestFeedUpdate(oracle.feeds) ?? oracle.lastUpdatedAt;
  if (!lastUpdatedAt) return null;
  return <FeedStatus feeds={oracle.feeds} lastUpdatedAt={lastUpdatedAt} />;
};

const Administration = ({
  administration,
  reserve,
}: {
  administration: ReserveOracleAdministration;
  reserve: ReserveWithId;
}) => {
  const currentNetworkConfig = useRootStore((store) => store.currentNetworkConfig);
  if (administration.label || !administration.owner) {
    return <Typography variant="h5">{administration.label}</Typography>;
  }
  const isSafe =
    administration.ownerKind === ReserveOracleOwnerKind.Safe &&
    administration.threshold != null &&
    !!administration.signers;

  return (
    <LogoValue icon={isSafe ? SAFE_ICON : undefined}>
      <OracleLink
        href={currentNetworkConfig.explorerLinkBuilder({ address: administration.owner })}
        linkName="Oracle Administration"
        reserve={reserve}
      >
        {isSafe
          ? `SAFE ${administration.threshold}/${administration.signers?.length}`
          : textCenterEllipsis(administration.owner, 6, 4)}
      </OracleLink>
    </LogoValue>
  );
};

type DetailItem = { key: string; label: ReactNode; tooltip: ReactNode; value: ReactNode };

const Stat = ({
  label,
  tooltip,
  children,
}: {
  label: ReactNode;
  tooltip: ReactNode;
  children: ReactNode;
}) => (
  <Box sx={{ display: 'flex', flexDirection: 'column', gap: '0.375rem', minWidth: 0 }}>
    <InfoLabel label={label}>{tooltip}</InfoLabel>
    {children}
  </Box>
);

const Detail = ({ label, tooltip, value }: Omit<DetailItem, 'key'>) => (
  <Stat label={label} tooltip={tooltip}>
    <Typography variant="h5" component="div" color="fg-1">
      {value}
    </Typography>
  </Stat>
);

const useDetailItems = (oracle: ReserveOracle, reserve: ReserveWithId): DetailItem[] => {
  const currentNetworkConfig = useRootStore((store) => store.currentNetworkConfig);
  const administrations = getOracleAdministrations(oracle);
  const items: (DetailItem | false)[] = [
    {
      key: 'contract',
      label: <Trans>Oracle Contract</Trans>,
      tooltip: <Trans>The contract the protocol reads this asset&apos;s price from.</Trans>,
      value: (
        <OracleLink
          href={currentNetworkConfig.explorerLinkBuilder({ address: oracle.address })}
          linkName="Oracle Contract"
          reserve={reserve}
        >
          {textCenterEllipsis(oracle.address, 6, 4)}
        </OracleLink>
      ),
    },
    oracle.feeds.length > 1
      ? {
          key: 'heartbeat',
          label: <Trans>Heartbeat</Trans>,
          tooltip: (
            <Trans>
              The longest the price goes without an update. Each feed has its own, listed under
              Oracle Price Feeds.
            </Trans>
          ),
          value: <Trans>Multiple price feeds</Trans>,
        }
      : oracle.feeds.length === 1
      ? {
          key: 'heartbeat',
          label: <Trans>Heartbeat / Deviation</Trans>,
          tooltip: (
            <Trans>
              The longest the feed goes without an update, and how far the price moves before it
              updates sooner.
            </Trans>
          ),
          value: <FeedSettings feed={oracle.feeds[0]} />,
        }
      : {
          key: 'heartbeat',
          label: <Trans>Heartbeat</Trans>,
          tooltip: (
            <Trans>
              The longest the price goes without an update. This oracle reads no feed, so it has
              none.
            </Trans>
          ),
          value: '-',
        },
    !!oracle.provider && {
      key: 'provider',
      label: <Trans>Provider</Trans>,
      tooltip: <Trans>Who operates the price feeds.</Trans>,
      value: <ProviderValue provider={oracle.provider} reserve={reserve} />,
    },
    {
      key: 'since',
      label: <Trans>Source Since</Trans>,
      tooltip: <Trans>When this oracle became the reserve&apos;s price source.</Trans>,
      value: dayjs(oracle.createdAt).format('D MMM YYYY'),
    },
    !!oracle.creationTx && {
      key: 'creation',
      label: <Trans>Oracle Creation</Trans>,
      tooltip: <Trans>The transaction that set this oracle as the price source.</Trans>,
      value: (
        <OracleLink
          href={currentNetworkConfig.explorerLinkBuilder({ tx: oracle.creationTx })}
          linkName="Oracle Creation"
          reserve={reserve}
        >
          {textCenterEllipsis(oracle.creationTx, 6, 4)}
        </OracleLink>
      ),
    },
    administrations.length > 0 && {
      key: 'administration',
      label: <Trans>Administration</Trans>,
      tooltip: <Trans>Who can change the oracle or its feeds.</Trans>,
      value: (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: '0.375rem' }}>
          {administrations.map((administration) => (
            <Administration
              key={administration.label ?? administration.owner}
              administration={administration}
              reserve={reserve}
            />
          ))}
        </Box>
      ),
    },
    !!oracle.maturity && {
      key: 'maturity',
      label: <Trans>Maturity</Trans>,
      tooltip: <Trans>When the Pendle principal token this oracle prices matures.</Trans>,
      value:
        Date.parse(oracle.maturity) <= Date.now() ? (
          <Trans>PT market matured</Trans>
        ) : (
          dayjs(oracle.maturity).format('D MMM YYYY')
        ),
    },
  ];
  return items.filter((item): item is DetailItem => !!item);
};

const OracleDetails = ({ oracle, reserve }: { oracle: ReserveOracle; reserve: ReserveWithId }) => {
  const symbol = reserve.underlyingToken.symbol;
  const items = useDetailItems(oracle, reserve);
  const showPrices = !!oracle.price || !!oracle.marketPrice;

  return (
    <>
      {showPrices && (
        // Stacked on narrow screens, where a wrapped row would leave its divider hanging.
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          divider={
            <Divider
              orientation="vertical"
              flexItem
              sx={{ display: { xs: 'none', sm: 'block' } }}
            />
          }
          sx={{ mt: '1.5rem', gap: { xs: '1.25rem', sm: '2.5rem' } }}
        >
          {oracle.price && (
            <Stat
              label={<Trans>Oracle price</Trans>}
              tooltip={<Trans>The price the protocol uses for this asset, in USD.</Trans>}
            >
              <Typography variant="h2" sx={{ overflowWrap: 'anywhere' }}>
                1 {symbol} = ${formatOraclePrice(oracle.price.value)}
              </Typography>
              <OracleStatus oracle={oracle} />
            </Stat>
          )}
          {oracle.marketPrice && (
            <Stat
              label={<Trans>Market price</Trans>}
              tooltip={
                <Trans>
                  What CoinGecko reports this asset trades at, to compare with the oracle price.
                </Trans>
              }
            >
              <Typography variant="h3" component="div" sx={{ pt: '5px' }}>
                1 {symbol} ={' '}
                <FormattedNumber
                  value={oracle.marketPrice.price}
                  symbol="USD"
                  visibleDecimals={usdPriceDecimals(oracle.marketPrice.price)}
                  variant="h3"
                  compact={false}
                  sx={{ '& > .MuiTypography-root': { mr: 0 } }}
                />
              </Typography>
            </Stat>
          )}
        </Stack>
      )}

      {showPrices && <Divider sx={{ mt: '1.5rem' }} />}

      <Box sx={{ mt: '1.5rem', ...DETAILS_GRID }}>
        {items.map(({ key, ...item }) => (
          <Detail key={key} {...item} />
        ))}
      </Box>
    </>
  );
};

const OracleUnavailable = () => (
  <Box
    sx={{
      mt: '1.5rem',
      minHeight: '14.375rem',
      py: '3rem',
      px: '1rem',
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'center',
      gap: '0.5rem',
      border: 1,
      borderColor: 'border-0',
      borderRadius: '10px',
      textAlign: 'center',
    }}
  >
    <Typography variant="h5" color="fg-1">
      <Trans>Oracle unavailable</Trans>
    </Typography>
    <Typography variant="base" color="fg-3" sx={{ lineHeight: '1.1875rem' }}>
      <Trans>Oracle configuration details aren&apos;t currently available for this reserve.</Trans>
    </Typography>
  </Box>
);

const OracleLoading = () => (
  <Box sx={{ mt: '1.5rem' }}>
    <Skeleton width={120} height={20} />
    <Skeleton width={260} height={36} />
    <Skeleton width={160} height={20} />
    <Divider sx={{ mt: '1.5rem' }} />
    <Box sx={{ mt: '1.5rem', ...DETAILS_GRID }}>
      {[0, 1, 2].map((index) => (
        <Box key={index}>
          <Skeleton width={110} height={20} />
          <Skeleton width={90} height={20} />
        </Box>
      ))}
    </Box>
  </Box>
);

export const ReserveOracleCard = ({ reserve }: { reserve: ReserveWithId }) => {
  const { data: oracle, isLoading } = useReserveOracle(reserve);

  return (
    <>
      <Box id={ORACLE_CARD_ID} sx={{ scrollMarginTop: '6rem' }}>
        <ReserveCard title={<Trans>Oracle Configuration</Trans>}>
          {isLoading ? (
            <OracleLoading />
          ) : oracle ? (
            <OracleDetails oracle={oracle} reserve={reserve} />
          ) : (
            <OracleUnavailable />
          )}
        </ReserveCard>
      </Box>
      {oracle && hasPriceFeedsTable(oracle) && (
        <OraclePriceFeeds oracle={oracle} reserve={reserve} />
      )}
    </>
  );
};
