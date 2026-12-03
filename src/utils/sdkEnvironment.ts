import { local, production, staging } from '@aave/react';

import { installQueryHashFetch } from './queryHash';

const SDK_ENVIRONMENT_PRESET = (() => {
  switch (process.env.NEXT_PUBLIC_BACKEND_ENVIRONMENT) {
    case 'local':
      return local;
    case 'staging':
      return staging;
    default:
      return production;
  }
})();

export const SDK_ENVIRONMENT = {
  ...SDK_ENVIRONMENT_PRESET,
  backend: process.env.NEXT_PUBLIC_GRAPHQL_ENDPOINT || SDK_ENVIRONMENT_PRESET.backend,
};

installQueryHashFetch(SDK_ENVIRONMENT.backend);

// Pool reserves, user positions and eModes read from the backend instead of RPC. Off until the
// configured backend matches the RPC values.
export const BACKEND_POOL_READS = process.env.NEXT_PUBLIC_ENABLE_BACKEND_POOL_READS === 'true';
