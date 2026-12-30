import {
  buildScale,
  formatMultiplier,
  stepFrom,
  toPosition,
  valueAtPosition,
} from '../multiplierScale.helpers';

describe('buildScale', () => {
  it('marks whole multipliers and compresses the stretch past the last one', () => {
    const scale = buildScale(4.54, 1);
    expect(scale.ticks).toEqual([2, 3, 4]);
    expect(toPosition(scale, 1)).toBe(0);
    expect(toPosition(scale, 4)).toBe(0.75);
    expect(toPosition(scale, 4.54)).toBe(1);
  });

  it('keeps three ticks or fewer on a long range', () => {
    for (const max of [6, 12.3, 27, 48.9, 95]) {
      expect(buildScale(max, 1).ticks.length).toBeLessThanOrEqual(3);
    }
  });

  it('leaves out a tick that would run into the label of the minimum', () => {
    expect(buildScale(4.54, 1.53).ticks).toEqual([3, 4]);
    expect(buildScale(4.54, 1.5).ticks).toEqual([2, 3, 4]);
  });
});

describe('moving along the scale', () => {
  const ranges: [number, number][] = [
    [1, 4.54],
    [1.53, 4.54],
    [1.02, 1.31],
    [2.4, 27.8],
    [11.9, 12],
  ];

  it.each(ranges)('reaches both ends from %d to %d', (min, max) => {
    const scale = buildScale(max, min);
    expect(valueAtPosition(scale, 0)).toBe(min);
    expect(valueAtPosition(scale, 1)).toBe(max);
  });

  it.each(ranges)('steps through every stop from %d to %d without going back', (min, max) => {
    const scale = buildScale(max, min);
    let value = min;
    let steps = 0;
    while (value < max && steps < 1000) {
      const next = stepFrom(scale, value, 1);
      expect(next).toBeGreaterThan(value);
      expect(valueAtPosition(scale, toPosition(scale, next))).toBe(next);
      value = next;
      steps++;
    }
    expect(value).toBe(max);
    expect(stepFrom(scale, max, 1)).toBe(max);
    expect(stepFrom(scale, min, -1)).toBe(min);
  });
});

it('writes whole multipliers without decimals', () => {
  expect(formatMultiplier(2)).toBe('2x');
  expect(formatMultiplier(1.5)).toBe('1.50x');
  expect(formatMultiplier(4.54)).toBe('4.54x');
});
