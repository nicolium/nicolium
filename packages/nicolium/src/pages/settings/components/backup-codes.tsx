import React, { useEffect, useState } from 'react';
import { defineMessages, FormattedMessage } from 'react-intl';

import Spinner from '@/components/ui/spinner';
import { useClient } from '@/hooks/use-client';
import toast from '@/toast';

const messages = defineMessages({
  codesFail: { id: 'security.codes.fail', defaultMessage: 'Failed to fetch backup codes' },
});

interface IBackupCodes {
  type: 'totp' | 'webauthn';
}

const BackupCodes: React.FC<IBackupCodes> = ({ type }) => {
  const client = useClient();

  const [backupCodes, setBackupCodes] = useState<Array<string>>([]);

  useEffect(() => {
    client.settings.mfa
      .getMfaBackupCodes()
      .then(({ codes: backupCodes }) => {
        setBackupCodes(backupCodes);
      })
      .catch(() => {
        toast.error(messages.codesFail);
      });
  }, []);

  return (
    <>
      <p className='enable-otp-form__warning'>
        {type === 'totp' ? (
          <FormattedMessage
            id='mfa.setup_warning'
            defaultMessage='Write these codes down or save them somewhere secure - otherwise you won’t see them again. If you lose access to your 2FA app and recovery codes you’ll be locked out of your account.'
          />
        ) : (
          <FormattedMessage
            id='mfa.setup_warning.webauthn'
            defaultMessage='Write these codes down or save them somewhere secure - otherwise you won’t see them again. If you lose access to your passkey you’ll be locked out of your account.'
          />
        )}
      </p>

      <div className='enable-otp-form__codes-box'>
        <p className='enable-otp-form__codes-title'>
          <FormattedMessage id='mfa.setup_recoverycodes' defaultMessage='Recovery codes' />
        </p>

        {backupCodes.length > 0 ? (
          <div className='enable-otp-form__codes-grid'>
            {backupCodes.map((code) => (
              <p key={code}>{code}</p>
            ))}
          </div>
        ) : (
          <Spinner />
        )}
      </div>
    </>
  );
};

export { BackupCodes };
