import { Trans } from '@lingui/macro';
import { Button, Typography } from '@mui/material';
import { Link, ROUTES } from 'src/components/primitives/Link';
import { useWeb3Context } from 'src/libs/hooks/useWeb3Context';

import { useMigrationOpportunities } from '../hooks/useMigrationApi';
import { MIGRATION_MARKETS } from '../V4MigrationPage/utils/markets';

interface V4MigrationNavButtonProps {
  /** The header is short on room: say "Migrate" alone. */
  collapsed?: boolean;
}

const ConnectedButton = ({ user, collapsed }: V4MigrationNavButtonProps & { user: string }) => {
  // The same request as the dashboard banner and the migrate page, so it is only made once.
  const { data } = useMigrationOpportunities({ markets: MIGRATION_MARKETS, user });

  // Nothing while it loads or if it fails, as with the dashboard banner.
  if (!data?.some((opportunity) => opportunity.bestTarget)) return null;

  return (
    <Button
      component={Link}
      href={ROUTES.migrationToolV4}
      variant="outlined"
      sx={{
        p: '0 0.88rem',
        minWidth: 'unset',
        alignItems: 'center',
        mr: '0.62rem',
        whiteSpace: 'nowrap',
      }}
    >
      <Typography component="span" variant="buttonM">
        {collapsed ? <Trans>Migrate</Trans> : <Trans>Migrate to V4</Trans>}
      </Typography>
    </Button>
  );
};

/**
 * The header's shortcut to the migrate page, shown to a wallet with V3 positions that can move to
 * V4. A watched wallet cannot migrate, so it gets none.
 */
export const V4MigrationNavButton = ({ collapsed }: V4MigrationNavButtonProps) => {
  const { currentAccount, readOnlyMode } = useWeb3Context();

  if (!currentAccount || readOnlyMode) return null;

  return <ConnectedButton user={currentAccount} collapsed={collapsed} />;
};
