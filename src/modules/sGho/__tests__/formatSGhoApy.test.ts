import { formatSGhoApy } from '../formatSGhoApy';

describe('formatSGhoApy', () => {
  it('rounds down to one decimal', () => {
    expect(formatSGhoApy('0.045086858316793563408233847')).toBe('4.5');
    expect(formatSGhoApy(0.0459999)).toBe('4.5');
  });

  it('keeps one decimal for whole percentages and zero', () => {
    expect(formatSGhoApy(0.05)).toBe('5.0');
    expect(formatSGhoApy(0)).toBe('0.0');
  });
});
