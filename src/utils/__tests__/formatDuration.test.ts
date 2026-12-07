import { formatDuration } from '../formatDuration';

describe('formatDuration', () => {
  it.each([
    [500, '1 sec'],
    [1_000, '1 sec'],
    [45_000, '45 secs'],
    [59_001, '1 min'],
    [60_000, '1 min'],
    [61_000, '2 mins'],
    [55 * 60_000, '55 mins'],
    [60 * 60_000, '1h'],
    [90 * 60_000, '1h 30m'],
  ])('%i ms -> %s', (ms, expected) => {
    expect(formatDuration(ms)).toBe(expected);
  });

  it('never goes below 1 sec', () => {
    expect(formatDuration(0)).toBe('1 sec');
    expect(formatDuration(-5_000)).toBe('1 sec');
  });

  it('uses singular units when used as an adjective', () => {
    expect(formatDuration(30 * 60_000, { adjective: true })).toBe('30 min');
    expect(formatDuration(30_000, { adjective: true })).toBe('30 sec');
  });
});
