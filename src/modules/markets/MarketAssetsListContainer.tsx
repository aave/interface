import { API_ETH_MOCK_ADDRESS } from '@aave/contract-helpers';
import { t, Trans } from '@lingui/macro';
import { Box, Paper, useMediaQuery, useTheme } from '@mui/material';
import { useState } from 'react';
import { AssetsFilterBar } from 'src/components/AssetsFilterBar';
import { CONTENT_TOP_PADDING } from 'src/components/ContentContainer';
import { DisplaySettingsMenu } from 'src/components/DisplaySettingsMenu';
import { NoSearchResults } from 'src/components/NoSearchResults';
import { ReserveWithId, useAppDataContext } from 'src/hooks/app-data-provider/useAppDataProvider';
import { usePoolTokensBalance } from 'src/hooks/pool/usePoolTokensBalance';
import { useCoingeckoCategories } from 'src/hooks/useCoinGeckoCategories';
import { useFeatureFlags } from 'src/hooks/useFeatureFlags';
import MarketAssetsList from 'src/modules/markets/MarketAssetsList';
import { useRootStore } from 'src/store/root';
import { CustomMarket } from 'src/ui-config/marketsConfig';
import { GHO_MINTING_MARKETS, GHO_SYMBOL } from 'src/utils/ghoUtilities';
import { useShallow } from 'zustand/shallow';

import { isAssetHidden } from '../dashboard/lists/constants';
import { SavingsGhoBanner } from './Gho/GhoBanner';
import { MarketAssetsAccordion } from './MarketAssetsAccordion';
import { AssetCategory, matchesSelectedCategories } from './utils/assetCategories';
import { useV4Rates, V4Rates } from './utils/v4Rates';

function shouldDisplayGhoBanner(marketTitle: string, searchTerm: string): boolean {
  // GHO banner is only displayed on markets where new GHO is mintable (i.e. Ethereum)
  // If GHO is listed as a reserve, then it will be displayed in the normal market asset list
  if (!GHO_MINTING_MARKETS.includes(marketTitle)) {
    return false;
  }

  if (!searchTerm) {
    return true;
  }

  const normalizedSearchTerm = searchTerm.toLowerCase().trim();
  return (
    normalizedSearchTerm.length <= 3 && GHO_SYMBOL.toLowerCase().includes(normalizedSearchTerm)
  );
}

const NO_V4_RATES: Record<string, V4Rates> = {};

export const MarketAssetsListContainer = () => {
  const { data, isLoading, error } = useCoingeckoCategories();

  const { supplyReserves, loading } = useAppDataContext();

  const [account, currentMarket, currentMarketData, currentNetworkConfig] = useRootStore(
    useShallow((store) => [
      store.account,
      store.currentMarket,
      store.currentMarketData,
      store.currentNetworkConfig,
    ])
  );
  const { data: tokenBalances } = usePoolTokensBalance(currentMarketData);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategories, setSelectedCategories] = useState<AssetCategory[]>([]);
  const [inWalletOnly, setInWalletOnly] = useState(false);
  const [showV4Rates, setShowV4Rates] = useState(true);
  const { v4Migration } = useFeatureFlags();
  const allV4Rates = useV4Rates(currentMarketData.chainId);
  // Part of the V4 migration: with its flag off there are no rates, so the toggle hides too.
  const v4Rates = v4Migration ? allV4Rates : NO_V4_RATES;
  const visibleV4Rates = showV4Rates ? v4Rates : undefined;

  const { breakpoints } = useTheme();

  const sm = useMediaQuery(breakpoints.down('sm'));

  const displayGhoBanner = shouldDisplayGhoBanner(currentMarket, searchTerm);

  const [showLowLiquidityToggle, setShowLowLiquidityToggle] = useState(false);

  const heldAddresses = new Set(
    (tokenBalances ?? []).filter((b) => b.amount !== '0').map((b) => b.address)
  );

  // Native-asset reserves hold their balance under the mock ETH address, not their own.
  const heldInWallet = (res: ReserveWithId) =>
    heldAddresses.has(res.underlyingToken.address.toLowerCase()) ||
    (!!res.acceptsNative && heldAddresses.has(API_ETH_MOCK_ADDRESS.toLowerCase()));

  // Keyed off the same condition that renders the toggle, so disconnecting can't strand the filter.
  const inWalletActive = !!account && inWalletOnly;

  const baseFilteredData = supplyReserves
    // Filter out any hidden assets
    .filter((res) => !isAssetHidden(currentMarketData.market, res.underlyingToken.address))
    // filter out any that don't meet search term criteria
    .filter((res) => {
      if (!searchTerm) return true;
      const term = searchTerm.toLowerCase().trim();
      return (
        res.underlyingToken.symbol.toLowerCase().includes(term) ||
        res.underlyingToken.name.toLowerCase().includes(term) ||
        res.underlyingToken.address.toLowerCase().includes(term)
      );
    })
    // "In Wallet": only assets the user holds
    .filter((res) => !inWalletActive || heldInWallet(res))
    // Category filter (shared with the dashboard / staking asset lists)
    .filter((res) =>
      matchesSelectedCategories(
        res.underlyingToken.symbol,
        selectedCategories,
        data?.stablecoinSymbols,
        data?.ethCorrelatedSymbols
      )
    );

  // V3 Core on Ethereum hides assets under $1M supply; all other markets use $100k.
  const isEthereumCore = currentMarketData.market === CustomMarket.proto_mainnet_v3;
  const lowLiquidityThreshold = isEthereumCore ? 1_000_000 : 100_000;

  const filteredData = baseFilteredData
    // Add initial sorting by total supplied in USD descending
    .sort((a, b) => {
      const aValue = Number(a.size.usd) || 0;
      const bValue = Number(b.size.usd) || 0;
      return bValue - aValue;
    })
    // Transform the object for list to consume it
    .map((reserve) => ({
      ...reserve,
      ...(reserve.acceptsNative
        ? {
            underlyingToken: {
              ...reserve.underlyingToken,
              name: currentNetworkConfig.baseAssetSymbol, // e.g., "Ethereum"
              symbol: currentNetworkConfig.baseAssetSymbol, // e.g., "ETH"
              imageUrl: currentNetworkConfig.baseAssetSymbol.toLowerCase(), // This might need adjustment based on your icon system
            },
          }
        : {}),
    }));

  const frozenOrPausedReserves = filteredData.filter((r) => r.isFrozen || r.isPaused);
  const unfrozenReserves = filteredData.filter((r) => !r.isFrozen && !r.isPaused);

  // If every remaining asset is below the supply threshold, showing the
  // low-liquidity filter would leave the list empty, so show all assets instead.
  const hasHighLiquidityAssets = unfrozenReserves.some(
    (res) => Number(res.size.usd) >= lowLiquidityThreshold
  );

  // Filter out low-liquidity assets (below the threshold) unless toggle is enabled
  // (or unless all assets would otherwise be filtered out)
  const mainReserves = unfrozenReserves.filter(
    (res) =>
      showLowLiquidityToggle ||
      !hasHighLiquidityAssets ||
      Number(res.size.usd) >= lowLiquidityThreshold
  );

  // TODO: populate once deprecation logic exists; the section stays hidden while empty.
  const deprecatedReserves: ReserveWithId[] = [];

  const displaySettings = (
    <DisplaySettingsMenu
      isDefault={!showLowLiquidityToggle}
      onReset={() => setShowLowLiquidityToggle(false)}
      sections={[
        [
          {
            key: 'low-liquidity',
            label: isEthereumCore ? (
              <Trans>{'Show <$1M supply'}</Trans>
            ) : (
              <Trans>{'Show <$100k supply'}</Trans>
            ),
            ariaLabel: isEthereumCore
              ? t`show assets under 1M supply`
              : t`show assets under 100k supply`,
            tooltip: isEthereumCore ? (
              <Trans>Assets with less than $1M supplied are hidden by default.</Trans>
            ) : (
              <Trans>Assets with less than $100k supplied are hidden by default.</Trans>
            ),
            checked: showLowLiquidityToggle || !hasHighLiquidityAssets,
            onChange: setShowLowLiquidityToggle,
          },
        ],
      ]}
    />
  );

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: CONTENT_TOP_PADDING }}>
      {displayGhoBanner && <SavingsGhoBanner />}

      <AssetsFilterBar
        searchPlaceholder={sm ? 'Search asset' : 'Search asset name, symbol, or address'}
        onSearchTermChange={setSearchTerm}
        showV4Rates={
          Object.keys(v4Rates).length > 0
            ? { value: showV4Rates, onChange: setShowV4Rates }
            : undefined
        }
        inWallet={account ? { value: inWalletOnly, onChange: setInWalletOnly } : undefined}
        selectedCategories={selectedCategories}
        onCategoriesChange={setSelectedCategories}
        categoriesDisabled={isLoading || !!error}
        displaySettings={displaySettings}
      />

      {(loading || mainReserves.length > 0 || filteredData.length === 0) && (
        <Paper variant="table">
          <MarketAssetsList reserves={mainReserves} loading={loading} v4Rates={visibleV4Rates} />

          {/* Show no search results message if nothing hits in any list */}
          {!loading && filteredData.length === 0 && !displayGhoBanner && (
            <NoSearchResults
              searchTerm={searchTerm}
              subtitle={<Trans>We couldn&apos;t find any assets related to your search.</Trans>}
            />
          )}
        </Paper>
      )}

      {!loading && (
        <>
          <MarketAssetsAccordion
            title={<Trans>Restricted assets</Trans>}
            count={frozenOrPausedReserves.length}
            notice={
              <Trans>
                These assets are temporarily restricted. Supplying and borrowing are unavailable,
                but you can still repay and withdraw.
              </Trans>
            }
          >
            <MarketAssetsList
              reserves={frozenOrPausedReserves}
              loading={false}
              v4Rates={visibleV4Rates}
            />
          </MarketAssetsAccordion>

          <MarketAssetsAccordion
            title={<Trans>Deprecated</Trans>}
            count={deprecatedReserves.length}
            notice={
              <Trans>
                These assets are deprecated and no longer available to supply or borrow. You can
                still repay and withdraw.
              </Trans>
            }
          >
            <MarketAssetsList
              reserves={deprecatedReserves}
              loading={false}
              v4Rates={visibleV4Rates}
            />
          </MarketAssetsAccordion>
        </>
      )}
    </Box>
  );
};
