import { ROUTES } from 'src/components/primitives/Link';
import { flagGate } from 'src/flags/server-flags';
import { FlowLayout } from 'src/layouts/FlowLayout';
import { V4MigrationEarnFlow } from 'src/modules/v4Migration/V4MigrationEarnFlow';

// 404 unless the v4-migration flag is on (LaunchDarkly, or a Vercel Toolbar override on previews).
export const getServerSideProps = flagGate('v4Migration');

export default function MigrateEarn() {
  return <V4MigrationEarnFlow />;
}

MigrateEarn.getLayout = function getLayout(page: React.ReactElement) {
  return <FlowLayout closeHref={ROUTES.migrationToolV4}>{page}</FlowLayout>;
};
