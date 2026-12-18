import { QuoteAccuracy } from '@aave/graphql';

import { SwapProvider } from '../../types';
import { isFastQuote, pickShownQuote, QuoteQueryResult, SwapQuoteType } from '../quote.types';

const quote = (accuracy: QuoteAccuracy) =>
  ({
    provider: SwapProvider.COW_PROTOCOL,
    backendQuote: { accuracy },
  } as unknown as SwapQuoteType);

const FAST = quote(QuoteAccuracy.Fast);
const ACCURATE = quote(QuoteAccuracy.Accurate);
const loading: QuoteQueryResult = { data: undefined, error: null, isLoading: true };
const done = (data: SwapQuoteType): QuoteQueryResult => ({ data, error: null, isLoading: false });
const failed = (message: string): QuoteQueryResult => ({
  data: undefined,
  error: new Error(message),
  isLoading: false,
});

it('shows the fast quote while the accurate one loads', () => {
  expect(pickShownQuote(done(FAST), loading)).toEqual({
    swapQuote: FAST,
    ratesError: null,
    ratesLoading: false,
  });
});

it('replaces the fast quote with the accurate one', () => {
  expect(pickShownQuote(done(FAST), done(ACCURATE)).swapQuote).toBe(ACCURATE);
});

it('drops the fast quote when the accurate one fails, since it can never be placed', () => {
  expect(pickShownQuote(done(FAST), failed('no route'))).toEqual({
    swapQuote: undefined,
    ratesError: new Error('no route'),
    ratesLoading: false,
  });
});

it("shows the fast quote's error until the accurate one answers", () => {
  expect(pickShownQuote(failed('fast failed'), loading)).toEqual({
    swapQuote: undefined,
    ratesError: new Error('fast failed'),
    ratesLoading: false,
  });
  expect(pickShownQuote(failed('fast failed'), done(ACCURATE)).ratesError).toBeNull();
});

it('loads until either quote answers', () => {
  expect(pickShownQuote(loading, loading).ratesLoading).toBe(true);
});

it('waits for the accurate quote alone when there is no fast one (limit orders)', () => {
  expect(pickShownQuote(undefined, loading).ratesLoading).toBe(true);
  expect(pickShownQuote(undefined, done(ACCURATE)).swapQuote).toBe(ACCURATE);
});

it('treats only an accurate backend quote as placeable', () => {
  expect(isFastQuote(FAST)).toBe(true);
  expect(isFastQuote(ACCURATE)).toBe(false);
  expect(isFastQuote(undefined)).toBe(false);
});
