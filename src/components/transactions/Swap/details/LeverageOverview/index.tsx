import { Trans } from '@lingui/macro';
import { Box } from '@mui/material';
import { ReactNode } from 'react';
import { BreakdownCard } from 'src/components/BreakdownCard';
import { HoverCard } from 'src/components/HoverCard';
import { flushSymbolsSx, FormattedNumber } from 'src/components/primitives/FormattedNumber';
import { TokenIcon } from 'src/components/primitives/TokenIcon';
import { StatRow } from 'src/components/StatRow';
import { dashedDividerSx } from 'src/components/transactions/FlowCommons/TxModalDetails';
import { healthFactorChange } from 'src/modules/v4Migration/utils/previewCells';
import {
  NumberChange,
  ValueChange,
} from 'src/modules/v4Migration/V4MigrationPage/components/ValueChange';

import { LeverageCosts } from '../../helpers/leverage/costs.helpers';
import { AmountWithFiat } from '../../shared/AmountWithFiat';

const ROOT_SX = { mt: '1.1875rem' } as const;

const LIST_SX = { display: 'flex', flexDirection: 'column', gap: '1rem', mt: '1.25rem' } as const;

const HEALTH_FACTOR_SX = { display: 'grid', minHeight: '1.375rem' } as const;
const TOTAL_SX = { display: 'grid', minHeight: '1.25rem' } as const;

const ICON_SX = { fontSize: '1.25rem' } as const;

const COSTS_LABEL = <Trans>Cost & Fees</Trans>;

const ROWS = {
  costs: {
    label: COSTS_LABEL,
    description: <Trans>Estimated fees for this transaction</Trans>,
  },
  healthFactor: {
    label: <Trans>Health Factor</Trans>,
    description: (
      <Trans>
        A ratio of your total collateral value to total debt. Below 1.0, your position can be
        liquidated.
      </Trans>
    ),
  },
  netApy: {
    label: <Trans>Net APY</Trans>,
    description: (
      <Trans>
        Your annualized return for this position after combining supply yield and borrow costs
      </Trans>
    ),
  },
  leverage: {
    label: <Trans>Leverage</Trans>,
    description: (
      <Trans>
        Your total collateral relative to your net balance. 2.00x means your exposure is twice your
        equity
      </Trans>
    ),
  },
  rewards: { label: <Trans>Rewards APR</Trans> },
  collateralAfter: {
    label: <Trans>Collateral after</Trans>,
    description: <Trans>Your total collateral once this order settles</Trans>,
  },
  debtAfter: {
    label: <Trans>Borrow balance after</Trans>,
    description: <Trans>Your total debt once this order settles</Trans>,
  },
};

const usd = (value: number | string, compact = false) => (
  <FormattedNumber
    component="span"
    value={value}
    symbol="USD"
    compact={compact}
    variant="inherit"
    sx={flushSymbolsSx}
  />
);

/** One side of the position; `amount` only where a single asset makes up all of it. */
interface LeverageTotal {
  usd: string;
  symbol: string;
  iconSymbol: string;
  amount?: string;
}

const Total = ({ total }: { total: LeverageTotal }) =>
  total.amount === undefined ? (
    usd(total.usd, true)
  ) : (
    <AmountWithFiat
      symbol={total.symbol}
      amount={total.amount}
      usd={total.usd}
      icon={<TokenIcon symbol={total.iconSymbol} sx={ICON_SX} />}
      stacked
    />
  );

export const CostsCard = ({ costs }: { costs: LeverageCosts }) => (
  <BreakdownCard
    title={COSTS_LABEL}
    total={usd(costs.total)}
    rows={[
      { id: 'network', label: <Trans>Network costs</Trans>, value: costs.network },
      { id: 'execution', label: <Trans>Execution fee</Trans>, value: costs.execution },
      { id: 'swap', label: <Trans>Swap fee</Trans>, value: costs.swap },
      { id: 'provider', label: <Trans>Provider fee</Trans>, value: costs.provider },
    ]
      .filter(({ value }) => value > 0)
      .map((row) => ({ ...row, value: usd(row.value) }))}
  />
);

interface LeverageOverviewProps {
  loading: boolean;
  healthFactorLoading: boolean;
  costs?: LeverageCosts;
  healthFactor?: { current: string; after: string | null };
  /** Fractions, 0.05 for 5%. */
  netApy?: { current: number; after?: number };
  leverage?: { current: number; after?: number };
  rewards?: ReactNode;
  collateralAfter?: LeverageTotal;
  debtAfter?: LeverageTotal;
}

export const LeverageOverview = ({
  loading,
  healthFactorLoading,
  costs,
  healthFactor,
  netApy,
  leverage,
  rewards,
  collateralAfter,
  debtAfter,
}: LeverageOverviewProps) => (
  <Box sx={ROOT_SX}>
    <Box sx={dashedDividerSx} />
    <Box sx={LIST_SX}>
      <StatRow {...ROWS.costs} loading={loading} empty={!costs}>
        {costs && (
          <HoverCard card={<CostsCard costs={costs} />}>
            <span data-cy="leverageCosts">{usd(costs.total)}</span>
          </HoverCard>
        )}
      </StatRow>

      {healthFactor && (
        <Box sx={HEALTH_FACTOR_SX}>
          <StatRow {...ROWS.healthFactor} loading={healthFactorLoading}>
            {healthFactorChange(healthFactor)}
          </StatRow>
        </Box>
      )}

      <Box data-cy="leverageNetApy">
        <StatRow {...ROWS.netApy} loading={loading} empty={!netApy}>
          {netApy && <NumberChange value={netApy} percent />}
        </StatRow>
      </Box>

      {leverage && (
        <StatRow {...ROWS.leverage} loading={loading}>
          <ValueChange
            current={`${leverage.current.toFixed(2)}x`}
            after={leverage.after !== undefined ? `${leverage.after.toFixed(2)}x` : undefined}
          />
        </StatRow>
      )}

      {rewards && <StatRow {...ROWS.rewards}>{rewards}</StatRow>}

      <Box sx={TOTAL_SX} data-cy="leverageTotalCollateralAfter">
        <StatRow {...ROWS.collateralAfter} loading={loading} empty={!collateralAfter}>
          {collateralAfter && <Total total={collateralAfter} />}
        </StatRow>
      </Box>

      <Box sx={TOTAL_SX} data-cy="leverageTotalBorrowAfter">
        <StatRow {...ROWS.debtAfter} loading={loading} empty={!debtAfter}>
          {debtAfter && <Total total={debtAfter} />}
        </StatRow>
      </Box>
    </Box>
  </Box>
);
