import { Trans } from '@lingui/macro';
import { Box, ButtonBase, Typography } from '@mui/material';
import { ReactNode } from 'react';
import { ExpandIcon } from 'src/components/AssetBreakdownCard';
import { FormattedNumber } from 'src/components/primitives/FormattedNumber';
import { TokenIcon } from 'src/components/primitives/TokenIcon';
import { figVars } from 'src/utils/figmaColors';
import { darkScheme } from 'src/utils/theme';

export interface RewardsBreakdownReward {
  id: string;
  name: string;
  /** The token it pays in, for its icon. */
  iconSymbol?: string;
  /** An image of the campaign's own, used when it pays in no token. */
  iconUrl?: string;
  /** What it adds to the rate; 0.05 is 5%. Missing for a campaign that pays no rate. */
  apy?: number;
  /** Missing for a campaign with no end. */
  endDate?: Date;
  /** What a wallet has to do to be paid. */
  criteria?: string[];
}

export interface RewardsBreakdown {
  /** The rate before anything is added; 0.05 is 5%. */
  baseApy: number;
  /** What the asset earns by itself. Left out of the card at zero. */
  underlyingApy?: number;
  rewards: RewardsBreakdownReward[];
}

/** Everything the breakdown lists, added up. */
export const totalApy = ({ baseApy, underlyingApy = 0, rewards }: RewardsBreakdown) =>
  rewards.reduce((sum, reward) => sum + (reward.apy ?? 0), baseApy + underlyingApy);

interface RewardsBreakdownCardProps extends RewardsBreakdown {
  /** Names the rate being broken down. */
  title: ReactNode;
  /** Asked for by the button under the notes. */
  onShowDetails?: () => void;
}

const CARD_SX = { display: 'flex', flexDirection: 'column', width: '18.8125rem' } as const;

const HEAD_SX = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: '0.5rem',
  py: '0.625rem',
  pl: '0.5rem',
  pr: '0.325rem',
} as const;

const LIST_SX = {
  display: 'flex',
  flexDirection: 'column',
  m: 0,
  px: '0.25rem',
  py: 0,
  listStyle: 'none',
  borderRadius: '0.4375rem',
  color: 'fg-1',
  bgcolor: 'bg-3',
  ...darkScheme({ bgcolor: 'bg-4' }),
} as const;

const ROW_SX = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: '0.5rem',
  px: '0.25rem',
  py: '0.5rem',
  fontSize: '0.875rem',
  lineHeight: 1.35,
} as const;

const RULE_SX = { height: '1px', bgcolor: 'border-0' } as const;

const REWARD_SX = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: '6px',
  minWidth: 0,
} as const;

const ENDS_SX = { color: 'fg-3', lineHeight: 1, whiteSpace: 'nowrap' } as const;

const VALUE_SX = { flexShrink: 0, whiteSpace: 'nowrap' } as const;

const NOTES_SX = {
  display: 'flex',
  flexDirection: 'column',
  gap: '0.75rem',
  pt: '0.75rem',
  px: '0.375rem',
} as const;

const NOTE_SX = {
  display: 'flex',
  flexDirection: 'column',
  gap: '10px',
  m: 0,
  pb: '0.69rem',
  borderBottom: '1px solid',
  borderColor: 'border-0',
  color: 'fg-4',
  fontSize: '0.75rem',
  fontWeight: 400,
  lineHeight: 1.35,
  letterSpacing: 0,
  textWrap: 'pretty',
} as const;

const DETAILS_SX = {
  justifyContent: 'space-between',
  width: '100%',
  mt: '4px',
  p: '8px',
  borderRadius: '7px',
  typography: 'h5',
  color: 'fg-1',
  '&:hover': { bgcolor: 'selected' },
  '&:active': { opacity: 0.8 },
} as const;

const POINTS_ICON_SX = { width: 20, height: 20, borderRadius: '50%', flexShrink: 0 } as const;

/** The mark of Merkl, which runs the reward campaigns. */
export const MerklIcon = () => (
  <Box
    component="svg"
    aria-label="Merkl"
    width={42}
    height={12}
    viewBox="0 0 42 12"
    fill="none"
    sx={{ display: 'block' }}
  >
    <path
      d="M19.6936 2.8176C17.1908 2.8176 15.538 4.4704 15.538 6.9892C15.538 9.508 17.1592 11.1136 19.8196 11.1136C21.992 11.1136 23.4244 9.8544 23.6764 8.3116H21.4724C21.2836 9.0356 20.638 9.4292 19.7408 9.4292C18.6232 9.4292 17.836 8.7368 17.836 7.5876V7.4932H23.7392C23.7548 7.21 23.7548 6.9736 23.7548 6.7376C23.7548 4.3448 22.086 2.818 19.6936 2.818V2.8176ZM17.8676 6.0132C18.0252 5.0688 18.7492 4.502 19.6936 4.502C20.7012 4.502 21.378 5.0528 21.5196 6.0288L17.8676 6.0132ZM27.1556 4.14L26.9508 2.9436H25.0144V11.0192H27.234V7.0524C27.234 5.8404 27.7376 4.9588 29.0444 4.9588H29.9416V2.944H29.4852C28.21 2.944 27.5804 3.432 27.1556 4.1404V4.14ZM33.1848 0H30.9652L30.9808 11.0192H33.2004L33.1848 6.344V0ZM39.7804 0H42V11.0192H39.7804V0ZM8.1708 2.2668H10.2996L8.1708 8.0756L5.1168 0H2.0156L2 6.028H4.2512V3.6364L7.116 11.0192H9.0364L11.9016 3.6364V11.0192H14.1684V0H8.1708V2.2668Z"
      fill="currentColor"
    />
    <path
      d="M34.8448 6.02776H34.7852C35.3692 6.02776 35.9268 5.78376 36.3236 5.35496L38.554 2.94336H36.9272C36.3388 2.94336 35.7776 3.19056 35.3804 3.62496L33.184 6.02776L35.838 10.0734C36.2252 10.6634 36.8844 11.019 37.5916 11.019H39.0084L36.6464 7.05056C36.2688 6.41656 35.584 6.02776 34.8444 6.02776H34.8448ZM2 8.31216V11.019L2.8676 10.7054C3.698 10.4054 4.2508 9.61736 4.2508 8.73456V6.02776L3.3832 6.34136C2.5532 6.64136 2 7.42936 2 8.31216Z"
      fill="currentColor"
    />
  </Box>
);

/** The two notes every reward breakdown carries about how the campaigns pay. */
export const RewardsNotes = {
  short: (
    <Trans>
      Merkl updates reward every ~8 hours. New deposits may take up to 8 hours to appear. APY
      assumes rewards are claimed and compounded weekly.
    </Trans>
  ),
  full: (
    <Trans>
      This is a program initiated by the Aave DAO and implemented by Merkl. Aave Labs does not
      guarantee the program and accepts no liability. Rewards are claimed separately to your
      position. Rewards APY assumes rewards are claimed and compounded weekly. Merkl updates rewards
      every ~8 hours, so they may take up to 8 hours to appear after becoming eligible.
    </Trans>
  ),
};

/** A campaign's icon and name, as both the card and the details window head a reward. */
export const RewardTitle = ({ reward }: { reward: RewardsBreakdownReward }) => (
  <>
    {reward.iconSymbol ? (
      <TokenIcon symbol={reward.iconSymbol} sx={{ fontSize: 20, flexShrink: 0 }} />
    ) : reward.iconUrl ? (
      <Box component="img" src={reward.iconUrl} alt="" sx={POINTS_ICON_SX} />
    ) : (
      <Box sx={{ ...POINTS_ICON_SX, bgcolor: figVars['purple-1'] }} />
    )}
    <Typography variant="h5" component="span" color="fg-1" noWrap>
      {reward.name}
    </Typography>
  </>
);

export const formatRewardEnd = (date: Date, month: 'short' | 'long' = 'short') =>
  new Intl.DateTimeFormat('en-US', { year: 'numeric', month, day: 'numeric' }).format(date);

/**
 * A rate taken apart: what the pool pays, what the asset earns by itself, and each reward campaign
 * on top. Made for a `HoverCard`.
 */
export const RewardsBreakdownCard = ({
  title,
  baseApy,
  underlyingApy = 0,
  rewards,
  onShowDetails,
}: RewardsBreakdownCardProps) => (
  // The card can sit over a clickable parent, which a click in it should not reach.
  <Box sx={CARD_SX} onClick={(event) => event.stopPropagation()}>
    <Box sx={HEAD_SX}>
      <Typography variant="h5" component="span" color="fg-1">
        {title}
      </Typography>
      <FormattedNumber
        value={totalApy({ baseApy, underlyingApy, rewards })}
        percent
        variant="h5"
        sx={{ ...VALUE_SX, color: figVars['purple-2'] }}
      />
    </Box>
    <Box component="ul" sx={LIST_SX}>
      <Box component="li" sx={ROW_SX}>
        <span>
          <Trans>Base APY</Trans>
        </span>
        <FormattedNumber value={baseApy} percent variant="h5" sx={VALUE_SX} />
      </Box>
      {underlyingApy !== 0 && (
        <Box component="li" sx={ROW_SX}>
          <span>
            <Trans>Est. Underlying Yield</Trans>
          </span>
          <FormattedNumber value={underlyingApy} percent variant="h5" sx={VALUE_SX} />
        </Box>
      )}
      {rewards.length > 0 && (
        <>
          <Box component="li" role="separator" sx={RULE_SX} />
          <Box component="li" sx={{ ...ROW_SX, justifyContent: 'flex-start', gap: '4px' }}>
            <Typography variant="h5" component="span" sx={{ color: figVars['purple-2'] }}>
              {rewards.length}
            </Typography>
            <Trans>Rewards</Trans>
          </Box>
          {rewards.map((reward) => (
            <Box component="li" key={reward.id} sx={ROW_SX}>
              <Box sx={{ ...REWARD_SX, flex: 1 }}>
                <RewardTitle reward={reward} />
                <Box component="span" sx={ENDS_SX}>
                  {reward.endDate ? (
                    <Trans>ends {formatRewardEnd(reward.endDate)}</Trans>
                  ) : (
                    <Trans>no end date</Trans>
                  )}
                </Box>
              </Box>
              {reward.apy !== undefined && (
                <FormattedNumber value={reward.apy} percent variant="h5" sx={VALUE_SX} />
              )}
            </Box>
          ))}
        </>
      )}
    </Box>
    {rewards.length > 0 && (
      <Box sx={NOTES_SX}>
        <Box component="p" sx={NOTE_SX}>
          {RewardsNotes.short}
        </Box>
        <Box sx={NOTE_SX}>
          <MerklIcon />
          <Box component="p" sx={{ m: 0 }}>
            {RewardsNotes.full}
          </Box>
        </Box>
      </Box>
    )}
    {rewards.length > 0 && onShowDetails ? (
      <ButtonBase
        onClick={(event) => {
          event.stopPropagation();
          onShowDetails();
        }}
        sx={DETAILS_SX}
      >
        <span>
          <Trans>Show details</Trans>
        </span>
        <ExpandIcon />
      </ButtonBase>
    ) : null}
  </Box>
);
