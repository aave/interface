import { useQuery } from '@tanstack/react-query';
import { gql, request } from 'graphql-request';

/**
 * The migration queries of the Aave V3 API, called directly until the Aave SDK ships them. The
 * documents and the hooks' names follow the SDK's (`@aave/react`), so moving to it is a change of
 * imports.
 *
 * The migration queries are only on the internal route: the public V3 API (api.v3.aave.com) does
 * not expose them.
 */
const MIGRATION_API_URL =
  process.env.NEXT_PUBLIC_AAVE_MIGRATION_API_URL || 'https://api.aave.com/internal/v3/graphql';

const SUPPLY_FIELDS = gql`
  fragment MigrationSupply on MigrationSupply {
    currency {
      ...Currency
    }
    amount {
      ...TokenAmount
    }
    isCollateral
  }
`;

const DEBT_FIELDS = gql`
  fragment MigrationDebt on MigrationDebt {
    currency {
      ...Currency
    }
    amount {
      ...TokenAmount
    }
  }
`;

const COMMON_FIELDS = gql`
  fragment Currency on Currency {
    address
    imageUrl
    name
    symbol
    decimals
    chainId
  }
  fragment DecimalValue on DecimalValue {
    raw
    decimals
    value
  }
  fragment PercentValue on PercentValue {
    raw
    decimals
    value
    formatted
  }
  fragment TokenAmount on TokenAmount {
    usdPerToken
    amount {
      ...DecimalValue
    }
    usd
  }
  ${SUPPLY_FIELDS}
  ${DEBT_FIELDS}
`;

const OPPORTUNITIES_QUERY = gql`
  query MigrationOpportunities($request: MigrationOpportunitiesRequest!) {
    value: migrationOpportunities(request: $request) {
      kind
      market {
        name
        chain {
          name
          icon
          chainId
          explorerUrl
          isTestnet
          nativeWrappedToken
        }
        address
        icon
      }
      supplies {
        ...MigrationSupply
      }
      debts {
        ...MigrationDebt
      }
      suppliedUsd
      borrowedUsd
      netBalanceUsd
      apy {
        ...PercentValue
      }
      borrowApy {
        ...PercentValue
      }
      yearlyEarningsUsd
      healthFactor
      targets {
        ...MigrationTarget
      }
      bestTarget {
        ...MigrationTarget
      }
    }
  }
  fragment MigrationTarget on MigrationTarget {
    spoke {
      address
      name
    }
    eligible
    criteria {
      criterion
      met
      assets
      reasons
    }
    apy {
      ...PercentValue
    }
    borrowApy {
      ...PercentValue
    }
    yearlyEarningsUsd
    healthFactor
    standaloneHealthFactor
  }
  ${COMMON_FIELDS}
`;

const PREVIEW_FIELDS = gql`
  fragment MigrationPreview on MigrationPreview {
    moving {
      supplies {
        ...MigrationSupply
      }
      debts {
        ...MigrationDebt
      }
      suppliedUsd
      borrowedUsd
      netBalanceUsd
    }
    source {
      current {
        ...MigrationSourceSide
      }
      after {
        ...MigrationSourceSide
      }
    }
    target {
      spoke {
        address
        name
      }
      status
      netBalanceUsd {
        ...MigrationUsdVariation
      }
      apy {
        ...MigrationPercentVariation
      }
      yearlyEarningsUsd {
        ...MigrationUsdVariation
      }
      movedApy {
        ...PercentValue
      }
      movedYearlyEarningsUsd
      collateralUsd {
        ...MigrationUsdVariation
      }
      netCollateralUsd {
        ...MigrationUsdVariation
      }
      debtUsd {
        ...MigrationUsdVariation
      }
      borrowApy {
        ...MigrationPercentVariation
      }
      borrowingPowerUsd {
        ...MigrationUsdVariation
      }
      healthFactor {
        current
        after
      }
      standaloneHealthFactor
      legs {
        currency {
          ...Currency
        }
        hub
        supplied {
          ...MigrationAmountVariation
        }
        suppliedUsd {
          ...MigrationUsdVariation
        }
        borrowed {
          ...MigrationAmountVariation
        }
        borrowedUsd {
          ...MigrationUsdVariation
        }
        isCollateral {
          current
          after
        }
      }
      hubs {
        address
        name
        externalCurator {
          name
          icon
        }
      }
    }
  }
  fragment MigrationSourceSide on MigrationSourceSide {
    supplies {
      ...MigrationSupply
    }
    debts {
      ...MigrationDebt
    }
    suppliedUsd
    borrowedUsd
    netBalanceUsd
    apy {
      ...PercentValue
    }
    borrowApy {
      ...PercentValue
    }
    yearlyEarningsUsd
    healthFactor
    availableBorrowsBase
    netCollateralBase
  }
  fragment MigrationUsdVariation on MigrationUsdVariation {
    current
    after
  }
  fragment MigrationPercentVariation on MigrationPercentVariation {
    current {
      ...PercentValue
    }
    after {
      ...PercentValue
    }
  }
  fragment MigrationAmountVariation on MigrationAmountVariation {
    current {
      ...DecimalValue
    }
    after {
      ...DecimalValue
    }
  }
  ${COMMON_FIELDS}
`;

const EARN_PREVIEW_QUERY = gql`
  query MigrationEarnPreview($request: MigrationEarnPreviewRequest!) {
    value: migrationEarnPreview(request: $request) {
      ...MigrationPreview
    }
  }
  ${PREVIEW_FIELDS}
`;

const BORROW_PREVIEW_QUERY = gql`
  query MigrationBorrowPreview($request: MigrationBorrowPreviewRequest!) {
    value: migrationBorrowPreview(request: $request) {
      ...MigrationPreview
    }
  }
  ${PREVIEW_FIELDS}
`;

const RATE_IMPACT_FIELDS = gql`
  fragment MigrationRateImpacts on MigrationPreview {
    target {
      status
    }
    sourceRateImpacts {
      ...MigrationRateImpact
    }
    targetRateImpacts {
      ...MigrationRateImpact
    }
  }
  fragment MigrationRateImpact on MigrationRateImpact {
    currency {
      symbol
    }
    hub
    supplyApy {
      ...RateImpactVariation
    }
    borrowApy {
      ...RateImpactVariation
    }
    utilization {
      ...RateImpactVariation
    }
    optimalUtilization {
      value
    }
  }
  fragment RateImpactVariation on MigrationPercentVariation {
    current {
      value
    }
    after {
      value
    }
  }
`;

const EARN_RATE_IMPACTS_QUERY = gql`
  query MigrationEarnRateImpacts($request: MigrationEarnPreviewRequest!) {
    value: migrationEarnPreview(request: $request) {
      ...MigrationRateImpacts
    }
  }
  ${RATE_IMPACT_FIELDS}
`;

const BORROW_RATE_IMPACTS_QUERY = gql`
  query MigrationBorrowRateImpacts($request: MigrationBorrowPreviewRequest!) {
    value: migrationBorrowPreview(request: $request) {
      ...MigrationRateImpacts
    }
  }
  ${RATE_IMPACT_FIELDS}
`;

const MIGRATE_POSITION_QUERY = gql`
  query MigratePosition($request: MigratePositionRequest!) {
    value: migratePosition(request: $request) {
      __typename
      ... on MigrationSignaturesRequired {
        plan
        signatures {
          purpose
          token
          typedData {
            ...MigrationTypedData
          }
        }
      }
      ... on MigrationSafeSignatureRequired {
        typedData {
          ...MigrationTypedData
        }
      }
      ... on TransactionRequest {
        to
        from
        data
        value
        chainId
        trackingId
      }
      ... on MigrationFlashLoanUnavailable {
        token
        required {
          raw
          decimals
          value
        }
        available {
          raw
          decimals
          value
        }
      }
    }
  }
  fragment MigrationTypedData on MigrationTypedData {
    types
    primaryType
    domain {
      name
      version
      chainId
      verifyingContract
    }
    message
  }
`;

/** Amounts and rates come as decimal strings: "0.05" is 5% for a rate. */
type Decimal = string;

interface DecimalValue {
  raw: string;
  decimals: number;
  value: Decimal;
}

interface PercentValue extends DecimalValue {
  formatted: Decimal;
}

interface Currency {
  address: string;
  imageUrl: string;
  name: string;
  symbol: string;
  decimals: number;
  chainId: number;
}

interface TokenAmount {
  usdPerToken: Decimal;
  amount: DecimalValue;
  usd: Decimal;
}

export interface MigrationSupply {
  currency: Currency;
  amount: TokenAmount;
  isCollateral: boolean;
}

export interface MigrationDebt {
  currency: Currency;
  amount: TokenAmount;
}

interface MigrationSpoke {
  address: string;
  name: string;
}

export interface MigrationTarget {
  spoke: MigrationSpoke;
  eligible: boolean;
  criteria: Array<{
    criterion: string;
    met: boolean;
    assets: string[];
    /** Why the criterion is not met. Empty when it is. */
    reasons: string[];
  }>;
  apy: PercentValue | null;
  borrowApy: PercentValue | null;
  yearlyEarningsUsd: Decimal | null;
  /** The spoke's health factor once the position has moved, counting what the wallet holds there. */
  healthFactor: Decimal | null;
  /** The moved position's health factor on its own, as a new position on the spoke. Null when the
   * move brings no debt. */
  standaloneHealthFactor: Decimal | null;
}

/** What a V3 position holds and earns; shared by an opportunity and each side of a preview. */
interface PositionFigures {
  supplies: MigrationSupply[];
  debts: MigrationDebt[];
  suppliedUsd: Decimal | null;
  borrowedUsd: Decimal | null;
  netBalanceUsd: Decimal | null;
  apy: PercentValue | null;
  borrowApy: PercentValue | null;
  yearlyEarningsUsd: Decimal | null;
  healthFactor: Decimal | null;
}

/** One V3 position that moves as a whole, with the V4 spokes it could move to. */
export interface MigrationOpportunity extends PositionFigures {
  kind: 'EARN' | 'BORROW';
  market: {
    name: string;
    chain: {
      name: string;
      icon: string;
      chainId: number;
      explorerUrl: string;
      isTestnet: boolean;
      nativeWrappedToken: string;
    };
    address: string;
    icon: string;
  };
  targets: MigrationTarget[];
  bestTarget: MigrationTarget | null;
}

interface MigrationSourceSide extends PositionFigures {
  availableBorrowsBase: Decimal | null;
  netCollateralBase: Decimal | null;
}

interface Variation<T> {
  current: T;
  after: T;
}

/** One position moved, in whole or in part, to one V4 spoke. */
export interface MigrationPreview {
  moving: Pick<
    PositionFigures,
    'supplies' | 'debts' | 'suppliedUsd' | 'borrowedUsd' | 'netBalanceUsd'
  >;
  source: Variation<MigrationSourceSide>;
  /** Every figure is null unless `status` is `PREVIEWED`. */
  target: {
    spoke: MigrationSpoke;
    status: 'PREVIEWED' | 'BLOCKED' | 'UNSUPPORTED';
    netBalanceUsd: Variation<Decimal> | null;
    apy: Variation<PercentValue> | null;
    yearlyEarningsUsd: Variation<Decimal> | null;
    /** What this move alone adds, as a rate on the balance it brings. */
    movedApy: PercentValue | null;
    /** A year at `movedApy` on the balance this move brings. */
    movedYearlyEarningsUsd: Decimal | null;
    collateralUsd: Variation<Decimal> | null;
    netCollateralUsd: Variation<Decimal> | null;
    debtUsd: Variation<Decimal> | null;
    borrowApy: Variation<PercentValue> | null;
    borrowingPowerUsd: Variation<Decimal> | null;
    healthFactor: Variation<Decimal | null> | null;
    /** The moved position's health factor on its own, leaving out what the wallet already holds
     * on the spoke. Null when the move brings no debt. */
    standaloneHealthFactor: Decimal | null;
    legs: Array<{
      currency: Currency;
      hub: string;
      supplied: Variation<DecimalValue>;
      suppliedUsd: Variation<Decimal> | null;
      borrowed: Variation<DecimalValue>;
      borrowedUsd: Variation<Decimal> | null;
      isCollateral: Variation<boolean>;
    }>;
    hubs: Array<{
      address: string;
      name: string;
      externalCurator: { name: string; icon: string } | null;
    }>;
  };
}

type RateVariation = Variation<{ value: Decimal } | null> | null;

/** How a move shifts one asset's pool, on the V3 market it leaves or the V4 hub it enters. */
export interface MigrationRateImpact {
  currency: { symbol: string };
  /** The V4 hub's address. Null on the V3 side. */
  hub: string | null;
  supplyApy: RateVariation;
  borrowApy: RateVariation;
  utilization: RateVariation;
  optimalUtilization: { value: Decimal } | null;
}

export interface MigrationRateImpacts {
  target: { status: MigrationPreview['target']['status'] };
  sourceRateImpacts: MigrationRateImpact[];
  targetRateImpacts: MigrationRateImpact[];
}

/** A whole-position preview to read the rate impacts from: an earn or a borrow one. */
export type MigrationRateImpactsRequest =
  | { kind: 'earn'; request: MigrationEarnPreviewRequest }
  | { kind: 'borrow'; request: MigrationBorrowPreviewRequest };

/** An EIP-712 document for the wallet to sign as it is. */
export interface MigrationTypedData {
  types: unknown;
  primaryType: string;
  // A Safe's domain carries neither name nor version.
  domain: {
    name: string | null;
    version: string | null;
    chainId: number;
    verifyingContract: string;
  };
  message: unknown;
}

/** What the user does next to migrate. */
export type MigrationExecutionPlan =
  | {
      __typename: 'MigrationSignaturesRequired';
      plan: string;
      signatures: Array<{ purpose: string; token: string | null; typedData: MigrationTypedData }>;
    }
  | { __typename: 'MigrationSafeSignatureRequired'; typedData: MigrationTypedData }
  | {
      __typename: 'TransactionRequest';
      to: string;
      from: string;
      data: string;
      value: string;
      chainId: number;
      /** A unique nonce to pass to `transactionTrack` once the transaction succeeds. */
      trackingId: string | null;
    }
  | {
      __typename: 'MigrationFlashLoanUnavailable';
      token: string;
      required: DecimalValue;
      available: DecimalValue;
    };

export interface MigrationMarketInput {
  address: string;
  chainId: number;
}

export interface MigrationOpportunitiesRequest {
  markets: MigrationMarketInput[];
  user: string;
}

export interface MigrationEarnPreviewRequest {
  user: string;
  market: MigrationMarketInput;
  currency: string;
  spoke: string;
  /** In whole tokens. Left out when `max` is true. */
  amount?: string;
  /** Previews moving the whole supply, as `migratePosition` moves it with `max`. */
  max?: boolean;
  useAsCollateral: boolean;
}

export interface MigrationBorrowPreviewRequest {
  user: string;
  market: MigrationMarketInput;
  spoke: string;
  /** Above 0 and up to 100, with at most two decimals. */
  percentage: string;
}

export interface MigratePositionRequest {
  user: string;
  market: MigrationMarketInput;
  spoke: string;
  position:
    | {
        earn: {
          currency: string;
          /** In whole tokens. Left out when `max` is true. */
          amount?: string;
          /** Moves the whole supply, with the interest it earns until the transaction executes. */
          max?: boolean;
          useAsCollateral: boolean;
        };
      }
    | { borrow: { percentage: string } };
  /** Omitted on the first call. On the next ones, the plan and what was signed so far. */
  signed?: { plan: string; signatures: string[]; safeSignature?: string };
}

const TRANSACTION_TRACK_MUTATION = gql`
  mutation TransactionTrack($input: TransactionTrackInput!) {
    value: transactionTrack(input: $input) {
      txHash
    }
  }
`;

export interface TransactionTrackInput {
  trackingId: string;
  txHash: string;
}

// The queries take their arguments as `request`, the tracking mutation as `input`.
const call = async <T>(
  document: string,
  variables: { request: object } | { input: object },
  signal?: AbortSignal
) => (await request<{ value: T }>({ url: MIGRATION_API_URL, document, variables, signal })).value;

const OPPORTUNITIES_KEY = ['v4Migration', 'opportunities'] as const;

/** Matches every user's opportunities, to mark them out of date once a migration is mined. */
export const migrationOpportunitiesKey = OPPORTUNITIES_KEY;

/** The user's V3 positions that can move to V4, read once for every screen that lists them. */
export const useMigrationOpportunities = (variables: MigrationOpportunitiesRequest) => {
  const { data, isLoading, error } = useQuery({
    queryKey: [...OPPORTUNITIES_KEY, variables],
    queryFn: ({ signal }) =>
      call<MigrationOpportunity[]>(OPPORTUNITIES_QUERY, { request: variables }, signal),
    staleTime: 30_000,
    // A screen that shows a migration's outcome still reads its position from here, and a
    // refetch behind its back would take a fully migrated position away from it.
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  return { data, loading: isLoading, error };
};

// A preview is never served from the cache: Migrate is only enabled on a fresh answer, and no
// data is returned while a new request loads.
const PREVIEW_OPTIONS = { staleTime: 0, gcTime: 0, refetchOnWindowFocus: false } as const;

export const useMigrationEarnPreview = (variables: MigrationEarnPreviewRequest) => {
  const { data, isLoading, error } = useQuery({
    queryKey: ['v4Migration', 'earnPreview', variables],
    queryFn: ({ signal }) =>
      call<MigrationPreview>(EARN_PREVIEW_QUERY, { request: variables }, signal),
    ...PREVIEW_OPTIONS,
  });
  return { data, loading: isLoading, error };
};

export const useMigrationBorrowPreview = (variables: MigrationBorrowPreviewRequest) => {
  const { data, isLoading, error } = useQuery({
    queryKey: ['v4Migration', 'borrowPreview', variables],
    queryFn: ({ signal }) =>
      call<MigrationPreview>(BORROW_PREVIEW_QUERY, { request: variables }, signal),
    ...PREVIEW_OPTIONS,
  });
  return { data, loading: isLoading, error };
};

/** Development only: how the move a preview describes shifts the rates of the pools it touches. */
export const useMigrationRateImpacts = ({
  kind,
  request: variables,
}: MigrationRateImpactsRequest) => {
  const { data, isLoading, error } = useQuery({
    queryKey: ['v4Migration', 'rateImpacts', kind, variables],
    queryFn: ({ signal }) =>
      call<MigrationRateImpacts>(
        kind === 'earn' ? EARN_RATE_IMPACTS_QUERY : BORROW_RATE_IMPACTS_QUERY,
        { request: variables },
        signal
      ),
    staleTime: 30_000,
    refetchOnWindowFocus: false,
  });
  return { data, loading: isLoading, error };
};

/**
 * Asks for the next step of a migration. Call it again after each signing step, until it answers
 * the transaction to send.
 */
export const migratePosition = (variables: MigratePositionRequest) =>
  call<MigrationExecutionPlan>(MIGRATE_POSITION_QUERY, { request: variables });

/** Tells the backend a migration transaction succeeded. */
export const transactionTrack = (input: TransactionTrackInput) =>
  call<{ txHash: string }>(TRANSACTION_TRACK_MUTATION, { input });
