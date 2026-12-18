import { filterSchema } from 'pl-api';
import { createMMKV } from 'react-native-mmkv';
import * as v from 'valibot';
import { create } from 'zustand';
import { persist, createJSONStorage, type StateStorage } from 'zustand/middleware';

import { coerceObject, filteredArray, filteredRecord } from '@/utils/schemas';

const TIMELINE_FILTER_KEYS = [
  'home',
  'antenna',
  'bubble',
  'circle',
  'local',
  'group',
  'hashtag',
  'list',
  'public',
  'wrenched',
] as const;

const timelineFiltersSchema = coerceObject({
  showReblogs: v.fallback(v.boolean(), true),
  showSelfReblogs: v.fallback(v.boolean(), true),
  showReplies: v.fallback(v.boolean(), true),
  showQuotes: v.fallback(v.boolean(), true),
  showDirect: v.fallback(v.boolean(), true),
  showNonMedia: v.fallback(v.boolean(), true),
  showMediaWithoutAltText: v.fallback(v.boolean(), true),
});

type TimelineFilters = v.InferOutput<typeof timelineFiltersSchema>;

const settingsSchema = v.object({
  'compose.autosaveDrafts': v.optional(v.boolean(), false),
  'compose.defaultPrivacy': v.fallback(
    v.picklist(['public', 'unlisted', 'private', 'direct']),
    'public',
  ),
  'compose.defaultContentType': v.fallback(
    v.picklist(['text/plain', 'text/markdown', 'text/html']),
    'text/plain',
  ),
  'compose.defaultLanguage': v.fallback(v.string(), 'detect'),
  'compose.forceImplicitAddressing': v.fallback(v.boolean(), false),
  'compose.missingDescriptionModal': v.fallback(v.boolean(), true),
  'compose.missingLanguageModal': v.fallback(v.boolean(), false),
  'compose.preserveSpoilers': v.fallback(v.boolean(), true),
  'compose.prependReToSpoilers': v.fallback(v.boolean(), false),
  'compose.stripMetadata': v.fallback(v.boolean(), false),

  'timelines.autoloadMore': v.fallback(v.boolean(), false),
  'timelines.autoloadTimelines': v.fallback(v.boolean(), false),
  'timelines.boostModal': v.fallback(v.boolean(), false),
  'timelines.missingDescriptionBoostModal': v.fallback(v.boolean(), false),
  'timelines.skipInteractAsConfirmation': v.fallback(v.boolean(), false),
  'timelines.filters': filteredRecord(v.picklist(TIMELINE_FILTER_KEYS), timelineFiltersSchema),
  'timelines.profileFilters': coerceObject({
    showReplies: v.fallback(v.boolean(), false),
    showReblogs: v.fallback(v.boolean(), true),
    showPinned: v.fallback(v.boolean(), true),
  }),

  'notifications.filters': filteredArray(
    v.picklist(['mention', 'favourite', 'reblog', 'poll', 'status', 'follow', 'events']),
  ),
  'notifications.hideBots': v.optional(v.boolean(), false),
  'notifications.autoMarkRead': v.optional(v.boolean(), false),

  'appearance.autoPlayGif': v.optional(v.boolean(), true),
  'appearance.black': v.optional(v.boolean(), false),
  'appearance.contrast': v.fallback(v.picklist(['standard', 'medium', 'high']), 'standard'),
  'appearance.enableLiquidGlass': v.optional(v.boolean(), true),
  'appearance.sourceColor': v.optional(v.string(), '#6750A4'),
  'appearance.tabBarLabels': v.optional(v.boolean(), true),
  'appearance.useHeartIconForFavourites': v.optional(v.boolean(), false),
  'appearance.minimizeTabBar': v.optional(v.boolean(), true),

  'general.useInAppBrowser': v.optional(v.boolean(), false),
  'content.displayTargetHost': v.optional(v.boolean(), true),
  'content.displayMedia': v.fallback(v.picklist(['default', 'hide_all']), 'default'),

  filters: filteredArray(filterSchema),
});

type Settings = v.InferOutput<typeof settingsSchema>;

const DEFAULT_SETTINGS = v.parse(settingsSchema, {});

const storage = createMMKV();

const zustandStorage: StateStorage = {
  setItem: (name, value) => {
    return storage.set(name, value);
  },
  getItem: (name) => {
    const value = storage.getString(name);
    return value ?? null;
  },
  removeItem: (name) => {
    return storage.remove(name);
  },
};

type State = {
  settings: Settings;
  actions: {
    update: <K extends keyof Settings>(key: K, value: Settings[K]) => void;
    reset: () => void;
  };
};

const useSettingsStore = create<State>()(
  persist(
    (set) => ({
      settings: DEFAULT_SETTINGS,
      actions: {
        update: (key, value) => set((s) => ({ settings: { ...s.settings, [key]: value } })),
        reset: () => set({ settings: DEFAULT_SETTINGS }),
      },
    }),
    {
      name: 'settings',
      version: 1,
      storage: createJSONStorage(() => zustandStorage),
      // partialize: (s) => ({ settings: s.settings }),
      merge: (persisted: any, current) => ({
        ...current,
        settings: v.parse(settingsSchema, persisted?.settings ?? {}),
      }),
    },
  ),
);

const useSetting = <K extends keyof Settings>(key: K) => useSettingsStore((s) => s.settings[key]);

const useSettingsActions = () => useSettingsStore(({ actions }) => actions);

export {
  TIMELINE_FILTER_KEYS,
  storage,
  useSettingsStore,
  useSetting,
  useSettingsActions,
  type TimelineFilters,
};
