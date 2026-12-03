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
  backend: 'https://api.v3.aave.com/graphql',
};

installQueryHashFetch(SDK_ENVIRONMENT.backend);
