import { ROUTES } from 'src/components/primitives/Link';
import { flagGate } from 'src/flags/server-flags';
import { FlowLayout } from 'src/layouts/FlowLayout';
import { V4MigrationBorrowFlow } from 'src/modules/v4Migration/V4MigrationBorrowFlow';

// 404 unless the v4-migration flag is on (LaunchDarkly, or a Vercel Toolbar override on previews).
export const getServerSideProps = flagGate('v4Migration');

export default function MigrateBorrow() {
  return <V4MigrationBorrowFlow />;
}

MigrateBorrow.getLayout = function getLayout(page: React.ReactElement) {
  return <FlowLayout closeHref={ROUTES.migrationToolV4}>{page}</FlowLayout>;
};
