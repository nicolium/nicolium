import { Card, Text, TextInput, useTheme } from '@mkljczk/react-native-paper';
import React from 'react';
import { defineMessages, FormattedMessage, useIntl } from 'react-intl';
import { View } from 'react-native';

import { useFeatures, useInstance } from '@/contexts/current-account-context';
import { useAccount } from '@/queries/accounts/use-account';
import { useCollection } from '@/queries/accounts/use-collections';
import { useBlockAccountMutation } from '@/queries/accounts/use-relationship';
import { useReportAccountMutation } from '@/queries/accounts/use-report';
import { getDomain } from '@/utils/accounts';
import { toast } from '@/utils/toast';

import { CollectionItem } from '../collections/collection-item';
import { Status } from '../statuses/status';
import { DialogOrSheet, type DialogOrSheetAction } from '../ui/dialog-or-sheet';
import { type IListSections, List } from '../ui/list';

import { Account } from './account';

import type { Account as AccountEntity } from 'pl-api';

const messages = defineMessages({
  cancel: { id: 'common.cancel', defaultMessage: 'Cancel' },
  previous: { id: 'report.previous', defaultMessage: 'Previous' },
  next: { id: 'report.next', defaultMessage: 'Next' },
  submit: { id: 'report.submit', defaultMessage: 'Submit' },
  reason: { id: 'report.reason.title', defaultMessage: 'Reason for reporting' },
  placeholder: { id: 'report.placeholder', defaultMessage: 'Additional comments' },
  furtherActions: { id: 'report.other_actions.further_actions', defaultMessage: 'Further actions' },
  block: { id: 'report.block', defaultMessage: 'Block {target}' },
  forward: { id: 'report.forward', defaultMessage: 'Forward to {target}' },
  submitSuccess: { id: 'report.submit.success', defaultMessage: 'Report submitted' },
  submitFail: { id: 'report.submit.fail', defaultMessage: 'Failed to submit report' },
});

interface IReportDialogFirstStep {
  ruleIds: Array<string>;
  setRuleIds: (value: Array<string>) => void;
  comment: string;
  setComment: (value: string) => void;
}

const ReportDialogFirstStep: React.FC<IReportDialogFirstStep> = ({
  ruleIds,
  setRuleIds,
  comment,
  setComment,
}) => {
  const intl = useIntl();

  const { rules } = useInstance();
  const shouldRequireRule = rules.length > 0;

  const listSections: IListSections = React.useMemo(() => {
    if (!shouldRequireRule) return [];

    return [
      {
        subheader: intl.formatMessage(messages.reason),
        items: rules.map((rule) => ({
          label: rule.text,
          sublabel: rule.hint,
          type: 'toggle',
          active: ruleIds.includes(rule.id),
          onPress: () => {
            let newRuleIds;
            if (ruleIds.includes(rule.id)) newRuleIds = ruleIds.filter((id) => id !== rule.id);
            else newRuleIds = [...ruleIds, rule.id];
            setRuleIds(newRuleIds);
          },
        })),
      },
    ];
  }, [rules, shouldRequireRule, ruleIds]);

  return (
    <>
      {shouldRequireRule && (
        <List sections={listSections} style={{ marginTop: -8, marginHorizontal: -16 }} />
      )}
      <TextInput
        variant='outlined'
        multiline
        label={intl.formatMessage(messages.placeholder)}
        placeholder={intl.formatMessage(messages.placeholder)}
        value={comment}
        onChangeText={setComment}
      />
    </>
  );
};

interface IReportDialogSecondStep {
  account: AccountEntity;
  canForward: boolean;
  block: boolean;
  setBlock: React.Dispatch<React.SetStateAction<boolean>>;
  forward: boolean;
  setForward: React.Dispatch<React.SetStateAction<boolean>>;
}

const ReportDialogSecondStep: React.FC<IReportDialogSecondStep> = ({
  account,
  canForward,
  block,
  setBlock,
  forward,
  setForward,
}) => {
  const intl = useIntl();

  const listSections: IListSections = React.useMemo(() => {
    if (account?.relationship?.blocking === true && !canForward) return [];

    const section: IListSections[number] = {
      subheader: intl.formatMessage(messages.furtherActions),
      items: [],
    };

    if (account?.relationship?.blocking !== true) {
      section.items.push({
        label: intl.formatMessage(messages.block, {
          target: '@' + account?.acct,
        }),
        type: 'toggle',
        active: block,
        onPress: () => setBlock((value) => !value),
      });
    }

    if (canForward) {
      section.items.push({
        label: intl.formatMessage(messages.forward, {
          target: account && getDomain(account),
        }),
        type: 'toggle',
        active: forward,
        onPress: () => setForward((value) => !value),
      });
    }

    return [section];
  }, [account.relationship, block, forward, canForward]);

  return <List sections={listSections} style={{ marginTop: -8, marginHorizontal: -16 }} />;
};

interface IReportDialog {
  accountId: string;
  statusId?: string;
  collectionId?: string;
  visible: boolean;
  onDismiss: () => void;
}

const ReportDialog: React.FC<IReportDialog> = ({
  accountId,
  statusId,
  collectionId,
  visible,
  onDismiss,
}) => {
  const intl = useIntl();
  const features = useFeatures();
  const { colors } = useTheme();
  const instance = useInstance();

  const { data: account } = useAccount(accountId, true);
  const { mutate: blockAccount } = useBlockAccountMutation(accountId);
  const { mutate: reportAccount, isPending } = useReportAccountMutation(accountId);
  const { data: collection } = useCollection(collectionId);

  const [step, setStep] = React.useState<0 | 1>(0);
  const [ruleIds, setRuleIds] = React.useState<Array<string>>([]);
  const [comment, setComment] = React.useState('');
  const [block, setBlock] = React.useState(false);
  const [forward, setForward] = React.useState(false);
  const [closing, setClosing] = React.useState(false);

  const handleClose = () => setClosing(true);

  const handleSubmit = () => {
    reportAccount(
      {
        rule_ids: ruleIds.length ? ruleIds : undefined,
        status_ids: statusId ? [statusId] : undefined,
        collection_ids: collectionId ? [collectionId] : undefined,
        comment,
        forward: canForward && forward,
      },
      {
        onSuccess: () => {
          toast.success(intl.formatMessage(messages.submitSuccess));
          handleClose();
        },
        onError: () => toast.error(intl.formatMessage(messages.submitFail)),
      },
    );

    if (block) blockAccount(undefined);
  };

  const canForward = !account?.local && features.federating && features.reportForwarding;

  const hasSecondStep = account?.relationship?.blocking !== true || canForward;

  const actions: Array<DialogOrSheetAction> = [
    step === 0
      ? {
          icon: 'xmark',
          label: intl.formatMessage(messages.cancel),
          onPress: handleClose,
        }
      : {
          icon: 'arrow.left',
          label: intl.formatMessage(messages.previous),
          onPress: () => setStep(0),
        },
    hasSecondStep && step === 0
      ? {
          icon: 'arrow.right',
          label: intl.formatMessage(messages.next),
          onPress: () => setStep(1),
        }
      : {
          icon: 'checkmark',
          label: intl.formatMessage(messages.submit),
          onPress: handleSubmit,
          confirm: true,
          loading: isPending,
        },
  ];

  return (
    <DialogOrSheet
      visible={visible && !closing}
      handleDismiss={onDismiss}
      title={
        <FormattedMessage
          id='report.target'
          defaultMessage='Reporting {target}'
          values={{ target: `@${account?.username}` }}
        />
      }
      actions={actions}
    >
      <View style={{ gap: 16 }}>
        <Text variant='bodyMedium' style={{ color: colors.onSurfaceVariant }}>
          <FormattedMessage
            id='report.hint'
            defaultMessage='The report will be sent to {domain} staff.'
            values={{ domain: instance.title }}
          />
        </Text>

        <Card mode='outlined' contentStyle={{ paddingHorizontal: 0, paddingVertical: 0 }}>
          {statusId ? (
            <Status id={statusId} compact withActions={false} textOnly />
          ) : (
            <Account id={accountId} style={{ paddingHorizontal: 16, paddingVertical: 8 }} />
          )}
        </Card>

        {collection && (
          <View style={{ gap: 8 }}>
            <Text variant='bodyMedium' style={{ color: colors.onSurfaceVariant }}>
              <FormattedMessage
                id='report.target_collection'
                defaultMessage='Reported collection'
              />
            </Text>
            <Card mode='outlined' contentStyle={{ paddingHorizontal: 0, paddingVertical: 0 }}>
              <CollectionItem collection={collection} disabled />
            </Card>
          </View>
        )}

        {step === 0 ? (
          <ReportDialogFirstStep
            ruleIds={ruleIds}
            setRuleIds={setRuleIds}
            comment={comment}
            setComment={setComment}
          />
        ) : (
          account && (
            <ReportDialogSecondStep
              account={account}
              canForward={canForward}
              block={block}
              setBlock={setBlock}
              forward={forward}
              setForward={setForward}
            />
          )
        )}
      </View>
    </DialogOrSheet>
  );
};

export { ReportDialog };
