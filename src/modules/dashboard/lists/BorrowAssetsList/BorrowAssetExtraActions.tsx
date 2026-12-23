import { Trans } from '@lingui/macro';
import { SvgIcon } from '@mui/material';
import { InfoCircleIcon } from 'src/components/icons/InfoCircleIcon';
import { ROUTES } from 'src/components/primitives/Link';
import { useRootStore } from 'src/store/root';
import { DashboardReserve } from 'src/utils/dashboardSortUtils';
import { DASHBOARD } from 'src/utils/events';
import { useShallow } from 'zustand/shallow';

import { ListItemExtraActions } from '../ListItemExtraActions';

interface BorrowAssetExtraActionsProps
  extends Pick<DashboardReserve, 'symbol' | 'name' | 'underlyingAsset'> {
  size?: 'small' | 'medium';
}

/** The "…" menu of an Assets to Borrow row, on desktop and mobile. */
export const BorrowAssetExtraActions = ({
  symbol,
  name,
  underlyingAsset,
  size,
}: BorrowAssetExtraActionsProps) => {
  const [trackEvent, currentMarket] = useRootStore(
    useShallow((store) => [store.trackEvent, store.currentMarket])
  );

  return (
    <ListItemExtraActions
      id={`borrow-${underlyingAsset}`}
      symbol={symbol}
      size={size}
      data-cy="borrowExtraActionsButton"
      actions={[
        {
          label: <Trans>Details</Trans>,
          icon: (
            <SvgIcon fontSize="small">
              <InfoCircleIcon />
            </SvgIcon>
          ),
          disabled: false,
          href: ROUTES.reserveOverview(underlyingAsset, currentMarket),
          onClick: () =>
            trackEvent(DASHBOARD.DETAILS_NAVIGATION, {
              type: 'Button',
              market: currentMarket,
              assetName: name,
              asset: underlyingAsset,
            }),
          'data-cy': 'detailsButton',
        },
      ]}
    />
  );
};
