import { Trans } from '@lingui/macro';
import { useMediaQuery, useTheme } from '@mui/material';
import { useMemo, useState } from 'react';
import { mapAaveProtocolIncentives } from 'src/components/incentives/incentives.helper';
import { VariableAPYTooltip } from 'src/components/infoTooltips/VariableAPYTooltip';
import { TABLE_CARDS_BELOW } from 'src/components/lists/listBreakpoints';
import { ListColumn } from 'src/components/lists/ListColumn';
import { ListHeaderTitle } from 'src/components/lists/ListHeaderTitle';
import { ListHeaderWrapper } from 'src/components/lists/ListHeaderWrapper';

import { ReserveWithId } from '../../hooks/app-data-provider/useAppDataProvider';
import { useCurrentTimestamp } from '../../hooks/useCurrentTimestamp';
import { useDynamicBorrowCapResolver } from '../../hooks/useDynamicBorrowCap';
import { getInstantBorrowLiquidity, InstantBorrowLiquidityData } from './InstantBorrowLiquidity';
import { MarketAssetsListItem } from './MarketAssetsListItem';
import { MarketAssetsListItemLoader } from './MarketAssetsListItemLoader';
import { MarketAssetsListMobileItem } from './MarketAssetsListMobileItem';
import { MarketAssetsListMobileItemLoader } from './MarketAssetsListMobileItemLoader';

const listHeaders = [
  {
    title: <Trans>Asset</Trans>,
    sortKey: 'underlyingToken.symbol',
  },
  {
    title: <Trans>Total supplied</Trans>,
    sortKey: 'size.usd',
  },
  {
    title: <Trans>Supply APY</Trans>,
    sortKey: 'supplyInfo.apy.value',
  },
  {
    title: <Trans>Total borrowed</Trans>,
    sortKey: 'borrowInfo.total.usd',
  },
  {
    title: (
      <VariableAPYTooltip
        text={<Trans>Borrow APY, variable</Trans>}
        key="APY_list_variable_type"
        variant="subheader2"
      />
    ),
    sortKey: 'borrowInfo.apy.value',
  },
  {
    title: <Trans>Instant borrow liquidity</Trans>,
    sortKey: 'instantBorrowLiquidity',
  },
];

type MarketAssetsListProps = {
  reserves: ReserveWithId[];
  loading: boolean;
};
export type ReserveWithProtocolIncentives = ReserveWithId & {
  supplyProtocolIncentives: ReturnType<typeof mapAaveProtocolIncentives>;
  borrowProtocolIncentives: ReturnType<typeof mapAaveProtocolIncentives>;
  instantBorrowLiquidity?: InstantBorrowLiquidityData;
};

export default function MarketAssetsList({ reserves, loading }: MarketAssetsListProps) {
  const theme = useTheme();
  const isTableChangedToCards = useMediaQuery(theme.breakpoints.down(TABLE_CARDS_BELOW));
  const [sortName, setSortName] = useState('');
  const [sortDesc, setSortDesc] = useState(false);
  const now = useCurrentTimestamp(15) * 1000;
  const resolveDynamicCap = useDynamicBorrowCapResolver(now);
  const instantLiquidity = useMemo(
    () =>
      new Map(
        reserves.map((reserve) => [
          reserve.id,
          getInstantBorrowLiquidity(reserve, resolveDynamicCap(reserve)),
        ])
      ),
    [reserves, resolveDynamicCap]
  );
  const instantLiquidityUsd = (reserve: ReserveWithId) =>
    instantLiquidity
      .get(reserve.id)
      ?.summary.availableToBorrow.multipliedBy(reserve.usdExchangeRate)
      .toNumber() ?? 0;

  const sortedReserves = [...reserves].sort((a, b) => {
    if (!sortName) return 0;

    let aValue: number | string;
    let bValue: number | string;

    switch (sortName) {
      case 'underlyingToken.symbol':
        aValue = a.underlyingToken.symbol.toUpperCase();
        bValue = b.underlyingToken.symbol.toUpperCase();
        if (sortDesc) {
          return bValue < aValue ? -1 : 1;
        }
        return aValue < bValue ? -1 : 1;

      case 'size.usd':
        aValue = Number(a.size.usd) || 0;
        bValue = Number(b.size.usd) || 0;
        break;

      case 'supplyInfo.apy.value':
        aValue = Number(a.supplyInfo.apy.value) || 0;
        bValue = Number(b.supplyInfo.apy.value) || 0;
        break;

      case 'borrowInfo.total.usd':
        aValue = Number(a.borrowInfo?.total.usd) || 0;
        bValue = Number(b.borrowInfo?.total.usd) || 0;
        break;

      case 'borrowInfo.apy.value':
        aValue = Number(a.borrowInfo?.apy.value) || 0;
        bValue = Number(b.borrowInfo?.apy.value) || 0;
        break;

      case 'instantBorrowLiquidity':
        aValue = instantLiquidityUsd(a);
        bValue = instantLiquidityUsd(b);
        break;

      default:
        return 0;
    }

    return sortDesc
      ? (bValue as number) - (aValue as number)
      : (aValue as number) - (bValue as number);
  });
  const reservesWithIncentives: ReserveWithProtocolIncentives[] = sortedReserves.map((reserve) => ({
    ...reserve,
    supplyProtocolIncentives: mapAaveProtocolIncentives(reserve.incentives, 'supply'),
    borrowProtocolIncentives: mapAaveProtocolIncentives(reserve.incentives, 'borrow'),
    instantBorrowLiquidity: instantLiquidity.get(reserve.id),
  }));
  // Show loading state when loading
  if (loading) {
    return isTableChangedToCards ? (
      <>
        <MarketAssetsListMobileItemLoader />
        <MarketAssetsListMobileItemLoader />
        <MarketAssetsListMobileItemLoader />
      </>
    ) : (
      <>
        <MarketAssetsListItemLoader />
        <MarketAssetsListItemLoader />
        <MarketAssetsListItemLoader />
        <MarketAssetsListItemLoader />
      </>
    );
  }

  // Hide list when no results, via search term or if a market has all/no frozen/unfrozen assets
  if (reserves.length === 0) return null;

  return (
    <>
      {!isTableChangedToCards && (
        <ListHeaderWrapper px={5}>
          {listHeaders.map((col) => (
            <ListColumn
              isRow={col.sortKey === 'underlyingToken.symbol'}
              minWidth={col.sortKey === 'underlyingToken.symbol' ? 240 : undefined}
              maxWidth={col.sortKey === 'underlyingToken.symbol' ? 280 : undefined}
              key={col.sortKey}
            >
              <ListHeaderTitle
                sortName={sortName}
                sortDesc={sortDesc}
                setSortName={setSortName}
                setSortDesc={setSortDesc}
                sortKey={col.sortKey}
                source="Markets Page"
              >
                {col.title}
              </ListHeaderTitle>
            </ListColumn>
          ))}
          <ListColumn maxWidth={95} minWidth={95} />
        </ListHeaderWrapper>
      )}

      {reservesWithIncentives.map((reserve) =>
        isTableChangedToCards ? (
          <MarketAssetsListMobileItem {...reserve} key={reserve.id} />
        ) : (
          <MarketAssetsListItem {...reserve} key={reserve.id} />
        )
      )}
    </>
  );
}
