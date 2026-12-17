import { Trans } from '@lingui/macro';
import { Box, Button, CircularProgress, Switch, Tooltip, Typography } from '@mui/material';
import { BigNumber } from 'bignumber.js';
import { ReactNode, useEffect, useState } from 'react';
import { AssetGroup } from 'src/components/AssetGroup';
import { CuratorNames } from 'src/components/CuratorBy';
import { DynamicCard } from 'src/components/DynamicCard';
import { DescriptionItem } from 'src/components/DynamicCard/DescriptionItem';
import { EmptyStatePaper } from 'src/components/EmptyStatePaper';
import { HealthFactorNumber } from 'src/components/HealthFactorNumber';
import { CheckIcon } from 'src/components/icons/CheckIcon';
import { CloseIcon } from 'src/components/icons/CloseIcon';
import { getAaveProEarnUrl, getAaveProPositionUrl } from 'src/components/MarketSwitcher';
import { Link, ROUTES } from 'src/components/primitives/Link';
import { SelectTargetModal } from 'src/components/SelectTargetModal';
import { TokenAmountInput } from 'src/components/TokenAmountInput';
import { useDebouncedValue } from 'src/hooks/useDebouncedValue';
import { useWeb3Context } from 'src/libs/hooks/useWeb3Context';

import { FlashLoanUnavailableError, useMigration } from '../../../hooks/useMigration';
import {
  MigrationOpportunity,
  MigrationPreview,
  useMigrationEarnPreview,
} from '../../../hooks/useMigrationApi';
import {
  earnMigrationGas,
  useApprovesPositionManagers,
} from '../../../hooks/useMigrationNetworkFee';
import { useSignsWithOwnKey } from '../../../hooks/useSignsWithOwnKey';
import { useV4UserPositions, useV4UserSupplies } from '../../../hooks/useV4Reserves';
import {
  collateralExposureRow,
  EXPOSURE_CARD,
  HUB_PICKER,
  hubTitle,
  MARKET_PICKER,
  marketTitle,
  MIGRATE_AMOUNT,
  MIGRATE_FLOW,
  MIGRATION_TX_BUTTONS,
  PREVIEW_ROWS,
  PREVIEW_TITLES,
  searchEarnHubsPlaceholder,
  searchMarketsPlaceholder,
} from '../../../utils/copy';
import { change, healthFactor, pct, usd } from '../../../utils/previewCells';
import { toRewardsBreakdown } from '../../../utils/rewards';
import { V4MigrationExposure } from '../../../V4MigrationExposure';
import { V4MigrationNetworkFee } from '../../../V4MigrationNetworkFee';
import { ShowChangesContext } from '../../../V4MigrationPage/components/ValueChange';
import {
  getMigrationMarketData,
  getMigrationMarketTitle,
} from '../../../V4MigrationPage/utils/markets';
import {
  getAssetIconSymbol,
  getHubDisplayName,
  getMarketDisplayName,
} from '../../../V4MigrationPage/utils/positions';
import { V4MigrationPoweredBy } from '../../../V4MigrationPoweredBy';
import { V4MigrationPreview, V4MigrationPreviewRow } from '../../../V4MigrationPreview';
import { PositionName } from '../../../V4MigrationPreview/components/PositionName';
import { V3CollateralExposure } from '../../../V4MigrationPreview/components/V3CollateralExposure';
import { PreviewDisplayMenu, usePreviewDisplay } from '../../../V4MigrationPreview/display';
import { V4MigrationRewards } from '../../../V4MigrationRewards';
import { EarnHub, EarnMarket } from '../../utils/hubs';
import { EarnMigrationStatus } from '../EarnMigrationStatus';

type Supply = MigrationOpportunity['supplies'][number];

const STACK_SX = { display: 'flex', flexDirection: 'column', gap: '1.5rem' } as const;

const PREVIEW_SX = { mt: '0.25rem' } as const;

const BUTTON_ROW_SX = { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' } as const;

const PREVIEW_DEBOUNCE_MS = 400;

const MAX_EXPOSURE_ASSETS = 4;

// MUI fades a disabled switch's track to 12%, which on a light card leaves a white thumb on white.
const DISABLED_SWITCH_SX = {
  '& .MuiSwitch-switchBase.Mui-disabled + .MuiSwitch-track': { opacity: 1 },
} as const;

const COLLATERAL_STATE_SX = { display: 'flex', fontSize: 20, color: 'fg-1' } as const;

/** Whether the supply is collateral on V3: a tick when it is, a cross when it is not. */
const V3CollateralState = ({ isCollateral }: { isCollateral: boolean }) => (
  <Box
    role="img"
    aria-label={PREVIEW_ROWS.useAsCollateral.v3State(isCollateral)}
    sx={COLLATERAL_STATE_SX}
  >
    {isCollateral ? <CheckIcon fontSize="inherit" /> : <CloseIcon fontSize="inherit" />}
  </Box>
);

const previewRows = ({
  opportunity,
  supply,
  hub,
  preview,
  loading,
  useAsCollateral,
  includeExisting,
  collateralSwitch,
  onChangeHub,
}: {
  opportunity: MigrationOpportunity;
  supply: Supply;
  hub: EarnHub;
  preview?: MigrationPreview;
  loading: boolean;
  useAsCollateral: boolean;
  /** Whether the V4 side counts what the wallet already holds where the supply lands. */
  includeExisting: boolean;
  collateralSwitch: ReactNode;
  onChangeHub?: () => void;
}): V4MigrationPreviewRow[] => {
  const source = preview?.source;
  const target = preview?.target;
  // With the whole supply moved nothing is left on V3, which the API reports as no APY at all. It
  // reads as zero there, as the balance and earnings do.
  const v3Emptied = !!source && !source.after.supplies.length && !source.after.debts.length;
  const v3After = (value: string | null) => value ?? (v3Emptied ? '0' : null);
  const curators = (target?.hubs ?? [])
    .map((targetHub) => targetHub.externalCurator)
    .filter((curator): curator is NonNullable<typeof curator> => !!curator)
    .map(({ name, icon }) => ({ name, icon }));
  // The V4 side starts from what the wallet already holds on the spoke: nothing, for most.
  const fromZero = (variation: { current: string | null; after: string | null } | undefined) =>
    variation && { current: variation.current ?? '0', after: variation.after };
  // Before and after on V4, or only what the move adds there.
  const v4Usd = (variation: { current: string | null; after: string | null } | null | undefined) =>
    includeExisting
      ? change(fromZero(variation ?? undefined), 'usd')
      : variation?.after == null
      ? undefined
      : usd(Number(variation.after) - Number(variation.current ?? 0));
  const v3Market = getMigrationMarketData(opportunity.market);
  const exposure = hub.reserve?.exposure ?? [];

  return [
    {
      id: 'useAsCollateral',
      label: PREVIEW_ROWS.useAsCollateral.label,
      tooltip: PREVIEW_ROWS.useAsCollateral.tooltip,
      v3: <V3CollateralState isCollateral={supply.isCollateral} />,
      v4: collateralSwitch,
    },
    {
      id: 'market',
      ...PREVIEW_ROWS.market,
      v3: marketTitle(getMigrationMarketTitle(opportunity.market)),
      // As collateral the supply joins a market's position, so the market is what is named and
      // what is changed.
      v4: (
        <PositionName
          hubName={hub.name}
          marketName={useAsCollateral ? hub.spokeName : undefined}
          onClick={onChangeHub}
        />
      ),
    },
    {
      id: 'curator',
      ...PREVIEW_ROWS.curator,
      v4: curators.length ? <CuratorNames curators={curators} /> : undefined,
      loading,
    },
    {
      id: 'netBalance',
      ...PREVIEW_ROWS.netBalance,
      v3: change(
        source && {
          current: source.current.netBalanceUsd,
          after: v3After(source.after.netBalanceUsd),
        },
        'usd'
      ),
      v4: v4Usd(target?.netBalanceUsd),
      loading,
    },
    {
      // As collateral the supply joins the user's position on the spoke, and the API then reports
      // that whole position's APY rather than the deposit's own.
      id: 'apy',
      ...(useAsCollateral ? PREVIEW_ROWS.positionApy : PREVIEW_ROWS.earnApy),
      v3: change(
        source && {
          current: source.current.apy?.value ?? null,
          after: v3After(source.after.apy?.value ?? null),
        },
        'percent'
      ),
      v4: !includeExisting
        ? target?.movedApy
          ? pct(Number(target.movedApy.value))
          : undefined
        : change(
            fromZero(
              target?.apy
                ? {
                    current: target.apy.current?.value ?? null,
                    after: target.apy.after?.value ?? null,
                  }
                : undefined
            ),
            'percent'
          ),
      loading,
    },
    {
      id: 'earnings',
      ...PREVIEW_ROWS.earnEarnings,
      v3: change(
        source && {
          current: source.current.yearlyEarningsUsd,
          after: v3After(source.after.yearlyEarningsUsd),
        },
        'usd'
      ),
      v4: includeExisting
        ? v4Usd(target?.yearlyEarningsUsd)
        : target?.movedYearlyEarningsUsd != null
        ? usd(Number(target.movedYearlyEarningsUsd))
        : undefined,
      loading,
    },
    ...(useAsCollateral
      ? [
          {
            id: 'collateralValue',
            ...PREVIEW_ROWS.collateralValue,
            v4: includeExisting
              ? change(target?.collateralUsd ?? undefined, 'usd')
              : v4Usd(target?.collateralUsd),
            loading,
          },
          {
            id: 'borrowingPower',
            ...PREVIEW_ROWS.borrowingPower,
            v4: includeExisting
              ? change(target?.borrowingPowerUsd ?? undefined, 'usd')
              : v4Usd(target?.borrowingPowerUsd),
            loading,
          },
          {
            id: 'healthFactor',
            ...PREVIEW_ROWS.healthFactor,
            // The spoke's whole health factor counts the existing position; without it, this is
            // the moved position's own, which an earn move (no debt) never has.
            v4: includeExisting
              ? change(target?.healthFactor ?? undefined, 'number')
              : target?.standaloneHealthFactor
              ? healthFactor(target.standaloneHealthFactor)
              : undefined,
            loading,
          },
        ]
      : []),
    {
      // Neither migration query says which assets share risk: the V3 side is read from the market's
      // own reserves, the V4 side from the V4 API.
      id: 'exposure',
      ...collateralExposureRow(getHubDisplayName(hub.name)),
      v3: v3Market ? (
        <V3CollateralExposure market={v3Market} max={MAX_EXPOSURE_ASSETS} />
      ) : undefined,
      v4: exposure.length ? (
        <V4MigrationExposure
          assets={exposure.map((asset) => ({
            symbol: asset.symbol,
            name: asset.name,
            iconSymbol: getAssetIconSymbol(asset),
            share: asset.share,
            collateralFactorRange: asset.collateralFactorRange,
            usd: asset.usd,
          }))}
          description={EXPOSURE_CARD.hub(supply.currency.symbol, getHubDisplayName(hub.name))}
          max={MAX_EXPOSURE_ASSETS}
        />
      ) : undefined,
    },
  ];
};

/** Identifies one preview request, so a confirmation is never applied to a different one. */
const previewKey = (hubId: string, amount: string, useAsCollateral: boolean) =>
  `${hubId}:${amount}:${useAsCollateral}`;

interface PreviewProps {
  opportunity: MigrationOpportunity;
  supply: Supply;
  hub: EarnHub;
  useAsCollateral: boolean;
  /** The switch that sets `useAsCollateral`, shown on the V4 side of its row. */
  collateralSwitch: ReactNode;
  /** Opens the list of hubs, or of markets as collateral. Missing when there is no other one. */
  onChangeHub?: () => void;
}

const Preview = ({
  opportunity,
  supply,
  hub,
  useAsCollateral,
  collateralSwitch,
  onChangeHub,
  preview,
  loading = false,
}: PreviewProps & { preview?: MigrationPreview; loading?: boolean }) => {
  const { showChanges, includeExisting } = usePreviewDisplay();

  return (
    <ShowChangesContext.Provider value={showChanges}>
      <V4MigrationPreview
        title={PREVIEW_TITLES.earn}
        action={<PreviewDisplayMenu />}
        rows={previewRows({
          opportunity,
          supply,
          hub,
          preview,
          loading,
          useAsCollateral,
          includeExisting,
          collateralSwitch,
          onChangeHub,
        })}
      />
    </ShowChangesContext.Provider>
  );
};

/** The preview on live data. Only mounted with an amount to move, as the hook cannot be paused. */
const LivePreview = ({
  opportunity,
  hub,
  useAsCollateral,
  collateralSwitch,
  onChangeHub,
  user,
  supply,
  amount,
  max,
  onPreviewed,
}: PreviewProps & {
  user: string;
  amount: string;
  /** Whether `amount` is the whole supply, previewed as such so nothing shows as left behind. */
  max: boolean;
  /** Called once the API confirms this amount, with this collateral setting, can be migrated. */
  onPreviewed: (key: string) => void;
}) => {
  const { data, loading, error } = useMigrationEarnPreview({
    user: user,
    market: {
      address: opportunity.market.address,
      chainId: opportunity.market.chain.chainId,
    },
    currency: supply.currency.address,
    spoke: hub.id,
    // As the transaction does, the whole supply is asked for as such: as an amount it would leave
    // the interest earned since the balance was read behind on V3.
    ...(max ? { max: true } : { amount }),
    useAsCollateral,
  });

  // The hook returns no data while it loads, so data here is always for the current request.
  const previewed = data?.target.status === 'PREVIEWED';
  useEffect(() => {
    if (previewed) onPreviewed(previewKey(hub.id, amount, useAsCollateral));
  }, [previewed, hub.id, amount, useAsCollateral, onPreviewed]);

  if (error) {
    return (
      <EmptyStatePaper
        title={<Trans>Something went wrong</Trans>}
        description={<Trans>We couldn&apos;t load the preview. Please try again later.</Trans>}
      />
    );
  }

  if (data && data.target.status !== 'PREVIEWED') {
    return (
      <EmptyStatePaper
        title={<Trans>This migration isn&apos;t available</Trans>}
        description={
          <Trans>The hub can&apos;t take this amount right now. Try another amount or hub.</Trans>
        }
      />
    );
  }

  return (
    <Preview
      opportunity={opportunity}
      supply={supply}
      hub={hub}
      useAsCollateral={useAsCollateral}
      collateralSwitch={collateralSwitch}
      onChangeHub={onChangeHub}
      preview={data}
      loading={loading}
    />
  );
};

interface ReviewEarnMigrationProps {
  user: string;
  opportunity: MigrationOpportunity;
  supply: Supply;
  hub: EarnHub;
  /** Every hub the position's asset is listed on, the picked one included. */
  hubs: EarnHub[];
  /** Every market that takes the position's asset as collateral. */
  markets: EarnMarket[];
  onChangeHub: (hub: EarnHub) => void;
}

/** Second step of the earn flow: how much to move to the picked hub, and what that changes. */
export const ReviewEarnMigration = ({
  user,
  opportunity,
  supply,
  hub,
  hubs,
  markets,
  onChangeHub,
}: ReviewEarnMigrationProps) => {
  const { currency } = supply;
  const available = new BigNumber(supply.amount.amount.value);
  const [amount, setAmount] = useState<BigNumber | null>(available);
  const debouncedAmount = useDebouncedValue(amount, PREVIEW_DEBOUNCE_MS);
  const { readOnlyMode } = useWeb3Context();
  const { run, migrate, reset } = useMigration();
  const [wantsCollateral, setWantsCollateral] = useState(false);
  // The V4 collateral setting covers everything a wallet holds in a reserve. If it is already on
  // where this supply lands, the supply becomes collateral whatever is chosen here, so the switch
  // shows that and cannot be turned off.
  const v4Supplies = useV4UserSupplies(opportunity.market.chain.chainId, hub.id, user);
  const v4Positions = useV4UserPositions(opportunity.market.chain.chainId, user);
  const landingReserveId = (markets.find((market) => market.id === hub.id) ?? hub).reserve?.id;
  const alreadyCollateral =
    !!landingReserveId &&
    !!v4Supplies.data?.some((held) => held.isCollateral && held.reserveId === landingReserveId);
  // Collateral is chosen with its market, and only applies on one that takes the asset as such.
  const useAsCollateral = (wantsCollateral || alreadyCollateral) && hub.canUseAsCollateral;
  const [hubPickerOpen, setHubPickerOpen] = useState(false);
  const [marketPickerOpen, setMarketPickerOpen] = useState(false);
  // Permits authorise the move, and a contract wallet cannot sign them.
  const contractWallet = useSignsWithOwnKey(user, opportunity.market.chain.chainId).data === false;
  const approvesManagers = useApprovesPositionManagers(
    user,
    hub.id,
    opportunity.market.chain.chainId
  );

  const toRequestAmount = (value: BigNumber | null) =>
    value && value.gt(0) && value.lte(available)
      ? value.decimalPlaces(currency.decimals, BigNumber.ROUND_DOWN).toFixed()
      : undefined;
  // The balance grows while the user reads the form, so the whole of it is asked for as such.
  const isMax = (value: BigNumber | null) => !!value?.gte(available);
  const previewAmount = toRequestAmount(debouncedAmount);
  const migrateAmount = toRequestAmount(amount);
  const iconSymbol = getAssetIconSymbol(currency);

  const signing = run.status === 'signing';
  // Migrate stays off until the preview confirms exactly what is about to be sent.
  const [previewedKey, setPreviewedKey] = useState<string>();
  const canMigrate =
    !!migrateAmount && previewedKey === previewKey(hub.id, migrateAmount, useAsCollateral);

  if (run.status !== 'idle' && run.status !== 'signing' && migrateAmount) {
    return (
      <EarnMigrationStatus
        status={run.status}
        chainId={opportunity.market.chain.chainId}
        // An earn position is managed on its hub's earn page. As collateral, or without the V4
        // API's hub, it is the wallet's position on the spoke.
        positionUrl={
          hub.reserve && !useAsCollateral
            ? getAaveProEarnUrl(
                opportunity.market.chain.chainId,
                hub.reserve.hubId,
                hub.reserve.token
              )
            : getAaveProPositionUrl(opportunity.market.chain.chainId, hub.id, user)
        }
        txHash={run.txHash}
        receipt={run.receipt}
        symbol={currency.symbol}
        iconSymbol={iconSymbol}
        amount={migrateAmount}
        amountUSD={Number(migrateAmount) * Number(supply.amount.usdPerToken)}
        hubName={hub.name}
        apy={hub.apy}
        onRetry={reset}
      />
    );
  }

  const rewards = hub.reserve && toRewardsBreakdown(hub.reserve, opportunity.market.chain.chainId);

  const hubOptions = hubs.map((item) => {
    const hubName = getHubDisplayName(item.name);

    return {
      id: item.id,
      kind: 'hub' as const,
      name: hubTitle(hubName),
      keywords: [hubName, `${hubName} Hub`],
      apy: item.apy,
      hub: item,
    };
  });
  const openHubPicker = hubs.length > 1 && !signing ? () => setHubPickerOpen(true) : undefined;

  const marketOptions = markets.map((item) => {
    const position = v4Positions.data?.find(
      (held) => held.spokeAddress.toLowerCase() === item.id.toLowerCase() && held.netBalanceUSD > 0
    );
    const hubName = getHubDisplayName(item.name);
    const marketName = getMarketDisplayName(item.spokeName);
    const collateralFactor = MARKET_PICKER.collateralFactor(item.reserve.collateralFactor);
    const borrowable = (
      <AssetGroup symbols={item.reserve.borrowable.map(getAssetIconSymbol)} size={20} max={4} />
    );

    return {
      id: item.id,
      kind: 'market' as const,
      name: marketTitle(marketName),
      subtitle: position?.healthFactor
        ? [
            hubName,
            <HealthFactorNumber key="hf" value={position.healthFactor} variant="h5" withHeart />,
            collateralFactor,
            borrowable,
          ]
        : [
            hubName,
            collateralFactor,
            <>
              {MARKET_PICKER.borrowable}
              {borrowable}
            </>,
          ],
      keywords: [marketName, `${marketName} Market`, hubName],
      apy: item.apy,
      balanceUSD: position?.netBalanceUSD,
      market: item,
    };
  });
  // With a single market, and the position already headed there, there is nothing to choose.
  const marketIsGiven = markets.length === 1 && markets[0].id === hub.id;
  const openMarketPicker = !marketIsGiven && !signing ? () => setMarketPickerOpen(true) : undefined;
  const toggleCollateral = (checked: boolean) => {
    if (!checked) setWantsCollateral(false);
    else if (openMarketPicker) openMarketPicker();
    else setWantsCollateral(true);
  };
  const collateralSwitch = (
    <Tooltip
      title={
        alreadyCollateral
          ? PREVIEW_ROWS.useAsCollateral.alreadyCollateral(currency.symbol)
          : marketOptions.length === 0
          ? PREVIEW_ROWS.useAsCollateral.notAccepted(currency.symbol)
          : ''
      }
      placement="top"
    >
      {/* A disabled input fires no pointer events, so the tooltip listens on this wrapper. */}
      <Box component="span" sx={{ display: 'inline-flex' }}>
        <Switch
          checked={useAsCollateral || alreadyCollateral}
          onChange={(_, checked) => toggleCollateral(checked)}
          disabled={alreadyCollateral || marketOptions.length === 0 || signing}
          inputProps={{ 'aria-label': MIGRATE_AMOUNT.useAsCollateral.ariaLabel() }}
          sx={DISABLED_SWITCH_SX}
        />
      </Box>
    </Tooltip>
  );

  return (
    <Box sx={STACK_SX}>
      <SelectTargetModal
        open={hubPickerOpen}
        setOpen={setHubPickerOpen}
        title={HUB_PICKER.title}
        groups={[{ label: HUB_PICKER.earnHubs, options: hubOptions }]}
        searchPlaceholder={searchEarnHubsPlaceholder()}
        onSelect={(option) => {
          setHubPickerOpen(false);
          if (option.id !== hub.id) onChangeHub(option.hub);
        }}
      />
      <SelectTargetModal
        open={marketPickerOpen}
        setOpen={setMarketPickerOpen}
        title={MARKET_PICKER.title}
        groups={[
          {
            label: MARKET_PICKER.existingPositions,
            tooltip: MARKET_PICKER.existingPositionsTooltip(currency.symbol),
            options: marketOptions.filter((option) => option.balanceUSD !== undefined),
          },
          {
            label: MARKET_PICKER.opportunities,
            tooltip: MARKET_PICKER.opportunitiesTooltip(currency.symbol),
            options: marketOptions.filter((option) => option.balanceUSD === undefined),
          },
        ]}
        searchPlaceholder={searchMarketsPlaceholder()}
        onSelect={(option) => {
          setMarketPickerOpen(false);
          setWantsCollateral(true);
          if (option.id !== hub.id) onChangeHub(option.market);
        }}
      />
      <DynamicCard>
        <DynamicCard.Inner>
          {/* TODO: pass `onChangeToken` to let the asset be changed from here (SelectAssetModal). */}
          <TokenAmountInput
            title={MIGRATE_AMOUNT.title}
            label={MIGRATE_AMOUNT.balanceLabel}
            value={amount}
            onValueChange={setAmount}
            token={{
              symbol: currency.symbol,
              decimals: currency.decimals,
              iconSymbol,
            }}
            fiatRate={Number(supply.amount.usdPerToken)}
            max={available}
            disabled={signing}
          />
          <DynamicCard.Divider />
          <DescriptionItem
            label={MIGRATE_AMOUNT.earnApy.label}
            labelTooltip={MIGRATE_AMOUNT.earnApy.tooltip}
            value={
              rewards ? (
                <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 1 }}>
                  {pct(hub.apy)}
                  <V4MigrationRewards {...rewards} />
                </Box>
              ) : (
                pct(hub.apy)
              )
            }
          />
        </DynamicCard.Inner>
      </DynamicCard>

      <Box sx={PREVIEW_SX}>
        {previewAmount ? (
          <LivePreview
            opportunity={opportunity}
            hub={hub}
            useAsCollateral={useAsCollateral}
            collateralSwitch={collateralSwitch}
            onChangeHub={useAsCollateral ? openMarketPicker : openHubPicker}
            user={user}
            supply={supply}
            amount={previewAmount}
            max={isMax(debouncedAmount)}
            onPreviewed={setPreviewedKey}
          />
        ) : (
          <Preview
            opportunity={opportunity}
            supply={supply}
            hub={hub}
            useAsCollateral={useAsCollateral}
            collateralSwitch={collateralSwitch}
            onChangeHub={useAsCollateral ? openMarketPicker : openHubPicker}
          />
        )}
      </Box>

      <V4MigrationNetworkFee
        chainId={opportunity.market.chain.chainId}
        gasUnits={earnMigrationGas(useAsCollateral, approvesManagers)}
      />

      <Box sx={BUTTON_ROW_SX}>
        <Button
          component={Link}
          href={ROUTES.migrationToolV4}
          variant="outlined"
          size="large"
          disabled={signing}
        >
          {MIGRATION_TX_BUTTONS.cancel}
        </Button>
        <Button
          variant="contained"
          size="large"
          disabled={!canMigrate || readOnlyMode || contractWallet || signing}
          onClick={() =>
            migrateAmount &&
            migrate({
              user,
              market: {
                address: opportunity.market.address,
                chainId: opportunity.market.chain.chainId,
              },
              spoke: hub.id,
              position: {
                kind: 'earn',
                currency: currency.address,
                amount: migrateAmount,
                max: isMax(amount),
                useAsCollateral,
              },
            })
          }
        >
          {signing && <CircularProgress color="inherit" size="1rem" sx={{ mr: 2 }} />}
          {signing ? <Trans>Confirm in your wallet</Trans> : MIGRATE_FLOW.title}
        </Button>
      </Box>
      {run.status === 'idle' && run.error && (
        <Typography variant="base" color="error.main" sx={{ textAlign: 'center' }}>
          {run.error instanceof FlashLoanUnavailableError ? (
            <Trans>
              There isn&apos;t enough liquidity to migrate this amount right now. Try a smaller
              amount or come back later.
            </Trans>
          ) : (
            <Trans>The migration couldn&apos;t be started. Please try again.</Trans>
          )}
        </Typography>
      )}
      {contractWallet && (
        <Typography variant="base" color="fg-3" sx={{ textAlign: 'center' }}>
          <Trans>
            Smart contract wallets can&apos;t migrate yet. Connect a wallet that signs with its own
            key.
          </Trans>
        </Typography>
      )}
      {readOnlyMode && (
        <Typography variant="base" color="fg-3" sx={{ textAlign: 'center' }}>
          <Trans>Read-only mode. Connect a wallet to migrate.</Trans>
        </Typography>
      )}
      <V4MigrationPoweredBy />
    </Box>
  );
};
