import { Trans } from '@lingui/macro';
import { Box } from '@mui/material';
import { useState } from 'react';
import { HoverCard } from 'src/components/HoverCard';
import { IncentivesIcon } from 'src/components/icons/IncentivesIcon';
import { RewardsBreakdown, RewardsBreakdownCard } from 'src/components/RewardsBreakdownCard';
import { RewardsBreakdownModal } from 'src/components/RewardsBreakdownModal';

// Over a parent card's own click area, so the icon takes the pointer.
const TRIGGER_SX = { position: 'relative', zIndex: 2, display: 'inline-flex' } as const;

/**
 * The mark of a deposit rate that reward campaigns add to, with the rate taken apart on hover and
 * each campaign's conditions in a modal.
 */
export const V4MigrationRewards = (breakdown: RewardsBreakdown) => {
  const [showDetails, setShowDetails] = useState(false);
  const title = <Trans>Deposit APY</Trans>;

  return (
    <>
      <HoverCard
        side="right"
        // Withheld while the modal is up, so the card is not left open behind it.
        card={
          showDetails ? null : (
            <RewardsBreakdownCard
              title={title}
              {...breakdown}
              onShowDetails={() => setShowDetails(true)}
            />
          )
        }
      >
        <Box component="span" sx={TRIGGER_SX} onClick={(event) => event.stopPropagation()}>
          <IncentivesIcon />
        </Box>
      </HoverCard>
      {/* A click in the modal should not reach a clickable card the icon sits in. */}
      <Box sx={{ display: 'contents' }} onClick={(event) => event.stopPropagation()}>
        <RewardsBreakdownModal
          open={showDetails}
          setOpen={setShowDetails}
          title={<Trans>Deposit Rate</Trans>}
          label={title}
          {...breakdown}
        />
      </Box>
    </>
  );
};
