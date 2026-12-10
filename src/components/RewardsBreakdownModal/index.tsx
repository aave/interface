import { Trans } from '@lingui/macro';
import { Box, Typography } from '@mui/material';
import { ReactNode } from 'react';
import { BasicModal } from 'src/components/primitives/BasicModal';
import { FormattedNumber } from 'src/components/primitives/FormattedNumber';
import {
  formatRewardEnd,
  MerklIcon,
  RewardsBreakdown,
  RewardsNotes,
  RewardTitle,
  totalApy,
} from 'src/components/RewardsBreakdownCard';
import { figVars } from 'src/utils/figmaColors';

interface RewardsBreakdownModalProps extends RewardsBreakdown {
  open: boolean;
  setOpen: (open: boolean) => void;
  title: ReactNode;
  /** Names the rate being broken down, on the row that carries the total. */
  label: ReactNode;
}

const TITLE_SX = { fontSize: '1rem', fontWeight: 500, lineHeight: '1.125rem', pr: '2rem' } as const;

const CONTENT_SX = { display: 'flex', flexDirection: 'column', gap: '0.75rem' } as const;

const ROW_SX = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: '1rem',
  fontSize: '0.875rem',
  lineHeight: 1,
} as const;

const LABEL_SX = {
  display: 'flex',
  alignItems: 'center',
  gap: '6px',
  minWidth: 0,
  color: 'fg-1',
  fontWeight: 400,
  whiteSpace: 'nowrap',
} as const;

const SUMMARY_SX = {
  pt: '18px',
  pb: '6px',
  borderTop: '1px solid',
  borderColor: 'border-0',
} as const;

/** The panel behind the rows runs wider than they do. */
const SECTION_SX = {
  position: 'relative',
  zIndex: 0,
  display: 'flex',
  flexDirection: 'column',
  gap: '0.75rem',
  py: '0.75rem',
  '&::before': {
    content: '""',
    position: 'absolute',
    zIndex: -1,
    inset: '0 -0.75rem',
    borderRadius: '0.625rem',
    bgcolor: 'bg-4',
    pointerEvents: 'none',
  },
} as const;

const REWARDS_SX = {
  display: 'flex',
  flexDirection: 'column',
  gap: '0.75rem',
  pt: '0.75rem',
  borderTop: '1px solid',
  borderColor: 'border-0',
} as const;

const CRITERIA_SX = {
  display: 'flex',
  flexDirection: 'column',
  gap: '6px',
  m: 0,
  // The right padding keeps the text clear of the rate column above.
  p: '0.75rem 5rem 0 28px',
  listStyle: 'none',
  color: 'fg-2',
  fontSize: '0.75rem',
  lineHeight: 1.35,
  '& li': { display: 'flex', alignItems: 'center', gap: '8px' },
} as const;

const NOTE_SX = {
  display: 'flex',
  flexDirection: 'column',
  gap: '0.625rem',
  m: 0,
  pt: '0.13rem',
  color: 'fg-4',
  fontSize: '0.75rem',
  fontWeight: 400,
  lineHeight: 1.35,
  letterSpacing: 0,
  textWrap: 'pretty',
} as const;

const Row = ({ label, value }: { label: ReactNode; value?: number }) => (
  <Box sx={ROW_SX}>
    <Box sx={LABEL_SX}>{label}</Box>
    {value !== undefined && (
      <FormattedNumber
        value={value}
        percent
        variant="inherit"
        sx={{ fontWeight: 500, color: 'fg-2' }}
      />
    )}
  </Box>
);

const CriterionIcon = () => (
  <Box
    component="svg"
    width={14}
    height={15}
    viewBox="0 0 14 15"
    fill="none"
    aria-hidden
    sx={{ display: 'block', flexShrink: 0, color: 'fg-4' }}
  >
    <circle cx="7" cy="7" r="6.5" stroke="currentColor" />
  </Box>
);

/** The whole of a rate's breakdown, with what each reward campaign asks of a wallet. */
export const RewardsBreakdownModal = ({
  open,
  setOpen,
  title,
  label,
  baseApy,
  underlyingApy,
  rewards,
}: RewardsBreakdownModalProps) => (
  <BasicModal open={open} setOpen={setOpen} contentMaxWidth={432}>
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: '1.375rem' }}>
      <Typography variant="inherit" component="h2" color="fg-1" sx={TITLE_SX}>
        {title}
      </Typography>
      <Box sx={CONTENT_SX}>
        <Box sx={SUMMARY_SX}>
          <Row label={label} value={totalApy({ baseApy, underlyingApy, rewards })} />
        </Box>
        <Box sx={SECTION_SX}>
          <Row label={<Trans>Base APY</Trans>} value={baseApy} />
          {!!underlyingApy && (
            <Row label={<Trans>Est. Underlying Yield</Trans>} value={underlyingApy} />
          )}
          {rewards.length > 0 && (
            <Box sx={REWARDS_SX}>
              <Typography variant="h5" component="h3" color="fg-1" sx={{ m: 0 }}>
                <Box component="span" sx={{ color: figVars['purple-1'] }}>
                  {rewards.length}
                </Box>{' '}
                <Trans>Rewards</Trans>
              </Typography>
              {rewards.map((reward) => (
                <div key={reward.id}>
                  <Row
                    label={
                      <>
                        <RewardTitle reward={reward} />
                        <Box component="span" sx={{ color: 'fg-3' }}>
                          {reward.endDate ? (
                            <Trans>ends {formatRewardEnd(reward.endDate, 'long')}</Trans>
                          ) : (
                            <Trans>no end date</Trans>
                          )}
                        </Box>
                      </>
                    }
                    value={reward.apy}
                  />
                  {!!reward.criteria?.length && (
                    <Box component="ul" sx={CRITERIA_SX}>
                      {reward.criteria.map((criterion) => (
                        <li key={criterion}>
                          <CriterionIcon />
                          {criterion}
                        </li>
                      ))}
                    </Box>
                  )}
                </div>
              ))}
            </Box>
          )}
        </Box>
        {rewards.some((reward) => reward.apy !== undefined) && (
          <>
            <Box
              component="p"
              sx={{
                ...NOTE_SX,
                pt: 0,
                pb: '0.63rem',
                borderBottom: '1px solid',
                borderColor: 'border-0',
              }}
            >
              {RewardsNotes.short}
            </Box>
            <Box sx={NOTE_SX}>
              <MerklIcon />
              <Box component="p" sx={{ m: 0 }}>
                {RewardsNotes.full}
              </Box>
            </Box>
          </>
        )}
      </Box>
    </Box>
  </BasicModal>
);
