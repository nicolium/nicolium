import { Navigate } from '@tanstack/react-router';
import React from 'react';
import { useIntl, defineMessages, FormattedMessage } from 'react-intl';

import ColumnLoading from '@/components/column-loading';
import List, { ListItem } from '@/components/list';
import Column from '@/components/ui/column';
import { useFeatures } from '@/hooks/use-features';
import { useMfaConfig } from '@/queries/security/use-mfa';

const messages = defineMessages({
  heading: { id: 'column.mfa', defaultMessage: 'Multi-factor authentication' },
});

const MfaForm: React.FC = () => {
  const intl = useIntl();
  const features = useFeatures();

  const { data: mfa } = useMfaConfig();

  if (!mfa) return <ColumnLoading />;

  if (!features.manageMfaWebauthn) {
    return <Navigate to='/settings/mfa/totp' replace />;
  }

  return (
    <Column label={intl.formatMessage(messages.heading)}>
      <List>
        <ListItem
          to='/settings/mfa/totp'
          label={
            <FormattedMessage
              id='column.mfa.totp'
              defaultMessage='One-time password authentication'
            />
          }
        >
          <span>
            {mfa.settings.totp ? (
              <FormattedMessage id='mfa.enabled' defaultMessage='Enabled' />
            ) : (
              <FormattedMessage id='mfa.disabled' defaultMessage='Disabled' />
            )}
          </span>
        </ListItem>
        <ListItem
          to='/settings/mfa/webauthn'
          label={
            <FormattedMessage
              id='column.mfa.webauthn'
              defaultMessage='Passkey authentication (WebAuthn)'
            />
          }
        >
          <span>
            {mfa.settings.webauthn ? (
              <FormattedMessage id='mfa.enabled' defaultMessage='Enabled' />
            ) : (
              <FormattedMessage id='mfa.disabled' defaultMessage='Disabled' />
            )}
          </span>
        </ListItem>
      </List>
    </Column>
  );
};

export { MfaForm as default };
