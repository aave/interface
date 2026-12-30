import { QuoteAccuracy } from '@aave/graphql';
import { ComponentProps } from 'react';
import { LeverageOverview } from 'src/components/transactions/Swap/details/LeverageOverview';
import { getLeverageCosts } from 'src/components/transactions/Swap/helpers/leverage/costs.helpers';
import { usableRange } from 'src/components/transactions/Swap/helpers/leverage/multiplierScale.helpers';
import {
  BackendRatesType,
  chosenLeverageRates,
  healthFactorInputs,
  isLeverageHealthFactorLoading,
  isLeverageQuoteLoading,
  ProtocolSwapState,
  swapDefaultState,
  SwappableToken,
  SwapProvider,
  SwapState,
  SwapType,
  TokenType,
} from 'src/components/transactions/Swap/types';

type OverviewProps = ComponentProps<typeof LeverageOverview>;

const ETH_PRICE = 3000;
const COLLATERAL_HELD = 1.2;
const DEBT_HELD = 1247;
const LIQUIDATION_THRESHOLD = 0.83;
const NETWORK_COST = 0.42;
const SWAP_FEE_RATE = 0.0005;
const SUPPLY_APY = 0.0188;
const BORROW_APY = 0.0466;

export const AUTO_SLIPPAGE = '0.34';

const token = (
  symbol: string,
  name: string,
  price: number,
  rest: Partial<SwappableToken>
): SwappableToken => ({
  addressToSwap: `0x-${symbol}`,
  addressForUsdPrice: `0x-${symbol}`,
  underlyingAddress: `0x-${symbol}`,
  decimals: 18,
  symbol,
  name,
  balance: '0',
  chainId: 1,
  usdPrice: String(price),
  tokenType: TokenType.ERC20,
  iconSymbol: symbol,
  ...rest,
});

export const ETH = token('ETH', 'Ethereum', ETH_PRICE, { balance: String(COLLATERAL_HELD) });

export const USDT = token('USDT', 'Tether', 1, {
  balance: '1650',
  variableBorrowAPY: String(BORROW_APY),
  variableBorrows: String(DEBT_HELD),
});

const COLLATERALS = [
  ETH,
  token('wstETH', 'Wrapped liquid staked Ether 2.0', 3660, { balance: '0.42' }),
  token('cbBTC', 'Coinbase Wrapped BTC', 91000, { balance: '0.0031' }),
];

const DEBTS = [
  USDT,
  token('USDC', 'USD Coin', 1, { variableBorrowAPY: '0.0471' }),
  token('GHO', 'Gho Token', 1, { variableBorrowAPY: '0.0395' }),
  token('WBTC', 'Wrapped BTC', 91000, { variableBorrowAPY: '0.0036' }),
];

const HELD_USD = COLLATERAL_HELD * ETH_PRICE;
const EQUITY = HELD_USD - DEBT_HELD;

const CURRENT = HELD_USD / EQUITY;

const RANGE = { minMultiplier: CURRENT, maxSafeMultiplier: 5.05 };

const amount = (value: number) => ({ amount: { value: String(value) } });

type Amounts = Record<'sell' | 'buy' | 'finalSell' | 'finalBuy', number> & {
  costs: { networkCosts: number; partnerFee: number; providerFee: number; flashloanFee: number };
};

const ratesOf = (
  { costs, ...amounts }: Amounts,
  leverage: BackendRatesType['leverage'],
  prices: { collateral: number; debt: number }
) =>
  ({
    provider: SwapProvider.COW_PROTOCOL,
    srcTokenPriceUsd: prices.collateral,
    destTokenPriceUsd: prices.debt,
    srcSpotUSD: String(amounts.finalBuy * prices.collateral),
    destSpotUSD: String(amounts.finalSell * prices.debt),
    suggestedSlippage: Number(AUTO_SLIPPAGE),
    leverage,
    backendQuote: {
      __typename: 'OrderQuote',
      quoteId: 'mock',
      accuracy: QuoteAccuracy.Accurate,
      ...Object.fromEntries(Object.entries(amounts).map(([key, value]) => [key, amount(value)])),
      costs: Object.fromEntries(Object.entries(costs).map(([key, value]) => [key, amount(value)])),
    },
  } as unknown as BackendRatesType);

export const quoteAt = (
  multiplier?: number,
  { slippage = AUTO_SLIPPAGE, collateral = ETH, debt = USDT, impact = 0.0004 } = {}
): BackendRatesType => {
  const prices = { collateral: Number(collateral.usdPrice), debt: Number(debt.usdPrice) };
  const boughtUsd = (multiplier ?? 2) * EQUITY - HELD_USD;
  const swapFee = boughtUsd * SWAP_FEE_RATE;
  const soldUsd = boughtUsd * (1 + impact + Number(slippage) / 100) + swapFee + NETWORK_COST;

  return ratesOf(
    {
      sell: soldUsd / prices.debt,
      buy: (soldUsd * (1 - impact)) / prices.collateral,
      finalSell: soldUsd / prices.debt,
      finalBuy: boughtUsd / prices.collateral,
      costs: {
        networkCosts: NETWORK_COST / prices.debt,
        partnerFee: swapFee / prices.debt,
        providerFee: 0,
        flashloanFee: 0,
      },
    },
    { ...RANGE, multiplier },
    prices
  );
};

export const healthFactorAt = (multiplier: number) => {
  const collateral = multiplier * EQUITY;
  return (collateral * LIQUIDATION_THRESHOLD) / (collateral - EQUITY);
};

export const overviewOf = (state: SwapState): OverviewProps => {
  const rates = chosenLeverageRates(state);
  const bought = Number(rates?.backendQuote.finalBuy.amount.value ?? 0);
  const sold = Number(rates?.backendQuote.finalSell.amount.value ?? 0);
  const collateralUsd = HELD_USD + Number(rates?.srcSpotUSD ?? 0);
  const debtUsd = DEBT_HELD + Number(rates?.destSpotUSD ?? 0);
  const singlePair = state.sourceToken.symbol === 'ETH' && state.destinationToken.symbol === 'USDT';
  const netApy = (collateral: number, debt: number) =>
    (collateral * SUPPLY_APY - debt * BORROW_APY) / (collateral - debt);

  return {
    loading: isLeverageQuoteLoading(state),
    healthFactorLoading: isLeverageHealthFactorLoading(state),
    costs: rates && getLeverageCosts(rates),
    healthFactor: {
      current: String(healthFactorAt(CURRENT)),
      after: rates ? String(state.hfAfterSwap) : null,
    },
    netApy: {
      current: netApy(HELD_USD, DEBT_HELD),
      after: rates && netApy(collateralUsd, debtUsd),
    },
    leverage: { current: CURRENT, after: rates && collateralUsd / (collateralUsd - debtUsd) },
    collateralAfter: rates && {
      usd: String(collateralUsd),
      symbol: 'WETH',
      iconSymbol: 'WETH',
      amount: singlePair ? String(COLLATERAL_HELD + bought) : undefined,
    },
    debtAfter: rates && {
      usd: String(debtUsd),
      symbol: 'USDT',
      iconSymbol: 'USDT',
      amount: singlePair ? String(DEBT_HELD + sold) : undefined,
    },
  };
};

const BASE_STATE = {
  ...swapDefaultState,
  swapType: SwapType.Leverage,
  provider: SwapProvider.COW_PROTOCOL,
  isInvertedSwap: true,
  isSwapFlowSelected: true,
  sourceToken: ETH,
  destinationToken: USDT,
  sourceTokens: COLLATERALS,
  destinationTokens: DEBTS,
  slippage: AUTO_SLIPPAGE,
  autoSlippage: AUTO_SLIPPAGE,
} as ProtocolSwapState;

export const quotedState = (multiplier: number, rest: Partial<ProtocolSwapState> = {}) => {
  const state: ProtocolSwapState = {
    ...BASE_STATE,
    leverageRange: usableRange(RANGE),
    leverageMultiplier: multiplier,
    debouncedLeverageMultiplier: multiplier,
    swapRate: quoteAt(multiplier),
    hfAfterSwap: healthFactorAt(multiplier),
    buyAmountUSD: '100',
    sellAmountUSD: '100',
    ...rest,
  };
  return { ...state, hfInputs: JSON.stringify(healthFactorInputs(state)) };
};

export const RANGE_STATE: ProtocolSwapState = {
  ...BASE_STATE,
  leverageRange: usableRange(RANGE),
  swapRate: quoteAt(),
};

export const emptyState = (rest: Partial<ProtocolSwapState> = {}) => ({
  ...BASE_STATE,
  isSwapFlowSelected: false,
  slippage: '0.10',
  autoSlippage: '',
  ...rest,
});

const FRAME_ETH_PRICE = 2991;

/** The figures of the Figma frame. */
export const FRAME_STATE: ProtocolSwapState = {
  ...quotedState(2.45),
  leverageRange: { min: 1, max: 3.5 },
  slippage: '3',
  autoSlippage: '3',
  swapRate: ratesOf(
    {
      sell: 30,
      buy: 0.006,
      finalSell: 30,
      finalBuy: 0.01,
      costs: { networkCosts: 0.12, partnerFee: 0.02, providerFee: 0, flashloanFee: 0 },
    },
    { minMultiplier: 1, maxSafeMultiplier: 3.89, multiplier: 2.45 },
    { collateral: FRAME_ETH_PRICE, debt: 1 }
  ),
};

export const FRAME_OVERVIEW: OverviewProps = {
  loading: false,
  healthFactorLoading: false,
  costs: { network: 0.12, execution: 0, swap: 0.02, provider: 0, total: 0.14 },
  healthFactor: { current: '6.11', after: '4.16' },
  netApy: { current: -0.03, after: 0.0245 },
  leverage: { current: 1.53, after: 2.45 },
  collateralAfter: { usd: '1', symbol: 'WETH', iconSymbol: 'WETH', amount: '1' },
  debtAfter: { usd: '1', symbol: 'USDC', iconSymbol: 'USDC', amount: '1' },
};
