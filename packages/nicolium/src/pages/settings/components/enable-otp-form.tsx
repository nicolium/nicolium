import { Link } from '@tanstack/react-router';
import React from 'react';
import { FormattedMessage } from 'react-intl';

import { useMfaConfig } from '@/queries/security/use-mfa';

import { BackupCodes } from './backup-codes';

interface IEnableOtpForm {
  displayOtpForm: boolean;
  handleSetupProceedClick: (event: React.MouseEvent) => void;
  type: 'totp' | 'webauthn';
}

const EnableOtpForm: React.FC<IEnableOtpForm> = ({
  displayOtpForm,
  handleSetupProceedClick,
  type,
}) => {
  const { data: mfa } = useMfaConfig();

  return (
    <div className='enable-otp-form'>
      {!mfa?.settings.enabled && <BackupCodes type={type} />}

      {!displayOtpForm && (
        <div className='enable-otp-form__actions form__actions'>
          <Link to='/settings/security'>
            <FormattedMessage id='column.mfa_cancel' defaultMessage='Cancel' />
          </Link>

          <button type='button' onClick={handleSetupProceedClick}>
            <FormattedMessage id='column.mfa_setup' defaultMessage='Proceed to setup' />
          </button>
        </div>
      )}
    </div>
  );
};

export { EnableOtpForm as default };
