import { Trans } from '@lingui/macro';
import { ReactNode } from 'react';
import { tooltipLabelProps } from 'src/components/infoTooltips/tooltipLabelProps';
import { Link } from 'src/components/primitives/Link';
import { TextWithTooltip } from 'src/components/TextWithTooltip';
import { ReserveWithId } from 'src/hooks/app-data-provider/useAppDataProvider';
import { DYNAMIC_BORROW_CAP_LEARN_MORE_URL, getDynamicBorrowCap } from 'src/utils/dynamicBorrowCap';
import { GENERAL } from 'src/utils/events';

interface CapTooltipLabelProps {
  label: ReactNode;
  tooltip: string;
  reserve: ReserveWithId;
  children: ReactNode;
}

const CAPS_LEARN_MORE_URL = 'https://docs.aave.com/developers/whats-new/supply-borrow-caps';

export const CapTooltipLabel = ({ label, tooltip, reserve, children }: CapTooltipLabelProps) => (
  <TextWithTooltip
    {...tooltipLabelProps}
    text={label}
    event={{
      eventName: GENERAL.TOOL_TIP,
      eventParams: {
        tooltip,
        asset: reserve.underlyingToken.address,
        assetName: reserve.underlyingToken.name,
      },
    }}
  >
    <>
      {children}{' '}
      <Link
        // Reserves with a dynamic cap link to the ARFC explaining it, on both cards.
        href={
          getDynamicBorrowCap(reserve) ? DYNAMIC_BORROW_CAP_LEARN_MORE_URL : CAPS_LEARN_MORE_URL
        }
        underline="always"
      >
        <Trans>Learn more</Trans>
      </Link>
    </>
  </TextWithTooltip>
);
