import { useRootStore } from 'src/store/root';

import { useExtendedUserSummariesAndIncentives } from '../pool/useExtendedUserSummaryAndIncentives';
import { usePoolsFormattedReserves } from '../pool/usePoolFormattedReserves';
import { useAppDataContext } from './useAppDataProvider';

/**
 * The user and reserves for RewardsController claims. The backend has no claimable rewards, so
 * on markets it serves these still come from the RPC reads.
 */
export const useClaimableRewardsData = (enabled = true) => {
  const currentMarketData = useRootStore((store) => store.currentMarketData);
  const { user, reserves, servedByBackend } = useAppDataContext();
  const rpcMarkets = servedByBackend && enabled ? [currentMarketData] : [];
  const rpcUser = useExtendedUserSummariesAndIncentives(rpcMarkets)[0];
  const rpcReserves = usePoolsFormattedReserves(rpcMarkets)[0];
  if (!servedByBackend) return { user, reserves };
  return { user: rpcUser?.data, reserves: rpcReserves?.data ?? [] };
};
