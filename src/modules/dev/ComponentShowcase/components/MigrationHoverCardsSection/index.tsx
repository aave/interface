import { Box, Typography } from '@mui/material';
import { ReactNode, useState } from 'react';
import {
  AssetBreakdownCard,
  AssetBreakdownItem,
  ExposureMode,
} from 'src/components/AssetBreakdownCard';
import { HOVER_CARD_FRAME_SX } from 'src/components/HoverCard';
import { RewardsBreakdown, RewardsBreakdownCard } from 'src/components/RewardsBreakdownCard';
import { V4MigrationExposure } from 'src/modules/v4Migration/V4MigrationExposure';
import { BorrowPositionsTable } from 'src/modules/v4Migration/V4MigrationPage/components/BorrowPositionsTable';
import { EarnPositionsTable } from 'src/modules/v4Migration/V4MigrationPage/components/EarnPositionsTable';
import {
  BORROW_POSITIONS,
  DESIGN_REWARDS,
  EARN_POSITIONS,
} from 'src/modules/v4Migration/V4MigrationPage/utils/mocks';
import { V4MigrationRewards } from 'src/modules/v4Migration/V4MigrationRewards';

import { PlaygroundLayout, usePlaygroundOptions } from '../PlaygroundLayout';
import { ON_OFF, PropControl } from '../PropControl';
import { PropRow, PropsTable } from '../PropsTable';
import { Section } from '../Section';
import { Specimen } from '../Specimen';

const asset = (
  symbol: string,
  name: string,
  share: number,
  usd: number,
  collateralFactor: number
): AssetBreakdownItem => ({
  symbol,
  name,
  iconSymbol: symbol,
  share,
  usd,
  collateralFactorRange: { lowest: collateralFactor, highest: collateralFactor },
});

const SUPPORTED_COLLATERAL = [
  asset('wstETH', 'Wrapped liquid staked Ether 2.0', 0.4065, 84_920_000, 0.65),
  asset('WBTC', 'Wrapped BTC', 0.2171, 45_350_000, 0.75),
  asset('ETH', 'Ether', 0.1549, 32_370_000, 0.95),
  asset('cbBTC', 'Coinbase Wrapped BTC', 0.0996, 20_800_000, 0.75),
];

const FACTOR_DESIGN = [
  asset('ETH', 'Ether', 0.42, 52_100_000, 0.95),
  asset('USDC', 'USD Coin', 0.31, 38_400_000, 0.95),
  asset('USDT', 'Tether', 0.17, 21_080_000, 0.75),
  asset('wstETH', 'Wrapped liquid staked Ether 2.0', 0.1, 12_400_000, 0.65),
];

const MORE_COLLATERAL = [
  asset('WETH', 'Wrapped Ether', 0.025, 5_100_000, 0.84),
  asset('weETH', 'Wrapped eETH', 0.022, 4_480_000, 0.81),
  asset('USDe', 'USDe', 0.019, 3_870_000, 0.93),
  asset('sUSDe', 'Staked USDe', 0.016, 3_260_000, 0.92),
  asset('LINK', 'ChainLink', 0.012, 2_440_000, 0.71),
  asset('AAVE', 'Aave', 0.009, 1_830_000, 0.76),
  asset('LBTC', 'Lombard Staked BTC', 0.006, 1_220_000, 0.86),
  asset('EURC', 'Euro Coin', 0.004, 815_000, 0.9),
];

const TITLE = 'Supported collateral';
const DESCRIPTION = 'Collateral backing USDC borrows from the Core Hub.';
const GHO_REWARD = {
  id: 'gho-supply',
  name: 'GHO',
  iconSymbol: 'GHO',
  apy: 0.0021,
  endDate: new Date('2027-03-31T12:00:00Z'),
};

const GALLERY_SX = {
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'flex-start',
  gap: '2rem',
} as const;

const CAPTION_SX = { display: 'block', mb: '0.75rem' } as const;

const STAGE_SX = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'flex-start',
  gap: '1rem',
} as const;

const TABLES_SX = { display: 'flex', flexDirection: 'column', gap: '2rem', width: '100%' } as const;

const Frame = ({ caption, children }: { caption: string; children: ReactNode }) => (
  <Box>
    <Typography variant="caption" color="fg-3" sx={CAPTION_SX}>
      {caption}
    </Typography>
    <Box sx={HOVER_CARD_FRAME_SX}>{children}</Box>
  </Box>
);

const CollateralFrame = ({
  caption,
  assets,
  initialMode,
}: {
  caption: string;
  assets: AssetBreakdownItem[];
  initialMode: ExposureMode;
}) => {
  const [mode, setMode] = useState(initialMode);

  return (
    <Frame caption={caption}>
      <AssetBreakdownCard
        title={TITLE}
        description={DESCRIPTION}
        assets={assets}
        mode={mode}
        onModeChange={setMode}
      />
    </Frame>
  );
};

const ASSET_COUNTS = [
  { value: 4, label: '4' },
  { value: 12, label: '12' },
] as const;

interface CollateralOptions {
  factors: boolean;
  description: boolean;
  total: boolean;
  count: (typeof ASSET_COUNTS)[number]['value'];
}

const collateralAssets = ({ factors, count }: CollateralOptions) =>
  [...SUPPORTED_COLLATERAL, ...MORE_COLLATERAL]
    .slice(0, count)
    .map((item) => (factors ? item : { ...item, collateralFactorRange: undefined }));

const collateralSnippet = (options: CollateralOptions) =>
  [
    '<V4MigrationExposure',
    `  title="${TITLE}"`,
    ...(options.description ? [`  description="${DESCRIPTION}"`] : []),
    ...(options.total ? ['  total={totalUSD}'] : []),
    '  assets={assets}',
    '/>',
    '',
    '// assets: { symbol, name, iconSymbol, share, usd,',
    `//   collateralFactorRange${options.factors ? '' : '?'}: { lowest, highest } }[]`,
  ].join('\n');

const CollateralPlayground = () => {
  const [options, set] = usePlaygroundOptions<CollateralOptions>({
    factors: true,
    description: true,
    total: false,
    count: 4,
  });
  const assets = collateralAssets(options);
  const description = options.description ? DESCRIPTION : undefined;
  const total = options.total ? 183_440_000 : undefined;

  return (
    <PlaygroundLayout
      controls={
        <>
          <PropControl
            label="CF values"
            value={options.factors}
            options={ON_OFF}
            onChange={set('factors')}
          />
          <PropControl
            label="Description"
            value={options.description}
            options={ON_OFF}
            onChange={set('description')}
          />
          <PropControl
            label="Total"
            value={options.total}
            options={ON_OFF}
            onChange={set('total')}
          />
          <PropControl
            label="Assets"
            value={options.count}
            options={ASSET_COUNTS}
            onChange={set('count')}
          />
        </>
      }
      width="22rem"
      snippet={collateralSnippet(options)}
    >
      <Box sx={STAGE_SX}>
        <Typography variant="caption" color="fg-3">
          Hover the icons — the card remembers Assets / CF across cards
        </Typography>
        <V4MigrationExposure
          title={TITLE}
          description={description}
          total={total}
          assets={assets}
          max={4}
          size={24}
        />
      </Box>
    </PlaygroundLayout>
  );
};

const REWARD_COUNTS = [
  { value: 1, label: '1' },
  { value: 2, label: '2' },
] as const;

interface RewardsOptions {
  underlying: boolean;
  count: (typeof REWARD_COUNTS)[number]['value'];
  endDate: boolean;
  chain: boolean;
}

const rewardsFor = ({ underlying, count, endDate, chain }: RewardsOptions): RewardsBreakdown => ({
  baseApy: DESIGN_REWARDS.baseApy,
  chainId: chain ? DESIGN_REWARDS.chainId : undefined,
  underlyingApy: underlying ? 0.0112 : undefined,
  rewards: [...DESIGN_REWARDS.rewards, GHO_REWARD]
    .slice(0, count)
    .map((reward) => (endDate ? reward : { ...reward, endDate: undefined })),
});

const rewardsSnippet = (options: RewardsOptions) =>
  [
    '<V4MigrationRewards',
    '  side="bottom"',
    `  baseApy={${DESIGN_REWARDS.baseApy}}`,
    ...(options.underlying ? ['  underlyingApy={0.0112}'] : []),
    ...(options.chain ? ['  chainId={ChainId.mainnet}'] : []),
    '  rewards={rewards}',
    '/>',
    '',
    `// rewards: { id, name, iconSymbol, apy${options.endDate ? ', endDate' : ''} }[]`,
  ].join('\n');

const RewardsPlayground = () => {
  const [options, set] = usePlaygroundOptions<RewardsOptions>({
    underlying: false,
    count: 1,
    endDate: true,
    chain: true,
  });
  const rewards = rewardsFor(options);

  return (
    <PlaygroundLayout
      controls={
        <>
          <PropControl
            label="Underlying yield"
            value={options.underlying}
            options={ON_OFF}
            onChange={set('underlying')}
          />
          <PropControl
            label="Rewards"
            value={options.count}
            options={REWARD_COUNTS}
            onChange={set('count')}
          />
          <PropControl
            label="End date"
            value={options.endDate}
            options={ON_OFF}
            onChange={set('endDate')}
          />
          <PropControl
            label="Chain badge"
            value={options.chain}
            options={ON_OFF}
            onChange={set('chain')}
          />
        </>
      }
      width="22rem"
      snippet={rewardsSnippet(options)}
    >
      <Box sx={STAGE_SX}>
        <Typography variant="caption" color="fg-3">
          Hover the icon
        </Typography>
        <V4MigrationRewards side="bottom" {...rewards} />
      </Box>
    </PlaygroundLayout>
  );
};

const COLLATERAL_PROPS: PropRow[] = [
  {
    name: 'assets',
    type: 'AssetBreakdownItem[]',
    description:
      'Largest first: { symbol, name?, iconSymbol, share?, usd, collateralFactorRange? }.',
  },
  {
    name: 'assets[].collateralFactorRange',
    type: '{ lowest, highest }',
    description:
      'Fractions (0.85 is 85%). Once any asset has one, an Assets | CF toggle replaces the total; the CF view reads "CF 85%", or "CF 84.5% – 86%" for a range, and a dash where missing.',
  },
  {
    name: 'title',
    type: 'ReactNode',
    description: 'Heads the card and the "Show N more" modal. Defaults to "Collateral Exposure".',
  },
  {
    name: 'description',
    type: 'ReactNode',
    description:
      "Under the title in the Assets view. The CF view always explains the factor instead (the component's own copy).",
  },
  {
    name: 'total',
    type: 'number',
    description: 'USD, across from the title. Hidden while the toggle shows.',
  },
  {
    name: 'label',
    type: 'ReactNode',
    description: 'Heads the modal\'s list. Defaults to "Supported Collateral".',
  },
  {
    name: 'max / size / animated',
    type: 'number / number / boolean',
    description: 'Icons drawn before "+N", their size, and whether the stack animates.',
  },
];

const REWARDS_PROPS: PropRow[] = [
  { name: 'baseApy', type: 'number', description: 'The pool rate, a fraction: 0.0358 is 3.58%.' },
  {
    name: 'underlyingApy',
    type: 'number',
    description: 'What the asset earns by itself; its own row, left out at zero.',
  },
  {
    name: 'rewards',
    type: 'RewardsBreakdownReward[]',
    description:
      '{ id, name, iconSymbol? | iconUrl?, apy?, endDate? }. The header adds them all up as "Deposit APY".',
  },
  { name: 'chainId', type: 'ChainId', description: "Badges each reward token's icon." },
  {
    name: 'side',
    type: "'bottom' | 'right'",
    description: "Where the card opens. 'right' by default; the Earn table uses 'bottom'.",
  },
];

const TABLE_PROPS: PropRow[] = [
  {
    name: 'EarnMigrationPosition.rewards',
    type: 'RewardsBreakdown',
    scope: 'Earn table',
    description:
      'Incentives icon after the V4 rate, with the breakdown below it. Ignored on rows with no V4 rate.',
  },
  {
    name: 'MigrationHolding.collateralFactorRange',
    type: '{ lowest, highest }',
    scope: 'Borrow table',
    description:
      "Per collateral asset; turns on the Collateral card's CF view. Shares come from usd / collateralUSD.",
  },
];

export const MigrationHoverCardsSection = () => (
  <Section
    title="Migration hover cards"
    description="The collateral breakdown (Assets | CF) and the Deposit APY breakdown, with Aave Pro's styling. They show whatever they are given: until the data is wired, the /migrate page passes no CF values and no rewards, so neither the toggle nor the icon appears there. The tables below use mock rows."
  >
    <Specimen label="Collateral card, as designed — the toggle switches each card" fullWidth>
      <Box sx={GALLERY_SX}>
        <CollateralFrame caption="Assets" assets={SUPPORTED_COLLATERAL} initialMode="assets" />
        <CollateralFrame caption="CF" assets={FACTOR_DESIGN} initialMode="cf" />
      </Box>
    </Specimen>
    <Specimen label="Deposit APY card, as designed" fullWidth>
      <Frame caption="One reward">
        <RewardsBreakdownCard title="Deposit APY" {...DESIGN_REWARDS} />
      </Frame>
    </Specimen>
    <Specimen
      label="In the /migrate tables (mock rows) — hover the incentives icon and the Collateral and Borrowed icons"
      fullWidth
    >
      <Box sx={TABLES_SX}>
        <EarnPositionsTable positions={EARN_POSITIONS} />
        <BorrowPositionsTable positions={BORROW_POSITIONS} />
      </Box>
    </Specimen>
    <Specimen label="Collateral card playground" fullWidth>
      <CollateralPlayground />
    </Specimen>
    <Specimen label="Deposit APY playground" fullWidth>
      <RewardsPlayground />
    </Specimen>
    <Specimen label="Collateral card props (V4MigrationExposure)" fullWidth>
      <PropsTable rows={COLLATERAL_PROPS} />
    </Specimen>
    <Specimen label="Deposit APY props (V4MigrationRewards)" fullWidth>
      <PropsTable rows={REWARDS_PROPS} />
    </Specimen>
    <Specimen label="Table props for wiring" fullWidth>
      <PropsTable rows={TABLE_PROPS} />
    </Specimen>
  </Section>
);
