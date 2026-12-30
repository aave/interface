import {
  healthFactorInputs,
  isLeverageHealthFactorLoading,
  isLeverageQuoteLoading,
  SwapProvider,
  SwapState,
  SwapType,
} from '..';

const token = (underlyingAddress: string) => ({ underlyingAddress } as SwapState['sourceToken']);

const state = (rest: Partial<SwapState> = {}, quotedAt: number | undefined = 2) =>
  ({
    swapType: SwapType.Leverage,
    leverageMultiplier: 2,
    sourceToken: token('0xWETH'),
    destinationToken: token('0xUSDC'),
    ratesLoading: false,
    hfPreviewLoading: false,
    swapRate: {
      provider: SwapProvider.COW_PROTOCOL,
      backendQuote: {},
      leverage: { multiplier: quotedAt },
    },
    ...rest,
  } as unknown as SwapState);

describe('isLeverageQuoteLoading', () => {
  it('waits for the quote at the chosen multiplier', () => {
    expect(isLeverageQuoteLoading(state())).toBe(false);
    expect(isLeverageQuoteLoading(state({}, 1.5))).toBe(true);
    expect(isLeverageQuoteLoading(state({ ratesLoading: true }))).toBe(true);
  });

  it('has nothing to wait for without a multiplier or after a failed quote', () => {
    expect(isLeverageQuoteLoading(state({ leverageMultiplier: undefined }))).toBe(false);
    const error = { rawError: new Error('x'), message: 'x', actionBlocked: true };
    expect(isLeverageQuoteLoading(state({ error, swapRate: undefined }))).toBe(false);
  });
});

describe('isLeverageHealthFactorLoading', () => {
  const hfInputs = JSON.stringify(healthFactorInputs(state()));

  it('waits for the preview of the quote', () => {
    expect(isLeverageHealthFactorLoading(state({ hfInputs }))).toBe(false);
    expect(isLeverageHealthFactorLoading(state())).toBe(true);
    expect(isLeverageHealthFactorLoading(state({ hfInputs, hfPreviewLoading: true }))).toBe(true);
  });

  it('does not trust a health factor worked out for another multiplier or asset', () => {
    const at4x = state({ leverageMultiplier: 4, hfInputs }, 4);
    expect(isLeverageHealthFactorLoading(at4x)).toBe(true);

    const otherCollateral = state({ sourceToken: token('0xWBTC'), hfInputs });
    expect(isLeverageHealthFactorLoading(otherCollateral)).toBe(true);
  });
});
