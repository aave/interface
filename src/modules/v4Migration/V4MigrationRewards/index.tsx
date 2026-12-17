import { Trans } from '@lingui/macro';
import { Box } from '@mui/material';
import { HoverCard } from 'src/components/HoverCard';
import { IncentivesIcon } from 'src/components/icons/IncentivesIcon';
import { RewardsBreakdown, RewardsBreakdownCard } from 'src/components/RewardsBreakdownCard';

// Over a parent card's own click area, so the icon takes the pointer.
const TRIGGER_SX = { position: 'relative', zIndex: 2, display: 'inline-flex' } as const;

interface V4MigrationRewardsProps extends RewardsBreakdown {
  /** Where the card opens. Defaults to the right of the icon. */
  side?: 'bottom' | 'right';
}

/** The mark of a deposit rate that reward campaigns add to, with the rate taken apart on hover. */
export const V4MigrationRewards = ({ side = 'right', ...breakdown }: V4MigrationRewardsProps) => (
  <HoverCard
    side={side}
    card={<RewardsBreakdownCard title={<Trans>Deposit APY</Trans>} {...breakdown} />}
  >
    <Box component="span" sx={TRIGGER_SX} onClick={(event) => event.stopPropagation()}>
      <IncentivesIcon />
    </Box>
  </HoverCard>
);
