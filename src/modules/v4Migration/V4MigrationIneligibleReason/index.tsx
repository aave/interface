import { BoxProps } from '@mui/material';
import { InfoCircleIcon } from 'src/components/icons/InfoCircleIcon';
import { TextWithTooltip } from 'src/components/TextWithTooltip';

import { INELIGIBLE_REASONS } from '../utils/copy';
import { IneligibleReason } from '../V4MigrationPage/utils/types';

const INFO_ICON = <InfoCircleIcon />;

interface V4MigrationIneligibleReasonProps {
  reason?: IneligibleReason;
  wrapperProps?: BoxProps;
}

/** Why a position cannot be migrated, or not to one hub or market: a short label, explained on hover. */
export const V4MigrationIneligibleReason = ({
  reason = 'UNAVAILABLE',
  wrapperProps,
}: V4MigrationIneligibleReasonProps) => (
  <TextWithTooltip
    text={INELIGIBLE_REASONS[reason].label}
    variant="base"
    textColor="fg-3"
    noWrap
    icon={INFO_ICON}
    iconSize={16}
    iconMargin={2}
    wrapperProps={wrapperProps}
  >
    <>{INELIGIBLE_REASONS[reason].tooltip}</>
  </TextWithTooltip>
);
