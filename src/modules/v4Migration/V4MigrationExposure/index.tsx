import { t } from '@lingui/macro';
import { ReactNode, useState } from 'react';
import {
  AssetBreakdownCard,
  AssetBreakdownItem,
  ExposureMode,
} from 'src/components/AssetBreakdownCard';
import { AssetBreakdownModal } from 'src/components/AssetBreakdownModal';
import { AssetGroup } from 'src/components/AssetGroup';
import { useLocalStorageState } from 'src/hooks/compliance/useLocalStorageState';

import { EXPOSURE_CARD } from '../utils/copy';

interface V4MigrationExposureProps {
  /** Largest first. Give any asset a `collateralFactorRange` and the card offers an Assets | CF toggle. */
  assets: AssetBreakdownItem[];
  /** Heads the card and the modal. Defaults to "Collateral Exposure". */
  title?: ReactNode;
  /** What the assets add up to, across from the title. */
  total?: number;
  /** Says whose collateral this is, under the card's title. */
  description?: ReactNode;
  /** Heads the modal's list. Defaults to "Supported Collateral". */
  label?: ReactNode;
  /** How many icons are drawn before the rest are counted. */
  max?: number;
  size?: number;
  animated?: boolean;
}

/**
 * The collateral behind a position as a stack of icons, with the breakdown on hover and, past
 * what the card holds, the whole of it in a modal.
 */
export const V4MigrationExposure = ({
  assets,
  title = EXPOSURE_CARD.title,
  total,
  description,
  label = EXPOSURE_CARD.assets,
  max,
  size = 20,
  animated,
}: V4MigrationExposureProps) => {
  const [showAll, setShowAll] = useState(false);
  const [mode, setMode] = useLocalStorageState<ExposureMode>('asset-group-tooltip-exposure-mode', {
    defaultValue: 'assets',
  });

  return (
    <>
      <AssetGroup
        symbols={assets.map((asset) => asset.iconSymbol)}
        // Withheld while the modal is up, so the card is not left open behind it.
        card={
          showAll ? null : (
            <AssetBreakdownCard
              title={title}
              total={total}
              description={description}
              assets={assets}
              onShowAll={() => setShowAll(true)}
              mode={mode}
              onModeChange={setMode}
            />
          )
        }
        max={max}
        size={size}
        animated={animated}
      />
      <AssetBreakdownModal
        open={showAll}
        setOpen={setShowAll}
        title={title}
        label={label}
        assets={assets}
        searchPlaceholder={t`Search assets`}
        description={description}
        mode={mode}
        onModeChange={setMode}
      />
    </>
  );
};
