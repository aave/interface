import { defaultFlags, mapLDFlags, matchesFlagType, parseFlagOverrides } from '../definitions';

describe('matchesFlagType', () => {
  it('accepts values of the default’s type and rejects the rest', () => {
    expect(matchesFlagType(true, false)).toBe(true);
    expect(matchesFlagType('true', false)).toBe(false);
    expect(matchesFlagType(null, false)).toBe(false);
    expect(matchesFlagType([1], [])).toBe(true);
    expect(matchesFlagType({}, [])).toBe(false);
    expect(matchesFlagType({ a: 1 }, {})).toBe(true);
    expect(matchesFlagType([], {})).toBe(false);
  });
});

describe('mapLDFlags', () => {
  it('maps LaunchDarkly keys to flag names', () => {
    expect(mapLDFlags({ 'v4-migration': true }).v4Migration).toBe(true);
  });

  it('keeps the default for mistyped or unknown values', () => {
    expect(mapLDFlags({ 'v4-migration': 'yes', 'not-a-flag': true })).toEqual(defaultFlags);
  });
});

describe('parseFlagOverrides', () => {
  it('parses an encoded cookie keyed by LaunchDarkly key', () => {
    const cookie = encodeURIComponent(JSON.stringify({ 'v4-migration': true }));
    expect(parseFlagOverrides(cookie)).toEqual({ v4Migration: true });
  });

  it('returns null for empty, malformed, or fully invalid cookies', () => {
    expect(parseFlagOverrides(undefined)).toBeNull();
    expect(parseFlagOverrides('not json')).toBeNull();
    expect(parseFlagOverrides(JSON.stringify({ 'v4-migration': 1 }))).toBeNull();
  });
});
