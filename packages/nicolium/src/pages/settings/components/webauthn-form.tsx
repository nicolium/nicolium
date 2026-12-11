import iconTrash from '@phosphor-icons/core/regular/trash.svg';
import { browserSupportsWebAuthn } from '@simplewebauthn/browser';
import React, { useState } from 'react';
import { defineMessages, FormattedMessage, useIntl } from 'react-intl';

import List, { ListItem } from '@/components/list';
import Form from '@/components/ui/form';
import FormGroup from '@/components/ui/form-group';
import IconButton from '@/components/ui/icon-button';
import Input from '@/components/ui/input';
import {
  useAddPasskey,
  useRemovePasskey,
  useWebauthnCredentials,
} from '@/queries/security/use-mfa';
import { useModalsActions } from '@/stores/modals';
import toast from '@/toast';

const messages = defineMessages({
  addSuccess: { id: 'mfa.webauthn.add.success', defaultMessage: 'Passkey added' },
  addFail: { id: 'mfa.webauthn.add.fail', defaultMessage: 'Failed to add passkey' },
  removeSuccess: { id: 'mfa.webauthn.remove.success', defaultMessage: 'Passkey removed' },
  removeFail: { id: 'mfa.disable.fail', defaultMessage: 'Incorrect password. Try again.' },
  remove: { id: 'mfa.webauthn.remove', defaultMessage: 'Remove passkey' },
  unnamed: { id: 'mfa.webauthn.unnamed', defaultMessage: 'Unnamed passkey' },
  namePlaceholder: { id: 'mfa.webauthn.name.placeholder', defaultMessage: 'Name' },
  passwordPlaceholder: { id: 'mfa.mfa_setup.password.placeholder', defaultMessage: 'Password' },
});

const WebauthnForm: React.FC = () => {
  const intl = useIntl();
  const { openModal } = useModalsActions();

  const [name, setName] = useState('');
  const [password, setPassword] = useState('');

  const { data: credentials = [] } = useWebauthnCredentials();
  const { mutate: addPasskey, isPending: isAdding } = useAddPasskey();
  const { mutate: removePasskey, isPending: isRemoving } = useRemovePasskey();

  const isPending = isAdding || isRemoving;

  const handleSubmit = () => {
    addPasskey(
      { name, password },
      {
        onSuccess: () => {
          toast.success(messages.addSuccess);
          setName('');
          setPassword('');
        },
        onError: (error) => {
          console.log(error);
          toast.error(messages.addFail);
        },
      },
    );
  };

  const handleRemove = (id: string) => {
    openModal('TEXT_FIELD', {
      heading: (
        <FormattedMessage
          id='mfa.webauthn.remove.heading'
          defaultMessage='Enter your current password to remove a passkey'
        />
      ),
      placeholder: intl.formatMessage(messages.passwordPlaceholder),
      confirm: (
        <FormattedMessage id='mfa.webauthn.remove.confirm' defaultMessage='Remove passkey' />
      ),
      singleLine: true,
      type: 'password',
      onConfirm: (password) => {
        removePasskey(
          { id, password },
          {
            onSuccess: () => {
              toast.success(messages.removeSuccess);
              setPassword('');
            },
            onError: () => {
              toast.error(messages.removeFail);
            },
          },
        );
      },
    });
  };

  if (!browserSupportsWebAuthn()) return null;

  return (
    <Form className='webauthn-form' onSubmit={handleSubmit}>
      <div className='webauthn-form__header'>
        <p className='webauthn-form__title'>
          <FormattedMessage id='mfa.webauthn.title' defaultMessage='Passkeys' />
        </p>

        <p className='webauthn-form__description'>
          <FormattedMessage
            id='mfa.webauthn.description'
            defaultMessage='Use a passkey stored on your device or a security key as a second factor.'
          />
        </p>
      </div>

      {credentials.length > 0 && (
        <List>
          {credentials.map((credential) => (
            <ListItem
              key={credential.id}
              label={credential.name || intl.formatMessage(messages.unnamed)}
            >
              <IconButton
                src={iconTrash}
                title={intl.formatMessage(messages.remove)}
                onClick={() => handleRemove(credential.id)}
                disabled={isPending}
                theme='secondary'
              />
            </ListItem>
          ))}
        </List>
      )}

      <h3 className='card-title'>
        <FormattedMessage id='mfa.webauthn.new.heading' defaultMessage='New passkey' />
      </h3>

      <FormGroup
        labelText={<FormattedMessage id='mfa.webauthn.name.label' defaultMessage='Passkey name' />}
      >
        <Input
          name='name'
          placeholder={intl.formatMessage(messages.namePlaceholder)}
          onChange={(e) => setName(e.target.value)}
          disabled={isPending}
          value={name}
          type='text'
        />
      </FormGroup>

      <FormGroup
        labelText={
          <FormattedMessage id='mfa.mfa_setup.password.placeholder' defaultMessage='Password' />
        }
        hintText={
          <FormattedMessage
            id='mfa.webauthn.password.hint'
            defaultMessage='Enter your current password to add or remove passkeys.'
          />
        }
      >
        <Input
          type='password'
          name='password'
          placeholder={intl.formatMessage(messages.passwordPlaceholder)}
          onChange={(e) => setPassword(e.target.value)}
          disabled={isPending}
          value={password}
          required
        />
      </FormGroup>

      <div className='webauthn-form__actions form__actions'>
        <button type='submit' disabled={isPending}>
          <FormattedMessage id='mfa.webauthn.add' defaultMessage='Add passkey' />
        </button>
      </div>
    </Form>
  );
};

export { WebauthnForm as default };
