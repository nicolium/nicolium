import {
  Card,
  Icon,
  IconButton,
  Text,
  TouchableRipple,
  useTheme,
} from '@mkljczk/react-native-paper';
import { Link, useNavigation } from '@react-navigation/native';
import { EyeSlashIcon } from 'phosphor-react-native/src/icons/EyeSlash';
import { PaperclipIcon } from 'phosphor-react-native/src/icons/Paperclip';
import { QuotesIcon } from 'phosphor-react-native/src/icons/Quotes';
import React from 'react';
import { FormattedDate, FormattedMessage, useIntl } from 'react-intl';
import { useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';

import { useCompactMode } from '@/hooks/use-compact-mode';
import { type SelectedStatus, useStatus } from '@/queries/statuses/use-status';
import { useStatusTranslation } from '@/queries/statuses/use-status-translation';
import { useStatusMeta, useStatusMetaActions } from '@/stores/status-meta';
import { openUrl } from '@/utils/url';

import { Account } from '../accounts/account';
import { iconHelper } from '../ui/icon';
import { UIStatus } from '../ui/status';

import { StatusActions } from './status-actions';
import { StatusActionsDropdown } from './status-actions-dropdown';
import {
  StatusMaybeFollowedHashtagChip,
  StatusPinnedChip,
  StatusRebloggedChip,
} from './status-chips';
import { StatusEmojiReactions } from './status-emoji-reactions';
import StatusFakeNewsAlert from './status-fake-news-alert';
import { StatusLinkPreview } from './status-link-preview';
import { StatusMedia } from './status-media';
import { StatusPoll } from './status-poll';
import { StatusQuote } from './status-quote';
import { StatusReplyMentions } from './status-reply-mentions';
import StatusTranslateButton from './status-translate-button';
import { StatusVisibilityIcon } from './status-visibility-icon';

import type { FilterContext, FilterResult } from 'pl-api';

/** Returns the hour if the text contains only an hour */
const isOnlyHour = (text: string): string | false => {
  try {
    const rawHour = text
      .trim()
      ?.replace(/^[\s\u2000-\u200f]+|[\s\u2000-\u200f]+$/g, '')
      .match(/^([01]?\d|2[0-3]):?[0-5]\d$/)?.[0];
    if (!rawHour) return false;
    const hour = rawHour?.includes(':') ? rawHour : `${rawHour.slice(0, -2)}:${rawHour.slice(-2)}`;
    return hour;
  } catch (e) {
    console.error(e);
    return false;
  }
};

interface IStatusDetailedInfo {
  status: SelectedStatus;
}

const StatusDetailedInfo: React.FC<IStatusDetailedInfo> = ({ status }) => {
  const { colors } = useTheme();

  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 4 }}>
      <Text variant='bodyMedium' style={{ color: colors.onSurfaceVariant }}>
        <FormattedDate
          value={new Date(status.created_at)}
          hour12
          year='numeric'
          month='short'
          day='2-digit'
          hour='numeric'
          minute='2-digit'
        />
      </Text>
      {status.edited_at && (
        <>
          <Text variant='bodyMedium' style={{ color: colors.onSurfaceVariant }}>
            ·
          </Text>
          <Link screen='status' params={{ screen: 'history', params: { id: status.id } }}>
            <Text variant='bodyMedium' style={{ color: colors.primary }}>
              <FormattedMessage
                id='status.edited'
                defaultMessage='Edited {date}'
                values={{
                  date: (
                    <FormattedDate
                      value={new Date(status.edited_at)}
                      hour12
                      month='short'
                      day='2-digit'
                      hour='numeric'
                      minute='2-digit'
                    />
                  ),
                }}
              />
            </Text>
          </Link>
        </>
      )}
      {status.application && (
        <>
          <Text variant='bodyMedium' style={{ color: colors.onSurfaceVariant }}>
            {'· '}
            <FormattedMessage
              id='status.application_name.with_link'
              defaultMessage='Sent from <a>{name}</a>'
              values={{
                name: status.application.name,
                a: (children) => (
                  <Text
                    onPress={
                      status.application?.website
                        ? () => openUrl(status.application!.website!)
                        : undefined
                    }
                    style={{ color: status.application?.website ? colors.primary : undefined }}
                  >
                    {children}
                  </Text>
                ),
              }}
            />
          </Text>
        </>
      )}
    </View>
  );
};

interface IStatus {
  id: string;
  rebloggedBy?: Array<string>;
  showPinned?: boolean;
  context?: FilterContext;
  isConnectedBottom?: boolean | ((status: SelectedStatus) => boolean);
  withLink?: boolean;
  withActions?: boolean;
  style?: StyleProp<ViewStyle>;
  detailed?: boolean;
  compact?: boolean;
  textOnly?: boolean;
  actions?: React.JSX.Element;
  /** passed to CollapsibleContent */
  backgroundColor?: string;
}

const Status: React.FC<IStatus> = ({
  id,
  rebloggedBy,
  showPinned,
  context,
  isConnectedBottom,
  withLink,
  withActions = true,
  style,
  actions,
  backgroundColor,
  ...props
}) => {
  const compactMode = useCompactMode();
  const intl = useIntl();

  const { data: status } = useStatus(id, { withFilteredResults: true });

  const { spoilerExpanded, showFiltered, mediaVisible, targetLanguage } = useStatusMeta(id);
  const { data: translation } = useStatusTranslation(id, targetLanguage);

  const navigation = useNavigation();
  const {
    expandStatusSpoiler,
    collapseStatusSpoiler,
    unfilterStatus,
    undoUnfilterStatus,
    revealStatusMedia,
    hideStatusMedia,
  } = useStatusMetaActions();

  const actualStatus = status?.reblog || status;

  const [hideFilters, warnFilters, blurFilters] = React.useMemo(() => {
    if (!context || !actualStatus) return [[], [], []];

    const hideResults: Array<FilterResult> = [];
    const warnResults: Array<FilterResult> = [];
    const blurResults: Array<FilterResult> = [];

    actualStatus.filtered
      .reduce<Array<FilterResult>>((uniqueFilters, current) => {
        if (
          !uniqueFilters.some(({ filter: uniqueFilter }) => uniqueFilter.id === current.filter.id)
        ) {
          uniqueFilters.push(current);
        }
        return uniqueFilters;
      }, [])
      .forEach((filter) => {
        if (filter.filter.filter_action === 'hide') hideResults.push(filter);
        if (filter.filter.filter_action === 'warn') warnResults.push(filter);
        if (filter.filter.filter_action === 'blur') blurResults.push(filter);
      });

    return [hideResults, warnResults, blurResults];
  }, [actualStatus?.filtered, context]);

  const isTimeOff = React.useMemo(() => {
    if (!actualStatus?.created_at) return;

    const time = isOnlyHour(actualStatus.search_index);
    if (!time) return false;

    const publishedHour = new Intl.DateTimeFormat('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
      timeZone: intl.timeZone,
    }).format(new Date(actualStatus.created_at));
    if (!publishedHour) return false;

    const [hour, minute] = time.split(':').map(Number);
    const [publishedHourValue, publishedMinute] = publishedHour.split(':').map(Number);

    if (hour === publishedHourValue && Math.abs(minute - publishedMinute) === 1) {
      return publishedHour;
    } else {
      return false;
    }
  }, [actualStatus]);

  if (!actualStatus || (hideFilters.length && !props.detailed)) return null;

  const language =
    (translation && (translation.language || targetLanguage)) || actualStatus.language || undefined;

  let chip;

  if (showPinned) {
    chip = <StatusPinnedChip />;
  } else if (rebloggedBy?.length) {
    chip = <StatusRebloggedChip accountIds={rebloggedBy} />;
  } else if (
    (context === 'public' || context === 'home') &&
    actualStatus.reblog &&
    actualStatus.account_id
  ) {
    chip = <StatusRebloggedChip accountIds={[actualStatus.account_id]} />;
  } else if (context === 'home') {
    chip = <StatusMaybeFollowedHashtagChip status={actualStatus} />;
  }

  const statusBody = (
    <UIStatus
      chip={chip}
      account={
        <View style={{ flexDirection: 'row', gap: 8, justifyContent: 'space-between' }}>
          <Account
            id={actualStatus.account_id!}
            timestamp={props.detailed ? undefined : actualStatus.created_at}
            style={{ padding: 8, margin: -8 }}
            withLink
            fullWidthPressable={false}
          />
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            {actions}
            {showFiltered && warnFilters.length > 0 && (
              <IconButton
                icon={iconHelper(EyeSlashIcon)}
                style={{ height: 32, width: 32 }}
                onPress={() => undoUnfilterStatus(actualStatus.id)}
              />
            )}
            <StatusVisibilityIcon status={status} />
            {withActions && <StatusActionsDropdown status={status} detailed={props.detailed} />}
          </View>
        </View>
      }
      displayedMentions={<StatusReplyMentions status={actualStatus} />}
      content={(translation && translation.content) || actualStatus.content}
      emojis={actualStatus.emojis}
      mentions={actualStatus.mentions}
      spoilerText={(translation && translation.spoiler_text) || actualStatus.spoiler_text}
      media={
        props.textOnly ? (
          <>
            {actualStatus.media_attachments.length > 0 && (
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                <Icon source={iconHelper(PaperclipIcon)} size={20} />
                <Text>
                  <FormattedMessage
                    id='status.attachment_count'
                    defaultMessage='{count, plural, one {# attachment} other {# attachments}}'
                    values={{ count: actualStatus.media_attachments.length }}
                  />
                </Text>
              </View>
            )}
            {actualStatus.quote_id && (
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                <Icon source={iconHelper(QuotesIcon)} size={20} />
                <Text>
                  <FormattedMessage id='status.quote_indicator' defaultMessage='Quoted post' />
                </Text>
              </View>
            )}
          </>
        ) : (
          <>
            <StatusMedia
              status={actualStatus}
              compact={props.compact}
              thumbs={props.compact}
              filters={blurFilters}
              mediaVisible={mediaVisible}
              revealStatusMedia={() => revealStatusMedia(actualStatus.id)}
              hideStatusMedia={() => hideStatusMedia(actualStatus.id)}
              language={actualStatus.language || undefined}
            />
            {actualStatus.poll_id && (
              <StatusPoll status={actualStatus} translation={translation || undefined} />
            )}
            {actualStatus.quote_id &&
              (props.compact ? (
                <Card mode='outlined' contentStyle={{ paddingHorizontal: 0, paddingVertical: 0 }}>
                  <Card.Content style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Icon source={iconHelper(QuotesIcon)} size={20} />
                    <Text>
                      <FormattedMessage id='status.quote_indicator' defaultMessage='Quoted post' />
                    </Text>
                  </Card.Content>
                </Card>
              ) : (
                <StatusQuote id={actualStatus.quote_id} context={context} />
              ))}
            {isTimeOff && <StatusFakeNewsAlert publishedAt={isTimeOff} />}
            {!props.compact && <StatusLinkPreview status={actualStatus} />}
            {props.detailed && <StatusDetailedInfo status={actualStatus} />}
          </>
        )
      }
      actions={
        withActions ? (
          <>
            <StatusTranslateButton status={actualStatus} />
            <StatusEmojiReactions status={actualStatus} />
            <StatusActions status={actualStatus} />
          </>
        ) : undefined
      }
      isConnectedBottom={
        typeof isConnectedBottom === 'function'
          ? isConnectedBottom(actualStatus)
          : isConnectedBottom
      }
      spoilerExpanded={spoilerExpanded}
      expandStatusSpoiler={() => expandStatusSpoiler(id)}
      collapseStatusSpoiler={() => collapseStatusSpoiler(id)}
      filters={warnFilters}
      showFiltered={showFiltered}
      unfilterStatus={() => unfilterStatus(id)}
      contentKey={status.id}
      nyaize={status.account.speak_as_cat}
      language={language}
      backgroundColor={backgroundColor}
      {...props}
    />
  );

  if (withLink) {
    return (
      <TouchableRipple
        onPress={() => {
          navigation.navigate('status', { screen: 'view', params: { id } });
        }}
        style={{
          paddingHorizontal: compactMode ? 12 : 16,
          paddingVertical: compactMode ? 12 : 16,
          ...style,
        }}
        accessible={false}
      >
        {statusBody}
      </TouchableRipple>
    );
  }

  return (
    <View
      style={{
        paddingHorizontal: compactMode ? 12 : 16,
        paddingVertical: compactMode ? 12 : 16,
        ...style,
      }}
    >
      {statusBody}
    </View>
  );
};

export { Status };
