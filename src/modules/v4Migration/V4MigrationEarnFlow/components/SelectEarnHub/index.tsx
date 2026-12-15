import { Trans } from '@lingui/macro';
import { Box, Button } from '@mui/material';
import { useMemo, useState } from 'react';
import { AssetListGroup } from 'src/components/AssetListItem';
import { EmptyStatePaper } from 'src/components/EmptyStatePaper';
import { FilterDropdown, FilterOption } from 'src/components/FilterDropdown';
import { NoSearchResults } from 'src/components/NoSearchResults';
import { TokenIcon } from 'src/components/primitives/TokenIcon';
import { SearchInput } from 'src/components/SearchInput';

import { useV4SupplyApyHistory, V4ExposureAsset } from '../../../hooks/useV4Reserves';
import {
  COLLATERAL_EXPOSURE_FILTER,
  HUB_PICKER,
  searchEarnHubsPlaceholder,
} from '../../../utils/copy';
import { toRewardsBreakdown } from '../../../utils/rewards';
import { V4MigrationHubCard } from '../../../V4MigrationHubCard';
import { getAssetIconSymbol } from '../../../V4MigrationPage/utils/positions';
import { EarnHub } from '../../utils/hubs';

const LIST_SX = { display: 'flex', flexDirection: 'column', gap: '1.5rem' } as const;

const CONTROLS_SX = { display: 'flex', flexDirection: 'column', gap: '0.75rem' } as const;

const OPTION_ICON_SX = { fontSize: 20, flexShrink: 0 } as const;

/** Every asset behind any of the hubs, once each, by symbol. */
const toExposureOptions = (hubs: EarnHub[]): FilterOption[] => {
  const assets = new Map<string, V4ExposureAsset>();
  for (const hub of hubs) {
    for (const asset of hub.reserve?.exposure ?? []) {
      if (!assets.has(asset.symbol)) assets.set(asset.symbol, asset);
    }
  }
  return [...assets.values()]
    .sort((a, b) => a.symbol.localeCompare(b.symbol))
    .map((asset) => ({
      id: asset.symbol,
      label: asset.name,
      trailingLabel: asset.symbol,
      icon: <TokenIcon symbol={getAssetIconSymbol(asset)} sx={OPTION_ICON_SX} />,
    }));
};

const isExposedTo = (hub: EarnHub, symbols: string[]) =>
  !symbols.length || !!hub.reserve?.exposure.some((asset) => symbols.includes(asset.symbol));

const LOADING_CARDS = 3;

const EarnHubCard = ({
  chainId,
  hub,
  onSelect,
}: {
  chainId: number;
  hub: EarnHub;
  onSelect: (hub: EarnHub) => void;
}) => {
  const { reserve } = hub;
  const history = useV4SupplyApyHistory(reserve?.id);

  return (
    <V4MigrationHubCard
      chainId={chainId}
      hubName={hub.name}
      curators={reserve?.curator ? [reserve.curator] : undefined}
      apy={hub.apy}
      apyAverage={reserve?.supplyApyAverage}
      apyHistory={history.data}
      historyLoading={history.isLoading}
      rewards={reserve && toRewardsBreakdown(reserve, chainId)}
      bestApy={hub.bestApy}
      unavailable={hub.unavailable}
      unavailableReason={hub.unavailableReason}
      unavailableDebug={hub.unavailableDebug}
      totalDepositsUSD={reserve?.suppliedUSD}
      backingCollateral={reserve?.exposure}
      assetSymbol={reserve?.symbol}
      onClick={hub.unavailable ? undefined : () => onSelect(hub)}
    />
  );
};

interface SelectEarnHubProps {
  chainId: number;
  /** Missing while the position is loading. */
  hubs?: EarnHub[];
  onSelect: (hub: EarnHub) => void;
}

/** First step of the earn flow: the V4 hubs the position can move to. */
export const SelectEarnHub = ({ chainId, hubs, onSelect }: SelectEarnHubProps) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [exposure, setExposure] = useState<string[]>([]);
  const exposureOptions = useMemo(() => toExposureOptions(hubs ?? []), [hubs]);
  const filtered = exposure.length > 0;

  const term = searchTerm.trim().toLowerCase();
  const matching = (hubs ?? []).filter(
    (hub) => hub.name.toLowerCase().includes(term) && isExposedTo(hub, exposure)
  );
  const available = matching.filter((hub) => !hub.unavailable);
  const unavailable = matching.filter((hub) => hub.unavailable);

  const renderHub = (hub: EarnHub) => (
    <EarnHubCard key={hub.id} chainId={chainId} hub={hub} onSelect={onSelect} />
  );

  return (
    <Box sx={LIST_SX}>
      <Box sx={CONTROLS_SX}>
        <SearchInput
          size="large"
          placeholder={searchEarnHubsPlaceholder()}
          onSearchTermChange={setSearchTerm}
          wrapperSx={{ width: '100%' }}
        />
        {exposureOptions.length > 0 && (
          <FilterDropdown
            label={COLLATERAL_EXPOSURE_FILTER.label()}
            options={exposureOptions}
            selected={exposure}
            onChange={setExposure}
            search={COLLATERAL_EXPOSURE_FILTER.search()}
          />
        )}
      </Box>
      {!hubs ? (
        Array.from({ length: LOADING_CARDS }, (_, index) => (
          <V4MigrationHubCard key={index} loading chainId={chainId} hubName="" apy={0} />
        ))
      ) : hubs.length === 0 ? (
        <EmptyStatePaper
          title={<Trans>No hubs for this asset</Trans>}
          description={<Trans>No Aave V4 hub lists this asset yet.</Trans>}
        />
      ) : matching.length === 0 ? (
        <NoSearchResults
          searchTerm={searchTerm}
          subtitle={filtered ? COLLATERAL_EXPOSURE_FILTER.empty : undefined}
        >
          {filtered && (
            <Button variant="tertiary" onClick={() => setExposure([])}>
              <Trans>Reset filters</Trans>
            </Button>
          )}
        </NoSearchResults>
      ) : (
        <>
          {available.map(renderHub)}
          {unavailable.length > 0 && (
            <Box sx={{ pt: '1.125rem' }}>
              <AssetListGroup
                label={HUB_PICKER.unavailableHubs}
                tooltip={HUB_PICKER.unavailableHubsTooltip}
              >
                <Box sx={{ ...LIST_SX, mt: '1.625rem' }}>{unavailable.map(renderHub)}</Box>
              </AssetListGroup>
            </Box>
          )}
        </>
      )}
    </Box>
  );
};
