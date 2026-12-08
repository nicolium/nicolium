import { Appbar, Searchbar, Text, useTheme } from '@mkljczk/react-native-paper';
import {
  createNativeStackNavigator,
  type NativeStackHeaderProps,
  type NativeStackScreenProps,
} from '@react-navigation/native-stack';
import React from 'react';
import { defineMessages, FormattedMessage, useIntl } from 'react-intl';
import { useColorScheme, View } from 'react-native';

import { AccountsList } from '@/components/accounts/accounts-list';
import { Profile } from '@/components/accounts/profile';
import { StatusesList } from '@/components/statuses/statuses-list';
import { CornerInset } from '@/components/ui/corner-inset';
import { HeaderBackButton } from '@/components/ui/header-icon-button';
import { useDebounce } from '@/hooks/use-debounce';
import { useFollowers, useFollowing, useSubscribers } from '@/queries/account-lists/use-follows';
import { useAccount } from '@/queries/accounts/use-account';
import { useCredentialAccountId } from '@/queries/accounts/use-account-credentials';
import { useCollection } from '@/queries/accounts/use-collections';
import { useFavourites } from '@/queries/status-lists/use-favourites';
import { useSetting } from '@/stores/settings';

import { StatusesResults } from '../search';

import { AccountCollectionScreen } from './collection';

import type { AccountStackParams } from '@/router/router';
import type { NavigatorScreenParams, StaticScreenProps } from '@react-navigation/native';

const messages = defineMessages({
  followingHeader: { id: 'column.following', defaultMessage: 'Following' },
  followersHeader: { id: 'column.followers', defaultMessage: 'Followers' },
  subscribersHeader: { id: 'column.subscribers', defaultMessage: 'Subscribers' },
  favouritesHeader: { id: 'column.favourited_statuses', defaultMessage: 'Liked posts' },
  collectionHeader: { id: 'column.collection', defaultMessage: 'Collection' },
  searchHeader: { id: 'account.search', defaultMessage: 'Search from @{name}' },
  searchPlaceholder: { id: 'search.placeholder.short', defaultMessage: 'Search' },
});

const AccountsHeader = ({ navigation, route, back }: NativeStackHeaderProps) => {
  const intl = useIntl();
  const { colors } = useTheme();
  const colorScheme = useColorScheme();
  const blackTheme = useSetting('appearance.black');
  const id = (route.params as AccountStackParams['view'] | undefined)?.id;
  const { data: account } = useAccount(route.name === 'collection' ? undefined : id);
  const { data: collection } = useCollection(route.name === 'collection' ? id : undefined);

  let title: string | Array<React.ReactNode>;
  let subtitle: string | undefined;
  switch (route.name) {
    case 'followers':
      title = intl.formatMessage(messages.followersHeader);
      subtitle = account ? `@${account.acct}` : undefined;
      break;
    case 'following':
      title = intl.formatMessage(messages.followingHeader);
      subtitle = account ? `@${account.acct}` : undefined;
      break;
    case 'subscribers':
      title = intl.formatMessage(messages.subscribersHeader);
      subtitle = account ? `@${account.acct}` : undefined;
      break;
    case 'favourites':
      title = intl.formatMessage(messages.favouritesHeader);
      subtitle = account ? `@${account.acct}` : undefined;
      break;
    case 'collection':
      title = collection?.name ?? intl.formatMessage(messages.collectionHeader);
      break;
    case 'search':
      title = intl.formatMessage(messages.searchHeader, { name: account?.acct });
      break;
    default:
      title = '';
  }

  return (
    <Appbar.Header
      mode='small'
      backgroundColor={colors.surfaceContainer}
      style={[
        route.name !== 'search' &&
          colorScheme === 'dark' &&
          blackTheme && {
            borderBottomWidth: 1,
            borderBottomColor: colors.surfaceContainerHighest,
          },
      ]}
    >
      <CornerInset direction='horizontal' edge='left' />
      {back ? <HeaderBackButton onPress={navigation.goBack} /> : null}
      {subtitle ? (
        <View>
          <Text variant='titleMedium' numberOfLines={1}>
            {title}
          </Text>
          <Text style={{ display: 'flex', alignItems: 'center', gap: 4 }}>{subtitle}</Text>
        </View>
      ) : (
        <Appbar.Content
          title={
            typeof title === 'string' ? (
              title
            ) : (
              <Text variant='titleLarge' numberOfLines={1}>
                {title}
              </Text>
            )
          }
        />
      )}
    </Appbar.Header>
  );
};

const AccountScreen = ({ route }: NativeStackScreenProps<AccountStackParams, 'view'>) => {
  return <Profile id={route.params?.id} />;
};

const AccountFollowersScreen = ({
  route: {
    params: { id },
  },
}: NativeStackScreenProps<AccountStackParams, 'followers'>) => {
  const query = useFollowers(id);

  return (
    <AccountsList
      query={query}
      emptyMessageText={
        <FormattedMessage
          id='account.followers.empty'
          defaultMessage='No one follows this user yet.'
        />
      }
    />
  );
};

const AccountFollowingScreen = ({
  route: {
    params: { id },
  },
}: NativeStackScreenProps<AccountStackParams, 'following'>) => {
  const query = useFollowing(id);

  return (
    <AccountsList
      query={query}
      emptyMessageText={
        <FormattedMessage
          id='account.follows.empty'
          defaultMessage='This user doesn’t follow anyone yet.'
        />
      }
    />
  );
};

const AccountSubscribersScreen = ({
  route: {
    params: { id },
  },
}: NativeStackScreenProps<AccountStackParams, 'subscribers'>) => {
  const query = useSubscribers(id);

  return (
    <AccountsList
      query={query}
      emptyMessageText={
        <FormattedMessage
          id='account.subscribers.empty'
          defaultMessage='No one subscribes to this user yet.'
        />
      }
    />
  );
};

const AccountFavouritesScreen = ({
  route: {
    params: { id },
  },
}: NativeStackScreenProps<AccountStackParams, 'favourites'>) => {
  const { data: currentAccountId } = useCredentialAccountId();

  const query = useFavourites(currentAccountId === id ? undefined : id);

  return (
    <StatusesList
      query={query}
      emptyMessageText={
        currentAccountId === id ? (
          <FormattedMessage
            id='empty_column.favourited_statuses'
            defaultMessage='You don’t have any liked posts yet. When you like one, it will show up here.'
          />
        ) : (
          <FormattedMessage
            id='empty_column.account_favourited_statuses'
            defaultMessage='This user doesn’t have any liked posts yet.'
          />
        )
      }
    />
  );
};

const AccountSearchScreen = ({
  route: {
    params: { id },
  },
}: NativeStackScreenProps<AccountStackParams, 'search'>) => {
  const intl = useIntl();
  const { colors } = useTheme();
  const colorScheme = useColorScheme();
  const blackTheme = useSetting('appearance.black');

  const [enteredQuery, setEnteredQuery] = React.useState('');
  const debouncedQuery = useDebounce(enteredQuery, 300);

  return (
    <>
      <View
        style={[
          {
            backgroundColor: colors.surfaceContainer,
            paddingBottom: 8,
          },
          colorScheme === 'dark' &&
            blackTheme && {
              borderBottomWidth: 1,
              borderBottomColor: colors.surfaceContainerHighest,
            },
        ]}
      >
        <Searchbar
          placeholder={intl.formatMessage(messages.searchPlaceholder)}
          value={enteredQuery}
          onChangeText={setEnteredQuery}
        />
      </View>
      <StatusesResults query={debouncedQuery} accountId={id} />
    </>
  );
};

const AccountsStack = createNativeStackNavigator<AccountStackParams>();

const AccountsStackScreen = (_: StaticScreenProps<NavigatorScreenParams<AccountStackParams>>) => {
  return (
    <AccountsStack.Navigator screenOptions={{ header: AccountsHeader }}>
      <AccountsStack.Screen
        name='view'
        component={AccountScreen}
        options={{ headerShown: false }}
      />
      <AccountsStack.Screen name='followers' component={AccountFollowersScreen} />
      <AccountsStack.Screen name='following' component={AccountFollowingScreen} />
      <AccountsStack.Screen name='subscribers' component={AccountSubscribersScreen} />
      <AccountsStack.Screen name='favourites' component={AccountFavouritesScreen} />
      <AccountsStack.Screen name='collection' component={AccountCollectionScreen} />
      <AccountsStack.Screen name='search' component={AccountSearchScreen} />
    </AccountsStack.Navigator>
  );
};

export { AccountsStackScreen };
