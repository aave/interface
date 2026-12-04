import { Trans } from '@lingui/macro';
import {
  Box,
  Button,
  ButtonBase,
  Collapse,
  Paper,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import { ReactNode, useState } from 'react';
import { InfoCircleIcon } from 'src/components/icons/InfoCircleIcon';
import { MinusIcon } from 'src/components/icons/MinusIcon';
import { TABLE_CARDS_BELOW } from 'src/components/lists/listBreakpoints';
import { ListColumn } from 'src/components/lists/ListColumn';
import { ListHeaderTitle } from 'src/components/lists/ListHeaderTitle';
import { ListHeaderWrapper } from 'src/components/lists/ListHeaderWrapper';
import { ListItem } from 'src/components/lists/ListItem';
import { ListMobileItem } from 'src/components/lists/ListMobileItem';
import { Row } from 'src/components/primitives/Row';
import { TextWithTooltip } from 'src/components/TextWithTooltip';
import { cardHeaderBandSx } from 'src/utils/cardStyles';

import { INELIGIBLE_POSITIONS, INELIGIBLE_REASONS } from '../../../utils/copy';
import { sortPositions, SortValue } from '../../utils/positions';
import { IneligibleReason } from '../../utils/types';

const ACTION_COLUMN_LAYOUT = { p: 0, minWidth: 108, maxWidth: 108 };

export interface PositionsColumn<T> {
  key: string;
  title: ReactNode;
  flex?: number;
  width?: number;
  isRow?: boolean;
  inCardHeader?: boolean;
  /** Left empty for a position that cannot be migrated: the figure only compares V3 to V4. */
  eligibleOnly?: boolean;
  getSortValue: (position: T) => SortValue;
  render: (position: T) => ReactNode;
}

const columnLayout = <T,>({ flex, width }: PositionsColumn<T>) => ({
  p: 0,
  flex,
  minWidth: width,
  maxWidth: width,
});

interface MigratablePosition {
  id: string;
  canMigrate?: boolean;
  ineligibleReason?: IneligibleReason;
}

const INFO_ICON = <InfoCircleIcon />;

// Sits a little further from the edge than the button, without changing the row's own padding:
// that would resize the flexible columns and put them out of line with the rows above.
const REASON_WRAPPER = { sx: { mr: '0.25rem' } } as const;

// The rule between the toggle and the rows under it belongs to the rows, so it opens and closes
// with them instead of appearing once the animation is over.
const INELIGIBLE_LIST_SX = { borderTop: '1px solid', borderColor: 'border-0' } as const;

/** Stands where the Migrate button would be, on a position that cannot be migrated. */
const IneligibleReasonLabel = ({ reason = 'UNAVAILABLE' }: { reason?: IneligibleReason }) => (
  <TextWithTooltip
    text={INELIGIBLE_REASONS[reason].label}
    variant="base"
    textColor="fg-3"
    noWrap
    icon={INFO_ICON}
    iconSize={16}
    iconMargin={2}
    wrapperProps={REASON_WRAPPER}
  >
    <>{INELIGIBLE_REASONS[reason].tooltip}</>
  </TextWithTooltip>
);

const TOGGLE_SX = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  width: '100%',
  height: '3rem',
  pl: '1.25rem',
  pr: '1rem',
  color: 'fg-1',
  '&:hover, &.Mui-focusVisible': { bgcolor: 'table-item-hover-2' },
} as const;

/** Opens the positions that cannot be migrated, listed under the ones that can. */
const IneligibleToggle = ({ open, onToggle }: { open: boolean; onToggle: () => void }) => (
  <ButtonBase onClick={onToggle} aria-expanded={open} sx={TOGGLE_SX}>
    <Typography variant="h5" color="inherit">
      {open ? INELIGIBLE_POSITIONS.hide : INELIGIBLE_POSITIONS.show}
    </Typography>
    {/* − when open; a rotated copy fades in to form a + when closed, as on the dashboard lists. */}
    <Box sx={{ position: 'relative', display: 'inline-flex', mx: '0.4375rem', color: 'fg-3' }}>
      <MinusIcon sx={{ fontSize: 20 }} />
      <MinusIcon
        sx={{
          fontSize: 20,
          position: 'absolute',
          top: 0,
          left: 0,
          transform: 'rotate(90deg)',
          opacity: open ? 0 : 1,
          transition: 'opacity 0.2s ease',
        }}
      />
    </Box>
  </ButtonBase>
);

interface PositionsTableProps<T> {
  title: ReactNode;
  positions: T[];
  columns: PositionsColumn<T>[];
  sortSource: string;
  onMigrate?: (position: T) => void;
}

export const PositionsTable = <T extends MigratablePosition>({
  title,
  positions,
  columns,
  sortSource,
  onMigrate,
}: PositionsTableProps<T>) => {
  const theme = useTheme();
  const showCards = useMediaQuery(theme.breakpoints.down(TABLE_CARDS_BELOW));
  const [sortName, setSortName] = useState('');
  const [sortDesc, setSortDesc] = useState(false);

  const sortedPositions = sortPositions(
    positions,
    columns.find((column) => column.key === sortName)?.getSortValue,
    sortDesc
  );
  const eligiblePositions = sortedPositions.filter((position) => position.canMigrate !== false);
  const ineligiblePositions = sortedPositions.filter((position) => position.canMigrate === false);
  // Open from the start when it is all there is to show; otherwise the user's choice.
  const [ineligibleToggled, setIneligibleToggled] = useState<boolean>();
  const ineligibleOpen = ineligibleToggled ?? eligiblePositions.length === 0;
  const toggle = ineligiblePositions.length > 0 && (
    <IneligibleToggle
      open={ineligibleOpen}
      onToggle={() => setIneligibleToggled(!ineligibleOpen)}
    />
  );

  const cardHeaderColumns = columns.filter((column) => column.inCardHeader);
  const cardBodyColumns = columns.filter((column) => !column.inCardHeader);

  const renderCard = (position: T) => {
    const ineligible = position.canMigrate === false;

    return (
      <ListMobileItem key={position.id} isIsolated={false}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: '0.5rem', mb: '1.5rem' }}>
          {cardHeaderColumns.map((column) => (
            <Box key={column.key} sx={{ display: 'flex', alignItems: 'center', minWidth: 0 }}>
              {column.render(position)}
            </Box>
          ))}
        </Box>
        {cardBodyColumns
          .filter((column) => !(ineligible && column.eligibleOnly))
          .map((column) => (
            <Row key={column.key} caption={column.title} captionVariant="description" mb={3}>
              {column.render(position)}
            </Row>
          ))}
        {ineligible ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', mt: '0.75rem' }}>
            <IneligibleReasonLabel reason={position.ineligibleReason} />
          </Box>
        ) : (
          <Button
            variant="tertiary"
            fullWidth
            onClick={() => onMigrate?.(position)}
            sx={{ mt: '0.75rem' }}
          >
            <Trans>Migrate</Trans>
          </Button>
        )}
      </ListMobileItem>
    );
  };

  const renderRow = (position: T) => {
    const ineligible = position.canMigrate === false;

    return (
      <ListItem key={position.id} minHeight={72} sx={{ pr: 3 }}>
        {columns.map((column) => (
          <ListColumn key={column.key} {...columnLayout(column)} isRow={column.isRow}>
            {ineligible && column.eligibleOnly ? null : column.render(position)}
          </ListColumn>
        ))}
        {/* The reason is wider than the button it replaces, so it runs over the column before it
            rather than pushing every other column out of line with the header. */}
        <ListColumn {...ACTION_COLUMN_LAYOUT} align="right">
          {ineligible ? (
            <IneligibleReasonLabel reason={position.ineligibleReason} />
          ) : (
            <Button variant="tertiary" size="small" onClick={() => onMigrate?.(position)}>
              <Trans>Migrate</Trans>
            </Button>
          )}
        </ListColumn>
      </ListItem>
    );
  };

  return (
    <Paper variant="table">
      <Box
        sx={{
          ...cardHeaderBandSx,
          px: '1rem',
          borderTopLeftRadius: 'inherit',
          borderTopRightRadius: 'inherit',
        }}
      >
        <Typography variant="h5" component="h3" color="fg-1">
          {title}
        </Typography>
      </Box>

      {showCards ? (
        <Box>
          {eligiblePositions.map(renderCard)}
          {toggle}
          <Collapse in={ineligibleOpen} unmountOnExit>
            <Box sx={INELIGIBLE_LIST_SX}>{ineligiblePositions.map(renderCard)}</Box>
          </Collapse>
        </Box>
      ) : (
        <>
          <ListHeaderWrapper sx={{ pr: 3 }}>
            {columns.map((column) => (
              <ListColumn key={column.key} {...columnLayout(column)}>
                <ListHeaderTitle
                  sortKey={column.key}
                  sortName={sortName}
                  sortDesc={sortDesc}
                  setSortName={setSortName}
                  setSortDesc={setSortDesc}
                  source={sortSource}
                >
                  {column.title}
                </ListHeaderTitle>
              </ListColumn>
            ))}
            <ListColumn {...ACTION_COLUMN_LAYOUT} />
          </ListHeaderWrapper>

          {eligiblePositions.map(renderRow)}
          {toggle}
          <Collapse in={ineligibleOpen} unmountOnExit>
            <Box sx={INELIGIBLE_LIST_SX}>{ineligiblePositions.map(renderRow)}</Box>
          </Collapse>
        </>
      )}
    </Paper>
  );
};
