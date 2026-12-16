export type OracleFreshness = 'fresh' | 'stale' | 'outdated';

type FeedTiming = {
  lastUpdatedAt: string | null;
  heartbeatSeconds: number | null;
};

type Administration = {
  label: string | null;
  owner: string | null;
};

const FRESHNESS_ORDER: OracleFreshness[] = ['fresh', 'stale', 'outdated'];

/**
 * How recent each feed's last update is against its heartbeat, worst first:
 * fresh up to 1x, stale up to 2x, outdated past that. A feed without a
 * heartbeat has no threshold to miss, so it counts as fresh.
 */
export const getOracleFreshness = (feeds: FeedTiming[], now: number): OracleFreshness =>
  feeds.reduce<OracleFreshness>((worst, feed) => {
    if (!feed.lastUpdatedAt || !feed.heartbeatSeconds) return worst;
    const ageSeconds = (now - Date.parse(feed.lastUpdatedAt)) / 1000;
    const freshness: OracleFreshness =
      ageSeconds <= feed.heartbeatSeconds
        ? 'fresh'
        : ageSeconds <= feed.heartbeatSeconds * 2
        ? 'stale'
        : 'outdated';
    return FRESHNESS_ORDER.indexOf(freshness) > FRESHNESS_ORDER.indexOf(worst) ? freshness : worst;
  }, 'fresh');

export const getLatestFeedUpdate = (feeds: Pick<FeedTiming, 'lastUpdatedAt'>[]): string | null =>
  feeds.reduce<string | null>(
    (latest, { lastUpdatedAt }) =>
      lastUpdatedAt && (!latest || Date.parse(lastUpdatedAt) > Date.parse(latest))
        ? lastUpdatedAt
        : latest,
    null
  );

/** A heartbeat in the largest whole unit: `20m`, `1h`, `24h`, `35d`. */
export const formatHeartbeat = (seconds: number): string => {
  if (seconds % 86400 === 0 && seconds > 2 * 86400) return `${seconds / 86400}d`;
  if (seconds % 3600 === 0) return `${seconds / 3600}h`;
  if (seconds % 60 === 0) return `${seconds / 60}m`;
  return `${seconds}s`;
};

export type OracleAge = { count: number; unit: 'minute' | 'hour' | 'day' };

/** Minutes under an hour, hours under a day, days after that. */
export const getOracleAge = (date: string, now: number): OracleAge => {
  const minutes = Math.max(0, Math.floor((now - Date.parse(date)) / 60_000));
  if (minutes < 60) return { count: minutes, unit: 'minute' };
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return { count: hours, unit: 'hour' };
  return { count: Math.floor(hours / 24), unit: 'day' };
};

/** Four decimals under $10, so a stablecoin's drift shows, two from $10 up. */
export const usdPriceDecimals = (value: string | number): number => (Number(value) < 10 ? 4 : 2);

export const formatOraclePrice = (value: string): string => {
  const decimals = usdPriceDecimals(value);
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(Number(value));
};

/**
 * Who administers the oracle: its own administration, or else each distinct
 * one across its feeds (a rate adapter has none of its own).
 */
export const getOracleAdministrations = <A extends Administration>({
  administration,
  feeds,
}: {
  administration: A | null;
  feeds: { administration: A | null }[];
}): A[] => {
  if (administration && (administration.label ?? administration.owner)) return [administration];
  const byKey = new Map<string, A>();
  for (const { administration: feedAdministration } of feeds) {
    const key = feedAdministration?.label ?? feedAdministration?.owner;
    if (feedAdministration && key) byKey.set(key, feedAdministration);
  }
  return [...byKey.values()];
};
