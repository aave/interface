import { ReserveOracle, ReserveOracleFeed } from '@aave/graphql';
import { Plural, Trans } from '@lingui/macro';
import { Box, keyframes, Typography } from '@mui/material';
import { ReactNode, useEffect, useState } from 'react';
import { ContentWithTooltip } from 'src/components/ContentWithTooltip';
import { ArrowUpRightIcon } from 'src/components/icons/ArrowUpRightIcon';
import { flushPercentSx, FormattedNumber } from 'src/components/primitives/FormattedNumber';
import { Link } from 'src/components/primitives/Link';
import { TextWithTooltip } from 'src/components/TextWithTooltip';
import { ReserveWithId } from 'src/hooks/app-data-provider/useAppDataProvider';
import { useRootStore } from 'src/store/root';
import { GENERAL } from 'src/utils/events';
import { FigmaColorName, figVars } from 'src/utils/figmaColors';
import { motion } from 'src/utils/motion';

import {
  formatHeartbeat,
  getOracleAge,
  getOracleFreshness,
  OracleAge,
  OracleFreshness,
} from './oracleUtils';

const MINUTE_MS = 60_000;

const PROVIDER_ICONS: Record<string, string> = {
  Chainlink: '/icons/other/chainlink.svg',
};

const FRESHNESS_COLORS: Record<OracleFreshness, FigmaColorName> = {
  fresh: 'data-green',
  stale: 'yellow-1',
  outdated: 'red-1',
};

const pulseRing = keyframes`
  0% { transform: scale(1); opacity: 0.45; }
  70%, 100% { transform: scale(3.2); opacity: 0; }
`;

const useNow = (intervalMs: number) => {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
};

const dottedUnderline = {
  backgroundImage: `radial-gradient(circle, ${figVars['fg-4']} 0.6px, transparent 0.75px)`,
  backgroundSize: '3px 1.5px',
  backgroundRepeat: 'space no-repeat',
  backgroundPosition: 'left bottom',
};

export const InfoLabel = ({ label, children }: { label: ReactNode; children: ReactNode }) => (
  <TextWithTooltip iconSize={16} iconMargin={1} variant="base" textColor="fg-3" text={label}>
    <>{children}</>
  </TextWithTooltip>
);

export const OracleLink = ({
  href,
  linkName,
  reserve,
  children,
}: {
  href: string;
  linkName: string;
  reserve: ReserveWithId;
  children: ReactNode;
}) => {
  const trackEvent = useRootStore((store) => store.trackEvent);
  const { address, name } = reserve.underlyingToken;

  return (
    <Link
      href={href}
      variant="h5"
      onClick={() =>
        trackEvent(GENERAL.EXTERNAL_LINK, {
          asset: address,
          Link: linkName,
          assetName: name,
          oracle: reserve.usdOracleAddress,
        })
      }
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '0.25rem',
        verticalAlign: 'top',
        color: 'fg-1',
      }}
    >
      <Box component="span" sx={dottedUnderline}>
        {children}
      </Box>
      <ArrowUpRightIcon sx={{ fontSize: '1rem', color: 'fg-4' }} />
    </Link>
  );
};

export const LogoValue = ({ icon, children }: { icon?: string; children: ReactNode }) => (
  // The 20px icon overflows the 18px text line instead of growing the row.
  <Box
    sx={{
      display: 'inline-flex',
      alignItems: 'center',
      gap: '0.375rem',
      height: '1.125rem',
      verticalAlign: 'top',
    }}
  >
    {icon && <img src={icon} alt="" width={20} height={20} />}
    {children}
  </Box>
);

export const ProviderValue = ({
  provider,
  reserve,
}: {
  provider: NonNullable<ReserveOracle['provider']>;
  reserve: ReserveWithId;
}) => (
  <LogoValue icon={PROVIDER_ICONS[provider.name]}>
    {provider.url ? (
      <OracleLink href={provider.url} linkName="Oracle Provider" reserve={reserve}>
        {provider.name}
      </OracleLink>
    ) : (
      provider.name
    )}
  </LogoValue>
);

const Age = ({ age }: { age: OracleAge }) => {
  if (age.unit === 'minute' && age.count === 0) return <Trans>under a min</Trans>;
  if (age.unit === 'minute') return <Plural value={age.count} one="# min" other="# mins" />;
  if (age.unit === 'hour') return <Plural value={age.count} one="# hour" other="# hours" />;
  return <Plural value={age.count} one="# day" other="# days" />;
};

export const TimeAgo = ({ date }: { date: string }) => {
  const now = useNow(MINUTE_MS);
  const age = <Age age={getOracleAge(date, now)} />;
  return <Trans>{age} ago</Trans>;
};

// The pulse marks a live price; the global reduced-motion rule ends it after one beat.
const StatusDot = ({ color, pulse }: { color: FigmaColorName; pulse?: boolean }) => (
  <Box
    component="span"
    sx={{
      position: 'relative',
      width: 8,
      height: 8,
      m: '4px',
      borderRadius: '50%',
      bgcolor: color,
      boxShadow: `0 0 0 4px color-mix(in srgb, ${figVars[color]} 18%, transparent)`,
      flexShrink: 0,
      ...(pulse && {
        '&::after': {
          content: '""',
          position: 'absolute',
          inset: 0,
          borderRadius: 'inherit',
          bgcolor: 'inherit',
          opacity: 0,
          pointerEvents: 'none',
          animation: `${pulseRing} 2s ${motion.easing.standard} infinite`,
        },
      }),
    }}
  />
);

export const FeedStatus = ({
  feeds,
  lastUpdatedAt,
  short,
}: {
  feeds: ReserveOracleFeed[];
  lastUpdatedAt: string;
  short?: boolean;
}) => {
  const now = useNow(MINUTE_MS);
  const freshness = getOracleFreshness(feeds, now);
  const age = <Age age={getOracleAge(lastUpdatedAt, now)} />;
  const color = FRESHNESS_COLORS[freshness];

  if (freshness === 'fresh') {
    return (
      <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}>
        <StatusDot color={color} pulse />
        <Typography variant={short ? 'h5' : 'base'} color="fg-3" sx={{ whiteSpace: 'nowrap' }}>
          {short ? <Trans>{age} ago</Trans> : <Trans>Updated {age} ago</Trans>}
        </Typography>
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}>
      <StatusDot color={color} />
      <ContentWithTooltip
        withoutHover
        placement="top"
        tooltipContent={
          freshness === 'stale' ? (
            <Trans>
              The oracle price hasn&apos;t been updated within its expected interval. The displayed
              price may not reflect current market conditions.
            </Trans>
          ) : (
            <Trans>
              The oracle price hasn&apos;t been updated for an extended period. The displayed price
              may be outdated and should not be relied on as a representation of the current market
              price.
            </Trans>
          )
        }
      >
        <Typography
          variant={short ? 'h5' : 'base'}
          color={color}
          sx={{ ...dottedUnderline, whiteSpace: 'nowrap' }}
        >
          {short ? <Trans>{age} ago</Trans> : <Trans>Last price {age} ago</Trans>}
        </Typography>
      </ContentWithTooltip>
    </Box>
  );
};

export const FeedSettings = ({ feed }: { feed: ReserveOracleFeed }) => {
  if (!feed.heartbeatSeconds && !feed.deviationThreshold) return <>-</>;
  return (
    <>
      {feed.heartbeatSeconds ? formatHeartbeat(feed.heartbeatSeconds) : '-'}
      {' / '}
      {feed.deviationThreshold ? (
        <FormattedNumber
          value={feed.deviationThreshold.value}
          percent
          variant="h5"
          visibleDecimals={2}
          sx={flushPercentSx}
        />
      ) : (
        '-'
      )}
    </>
  );
};
