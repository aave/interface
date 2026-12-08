import { t, Trans } from '@lingui/macro';
import { Box, Button, Collapse, IconButton, Typography } from '@mui/material';
import { Fragment, memo, ReactNode, useState } from 'react';
import { ExternalLinkButton } from 'src/components/ExternalLinkButton';
import { ChevronRightIcon } from 'src/components/icons/ChevronRightIcon';
import { ListColumn } from 'src/components/lists/ListColumn';
import { ListItem } from 'src/components/lists/ListItem';
import { useModalContext } from 'src/hooks/useModal';
import { useRootStore } from 'src/store/root';
import { GENERAL } from 'src/utils/events';
import { useShallow } from 'zustand/shallow';

import { ActionDetails, ActionTextMap } from './actions/ActionDetails';
import {
  getExplorerLink,
  getTransactionAction,
  getTransactionId,
  unixTimestampToFormattedTime,
} from './helpers';
import {
  HISTORY_ACTION_COLUMN,
  HISTORY_ACTIONS_COLUMN,
  HISTORY_DETAILS_COLUMN,
  HISTORY_ROW_MIN_HEIGHT,
  HISTORY_ROW_PX,
  HistoryToggleGutter,
} from './HistoryListLayout';
import { getCancellableCowOrder, TransactionHistoryItemUnion } from './types';

interface TransactionRowItemProps {
  transaction: TransactionHistoryItemUnion;
  /** Rows emitted by this swap's settlement; when present the row expands to show them. */
  legs?: TransactionHistoryItemUnion[];
  /** Below `HISTORY_CARDS_BELOW` the three columns stack into one. */
  stacked?: boolean;
}

const LEG_ROW_MIN_HEIGHT = 48;

// One event of a swap's settlement: no time or link, both are the swap row's.
const LegRow = ({
  transaction,
  stacked,
}: {
  transaction: TransactionHistoryItemUnion;
  stacked?: boolean;
}) => {
  const title = (
    <Typography variant="description" color="fg-2">
      <ActionTextMap action={getTransactionAction(transaction)} />
    </Typography>
  );

  if (stacked) {
    return (
      <ListItem minHeight={LEG_ROW_MIN_HEIGHT} sx={{ px: HISTORY_ROW_PX, py: 3 }}>
        <HistoryToggleGutter top />
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, width: '100%', minWidth: 0 }}>
          {title}
          <ActionDetails transaction={transaction} iconSize="20px" />
        </Box>
      </ListItem>
    );
  }

  return (
    <ListItem minHeight={LEG_ROW_MIN_HEIGHT} sx={{ px: HISTORY_ROW_PX }}>
      <HistoryToggleGutter />
      <ListColumn {...HISTORY_ACTION_COLUMN}>{title}</ListColumn>
      <ListColumn {...HISTORY_DETAILS_COLUMN}>
        <ActionDetails transaction={transaction} iconSize="16px" />
      </ListColumn>
      <ListColumn {...HISTORY_ACTIONS_COLUMN} />
    </ListItem>
  );
};

function TransactionRowItem({ transaction, legs, stacked }: TransactionRowItemProps) {
  const [currentNetworkConfig, trackEvent] = useRootStore(
    useShallow((state) => [state.currentNetworkConfig, state.trackEvent])
  );
  const { openCancelCowOrder } = useModalContext();
  const [expanded, setExpanded] = useState(false);

  const explorerLink = getExplorerLink(transaction, currentNetworkConfig);
  const action = getTransactionAction(transaction);
  const timestamp = Date.parse(transaction.timestamp);
  const cancellableOrder = getCancellableCowOrder(transaction);
  const hasLegs = !!legs && legs.length > 0;

  const title = (
    <Typography variant="subheader1" color="fg-1">
      <ActionTextMap action={action} />
    </Typography>
  );

  const time = (
    <Typography variant="caption" color="fg-3">
      {unixTimestampToFormattedTime({ unixTimestamp: timestamp })}
    </Typography>
  );

  const toggle = hasLegs && (
    <IconButton
      size="small"
      edge="start"
      aria-expanded={expanded}
      aria-label={expanded ? t`Hide swap steps` : t`Show swap steps`}
      onClick={() => setExpanded((open) => !open)}
    >
      <ChevronRightIcon
        sx={{
          fontSize: '1rem',
          transform: expanded ? 'rotate(90deg)' : 'none',
          transition: 'transform 150ms',
        }}
      />
    </IconButton>
  );

  const actions: ReactNode = (cancellableOrder || explorerLink) && (
    <>
      {cancellableOrder && (
        <Button
          variant="contained"
          size="small"
          onClick={() => openCancelCowOrder(cancellableOrder)}
        >
          <Trans>Cancel</Trans>
        </Button>
      )}
      {explorerLink && (
        <ExternalLinkButton
          variant="tertiary"
          href={explorerLink}
          onClick={() =>
            trackEvent(GENERAL.EXTERNAL_LINK, { funnel: 'TxHistoy', Link: 'Etherscan' })
          }
        >
          <Trans>View</Trans>
        </ExternalLinkButton>
      )}
    </>
  );

  const legRows = hasLegs && (
    <Collapse
      in={expanded}
      unmountOnExit
      sx={{ '&:not(:last-child)': { borderBottom: '1px solid', borderColor: 'border-0' } }}
    >
      {legs.map((leg) => (
        <LegRow key={getTransactionId(leg)} transaction={leg} stacked={stacked} />
      ))}
    </Collapse>
  );

  if (stacked) {
    return (
      <Fragment>
        <ListItem sx={{ px: HISTORY_ROW_PX, py: 4 }}>
          <HistoryToggleGutter top>{toggle}</HistoryToggleGutter>
          <Box
            sx={{ display: 'flex', flexDirection: 'column', gap: 3, width: '100%', minWidth: 0 }}
          >
            <Box
              sx={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 2,
              }}
            >
              {title}
              {time}
            </Box>

            <ActionDetails transaction={transaction} iconSize="24px" />

            {actions && (
              <Box
                sx={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 2 }}
              >
                {actions}
              </Box>
            )}
          </Box>
        </ListItem>
        {legRows}
      </Fragment>
    );
  }

  return (
    <Fragment>
      <ListItem minHeight={HISTORY_ROW_MIN_HEIGHT} sx={{ px: HISTORY_ROW_PX }}>
        <HistoryToggleGutter>{toggle}</HistoryToggleGutter>
        <ListColumn {...HISTORY_ACTION_COLUMN}>
          {title}
          {time}
        </ListColumn>

        <ListColumn {...HISTORY_DETAILS_COLUMN}>
          <ActionDetails transaction={transaction} iconSize="20px" />
        </ListColumn>

        <ListColumn {...HISTORY_ACTIONS_COLUMN}>
          <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 2 }}>{actions}</Box>
        </ListColumn>
      </ListItem>
      {legRows}
    </Fragment>
  );
}

// The list is not virtualised and every landing page re-renders the whole thing, so bail out on
// the rows already on screen — `transaction` references are stable across those re-renders.
export default memo(TransactionRowItem);
