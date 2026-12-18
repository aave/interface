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
import { PlusMinusIcon } from 'src/components/icons/PlusMinusIcon';
import { TABLE_CARDS_BELOW } from 'src/components/lists/listBreakpoints';
import { ListColumn } from 'src/components/lists/ListColumn';
import { ListHeaderTitle } from 'src/components/lists/ListHeaderTitle';
import { ListHeaderWrapper } from 'src/components/lists/ListHeaderWrapper';
import { ListItem } from 'src/components/lists/ListItem';
import { ListMobileItem } from 'src/components/lists/ListMobileItem';
import { Row } from 'src/components/primitives/Row';
import { cardHeaderBandSx, cardHeaderTitleSx } from 'src/utils/cardStyles';
import { motion as motionTokens } from 'src/utils/motion';
import { TextMorph } from 'torph/react';

import { INELIGIBLE_POSITIONS } from '../../../utils/copy';
import { V4MigrationIneligibleReason } from '../../../V4MigrationIneligibleReason';
import { sortPositions, SortValue } from '../../utils/positions';
import { IneligibleReason, IneligibleReasonDebug } from '../../utils/types';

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
  ineligibleDebug?: IneligibleReasonDebug;
}

// Sits a little further from the edge than the button, without changing the row's own padding:
// that would resize the flexible columns and put them out of line with the rows above.
const REASON_WRAPPER = { sx: { mr: '0.25rem' } } as const;

// The rule between the toggle and the rows under it belongs to the rows, so it opens and closes
// with them instead of appearing once the animation is over.
const INELIGIBLE_LIST_SX = { borderTop: '1px solid', borderColor: 'border-0' } as const;

const TOGGLE_SX = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  width: '100%',
  height: '3rem',
  pl: '1rem',
  pr: '1rem',
  color: 'fg-1',
  '&:hover [data-icon], &.Mui-focusVisible [data-icon]': { color: 'fg-1' },
  '&.Mui-focusVisible': { outline: '2px solid', outlineOffset: '-2px' },
  '&:last-child': { borderBottomLeftRadius: 'inherit', borderBottomRightRadius: 'inherit' },
} as const;

const TOGGLE_ICON_SX = {
  display: 'inline-flex',
  mx: '0.4375rem',
  color: 'fg-3',
  transition: `color ${motionTokens.duration.hover}ms ${motionTokens.easing.standard}`,
} as const;

const EMPTY_SX = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  gap: '0.5rem',
  py: '3rem',
  px: '1rem',
  textAlign: 'center',
  borderBottom: '1px solid',
  borderColor: 'border-0',
  '&:last-child': { borderBottom: 0 },
} as const;

const EMPTY_DESCRIPTION_SX = { lineHeight: '1.1875rem', letterSpacing: 'normal' } as const;

/** Opens the positions that cannot be migrated, listed under the ones that can. */
const IneligibleToggle = ({ open, onToggle }: { open: boolean; onToggle: () => void }) => (
  <ButtonBase onClick={onToggle} aria-expanded={open} sx={TOGGLE_SX}>
    <Typography variant="h5" color="inherit">
      <TextMorph>{open ? INELIGIBLE_POSITIONS.hide() : INELIGIBLE_POSITIONS.show()}</TextMorph>
    </Typography>
    <Box data-icon sx={TOGGLE_ICON_SX}>
      <PlusMinusIcon open={open} sx={{ fontSize: 20 }} />
    </Box>
  </ButtonBase>
);

interface PositionsTableProps<T> {
  title: ReactNode;
  /** Takes the place of the rows when none of the positions can be migrated. */
  empty: { title: ReactNode; description: ReactNode };
  positions: T[];
  columns: PositionsColumn<T>[];
  sortSource: string;
  onMigrate?: (position: T) => void;
}

export const PositionsTable = <T extends MigratablePosition>({
  title,
  empty,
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
  const noneEligible = eligiblePositions.length === 0;
  const [ineligibleOpen, setIneligibleOpen] = useState(false);
  const toggle = ineligiblePositions.length > 0 && (
    <IneligibleToggle open={ineligibleOpen} onToggle={() => setIneligibleOpen((open) => !open)} />
  );
  const emptyState = (
    <Box sx={EMPTY_SX}>
      <Typography variant="h5" color="fg-1">
        {empty.title}
      </Typography>
      <Typography variant="description" color="fg-3" sx={EMPTY_DESCRIPTION_SX}>
        {empty.description}
      </Typography>
    </Box>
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
            <V4MigrationIneligibleReason
              reason={position.ineligibleReason}
              debug={position.ineligibleDebug}
              wrapperProps={REASON_WRAPPER}
            />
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
            <V4MigrationIneligibleReason
              reason={position.ineligibleReason}
              debug={position.ineligibleDebug}
              wrapperProps={REASON_WRAPPER}
            />
          ) : (
            <Button variant="tertiary" size="small" onClick={() => onMigrate?.(position)}>
              <Trans>Migrate</Trans>
            </Button>
          )}
        </ListColumn>
      </ListItem>
    );
  };

  const header = (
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
  );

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
        <Typography variant="h5" component="h3" sx={cardHeaderTitleSx}>
          {title}
        </Typography>
      </Box>

      {showCards ? (
        <Box sx={{ borderRadius: 'inherit' }}>
          {noneEligible ? emptyState : eligiblePositions.map(renderCard)}
          {toggle}
          <Collapse in={ineligibleOpen} unmountOnExit>
            <Box sx={INELIGIBLE_LIST_SX}>{ineligiblePositions.map(renderCard)}</Box>
          </Collapse>
        </Box>
      ) : (
        <>
          {noneEligible ? emptyState : header}
          {eligiblePositions.map(renderRow)}
          {toggle}
          <Collapse in={ineligibleOpen} unmountOnExit>
            <Box sx={INELIGIBLE_LIST_SX}>
              {noneEligible && header}
              {ineligiblePositions.map(renderRow)}
            </Box>
          </Collapse>
        </>
      )}
    </Paper>
  );
};
