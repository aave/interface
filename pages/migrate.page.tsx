import { flagGate } from 'src/flags/server-flags';
import { MainLayout } from 'src/layouts/MainLayout';
import { V4MigrationPageContainer } from 'src/modules/v4Migration/V4MigrationPageContainer';

// 404 unless the v4-migration flag is on (LaunchDarkly, or a Vercel Toolbar override on previews).
export const getServerSideProps = flagGate('v4Migration');

export default function Migrate() {
  return <V4MigrationPageContainer />;
}

Migrate.getLayout = function getLayout(page: React.ReactElement) {
  return <MainLayout>{page}</MainLayout>;
};
