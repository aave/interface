import { SwapProvider } from 'src/components/transactions/Swap/types';
import { MigrationSupplyException } from 'src/store/v3MigrationSlice';

import { MarketDataType } from './marketsConfig';
import { TokenInfo } from './TokenList';

export const queryKeysFactory = {
  governance: ['governance'] as const,
  staking: ['staking'] as const,
  pool: ['pool'] as const,
  // Backend reads of pool state, refreshed with the RPC ones and again once a tx is indexed.
  sdkPool: ['pool', 'sdk'] as const,
  incentives: ['incentives'] as const,
  gho: ['gho'] as const,
  umbrella: ['umbrella'] as const,
  market: (marketData: MarketDataType) => [
    marketData.chainId,
    !!marketData.isFork,
    marketData.market,
  ],
  user: (user: string) => [user],
  reserveOracle: (chainId: number, market: string, underlyingToken: string) => [
    'reserveOracle',
    chainId,
    market,
    underlyingToken,
  ],
  powers: (user: string, chainId: number, blockHash?: string) => [
    ...queryKeysFactory.governance,
    ...queryKeysFactory.user(user),
    chainId,
    'powers',
    blockHash,
  ],
  voteOnProposal: (user: string, proposalId: number, marketData: MarketDataType) => [
    ...queryKeysFactory.governance,
    ...queryKeysFactory.user(user),
    ...queryKeysFactory.market(marketData),
    proposalId,
    'voteOnProposal',
  ],
  votingPowerAt: (user: string, blockHash: string, votingAssets: string[]) => [
    ...queryKeysFactory.governance,
    ...queryKeysFactory.user(user),
    ...votingAssets,
    blockHash,
    'votingPowerAt',
  ],
  governanceRepresentatives: (user: string) => [
    ...queryKeysFactory.governance,
    ...queryKeysFactory.user(user),
    'representatives',
  ],
  governanceTokens: (user: string, marketData: MarketDataType) => [
    ...queryKeysFactory.governance,
    ...queryKeysFactory.user(user),
    ...queryKeysFactory.market(marketData),
    'governanceTokens',
  ],
  governanceCache: ['governance', 'cache'] as const,
  governanceCacheProposals: (stateFilter?: string) => [
    ...queryKeysFactory.governanceCache,
    'proposals',
    stateFilter ?? 'all',
  ],
  governanceCacheSearch: (query: string) => [...queryKeysFactory.governanceCache, 'search', query],
  governanceCacheProposalDetail: (proposalId: number, user?: string) => [
    ...queryKeysFactory.governanceCache,
    'detail',
    proposalId,
    user ?? 'anonymous',
  ],
  governanceCacheVotes: (proposalId: number, support?: boolean) => [
    ...queryKeysFactory.governanceCache,
    'votes',
    proposalId,
    support ?? 'all',
  ],
  governanceCachePayloads: (proposalId: number) => [
    ...queryKeysFactory.governanceCache,
    'payloads',
    proposalId,
  ],
  governanceCacheVotingConfig: (accessLevel: number) => [
    ...queryKeysFactory.governanceCache,
    'voting-config',
    accessLevel,
  ],
  governanceCacheVotersEns: (proposalId: number, addresses: string[]) => [
    ...queryKeysFactory.governanceCache,
    'voters-ens',
    proposalId,
    ...addresses,
  ],
  transactionHistory: (user: string, marketData: MarketDataType) => [
    ...queryKeysFactory.user(user),
    ...queryKeysFactory.market(marketData),
    'transactionHistory',
  ],
  poolTokens: (user: string, marketData: MarketDataType) => [
    ...queryKeysFactory.pool,
    ...queryKeysFactory.user(user),
    ...queryKeysFactory.market(marketData),
    'poolTokens',
  ],
  poolReservesDataHumanized: (marketData: MarketDataType) => [
    ...queryKeysFactory.pool,
    ...queryKeysFactory.market(marketData),
    'poolReservesDataHumanized',
  ],
  userPoolReservesDataHumanized: (user: string, marketData: MarketDataType) => [
    ...queryKeysFactory.pool,
    ...queryKeysFactory.user(user),
    ...queryKeysFactory.market(marketData),
    'userPoolReservesDataHumanized',
  ],
  generalStakeUiData: (marketData: MarketDataType, stakedTokens: string[], oracles: string[]) => [
    ...queryKeysFactory.staking,
    ...queryKeysFactory.market(marketData),
    stakedTokens,
    oracles,
    'generalStakeUiData',
  ],
  userStakeUiData: (
    user: string,
    marketData: MarketDataType,
    stakedAssets: string[],
    oracles: string[]
  ) => [
    ...queryKeysFactory.staking,
    ...queryKeysFactory.user(user),
    ...queryKeysFactory.market(marketData),
    stakedAssets,
    oracles,
    'userStakeUiData',
  ],
  swapQuote: (
    chainId: number,
    provider: SwapProvider,
    amount: string,
    requiresQuoteInverted: boolean,
    srcToken: string,
    destToken: string,
    user: string,
    market?: string,
    selectedSlippage?: string,
    leverageMultiplier?: string,
    swapType?: string,
    side?: string
  ) => [
    ...queryKeysFactory.user(user),
    chainId,
    provider,
    amount,
    requiresQuoteInverted,
    srcToken,
    destToken,
    market,
    selectedSlippage,
    leverageMultiplier,
    swapType,
    side,
    'swapQuote',
  ],
  swapUsdPrice: (chainId: number, token: string) => [chainId, token, 'swapUsdPrice'],
  swapHealthFactorPreview: (user: string, inputs: unknown[]) => [
    ...queryKeysFactory.user(user),
    ...inputs,
    'swapHealthFactorPreview',
  ],
  gasPrices: (chainId: number) => [chainId, 'gasPrices'],
  poolReservesIncentiveDataHumanized: (marketData: MarketDataType) => [
    ...queryKeysFactory.pool,
    ...queryKeysFactory.incentives,
    ...queryKeysFactory.market(marketData),
    'poolReservesIncentiveDataHumanized',
  ],
  userPoolReservesIncentiveDataHumanized: (user: string, marketData: MarketDataType) => [
    ...queryKeysFactory.pool,
    ...queryKeysFactory.incentives,
    ...queryKeysFactory.market(marketData),
    ...queryKeysFactory.user(user),
    'userPoolReservesIncentiveDataHumanized',
  ],
  ghoReserveData: (marketData: MarketDataType) => [
    ...queryKeysFactory.gho,
    ...queryKeysFactory.market(marketData),
    'ghoReserveData',
  ],
  ghoUserReserveData: (user: string, marketData: MarketDataType) => [
    ...queryKeysFactory.gho,
    ...queryKeysFactory.user(user),
    ...queryKeysFactory.market(marketData),
    'ghoUserReserveData',
  ],
  poolApprovedAmount: (user: string, token: string, marketData: MarketDataType) => [
    ...queryKeysFactory.pool,
    ...queryKeysFactory.user(user),
    ...queryKeysFactory.market(marketData),
    token,
    'poolApprovedAmount',
  ],
  approvedAmount: (user: string, token: string, spender: string, chainId: number) => [
    ...queryKeysFactory.user(user),
    chainId,
    token,
    spender,
    'approvedAmount',
  ],
  tokenPowers: (user: string, token: string, chainId: number) => [
    ...queryKeysFactory.user(user),
    token,
    chainId,
    'tokenPowers',
  ],
  tokenDelegatees: (user: string, token: string, chainId: number) => [
    ...queryKeysFactory.user(user),
    token,
    chainId,
    'tokenDelegatees',
  ],
  getGhoBridgeBalances: (user: string, chainId: number) => [
    ...queryKeysFactory.gho,
    ...queryKeysFactory.user(user),
    chainId,
    'getGhoBridgeBalances',
  ],
  migrationExceptions: (
    suplies: MigrationSupplyException[],
    marketFrom: MarketDataType,
    marketTo: MarketDataType
  ) => [
    ...suplies.map((supply) => supply.underlyingAsset),
    ...queryKeysFactory.market(marketFrom),
    ...queryKeysFactory.market(marketTo),
  ],
  tokensBalance: (tokenList: TokenInfo[], chainId: number, user: string) => [
    ...queryKeysFactory.user(user),
    tokenList.map((elem) => elem.address),
    chainId,
    'tokensBalance',
  ],
  poolEModes: (marketData: MarketDataType) => [
    ...queryKeysFactory.pool,
    ...queryKeysFactory.market(marketData),
    'poolEModes',
  ],
  umbrellaStakeData: (marketData: MarketDataType) => [
    ...queryKeysFactory.umbrella,
    ...queryKeysFactory.market(marketData),
    'stakeData',
  ],
  umbrellaStakeUserData: (user: string, marketData: MarketDataType) => [
    ...queryKeysFactory.umbrella,
    ...queryKeysFactory.user(user),
    ...queryKeysFactory.market(marketData),
    'userStakeData',
  ],
};

export const POLLING_INTERVAL = 60000;
