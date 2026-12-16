import {
  formatHeartbeat,
  formatOraclePrice,
  getLatestFeedUpdate,
  getOracleAdministrations,
  getOracleAge,
  getOracleFreshness,
} from '../oracleUtils';

const NOW = Date.parse('2026-11-30T12:00:00Z');
const secondsAgo = (seconds: number) => new Date(NOW - seconds * 1000).toISOString();

describe('getOracleFreshness', () => {
  it('is fresh up to one heartbeat, stale up to two, outdated past that', () => {
    const feed = (age: number) => [{ lastUpdatedAt: secondsAgo(age), heartbeatSeconds: 3600 }];

    expect(getOracleFreshness(feed(3600), NOW)).toBe('fresh');
    expect(getOracleFreshness(feed(3601), NOW)).toBe('stale');
    expect(getOracleFreshness(feed(7200), NOW)).toBe('stale');
    expect(getOracleFreshness(feed(7201), NOW)).toBe('outdated');
  });

  it('takes the worst feed', () => {
    expect(
      getOracleFreshness(
        [
          { lastUpdatedAt: secondsAgo(10), heartbeatSeconds: 3600 },
          { lastUpdatedAt: secondsAgo(90_000), heartbeatSeconds: 86_400 },
        ],
        NOW
      )
    ).toBe('stale');
  });

  it('counts a feed without a heartbeat or an answer as fresh', () => {
    expect(
      getOracleFreshness(
        [
          { lastUpdatedAt: secondsAgo(1_000_000), heartbeatSeconds: null },
          { lastUpdatedAt: null, heartbeatSeconds: 3600 },
        ],
        NOW
      )
    ).toBe('fresh');
    expect(getOracleFreshness([], NOW)).toBe('fresh');
  });
});

describe('getLatestFeedUpdate', () => {
  it('returns the newest update, skipping feeds that never answered', () => {
    expect(
      getLatestFeedUpdate([
        { lastUpdatedAt: secondsAgo(600) },
        { lastUpdatedAt: null },
        { lastUpdatedAt: secondsAgo(60) },
      ])
    ).toBe(secondsAgo(60));
    expect(getLatestFeedUpdate([{ lastUpdatedAt: null }])).toBeNull();
  });
});

describe('formatHeartbeat', () => {
  it('uses the largest whole unit, keeping 24h and 48h in hours', () => {
    expect(formatHeartbeat(1200)).toBe('20m');
    expect(formatHeartbeat(3600)).toBe('1h');
    expect(formatHeartbeat(86_400)).toBe('24h');
    expect(formatHeartbeat(172_800)).toBe('48h');
    expect(formatHeartbeat(3_024_000)).toBe('35d');
    expect(formatHeartbeat(90)).toBe('90s');
  });
});

describe('getOracleAge', () => {
  it('reads in minutes under an hour, hours under a day, then days', () => {
    expect(getOracleAge(secondsAgo(30), NOW)).toEqual({ count: 0, unit: 'minute' });
    expect(getOracleAge(secondsAgo(59 * 60), NOW)).toEqual({ count: 59, unit: 'minute' });
    expect(getOracleAge(secondsAgo(60 * 60), NOW)).toEqual({ count: 1, unit: 'hour' });
    expect(getOracleAge(secondsAgo(23 * 3600 + 3599), NOW)).toEqual({ count: 23, unit: 'hour' });
    expect(getOracleAge(secondsAgo(3 * 86_400), NOW)).toEqual({ count: 3, unit: 'day' });
  });

  it('reads a timestamp ahead of the local clock as zero minutes', () => {
    expect(getOracleAge(secondsAgo(-120), NOW)).toEqual({ count: 0, unit: 'minute' });
  });
});

describe('formatOraclePrice', () => {
  it('shows four decimals under $10 and two from $10 up, rounded and grouped', () => {
    expect(formatOraclePrice('0.99974673')).toBe('0.9997');
    expect(formatOraclePrice('1.00000000')).toBe('1.0000');
    expect(formatOraclePrice('9.99')).toBe('9.9900');
    expect(formatOraclePrice('10')).toBe('10.00');
    expect(formatOraclePrice('95123.45670000')).toBe('95,123.46');
    expect(formatOraclePrice('1234567')).toBe('1,234,567.00');
  });
});

describe('getOracleAdministrations', () => {
  const safe = { label: null, owner: '0xsafe' };
  const governance = { label: 'Aave governance', owner: null };

  it("prefers the oracle's own administration", () => {
    expect(
      getOracleAdministrations({ administration: governance, feeds: [{ administration: safe }] })
    ).toEqual([governance]);
  });

  it('falls back to each distinct feed administration', () => {
    expect(
      getOracleAdministrations({
        administration: null,
        feeds: [{ administration: safe }, { administration: null }, { administration: safe }],
      })
    ).toEqual([safe]);
  });

  it('skips administrations that name nobody', () => {
    const empty = { label: null, owner: null };
    expect(
      getOracleAdministrations({
        administration: empty,
        feeds: [{ administration: empty }, { administration: safe }],
      })
    ).toEqual([safe]);
  });
});
