import { t } from '@lingui/macro';
import { ReactNode, useState } from 'react';
import { AssetBreakdownCard, AssetBreakdownItem } from 'src/components/AssetBreakdownCard';
import { AssetBreakdownModal } from 'src/components/AssetBreakdownModal';
import { AssetGroup } from 'src/components/AssetGroup';

import { EXPOSURE_CARD } from '../utils/copy';

interface V4MigrationExposureProps {
  /** Largest first. */
  assets: AssetBreakdownItem[];
  /** Says whose collateral this is, under the card's title. */
  description: ReactNode;
  /** How many icons are drawn before the rest are counted. */
  max?: number;
  size?: number;
}

/**
 * The collateral behind a position as a stack of icons, with the breakdown on hover and, past
 * what the card holds, the whole of it in a modal.
 */
export const V4MigrationExposure = ({
  assets,
  description,
  max,
  size = 20,
}: V4MigrationExposureProps) => {
  const [showAll, setShowAll] = useState(false);

  return (
    <>
      <AssetGroup
        symbols={assets.map((asset) => asset.iconSymbol)}
        // Withheld while the modal is up, so the card is not left open behind it.
        card={
          showAll ? null : (
            <AssetBreakdownCard
              title={EXPOSURE_CARD.title}
              description={description}
              assets={assets}
              onShowAll={() => setShowAll(true)}
            />
          )
        }
        max={max}
        size={size}
      />
      <AssetBreakdownModal
        open={showAll}
        setOpen={setShowAll}
        title={EXPOSURE_CARD.title}
        label={EXPOSURE_CARD.assets}
        assets={assets}
        searchPlaceholder={t`Search assets`}
      />
    </>
  );
};
