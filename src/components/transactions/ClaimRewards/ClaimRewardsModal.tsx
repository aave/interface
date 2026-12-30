import React from 'react';
import { UserAuthenticated } from 'src/components/UserAuthenticated';
import { useClaimableRewardsData } from 'src/hooks/app-data-provider/useClaimableRewardsData';
import { ModalType, useModalContext } from 'src/hooks/useModal';

import { BasicModal } from '../../primitives/BasicModal';
import { ClaimRewardsModalContent } from './ClaimRewardsModalContent';

export const ClaimRewardsModal = () => {
  const { type, close } = useModalContext();
  const { user: claimsUser, reserves } = useClaimableRewardsData(type === ModalType.ClaimRewards);
  return (
    <BasicModal open={type === ModalType.ClaimRewards} setOpen={close}>
      <UserAuthenticated>
        {(user) => <ClaimRewardsModalContent user={claimsUser ?? user} reserves={reserves} />}
      </UserAuthenticated>
    </BasicModal>
  );
};
