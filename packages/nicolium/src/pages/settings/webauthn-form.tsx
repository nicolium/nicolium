import React from 'react';
import { useIntl, defineMessages } from 'react-intl';

import ColumnLoading from '@/components/column-loading';
import Column from '@/components/ui/column';
import { useFeatures } from '@/hooks/use-features';
import { useMfaConfig } from '@/queries/security/use-mfa';

import { BackupCodes } from './components/backup-codes';
import WebauthnForm from './components/webauthn-form';

const messages = defineMessages({
  heading: { id: 'column.mfa.webauthn', defaultMessage: 'Passkey authentication (WebAuthn)' },
});

const MfaForm: React.FC = () => {
  const intl = useIntl();
  const features = useFeatures();

  const { data: mfa } = useMfaConfig();

  if (!mfa) return <ColumnLoading />;

  return (
    <Column label={intl.formatMessage(messages.heading)}>
      {!mfa.settings.enabled && !features.manageMfaBackupCodes && <BackupCodes />}
      <WebauthnForm />
    </Column>
  );
};

export { MfaForm as default };
