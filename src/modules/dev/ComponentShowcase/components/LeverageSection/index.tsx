import { Box } from '@mui/material';
import { HOVER_CARD_FRAME_SX } from 'src/components/HoverCard';
import { BasicModalSurface } from 'src/components/primitives/BasicModal';
import { CostsCard } from 'src/components/transactions/Swap/details/LeverageOverview';
import { InsufficientLiquidityBlockingError } from 'src/components/transactions/Swap/errors/shared/InsufficientLiquidityBlockingError';
import { ProviderError } from 'src/components/transactions/Swap/errors/shared/ProviderError';
import { SupplyCapBlockingError } from 'src/components/transactions/Swap/errors/shared/SupplyCapBlockingError';
import { SwapClosedReason } from 'src/components/transactions/Swap/hooks/useSwapEligibility';
import { PriceDifferenceCard } from 'src/components/transactions/Swap/inputs/LeverageInputs/components/PriceDifferenceItem';
import { SwapTxSuccessView } from 'src/components/transactions/Swap/modals/result/SwapResultView';
import { SwapProvider } from 'src/components/transactions/Swap/types';
import { LeverageCard } from 'src/modules/reserve-overview/ReserveLeverageCard';

import { Group } from '../Group';
import { Section } from '../Section';
import { Specimen } from '../Specimen';
import { COW_ORDER } from '../TxFinalStatesSection/utils/mocks';
import { FRAME_SX, LeverageModalMock } from './components/LeverageModalMock';
import {
  AUTO_SLIPPAGE,
  emptyState,
  ETH,
  FRAME_OVERVIEW,
  FRAME_STATE,
  overviewOf,
  quoteAt,
  quotedState,
  RANGE_STATE,
  USDT,
} from './utils/mocks';

const CARD_WIDTH_SX = { width: 400, maxWidth: '100%' } as const;

const noop = () => undefined;

const swapError = (message: string) => ({
  rawError: new Error(message),
  message,
  actionBlocked: true,
});

const failedQuote = (message: string) => {
  const error = swapError(message);
  const initial = emptyState({ error });
  return (
    <LeverageModalMock
      initial={initial}
      frozen
      error={<ProviderError error={error} provider={SwapProvider.COW_PROTOCOL} state={initial} />}
    />
  );
};

const SEVERAL = quotedState(2.45);

const CASES = {
  'Try it — pick assets, drag, type a slippage': <LeverageModalMock initial={RANGE_STATE} />,
  'As designed — the figures of the Figma frame': (
    <LeverageModalMock initial={FRAME_STATE} overview={FRAME_OVERVIEW} frozen />
  ),
  'First quote loading': <LeverageModalMock initial={emptyState({ ratesLoading: true })} frozen />,
  'Quoting the multiplier just picked': (
    <LeverageModalMock
      initial={quotedState(2.45, { swapRate: quoteAt(), ratesLoading: true })}
      frozen
    />
  ),
  'Several collaterals or debts — totals in USD': (
    <LeverageModalMock
      initial={SEVERAL}
      overview={{
        ...overviewOf(SEVERAL),
        collateralAfter: { usd: '18420.5', symbol: 'WETH', iconSymbol: 'WETH' },
        debtAfter: { usd: '9214.33', symbol: 'USDT', iconSymbol: 'USDT' },
      }}
      frozen
    />
  ),
  'One collateral, one debt asset — nothing to pick': (
    <LeverageModalMock
      initial={quotedState(2, { sourceTokens: [ETH], destinationTokens: [USDT] })}
    />
  ),
  'Sending the order': (
    <LeverageModalMock
      initial={quotedState(2.45, { mainTxState: { loading: true, success: false } })}
      frozen
    />
  ),
};

const WARNINGS = {
  'Health factor under 1.15': (
    <LeverageModalMock initial={quotedState(4.25, { hfAfterSwap: 1.09 })} />
  ),
  'Health factor under 1.05 — ticked to go on': (
    <LeverageModalMock initial={quotedState(4.54, { hfAfterSwap: 1.03, isHFLow: true })} />
  ),
  'Health factor under 1.01 — blocked': (
    <LeverageModalMock
      initial={quotedState(4.54, {
        hfAfterSwap: 1.004,
        isLiquidatable: true,
        actionsBlocked: { IS_LIQUIDATABLE: true },
      })}
    />
  ),
  'Slippage under the suggested one': (
    <LeverageModalMock
      initial={quotedState(2.45, {
        slippage: '0.1',
        showSlippageWarning: true,
        swapRate: quoteAt(2.45, { slippage: '0.1' }),
      })}
    />
  ),
  'Price impact': (
    <LeverageModalMock
      initial={quotedState(2.45, {
        buyAmountUSD: '88',
        swapRate: quoteAt(2.45, { impact: 0.12 }),
      })}
    />
  ),
  'Price impact over 20% — ticked to go on': (
    <LeverageModalMock
      initial={quotedState(2.45, {
        buyAmountUSD: '78',
        swapRate: quoteAt(2.45, { impact: 0.22 }),
      })}
    />
  ),
  'Price impact over 25% — blocked by Aave Shield': (
    <LeverageModalMock
      initial={quotedState(2.45, {
        buyAmountUSD: '68',
        swapRate: quoteAt(2.45, { impact: 0.32 }),
      })}
    />
  ),
};

const ERRORS = {
  'Already at the maximum leverage': failedQuote('no safe leverage headroom'),
  'Supply cap reached': (
    <LeverageModalMock
      initial={quotedState(2.45, { error: swapError('supply cap') })}
      error={<SupplyCapBlockingError symbol="ETH" />}
      frozen
    />
  ),
  'Not enough to borrow': (
    <LeverageModalMock
      initial={quotedState(2.45, { error: swapError('liquidity') })}
      error={<InsufficientLiquidityBlockingError symbol="USDT" />}
      frozen
    />
  ),
  'Unknown error': failedQuote('Something unexpected'),
};

const ORDER = {
  ...COW_ORDER,
  amount: '2172.31',
  symbol: 'ETH',
  iconSymbol: 'ETH',
  iconUri: '/icons/tokens/eth.svg',
  outAmount: '0.7216',
  outSymbol: 'USDT',
  outIconSymbol: 'USDT',
  outIconUri: '/icons/tokens/usdt.svg',
  isInvertedSwap: true,
  sellDecimals: 6,
  buyDecimals: 18,
  resultScreenTokensFromTitle: 'Collateral added',
  resultScreenTokensToTitle: 'Debt drawn',
  resultScreenSuccessDescription: "You've successfully leveraged your position.",
};

const ORDER_STATUSES = {
  'In progress': 'open',
  Filled: 'succeed',
  Expired: 'expired',
} as const;

const CLOSED_REASONS = {
  'Asset switched off for swaps': SwapClosedReason.AssetOff,
  'Zero LTV collateral in the way': SwapClosedReason.ZeroLtvHold,
  'No borrowing power left': SwapClosedReason.NoLeverageRoom,
  'Nothing to borrow': SwapClosedReason.NothingToSwap,
};

const modals = (cases: Record<string, JSX.Element>) =>
  Object.entries(cases).map(([label, modal]) => (
    <Specimen key={label} label={label} bare>
      {modal}
    </Specimen>
  ));

export const LeverageSection = () => (
  <Section
    title="Leverage"
    description={`The leverage modal and the card that opens it from an asset page, with mock data: 1.2 ETH at $3,000 against 1,247 USDT, a suggested slippage of ${AUTO_SLIPPAGE}% and a quote that takes under a second. Hover the price difference or the fees to split them up. The buttons at the bottom do nothing.`}
  >
    <Group title="Modal">{modals(CASES)}</Group>
    <Group title="Warnings">{modals(WARNINGS)}</Group>
    <Group title="Errors">{modals(ERRORS)}</Group>

    <Group title="Order placed">
      {Object.entries(ORDER_STATUSES).map(([label, status]) => (
        <Specimen key={label} label={label} bare>
          <BasicModalSurface sx={FRAME_SX}>
            <SwapTxSuccessView {...ORDER} previewOrder={{ status }} />
          </BasicModalSurface>
        </Specimen>
      ))}
    </Group>

    <Group title="Hover cards">
      <Specimen label="Maximum price difference" bare>
        <Box sx={HOVER_CARD_FRAME_SX}>
          <PriceDifferenceCard total={-0.3} priceImpact={-0.04} fees={-0.07} slippage={-0.19} />
        </Box>
      </Specimen>
      <Specimen label="Cost & Fees" bare>
        <Box sx={HOVER_CARD_FRAME_SX}>
          <CostsCard
            costs={{ network: 0.42, execution: 0, swap: 1.15, provider: 0, total: 1.57 }}
          />
        </Box>
      </Specimen>
    </Group>

    <Group title="Asset page card">
      <Specimen label="As designed" bare>
        <Box sx={CARD_WIDTH_SX}>
          <LeverageCard symbol="ETH" onLeverage={noop} />
        </Box>
      </Specimen>
      {Object.entries(CLOSED_REASONS).map(([label, reason]) => (
        <Specimen key={label} label={`${label} — hover the button`} bare>
          <Box sx={CARD_WIDTH_SX}>
            <LeverageCard symbol="ETH" reason={reason} disabled onLeverage={noop} />
          </Box>
        </Specimen>
      ))}
    </Group>
  </Section>
);
