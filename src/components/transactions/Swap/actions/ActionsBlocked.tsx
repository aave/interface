import { Trans } from '@lingui/macro';

import { SwapState } from '../types';
import { InactiveButton } from './InactiveButton';

type blockType = 'errors' | 'generic';
const stateToBlockType = (state: SwapState): blockType => {
  if (state.error) return 'errors';
  return 'generic';
};

export const ActionsBlocked: React.FC<{ state: SwapState }> = ({ state }) => {
  const blockType = stateToBlockType(state);

  return (
    <InactiveButton>
      {blockType === 'errors' ? <Trans>Check errors</Trans> : <Trans>Swap</Trans>}
    </InactiveButton>
  );
};
