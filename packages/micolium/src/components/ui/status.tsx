import { Button, Card, Text, useTheme } from '@mkljczk/react-native-paper';
import React from 'react';
import { FormattedMessage } from 'react-intl';
import { View } from 'react-native';

import { useCompactMode } from '@/hooks/use-compact-mode';

import { CollapsibleContent } from './collapsible-content';
import { Emojify } from './emojify';
import { StyledHtml } from './styled-html';

import type { CustomEmoji, FilterResult, Mention } from 'pl-api';

interface IUIStatus {
  account?: React.JSX.Element;
  displayedMentions?: React.JSX.Element;
  content: string;
  emojis?: Array<CustomEmoji>;
  mentions?: Array<Mention>;
  spoilerText?: string;
  media?: React.JSX.Element;
  actions?: React.JSX.Element;
  isConnectedBottom?: boolean;
  chip?: React.JSX.Element;
  detailed?: boolean;
  compact?: boolean;
  textOnly?: boolean;
  spoilerExpanded?: boolean;
  expandStatusSpoiler?: () => void;
  collapseStatusSpoiler?: () => void;
  filters?: Array<FilterResult>;
  showFiltered?: boolean;
  unfilterStatus?: () => void;
  contentKey?: string;
  nyaize?: boolean;
  language?: string;
  /** passed to CollapsibleContent */
  backgroundColor?: string;
}

const UIStatus: React.FC<IUIStatus> = ({
  account,
  displayedMentions,
  content,
  spoilerText,
  emojis,
  mentions,
  media,
  actions,
  isConnectedBottom,
  chip,
  detailed,
  compact,
  textOnly,
  spoilerExpanded,
  expandStatusSpoiler,
  collapseStatusSpoiler,
  filters,
  showFiltered,
  unfilterStatus,
  contentKey,
  nyaize: shouldNyaize,
  language,
  backgroundColor,
}) => {
  const compactMode = useCompactMode();
  const theme = useTheme();

  let status;

  if (filters?.length && !showFiltered) {
    status = (
      <Card mode='contained' style={{ borderWidth: 1, borderColor: theme.colors.primary }}>
        <Card.Content style={{ paddingBottom: unfilterStatus ? 0 : 16 }}>
          <Text variant='titleSmall'>
            <FormattedMessage id='status.filtered' defaultMessage='Filtered' />:{' '}
            {filters.map((filter) => filter.filter.title).join(', ')}.
          </Text>
        </Card.Content>
        <Card.Actions>
          <Button onPress={unfilterStatus} mode='filled'>
            <FormattedMessage id='status.show_filter_reason' defaultMessage='Show anyway' />
          </Button>
        </Card.Actions>
      </Card>
    );
  } else {
    const statusBody = (
      <StyledHtml
        html={content}
        emojis={emojis}
        mentions={mentions}
        sizeMultiplier={detailed ? 1.2 : 1}
        nyaize={shouldNyaize}
        language={language}
      />
    );

    status = (
      <View
        style={[
          { flexDirection: 'column', gap: compactMode ? 4 : 8 },
          isConnectedBottom && { flex: 1 },
        ]}
      >
        {displayedMentions}
        {!textOnly && spoilerText && (
          <Card
            mode='contained'
            style={{ borderWidth: 1, borderColor: theme.colors.primary }}
            onPress={spoilerExpanded ? collapseStatusSpoiler : expandStatusSpoiler}
            accessible={false}
          >
            <Card.Content style={{ paddingBottom: expandStatusSpoiler ? 0 : 16 }}>
              <Text
                variant='titleSmall'
                numberOfLines={!(detailed || spoilerExpanded) ? 1 : undefined}
                accessibilityLanguage={language}
              >
                {emojis ? (
                  <Emojify text={spoilerText} emojis={emojis} nyaize={shouldNyaize} />
                ) : (
                  spoilerText
                )}
              </Text>
            </Card.Content>
            {expandStatusSpoiler && (
              <Card.Actions style={{ paddingTop: 0 }}>
                <Button
                  mode='text'
                  size='extra-small'
                  onPress={spoilerExpanded ? collapseStatusSpoiler : expandStatusSpoiler}
                  aria-expanded={spoilerExpanded}
                >
                  {spoilerExpanded ? (
                    <FormattedMessage id='status.collapse' defaultMessage='Collapse' />
                  ) : (
                    <FormattedMessage id='status.read_more' defaultMessage='Read more' />
                  )}
                </Button>
              </Card.Actions>
            )}
          </Card>
        )}
        {(textOnly || !spoilerText || !expandStatusSpoiler || spoilerExpanded) && (
          <>
            {detailed ? (
              statusBody
            ) : (
              <CollapsibleContent
                maxHeight={textOnly ? 40 : compact ? 120 : undefined}
                showExpand={!textOnly}
                key={contentKey}
                backgroundColor={backgroundColor}
              >
                {statusBody}
              </CollapsibleContent>
            )}
            {media}
          </>
        )}
        {!textOnly && actions}
      </View>
    );
  }

  return (
    <View
      style={{
        flexDirection: 'column',
        gap: compactMode ? 4 : 8,
        marginBottom: isConnectedBottom ? (compactMode ? -8 : -16) : 0,
      }}
    >
      {chip && <View style={{ flexDirection: 'row' }}>{chip}</View>}
      {account}
      {isConnectedBottom ? (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <View
            style={{
              marginHorizontal: 19,
              width: 2,
              backgroundColor: theme.colors.surfaceContainerHigh,
              marginBottom: compactMode ? 0 : -8,
              zIndex: 1,
            }}
          ></View>
          {status}
        </View>
      ) : (
        status
      )}
    </View>
  );
};

export { UIStatus };
