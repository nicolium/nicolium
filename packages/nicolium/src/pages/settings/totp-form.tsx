import React, { useState } from 'react';
import { useIntl, defineMessages } from 'react-intl';

import ColumnLoading from '@/components/column-loading';
import Column from '@/components/ui/column';
import { useFeatures } from '@/hooks/use-features';
import { useMfaConfig } from '@/queries/security/use-mfa';

import DisableOtpForm from './components/disable-otp-form';
import EnableOtpForm from './components/enable-otp-form';
import OtpConfirmForm from './components/otp-confirm-form';

const messages = defineMessages({
  heading: { id: 'column.mfa.totp', defaultMessage: 'One-time password authentication' },
});

const TotpFormPage: React.FC = () => {
  const intl = useIntl();
  const features = useFeatures();
  const [displayOtpForm, setDisplayOtpForm] = useState<boolean>(false);

  const { data: mfa } = useMfaConfig();

  const handleSetupProceedClick = (event: React.MouseEvent) => {
    event.preventDefault();
    setDisplayOtpForm(true);
  };

  if (!mfa) return <ColumnLoading />;

  return (
    <Column label={intl.formatMessage(messages.heading)}>
      <div className='mfa-setup'>
        {mfa.settings.totp ? (
          <DisableOtpForm />
        ) : (
          <>
            {features.manageMfaBackupCodes && (
              <EnableOtpForm
                displayOtpForm={displayOtpForm || mfa.settings.enabled}
                handleSetupProceedClick={handleSetupProceedClick}
                type='totp'
              />
            )}
            {(displayOtpForm || mfa.settings.enabled || !features.manageMfaBackupCodes) && (
              <OtpConfirmForm />
            )}
          </>
        )}
      </div>
    </Column>
  );
};

export { TotpFormPage as default };
