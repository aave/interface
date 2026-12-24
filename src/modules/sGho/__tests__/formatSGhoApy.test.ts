import { formatSGhoApy } from '../formatSGhoApy';

describe('formatSGhoApy', () => {
  it('rounds down to two decimals', () => {
    expect(formatSGhoApy('0.045086858316793563408233847')).toBe('4.50');
    expect(formatSGhoApy(0.0459999)).toBe('4.59');
  });

  it('keeps two decimals for whole percentages and zero', () => {
    expect(formatSGhoApy(0.05)).toBe('5.00');
    expect(formatSGhoApy(0)).toBe('0.00');
  });
});
