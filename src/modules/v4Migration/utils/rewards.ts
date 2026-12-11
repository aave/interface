import { RewardsBreakdown } from 'src/components/RewardsBreakdownCard';

import { V4SupplyReserve } from '../hooks/useV4Reserves';
import { getAssetIconSymbol } from '../V4MigrationPage/utils/positions';

/**
 * A V4 reserve's deposit rate taken apart, as Aave Pro shows it. Nothing when no reward campaign
 * is running there, which is when the rate is not marked.
 */
export const toRewardsBreakdown = (reserve: V4SupplyReserve): RewardsBreakdown | undefined =>
  reserve.rewards.length === 0
    ? undefined
    : {
        baseApy: reserve.supplyApy,
        underlyingApy: reserve.underlyingApy,
        rewards: reserve.rewards.map(({ id, token, name, iconUrl, apy, endDate, criteria }) => ({
          id,
          name,
          iconSymbol: token && getAssetIconSymbol(token),
          iconUrl,
          apy,
          endDate,
          criteria,
        })),
      };
