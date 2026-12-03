import React from 'react';

import { useCredentialAccount } from '@/queries/accounts/use-account-credentials';

import { Avatar } from './accounts/avatar';

interface ICurrentAccountAvatar {
  size?: number;
}

const CurrentAccountAvatar: React.FC<ICurrentAccountAvatar> = ({ size = 24 }) => {
  const { data: currentAccount } = useCredentialAccount();

  return (
    <Avatar
      key={currentAccount?.id}
      default={currentAccount?.avatar_default}
      src={currentAccount?.avatar}
      staticSrc={currentAccount?.avatar_static}
      description={currentAccount?.avatar_description}
      label={currentAccount?.display_name || currentAccount?.acct}
      size={size}
    />
  );
};

export { CurrentAccountAvatar };
