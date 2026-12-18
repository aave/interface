import { Trans } from '@lingui/macro';
import { Box } from '@mui/material';
import { useState } from 'react';
import { EmptyStatePaper } from 'src/components/EmptyStatePaper';
import { NoSearchResults } from 'src/components/NoSearchResults';
import { SearchInput } from 'src/components/SearchInput';

import { searchMarketsPlaceholder } from '../../../utils/copy';
import { V4MigrationHubCard } from '../../../V4MigrationHubCard';
import { BorrowMarket } from '../../utils/markets';

const LIST_SX = { display: 'flex', flexDirection: 'column', gap: '1.5rem' } as const;

const LOADING_CARDS = 3;

interface SelectBorrowMarketProps {
  chainId: number;
  /** Missing while the position is loading. */
  markets?: BorrowMarket[];
  onSelect: (market: BorrowMarket) => void;
}

/** First step of the borrow flow: the V4 markets the position can move to, unavailable ones left out. */
export const SelectBorrowMarket = ({ chainId, markets, onSelect }: SelectBorrowMarketProps) => {
  const [searchTerm, setSearchTerm] = useState('');

  const term = searchTerm.trim().toLowerCase();
  const matching = (markets ?? []).filter((market) => market.name.toLowerCase().includes(term));

  const renderMarket = (market: BorrowMarket) => (
    <V4MigrationHubCard
      key={market.id}
      side="borrow"
      chainId={chainId}
      marketName={market.name}
      hubName=""
      hubNames={market.hubs.map((hub) => hub.name)}
      curators={market.hubs.flatMap((hub) => (hub.curator ? [hub.curator] : []))}
      apy={market.apy}
      withoutHistory
      bestApy={market.best}
      unavailable={market.unavailable}
      unavailableReason={market.unavailableReason}
      unavailableDebug={market.unavailableDebug}
      healthFactor={market.healthFactor}
      onClick={market.unavailable ? undefined : () => onSelect(market)}
    />
  );

  return (
    <Box sx={LIST_SX}>
      <SearchInput
        size="large"
        placeholder={searchMarketsPlaceholder()}
        onSearchTermChange={setSearchTerm}
        wrapperSx={{ width: '100%' }}
      />
      {!markets ? (
        Array.from({ length: LOADING_CARDS }, (_, index) => (
          <V4MigrationHubCard
            key={index}
            loading
            withoutHistory
            side="borrow"
            chainId={chainId}
            marketName=""
            hubName=""
            apy={0}
          />
        ))
      ) : markets.length === 0 ? (
        <EmptyStatePaper
          title={<Trans>No markets available</Trans>}
          description={<Trans>No Aave V4 market can take this position right now.</Trans>}
        />
      ) : matching.length === 0 ? (
        <NoSearchResults searchTerm={searchTerm} />
      ) : (
        matching.map(renderMarket)
      )}
    </Box>
  );
};
