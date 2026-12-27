import * as v from 'valibot';

import {
  adminAccountSchema,
  adminActionResponseSchema,
  adminAnnouncementSchema,
  adminCanonicalEmailBlockSchema,
  adminCohortSchema,
  adminCustomEmojiCategorySchema,
  adminCustomEmojiSchema,
  adminDimensionSchema,
  adminDomainAllowSchema,
  adminDomainBlockSchema,
  adminDomainLimitSchema,
  adminDomainPermissionSchema,
  adminDomainPermissionSubscriptionSchema,
  adminDomainSchema,
  adminEmailDomainBlockSchema,
  adminHeaderFilterSchema,
  adminInstanceSchema,
  adminInviteSchema,
  adminIpBlockSchema,
  adminMeasureSchema,
  adminModerationLogEntrySchema,
  adminRelaySchema,
  adminReportSchema,
  adminRuleSchema,
  adminTagSchema,
  pleromaConfigDescriptionSchema,
  pleromaConfigSchema,
  statusSchema,
  statusSourceSchema,
  trendsLinkSchema,
} from '@/entities';
import { filteredArray } from '@/entities/utils';
import { AKKOMA, GOTOSOCIAL, ICESHRIMP_NET, MITRA, PLEROMA } from '@/features';
import { getLinks } from '@/request';
import { PaginatedResponse } from '@/responses';

import type { statuses } from './statuses';
import type { PlApiBaseClient } from '@/client-base';
import type {
  AdminAccount,
  AdminAnnouncement,
  AdminDomainAllow,
  AdminDomainBlock,
  AdminModerationLogEntry,
  AdminReport,
  PleromaConfig,
  Status,
} from '@/entities';
import type {
  AdminAccountAction,
  AdminAccountUpdateCredentialsParams,
  AdminCreateAccountParams,
  AdminCreateAnnouncementParams,
  AdminCreateCustomEmojiParams,
  AdminCreateDomainBlockParams,
  AdminCreateDomainLimitParams,
  AdminCreateDomainParams,
  AdminCreateDomainPermissionDraftParams,
  AdminCreateDomainPermissionExcludeParams,
  AdminCreateDomainPermissionSubscriptionParams,
  AdminCreateHeaderFilterParams,
  AdminCreateIpBlockParams,
  AdminCreateRuleParams,
  AdminDimensionKey,
  AdminGetAccountsParams,
  AdminGetAnnouncementsParams,
  AdminGetCanonicalEmailBlocks,
  AdminGetCustomEmojisParams,
  AdminGetDimensionsParams,
  AdminGetDomainAllowsParams,
  AdminGetDomainBlocksParams,
  AdminGetDomainLimitsParams,
  AdminGetDomainPermissionDraftsParams,
  AdminGetDomainPermissionExcludesParams,
  AdminGetDomainPermissionSubscriptionsParams,
  AdminGetEmailDomainBlocksParams,
  AdminGetInstancesParams,
  AdminGetIpBlocksParams,
  AdminGetMeasuresParams,
  AdminGetModerationLogParams,
  AdminGetReportsParams,
  AdminGetStatusesParams,
  AdminMeasureKey,
  AdminMediaCleanupParams,
  AdminPerformAccountActionParams,
  AdminRelayMatcherParams,
  AdminUpdateAnnouncementParams,
  AdminUpdateCustomEmojiParams,
  AdminUpdateDomainBlockParams,
  AdminUpdateDomainLimitParams,
  AdminUpdateDomainPermissionSubscriptionParams,
  AdminUpdateIpBlockParams,
  AdminUpdateRelaySubscriptionParams,
  AdminUpdateReportParams,
  AdminUpdateRuleParams,
  AdminUpdateStatusParams,
  AdminCreateInviteTokenParams,
  AdminEmailInviteParams,
} from '@/params/admin';
import type { EditStatusParams } from '@/params/statuses';
import type { Response as PlApiResponse } from '@/request';
import type { EmptyObject } from '@/utils/types';

interface SimplePolicyConfig {
  group: string;
  key: string;
  value: Array<{
    tuple: [
      string,
      Array<{
        tuple: [string, string];
      }>,
    ];
  }>;
}

const paginatedPleromaAccounts = async (
  client: PlApiBaseClient,
  params: {
    query?: string;
    filters?: string;
    page?: number;
    page_size: number;
    tags?: Array<string>;
    actor_types?: Array<string>;
    name?: string;
    email?: string;
  },
): Promise<PaginatedResponse<AdminAccount>> => {
  const response = await client.request('/api/v1/pleroma/admin/users', { params });

  const adminAccounts = v.parse(filteredArray(adminAccountSchema), response.json?.users);

  return new PaginatedResponse(adminAccounts, {
    previous:
      params.page && params.page > 1
        ? () => paginatedPleromaAccounts(client, { ...params, page: params.page! - 1 })
        : null,
    next:
      response.json?.count >
      params.page_size * ((params.page || 1) - 1) + response.json?.users?.length
        ? () => paginatedPleromaAccounts(client, { ...params, page: (params.page ?? 1) + 1 })
        : null,
    partial: response.status === 206,
    total: response.json?.count,
  });
};

const paginatedPleromaReports = async (
  client: PlApiBaseClient,
  params: {
    state?: 'open' | 'closed' | 'resolved';
    limit?: number;
    page?: number;
    page_size: number;
  },
): Promise<PaginatedResponse<AdminReport>> => {
  const response = await client.request('/api/v1/pleroma/admin/reports', { params });

  return new PaginatedResponse(v.parse(filteredArray(adminReportSchema), response.json?.reports), {
    previous:
      params.page && params.page > 1
        ? () => paginatedPleromaReports(client, { ...params, page: params.page! - 1 })
        : null,
    next:
      response.json?.total >
      params.page_size * ((params.page || 1) - 1) + response.json?.reports?.length
        ? () => paginatedPleromaReports(client, { ...params, page: (params.page ?? 1) + 1 })
        : null,
    partial: response.status === 206,
    total: response.json?.total,
  });
};

const paginatedPleromaStatuses = async (
  client: PlApiBaseClient,
  url: string = '/api/v1/pleroma/admin/statuses',
  params: {
    page_size?: number;
    local_only?: boolean;
    godmode?: boolean;
    with_reblogs?: boolean;
    page?: number;
  },
): Promise<PaginatedResponse<Status>> => {
  const response = await client.request(url, { params });

  return new PaginatedResponse(
    v.parse(filteredArray(statusSchema), response.json.activities).toReversed(),
    {
      previous:
        params.page && params.page > 1
          ? () => paginatedPleromaStatuses(client, url, { ...params, page: params.page! - 1 })
          : null,
      next:
        response.json?.total >
        (params.page_size ?? 20) * ((params.page || 1) - 1) + response.json?.activities?.length
          ? () => paginatedPleromaStatuses(client, url, { ...params, page: (params.page ?? 1) + 1 })
          : null,
      partial: response.status === 206,
    },
  );
};

const paginatedIceshrimpReports = async (
  client: PlApiBaseClient & { statuses: ReturnType<typeof statuses> },
  params?: AdminGetReportsParams,
) => {
  const processResponse = async (
    response: PlApiResponse<any>,
  ): Promise<PaginatedResponse<AdminReport, true>> => {
    const { prev: prevLink, next: nextLink } = getLinks(response);

    return new PaginatedResponse(
      v.parse(
        filteredArray(adminReportSchema),
        await processIceshrimpReports(client, response.json),
      ),
      {
        previous: getMore(prevLink),
        next: getMore(nextLink),
        partial: response.status === 206,
      },
    );
  };

  const getMore = (input: string | null) =>
    input ? () => client.request(input).then(processResponse) : null;

  const response = await client.request('/api/iceshrimp/moderation/reports', { params });

  return processResponse(response);
};

const processIceshrimpReports = async (
  client: PlApiBaseClient & { statuses: ReturnType<typeof statuses> },
  reports: Array<any>,
) => {
  const statusIds = new Set<string>();

  for (const report of reports) {
    if (report.notes?.length) {
      report.notes.forEach(({ id }: { id: string }) => statusIds.add(id));
    }
  }

  if (!statusIds.size) return reports;

  const statuses = await client.statuses.getStatuses(Array.from(statusIds));

  return reports.map((report) => ({
    ...report,
    notes:
      report.notes
        ?.map((note: any) => statuses.find((status) => status.id === note.id))
        .filter(Boolean) || [],
  }));
};

const updateSimplePolicy = (
  simplePolicy: SimplePolicyConfig,
  domain: string,
  params: AdminUpdateDomainBlockParams,
) => {
  for (const policy of [
    ':media_removal',
    ':report_removal',
    ':federated_timeline_removal',
    ':reject',
  ] as const) {
    let entry = simplePolicy.value.find(({ tuple }) => tuple[0] === policy);
    if (entry) {
      entry.tuple[1] = entry.tuple[1].filter(({ tuple }) => tuple[0] !== domain);
    } else {
      entry = { tuple: [policy, []] };
      simplePolicy.value.push(entry);
    }

    if (
      (params.reject_media && policy === ':media_removal') ||
      (params.reject_reports && policy === ':report_removal') ||
      (params.severity === 'silence' && policy === ':federated_timeline_removal') ||
      (params.severity === 'suspend' && policy === ':reject')
    ) {
      entry.tuple[1].push({ tuple: [domain, params.public_comment || ''] });
    }
  }
};

const admin = (client: PlApiBaseClient & { statuses: ReturnType<typeof statuses> }) => {
  const category = {
    /** Perform moderation actions with accounts. */
    accounts: {
      /**
       * View accounts
       * View all accounts, optionally matching certain criteria for filtering, up to 100 at a time.
       * @see {@link https://docs.joinmastodon.org/methods/admin/accounts/#v2}
       */
      getAccounts: (params?: AdminGetAccountsParams) => {
        if (client.features.mastodonAdminV2) {
          return client.paginatedGet('/api/v2/admin/accounts', { params }, adminAccountSchema);
        }

        return paginatedPleromaAccounts(
          client,
          params
            ? {
                query: params.username,
                name: params.display_name,
                email: params.email,
                filters: [
                  params.origin === 'local' && 'local',
                  params.origin === 'remote' && 'external',
                  params.status === 'active' && 'active',
                  params.status === 'pending' && 'need_approval',
                  params.status === 'disabled' && 'deactivated',
                  params.permissions === 'staff' && 'is_admin',
                  params.permissions === 'staff' && 'is_moderator',
                ]
                  .filter((filter) => filter)
                  .join(','),
                page_size: 100,
              }
            : { page_size: 100 },
        );
      },

      /**
       * View a specific account
       * View admin-level information about the given account.
       * @see {@link https://docs.joinmastodon.org/methods/admin/accounts/#get-one}
       */
      getAccount: async (accountId: string) => {
        let response;

        if (client.features.mastodonAdmin) {
          response = await client.request(`/api/v1/admin/accounts/${accountId}`);
        } else {
          response = await client.request(`/api/v1/pleroma/admin/users/${accountId}`);
        }

        return v.parse(adminAccountSchema, response.json);
      },

      /**
       * Approve a pending account
       * Approve the given local account if it is currently pending approval.
       * @see {@link https://docs.joinmastodon.org/methods/admin/accounts/#approve}
       */
      approveAccount: async (accountId: string) => {
        let response;

        if (client.features.mastodonAdmin) {
          response = await client.request(`/api/v1/admin/accounts/${accountId}/approve`, {
            method: 'POST',
          });
        } else {
          const account = await category.accounts.getAccount(accountId)!;

          response = await client.request('/api/v1/pleroma/admin/users/approve', {
            method: 'PATCH',
            body: { nicknames: [account.username] },
          });
          response.json = response.json?.users?.[0];
        }

        return v.parse(adminAccountSchema, response.json);
      },

      /**
       * Reject a pending account
       * Reject the given local account if it is currently pending approval.
       * @see {@link https://docs.joinmastodon.org/methods/admin/accounts/#reject}
       */
      rejectAccount: async (accountId: string) => {
        let response;

        if (client.features.mastodonAdmin) {
          response = await client.request(`/api/v1/admin/accounts/${accountId}/reject`, {
            method: 'POST',
          });
        } else {
          const account = await category.accounts.getAccount(accountId)!;

          response = await client.request('/api/v1/pleroma/admin/users', {
            method: 'DELETE',
            body: {
              nicknames: [account.username],
            },
          });
        }

        return v.safeParse(adminAccountSchema, response.json).output || {};
      },

      /**
       * Requires features{@link Features.pleromaAdminAccounts}.
       */
      createAccount: async (params: AdminCreateAccountParams) => {
        const response = await client.request('/api/v1/pleroma/admin/users', {
          method: 'POST',
          body: { users: [params] },
        });

        return v.parse(
          v.object({
            nickname: v.string(),
            email: v.string(),
          }),
          response.json[0]?.data,
        );
      },

      /**
       * Delete an account
       * Permanently delete data for a suspended account.
       * @see {@link https://docs.joinmastodon.org/methods/admin/accounts/#delete}
       */
      deleteAccount: async (accountId: string) => {
        let response;

        if (client.features.mastodonAdmin || client.features.version.software === MITRA) {
          response = await client.request(`/api/v1/admin/accounts/${accountId}`, {
            method: 'DELETE',
          });
        } else if (client.features.iceshrimpAdmin) {
          await client.getIceshrimpAccessToken();
          response = await client.request(`/api/iceshrimp/moderation/users/${accountId}/purge`, {
            method: 'POST',
          });
        } else {
          const account = await category.accounts.getAccount(accountId)!;

          response = await client.request('/api/v1/pleroma/admin/users', {
            method: 'DELETE',
            body: {
              nicknames: [account.username],
            },
          });
        }

        return v.safeParse(adminAccountSchema, response.json).output || {};
      },

      /**
       * Perform an action against an account
       * Perform an action against an account and log this action in the moderation history. Also resolves any open reports against this account.
       * @see {@link https://docs.joinmastodon.org/methods/admin/accounts/#action}
       */
      performAccountAction: async (
        accountId: string,
        type: AdminAccountAction,
        params?: AdminPerformAccountActionParams,
      ) => {
        let response;

        if (client.features.mastodonAdmin) {
          response = await client.request(`/api/v1/admin/accounts/${accountId}/action`, {
            body: { ...params, type },
          });
        } else if (client.features.iceshrimpAdmin) {
          switch (type) {
            case 'disable':
            case 'suspend':
              await client.getIceshrimpAccessToken();
              response = await client.request(
                `/api/iceshrimp/moderation/users/${accountId}/suspend`,
                {
                  method: 'POST',
                },
              );
              break;
            default:
              response = { json: {} };
              break;
          }
        } else {
          const account = await category.accounts.getAccount(accountId)!;

          switch (type) {
            case 'disable':
            case 'suspend':
              response = await client.request<EmptyObject>(
                '/api/v1/pleroma/admin/users/deactivate',
                {
                  body: { nicknames: [account.username] },
                },
              );
              break;
            default:
              response = { json: {} };
              break;
          }
          if (params?.report_id) await category.reports.resolveReport(params.report_id);
        }

        return response.json;
      },

      /**
       * Enable a currently disabled account
       * Re-enable a local account whose login is currently disabled.
       * @see {@link https://docs.joinmastodon.org/methods/admin/accounts/#enable}
       */
      enableAccount: async (accountId: string) => {
        let response;

        if (client.features.mastodonAdmin) {
          response = await client.request(`/api/v1/admin/accounts/${accountId}/enable`, {
            method: 'POST',
          });
        } else if (client.features.iceshrimpAdmin) {
          await client.getIceshrimpAccessToken();
          response = await client.request(
            `/api/iceshrimp/moderation/users/${accountId}/unsuspend`,
            {
              method: 'POST',
            },
          );
        } else {
          const account = await category.accounts.getAccount(accountId)!;
          response = await client.request('/api/v1/pleroma/admin/users/activate', {
            method: 'PATCH',
            body: { nicknames: [account.username] },
          });
          response.json = response.json?.users?.[0];
        }

        return v.parse(adminAccountSchema, response.json);
      },

      /**
       * Unsilence an account
       * Unsilence an account if it is currently silenced.
       * @see {@link https://docs.joinmastodon.org/methods/admin/accounts/#unsilence}
       */
      unsilenceAccount: async (accountId: string) => {
        const response = await client.request(`/api/v1/admin/accounts/${accountId}/unsilence`, {
          method: 'POST',
        });

        return v.parse(adminAccountSchema, response.json);
      },

      /**
       * Unsuspend an account
       * Unsuspend a currently suspended account.
       * @see {@link https://docs.joinmastodon.org/methods/admin/accounts/#unsuspend}
       */
      unsuspendAccount: async (accountId: string) => {
        let response;

        if (client.features.mastodonAdmin) {
          response = await client.request(`/api/v1/admin/accounts/${accountId}/unsuspend`, {
            method: 'POST',
          });
        } else if (client.features.iceshrimpAdmin) {
          await client.getIceshrimpAccessToken();
          response = await client.request(
            `/api/iceshrimp/moderation/users/${accountId}/unsuspend`,
            {
              method: 'POST',
            },
          );
        } else {
          const { account } = await category.accounts.getAccount(accountId)!;

          response = await client.request('/api/v1/pleroma/admin/users/activate', {
            method: 'PATCH',
            body: { nicknames: [account!.acct] },
          });
          response.json = response.json?.users?.[0];
        }

        return v.parse(adminAccountSchema, response.json);
      },

      /**
       * Unmark an account as sensitive
       * Stops marking an account’s posts as sensitive, if it was previously flagged as sensitive.
       * @see {@link https://docs.joinmastodon.org/methods/admin/accounts/#unsensitive}
       */
      unsensitiveAccount: async (accountId: string) => {
        const response = await client.request(`/api/v1/admin/accounts/${accountId}/unsensitive`, {
          method: 'POST',
        });

        return v.parse(adminAccountSchema, response.json);
      },

      /**
       * Requires features{@link Features.pleromaAdminAccounts}.
       */
      promoteToAdmin: async (accountId: string) => {
        const { account } = await category.accounts.getAccount(accountId)!;

        await client.request<EmptyObject>(
          '/api/v1/pleroma/admin/users/permission_group/moderator',
          {
            method: 'DELETE',
            body: { nicknames: [account!.acct] },
          },
        );
        const response = await client.request<EmptyObject>(
          '/api/v1/pleroma/admin/users/permission_group/admin',
          {
            method: 'POST',
            body: { nicknames: [account!.acct] },
          },
        );

        return response.json;
      },

      /**
       * Requires features{@link Features.pleromaAdminAccounts}.
       */
      promoteToModerator: async (accountId: string) => {
        const { account } = await category.accounts.getAccount(accountId)!;

        await client.request<EmptyObject>('/api/v1/pleroma/admin/users/permission_group/admin', {
          method: 'DELETE',
          body: { nicknames: [account!.acct] },
        });
        const response = await client.request<EmptyObject>(
          '/api/v1/pleroma/admin/users/permission_group/moderator',
          {
            method: 'POST',
            body: { nicknames: [account!.acct] },
          },
        );

        return response.json;
      },

      /**
       * Requires features{@link Features.pleromaAdminAccounts}.
       */
      demoteToUser: async (accountId: string) => {
        const { account } = await category.accounts.getAccount(accountId)!;

        await client.request<EmptyObject>(
          '/api/v1/pleroma/admin/users/permission_group/moderator',
          {
            method: 'DELETE',
            body: { nicknames: [account!.acct] },
          },
        );
        const response = await client.request<EmptyObject>(
          '/api/v1/pleroma/admin/users/permission_group/admin',
          {
            method: 'DELETE',
            body: { nicknames: [account!.acct] },
          },
        );

        return response.json;
      },

      /**
       * Tag a user.
       *
       * Requires features{@link Features.pleromaAdminAccounts}.
       * @see {@link https://docs.pleroma.social/backend/development/API/admin_api/#patch-apiv1pleromaadminuserssuggest}
       */
      suggestUser: async (accountId: string) => {
        const { account } = await category.accounts.getAccount(accountId)!;

        const response = await client.request<EmptyObject>('/api/v1/pleroma/admin/users/suggest', {
          method: 'PATCH',
          body: { nicknames: [account!.acct] },
        });

        return response.json;
      },

      /**
       * Untag a user.
       *
       * Requires features{@link Features.pleromaAdminAccounts}.
       * @see {@link https://docs.pleroma.social/backend/development/API/admin_api/#patch-apiv1pleromaadminusersunsuggest}
       */
      unsuggestUser: async (accountId: string) => {
        const { account } = await category.accounts.getAccount(accountId)!;

        const response = await client.request<EmptyObject>(
          '/api/v1/pleroma/admin/users/unsuggest',
          {
            method: 'PATCH',
            body: { nicknames: [account!.acct] },
          },
        );

        return response.json;
      },

      /**
       * Tag a user.
       *
       * Requires features{@link Features.pleromaAdminAccounts}.
       * @see {@link https://docs.pleroma.social/backend/development/API/admin_api/#put-apiv1pleromaadminuserstag}
       */
      tagUser: async (accountId: string, tags: Array<string>) => {
        const { account } = await category.accounts.getAccount(accountId)!;

        const response = await client.request<EmptyObject>('/api/v1/pleroma/admin/users/tag', {
          method: 'PUT',
          body: { nicknames: [account!.acct], tags },
        });

        return response.json;
      },

      /**
       * Untag a user.
       *
       * Requires features{@link Features.pleromaAdminAccounts}.
       * @see {@link https://docs.pleroma.social/backend/development/API/admin_api/#delete-apiv1pleromaadminuserstag}
       */
      untagUser: async (accountId: string, tags: Array<string>) => {
        const { account } = await category.accounts.getAccount(accountId)!;

        const response = await client.request<EmptyObject>('/api/v1/pleroma/admin/users/tag', {
          method: 'DELETE',
          body: { nicknames: [account!.acct], tags },
        });

        return response.json;
      },

      updateCredentials: async (accountId: string, params: AdminAccountUpdateCredentialsParams) => {
        const { account } = await category.accounts.getAccount(accountId)!;

        await client.request(`/api/v1/pleroma/admin/users/${account!.acct}/credentials`, {
          method: 'PATCH',
          body: params,
        });

        return category.accounts.getAccount(accountId);
      },

      disableMfa: async (accountId: string) => {
        let response;

        if (client.features.iceshrimpAdmin) {
          await client.getIceshrimpAccessToken();
          response = await client.request<EmptyObject>(
            `/api/iceshrimp/admin/users/${accountId}/reset-2fa`,
            {
              method: 'POST',
            },
          );
        } else {
          const { account } = await category.accounts.getAccount(accountId)!;
          response = await client.request<EmptyObject>('/api/v1/pleroma/admin/users/disable_mfa', {
            method: 'PUT',
            body: { nickname: account!.acct },
          });
        }

        return response.json;
      },

      resetPassword: async (accountId: string, password: string) => {
        let response;

        if (client.features.iceshrimpAdmin) {
          await client.getIceshrimpAccessToken();
          response = await client.request<EmptyObject>(
            `/api/iceshrimp/admin/users/${accountId}/reset-password`,
            {
              method: 'POST',
              body: { password },
            },
          );
        } else {
          const { account } = await category.accounts.getAccount(accountId)!;

          response = await client.request<EmptyObject>(
            `/api/v1/pleroma/admin/users/${account!.acct}/credentials`,
            {
              method: 'PATCH',
              body: { password },
            },
          );
        }

        return response.json;
      },

      /**
       * @param params Retrieve user's latest statuses.
       *
       * Requires features{@link Features.pleromaAdminStatuses}.
       * @see {@link https://docs.pleroma.social/backend/development/API/admin_api/#get-apiv1pleromaadminstatuses}
       */
      getAccountStatuses: (accountId: string, params?: AdminGetStatusesParams) =>
        paginatedPleromaStatuses(client, `/api/v1/pleroma/admin/users/${accountId}/statuses`, {
          page_size: params?.limit || 20,
          page: 1,
          local_only: params?.local_only,
          with_reblogs: params?.with_reblogs,
          godmode: params?.with_private,
        }),
    },

    /** Disallow certain domains to federate. */
    domainBlocks: {
      /**
       * List all blocked domains
       * Show information about all blocked domains.
       * @see {@link https://docs.joinmastodon.org/methods/admin/domain_blocks/#get}
       */
      getDomainBlocks: async (params?: AdminGetDomainBlocksParams) => {
        if (
          client.features.version.software === PLEROMA ||
          client.features.version.software === AKKOMA
        ) {
          const { configs } = await category.config.getPleromaConfig();

          const simplePolicy: SimplePolicyConfig | undefined =
            configs.find((config) => config.group === ':pleroma' && config.key === ':mrf_simple') ||
            undefined;

          let domainBlocks: Array<AdminDomainBlock> = [];

          if (simplePolicy) {
            const rejectMedia =
              simplePolicy.value.find(({ tuple }) => tuple[0] === ':media_removal')?.tuple[1] || [];
            const rejectReports =
              simplePolicy.value.find(({ tuple }) => tuple[0] === ':report_removal')?.tuple[1] ||
              [];
            const silence =
              simplePolicy.value.find(({ tuple }) => tuple[0] === ':federated_timeline_removal')
                ?.tuple[1] || [];
            const suspend =
              simplePolicy.value.find(({ tuple }) => tuple[0] === ':reject')?.tuple[1] || [];

            const domains = new Set<string>(
              [...rejectMedia, ...rejectReports, ...silence, ...suspend]
                .map((value) => value.tuple[0])
                .filter((value) => value),
            );

            const encoder = new TextEncoder();

            for (const domain of domains) {
              domainBlocks.push({
                id: domain,
                domain,
                // TODO: fix this
                digest: (
                  new Uint8Array(
                    await window.crypto.subtle.digest('SHA-256', encoder.encode(domain)),
                  ) as any
                ).toHex() as `0x${string}`,
                created_at: null,
                severity: suspend.some(({ tuple }) => tuple[0] === domain)
                  ? 'suspend'
                  : silence.some(({ tuple }) => tuple[0] === domain)
                    ? 'silence'
                    : 'noop',
                reject_media: rejectMedia.some(({ tuple }) => tuple[0] === domain),
                reject_reports: rejectReports.some(({ tuple }) => tuple[0] === domain),
                private_comment: null,
                public_comment:
                  [...suspend, ...silence, ...rejectMedia, ...rejectReports].find(
                    ({ tuple }) => tuple[0] === domain,
                  )?.tuple[1] || null,
                obfuscate: false,
              });
            }
          }

          return new PaginatedResponse(domainBlocks);
        }
        let url;
        if (client.features.version.software === ICESHRIMP_NET) {
          await client.getIceshrimpAccessToken();
          url = '/api/iceshrimp/admin/instances/blocked';
        } else {
          url = '/api/v1/admin/domain_blocks';
        }

        return client.paginatedGet(url, { params }, adminDomainBlockSchema);
      },

      /**
       * Get a single blocked domain
       * Show information about a single blocked domain.
       * @see {@link https://docs.joinmastodon.org/methods/admin/domain_blocks/#get-one}
       */
      getDomainBlock: async (domainBlockId: string) => {
        if (
          client.features.version.software === PLEROMA ||
          client.features.version.software === AKKOMA
        ) {
          const domainBlocks = await category.domainBlocks.getDomainBlocks();

          return domainBlocks.items.find((block) => block.id === domainBlockId)!;
        }

        const response = await client.request(`/api/v1/admin/domain_blocks/${domainBlockId}`);

        return v.parse(adminDomainBlockSchema, response.json);
      },

      /**
       * Block a domain from federating
       * Add a domain to the list of domains blocked from federating.
       * @see {@link https://docs.joinmastodon.org/methods/admin/domain_blocks/#create}
       */
      createDomainBlock: async (domain: string, params?: AdminCreateDomainBlockParams) => {
        if (
          client.features.version.software === PLEROMA ||
          client.features.version.software === AKKOMA
        ) {
          const { configs } = await category.config.getPleromaConfig();

          const simplePolicy: SimplePolicyConfig = configs.find(
            (config) => config.group === ':pleroma' && config.key === ':mrf_simple',
          ) || {
            group: ':pleroma',
            key: ':mrf_simple',
            value: [],
          };

          updateSimplePolicy(simplePolicy, domain, params || { severity: 'silence' });

          await client.request('/api/v1/pleroma/admin/config', {
            method: 'POST',
            body: {
              configs: [simplePolicy],
            },
          });

          return {};
        } else if (client.features.version.software === ICESHRIMP_NET) {
          await client.getIceshrimpAccessToken();
          const response = await client.request<EmptyObject>(
            `/api/iceshrimp/admin/instances/${domain}/block`,
            {
              method: 'POST',
              params: { reason: params?.public_comment },
            },
          );

          return response.json;
        }

        const response = await client.request('/api/v1/admin/domain_blocks', {
          method: 'POST',
          body: { ...params, domain },
        });

        return v.parse(adminDomainBlockSchema, response.json);
      },

      /**
       * Update a domain block
       * Change parameters for an existing domain block.
       * @see {@link https://docs.joinmastodon.org/methods/admin/domain_blocks/#update}
       */
      updateDomainBlock: async (domainBlockId: string, params: AdminUpdateDomainBlockParams) => {
        if (
          client.features.version.software === PLEROMA ||
          client.features.version.software === AKKOMA
        ) {
          const { configs } = await category.config.getPleromaConfig();

          const simplePolicy: SimplePolicyConfig = configs.find(
            (config) => config.group === ':pleroma' && config.key === ':mrf_simple',
          ) || {
            group: ':pleroma',
            key: ':mrf_simple',
            value: [],
          };

          updateSimplePolicy(simplePolicy, domainBlockId, params);

          await client.request('/api/v1/pleroma/admin/config', {
            method: 'POST',
            body: {
              configs: [simplePolicy],
            },
          });

          return {};
        } else if (client.features.version.software === ICESHRIMP_NET) {
          await client.getIceshrimpAccessToken();
          await client.request(`/api/iceshrimp/admin/instances/${domainBlockId}/unblock`, {
            method: 'POST',
          });
          const response = await client.request<EmptyObject>(
            `/api/iceshrimp/admin/instances/${domainBlockId}/block`,
            {
              method: 'POST',
              params: { reason: params.public_comment },
            },
          );

          return response.json;
        }

        const response = await client.request(`/api/v1/admin/domain_blocks/${domainBlockId}`, {
          method: 'PUT',
          body: params,
        });

        return v.parse(adminDomainBlockSchema, response.json);
      },

      /**
       * Remove a domain block
       * Lift a block against a domain.
       * @see {@link https://docs.joinmastodon.org/methods/admin/domain_blocks/#delete}
       */
      deleteDomainBlock: async (domainBlockId: string) => {
        if (
          client.features.version.software === PLEROMA ||
          client.features.version.software === AKKOMA
        ) {
          const { configs } = await category.config.getPleromaConfig();

          const simplePolicy: SimplePolicyConfig | undefined =
            configs.find((config) => config.group === ':pleroma' && config.key === ':mrf_simple') ||
            undefined;

          if (simplePolicy) {
            [':media_removal', ':report_removal', ':federated_timeline_removal', ':reject'].forEach(
              (policy) => {
                const entry = simplePolicy.value.find(({ tuple }) => tuple[0] === policy);
                if (entry) {
                  entry.tuple[1] = entry.tuple[1].filter(({ tuple }) => tuple[0] !== domainBlockId);
                }
              },
            );

            await client.request('/api/v1/pleroma/admin/config', {
              method: 'POST',
              body: {
                configs: [simplePolicy],
              },
            });
          }

          return {};
        } else if (client.features.version.software === ICESHRIMP_NET) {
          await client.getIceshrimpAccessToken();
          const response = await client.request<EmptyObject>(
            `/api/iceshrimp/admin/instances/${domainBlockId}/unblock`,
            {
              method: 'POST',
            },
          );

          return response.json;
        }

        const response = await client.request<EmptyObject>(
          `/api/v1/admin/domain_blocks/${domainBlockId}`,
          {
            method: 'DELETE',
          },
        );

        return response.json;
      },

      /**
       * Force expiry of cached public keys for all accounts on the given domain stored in your database.
       *
       * Requires features{@link Features.adminDomainKeysExpire}.
       * @see {@link https://docs.gotosocial.org/en/latest/api/swagger/}
       */
      expireDomainKeys: async (domain: string) => {
        const response = await client.request('/api/v1/admin/domain_keys_expire', {
          method: 'POST',
          body: { domain },
          formData: true,
        });

        return v.parse(adminActionResponseSchema, response.json);
      },
    },

    /** Perform moderation actions with reports. */
    reports: {
      /**
       * View all reports
       * View information about all reports.
       * @see {@link https://docs.joinmastodon.org/methods/admin/reports/#get}
       */
      getReports: async (params?: AdminGetReportsParams) => {
        if (client.features.mastodonAdmin) {
          if (
            params?.unresolved &&
            client.features.version.software === GOTOSOCIAL &&
            !client.features.mastodonAdminUnresolvedReports
          ) {
            if (!params) params = {};
            params.resolved = false;
          } else if (
            params?.unresolved &&
            !params?.resolved &&
            client.features.version.software === GOTOSOCIAL &&
            client.features.mastodonAdminUnresolvedReports
          ) {
            delete params.unresolved;
            delete params.resolved;
          }
          return client.paginatedGet('/api/v1/admin/reports', { params }, adminReportSchema);
        } else if (client.features.version.software === ICESHRIMP_NET) {
          await client.getIceshrimpAccessToken();
          return paginatedIceshrimpReports(client, params);
        }

        return paginatedPleromaReports(client, {
          state: params?.resolved === true ? 'resolved' : 'open',
          page_size: params?.limit || 100,
        });
      },

      /**
       * View a single report
       * @see {@link https://docs.joinmastodon.org/methods/admin/reports/#get-one}
       */
      getReport: async (reportId: string) => {
        let response;
        if (client.features.mastodonAdmin) {
          response = await client.request(`/api/v1/admin/reports/${reportId}`);
        } else if (client.features.version.software === ICESHRIMP_NET) {
          await client.getIceshrimpAccessToken();
          response = await client.request(`/api/iceshrimp/moderation/reports/${reportId}`);
          response.json = (await processIceshrimpReports(client, [response.json]))[0];
        } else {
          response = await client.request(`/api/v1/pleroma/admin/reports/${reportId}`);
        }

        return v.parse(adminReportSchema, response.json);
      },

      /**
       * Update a report
       * Change metadata for a report.
       * @see {@link https://docs.joinmastodon.org/methods/admin/reports/#update}
       */
      updateReport: async (reportId: string, params: AdminUpdateReportParams) => {
        const response = await client.request(`/api/v1/admin/reports/${reportId}`, {
          method: 'PUT',
          body: params,
        });

        return v.parse(adminReportSchema, response.json);
      },

      /**
       * Assign report to self
       * Claim the handling of this report to yourself.
       * @see {@link https://docs.joinmastodon.org/methods/admin/reports/#assign_to_self}
       */
      assignReportToSelf: async (reportId: string) => {
        const response = await client.request(`/api/v1/admin/reports/${reportId}/assign_to_self`, {
          method: 'POST',
        });

        return v.parse(adminReportSchema, response.json);
      },

      /**
       * Unassign report
       * Unassign a report so that someone else can claim it.
       * @see {@link https://docs.joinmastodon.org/methods/admin/reports/#unassign}
       */
      unassignReport: async (reportId: string) => {
        const response = await client.request(`/api/v1/admin/reports/${reportId}/unassign`, {
          method: 'POST',
        });

        return v.parse(adminReportSchema, response.json);
      },

      /**
       * Mark report as resolved
       *
       * Mark a report as resolved with no further action taken.
       *
       * `action_taken_comment` param requires features{@link Features.mastodonAdminResolveReportWithComment}.
       * @param action_taken_comment Optional admin comment on the action taken in response to this report. Supported by GoToSocial only.
       * @see {@link https://docs.joinmastodon.org/methods/admin/reports/#resolve}
       */
      resolveReport: async (reportId: string, action_taken_comment?: string) => {
        let response;
        if (client.features.mastodonAdmin) {
          response = await client.request(`/api/v1/admin/reports/${reportId}/resolve`, {
            method: 'POST',
            body: { action_taken_comment },
          });
        } else if (client.features.version.software === ICESHRIMP_NET) {
          await client.getIceshrimpAccessToken();
          await client.request(`/api/iceshrimp/moderation/reports/${reportId}/resolve`, {
            method: 'POST',
          });

          return category.reports.getReport(reportId);
        } else {
          response = await client.request(`/api/v1/pleroma/admin/reports/${reportId}`, {
            method: 'PATCH',
            body: { reports: [{ id: reportId, state: 'resolved' }] },
          });
        }

        return v.parse(adminReportSchema, response.json);
      },

      /**
       * Reopen a closed report
       * Reopen a currently closed report, if it is closed.
       * @see {@link https://docs.joinmastodon.org/methods/admin/reports/#reopen}
       */
      reopenReport: async (reportId: string) => {
        let response;
        if (client.features.mastodonAdmin) {
          response = await client.request(`/api/v1/admin/reports/${reportId}/reopen`, {
            method: 'POST',
          });
        } else {
          response = await client.request(`/api/v1/pleroma/admin/reports/${reportId}`, {
            method: 'PATCH',
            body: { reports: [{ id: reportId, state: 'open' }] },
          });
        }

        return v.parse(adminReportSchema, response.json);
      },

      /**
       * Forward report
       * Requires features{@link Features.adminReportForwarding}.
       */
      forwardReport: async (reportId: string) => {
        await client.getIceshrimpAccessToken();
        await client.request(`/api/iceshrimp/moderation/reports/${reportId}/forward`, {
          method: 'POST',
        });

        return category.reports.getReport(reportId);
      },
    },

    statuses: {
      /**
       * @param params Retrieves all latest statuses
       *
       * The params are subject to change in case Mastodon implements alike route.
       *
       * Requires features{@link Features.pleromaAdminStatuses}.
       * @see {@link https://docs.pleroma.social/backend/development/API/admin_api/#get-apiv1pleromaadminstatuses}
       */
      getStatuses: (params?: AdminGetStatusesParams) =>
        paginatedPleromaStatuses(client, undefined, {
          page_size: params?.limit || 100,
          page: 1,
          local_only: params?.local_only,
          with_reblogs: params?.with_reblogs,
          godmode: params?.with_private,
        }),

      /**
       * Show status by id
       *
       * Requires features{@link Features.pleromaAdminStatuses}.
       * @see {@link https://docs.pleroma.social/backend/development/API/admin_api/#get-apiv1pleromaadminstatusesid}
       */
      getStatus: async (statusId: string) => {
        const response = await client.request(`/api/v1/pleroma/admin/statuses/${statusId}`);

        return v.parse(statusSchema, response.json);
      },

      /**
       * Change the scope of an individual reported status
       *
       * Requires features{@link Features.pleromaAdminStatuses}.
       * @see {@link https://docs.pleroma.social/backend/development/API/admin_api/#put-apiv1pleromaadminstatusesid}
       */
      updateStatus: async (statusId: string, params: AdminUpdateStatusParams) => {
        const response = await client.request(`/api/v1/pleroma/admin/statuses/${statusId}`, {
          method: 'PUT',
          body: params,
        });

        return v.parse(statusSchema, response.json);
      },

      /**
       * Delete an individual reported status
       *
       * Requires features{@link Features.adminDeleteStatus}.
       * @see {@link https://docs.pleroma.social/backend/development/API/admin_api/#delete-apiv1pleromaadminstatusesid}
       */
      deleteStatus: async (statusId: string) => {
        const response = await client.request<EmptyObject>(
          client.features.version.software === MITRA
            ? `/api/v1/admin/posts/${statusId}`
            : client.features.iceshrimpAdmin
              ? `/api/iceshrimp/moderation/notes/${statusId}`
              : `/api/v1/pleroma/admin/statuses/${statusId}`,
          {
            method: 'DELETE',
          },
        );

        return response.json;
      },

      /**
       * Requires features{@link Features.pleromaAdminStatusesRedact}
       */
      redactStatus: async (
        statusId: string,
        params: EditStatusParams & { overwrite?: boolean },
      ) => {
        const response = await client.request(`/api/v1/pleroma/admin/statuses/${statusId}/redact`, {
          method: 'PATCH',
          body: params,
        });

        return v.parse(statusSchema, response.json);
      },

      /**
       * Requires features{@link Features.pleromaAdminStatusesRedact}
       */
      getStatusSource: async (statusId: string) => {
        const response = await client.request(`/api/v1/pleroma/admin/statuses/${statusId}/source`);

        return v.parse(statusSourceSchema, response.json);
      },
    },

    trends: {
      /**
       * View trending links
       * Links that have been shared more than others, including unapproved and unreviewed links.
       * @see {@link https://docs.joinmastodon.org/methods/admin/trends/#links}
       */
      getTrendingLinks: async () => {
        const response = await client.request('/api/v1/admin/trends/links');

        return v.parse(filteredArray(trendsLinkSchema), response.json);
      },

      /**
       * View trending statuses
       * Statuses that have been interacted with more than others, including unapproved and unreviewed statuses.
       * @see {@link https://docs.joinmastodon.org/methods/admin/trends/#statuses}
       */
      getTrendingStatuses: async () => {
        const response = await client.request('/api/v1/admin/trends/statuses');

        return v.parse(filteredArray(statusSchema), response.json);
      },

      /**
       * View trending tags
       * Tags that are being used more frequently within the past week, including unapproved and unreviewed tags.
       * @see {@link https://docs.joinmastodon.org/methods/admin/trends/#tags}
       */
      getTrendingTags: async () => {
        const response = await client.request('/api/v1/admin/trends/tags');

        return v.parse(filteredArray(adminTagSchema), response.json);
      },
    },

    /** Block certain email addresses by their hash. */
    canonicalEmailBlocks: {
      /**
       * List all canonical email blocks
       * @see {@link https://docs.joinmastodon.org/methods/admin/canonical_email_blocks/#get}
       */
      getCanonicalEmailBlocks: (params?: AdminGetCanonicalEmailBlocks) =>
        client.paginatedGet(
          '/api/v1/admin/canonical_email_blocks',
          { params },
          adminCanonicalEmailBlockSchema,
        ),

      /**
       * Show a single canonical email block
       * @see {@link https://docs.joinmastodon.org/methods/admin/canonical_email_blocks/#get-one}
       */
      getCanonicalEmailBlock: async (canonicalEmailBlockId: string) => {
        const response = await client.request(
          `/api/v1/admin/canonical_email_blocks/${canonicalEmailBlockId}`,
        );

        return v.parse(adminCanonicalEmailBlockSchema, response.json);
      },

      /**
       * Test
       * Canoniocalize and hash an email address.
       * @see {@link https://docs.joinmastodon.org/methods/admin/canonical_email_blocks/#test}
       */
      testCanonicalEmailBlock: async (email: string) => {
        const response = await client.request('/api/v1/admin/canonical_email_blocks/test', {
          method: 'POST',
          body: { email },
        });

        return v.parse(filteredArray(adminCanonicalEmailBlockSchema), response.json);
      },

      /**
       * Block a canonical email
       * @see {@link https://docs.joinmastodon.org/methods/admin/canonical_email_blocks/#create}
       */
      createCanonicalEmailBlock: async (email: string, canonical_email_hash?: string) => {
        const response = await client.request('/api/v1/admin/canonical_email_blocks', {
          method: 'POST',
          body: { email, canonical_email_hash },
        });

        return v.parse(adminCanonicalEmailBlockSchema, response.json);
      },

      /**
       * Delete a canonical email block
       * @see {@link https://docs.joinmastodon.org/methods/admin/canonical_email_blocks/#delete}
       */
      deleteCanonicalEmailBlock: async (canonicalEmailBlockId: string) => {
        const response = await client.request<EmptyObject>(
          `/api/v1/admin/canonical_email_blocks/${canonicalEmailBlockId}`,
          { method: 'DELETE' },
        );

        return response.json;
      },
    },

    /** Obtain qualitative metrics about the server. */
    dimensions: {
      /**
       * Get dimensional data
       * Obtain information about popularity of certain accounts, servers, languages, etc.
       * @see {@link https://docs.joinmastodon.org/methods/admin/dimensions/#get}
       */
      getDimensions: async (keys: AdminDimensionKey[], params?: AdminGetDimensionsParams) => {
        const response = await client.request('/api/v1/admin/dimensions', {
          method: 'POST',
          params: { ...params, keys },
        });

        return v.parse(filteredArray(adminDimensionSchema), response.json);
      },
    },

    /** Allow certain domains to federate. */
    domainAllows: {
      /**
       * List all allowed domains
       * Show information about all allowed domains.
       * @see {@link https://docs.joinmastodon.org/methods/admin/domain_allows/#get}
       */
      getDomainAllows: async (params?: AdminGetDomainAllowsParams) => {
        if (
          client.features.version.software === PLEROMA ||
          client.features.version.software === AKKOMA
        ) {
          const { configs } = await category.config.getPleromaConfig();

          const simplePolicy: SimplePolicyConfig | undefined =
            configs.find((config) => config.group === ':pleroma' && config.key === ':mrf_simple') ||
            undefined;

          let domainAllows: Array<AdminDomainAllow> = [];

          if (simplePolicy) {
            const accepts =
              simplePolicy.value.find(({ tuple }) => tuple[0] === ':accept')?.tuple[1] || [];

            domainAllows = accepts.map(({ tuple }) => ({
              id: tuple[0],
              domain: tuple[0],
              created_at: null,
              is_imported: false,
            }));
          }

          return new PaginatedResponse(domainAllows);
        }
        let url;
        if (client.features.version.software === ICESHRIMP_NET) {
          await client.getIceshrimpAccessToken();
          url = '/api/iceshrimp/admin/instances/allowed';
        } else {
          url = '/api/v1/admin/domain_allows';
        }

        return client.paginatedGet(url, { params }, adminDomainAllowSchema);
      },

      /**
       * Get a single allowed domain
       * Show information about a single allowed domain.
       * @see {@link https://docs.joinmastodon.org/methods/admin/domain_allows/#get-one}
       */
      getDomainAllow: async (domainAllowId: string) => {
        if (
          client.features.version.software === PLEROMA ||
          client.features.version.software === AKKOMA
        ) {
          const domainAllows = await category.domainAllows.getDomainAllows();

          return domainAllows.items.find((allow) => allow.id === domainAllowId)!;
        }

        const response = await client.request(`/api/v1/admin/domain_allows/${domainAllowId}`);

        return v.parse(adminDomainAllowSchema, response.json);
      },

      /**
       * Allow a domain to federate
       * Add a domain to the list of domains allowed to federate, to be used when the instance is in allow-list federation mode.
       * @see {@link https://docs.joinmastodon.org/methods/admin/domain_allows/#create}
       */
      createDomainAllow: async (domain: string) => {
        if (
          client.features.version.software === PLEROMA ||
          client.features.version.software === AKKOMA
        ) {
          const { configs } = await category.config.getPleromaConfig();

          const simplePolicy: SimplePolicyConfig | undefined =
            configs.find((config) => config.group === ':pleroma' && config.key === ':mrf_simple') ||
            undefined;

          if (simplePolicy) {
            let accepts = simplePolicy.value.find(({ tuple }) => tuple[0] === ':accept');

            if (!accepts) {
              accepts = { tuple: [':accept', []] };
              simplePolicy.value.push(accepts);
            }

            if (accepts.tuple[1].find(({ tuple }) => tuple[0] === domain)) {
              return {};
            }

            accepts.tuple[1].push({ tuple: [domain, ''] });

            await client.request('/api/v1/pleroma/admin/config', {
              method: 'POST',
              body: {
                configs: [simplePolicy],
              },
            });
          }

          return {};
        } else if (client.features.version.software === ICESHRIMP_NET) {
          await client.getIceshrimpAccessToken();
          const response = await client.request<EmptyObject>(
            `/api/iceshrimp/admin/instances/${domain}/allow`,
            {
              method: 'POST',
            },
          );

          return response.json;
        }

        const response = await client.request('/api/v1/admin/domain_allows', {
          method: 'POST',
          body: { domain },
        });

        return v.parse(adminDomainAllowSchema, response.json);
      },

      /**
       * Delete an allowed domain
       * Delete a domain from the allowed domains list.
       * @see {@link https://docs.joinmastodon.org/methods/admin/domain_allows/#delete}
       */
      deleteDomainAllow: async (domainAllowId: string) => {
        if (
          client.features.version.software === PLEROMA ||
          client.features.version.software === AKKOMA
        ) {
          const { configs } = await category.config.getPleromaConfig();

          const simplePolicy: SimplePolicyConfig | undefined =
            configs.find((config) => config.group === ':pleroma' && config.key === ':mrf_simple') ||
            undefined;

          if (simplePolicy) {
            const accepts = simplePolicy.value.find(({ tuple }) => tuple[0] === ':accept');

            if (accepts) {
              accepts.tuple[1] = accepts.tuple[1].filter(({ tuple }) => tuple[0] !== domainAllowId);

              await client.request('/api/v1/pleroma/admin/config', {
                method: 'POST',
                body: {
                  configs: [simplePolicy],
                },
              });
            }
          }

          return {};
        } else if (client.features.version.software === ICESHRIMP_NET) {
          await client.getIceshrimpAccessToken();
          const response = await client.request<EmptyObject>(
            `/api/iceshrimp/admin/instances/${domainAllowId}/disallow`,
            {
              method: 'POST',
            },
          );

          return response.json;
        }

        const response = await client.request<EmptyObject>(
          `/api/v1/admin/domain_allows/${domainAllowId}`,
          {
            method: 'DELETE',
          },
        );

        return response.json;
      },
    },

    /** Disallow certain email domains from signing up. */
    emailDomainBlocks: {
      /**
       * List all blocked email domains
       * Show information about all email domains blocked from signing up.
       * @see {@link https://docs.joinmastodon.org/methods/admin/email_domain_blocks/#get}
       */
      getEmailDomainBlocks: (params?: AdminGetEmailDomainBlocksParams) =>
        client.paginatedGet(
          '/api/v1/admin/email_domain_blocks',
          { params },
          adminEmailDomainBlockSchema,
        ),

      /**
       * Get a single blocked email domain
       * Show information about a single email domain that is blocked from signups.
       * @see {@link https://docs.joinmastodon.org/methods/admin/email_domain_blocks/#get-one}
       */
      getEmailDomainBlock: async (emailDomainBlockId: string) => {
        const response = await client.request(
          `/api/v1/admin/email_domain_blocks/${emailDomainBlockId}`,
        );

        return v.parse(adminEmailDomainBlockSchema, response.json);
      },

      /**
       * Block an email domain from signups
       * Add a domain to the list of email domains blocked from signups.
       * @see {@link https://docs.joinmastodon.org/methods/admin/email_domain_blocks/#create}
       */
      createEmailDomainBlock: async (domain: string) => {
        const response = await client.request('/api/v1/admin/email_domain_blocks', {
          method: 'POST',
          body: { domain },
        });

        return v.parse(adminEmailDomainBlockSchema, response.json);
      },

      /**
       * Delete an email domain block
       * Lift a block against an email domain.
       * @see {@link https://docs.joinmastodon.org/methods/admin/email_domain_blocks/#delete}
       */
      deleteEmailDomainBlock: async (emailDomainBlockId: string) => {
        const response = await client.request<EmptyObject>(
          `/api/v1/admin/email_domain_blocks/${emailDomainBlockId}`,
          { method: 'DELETE' },
        );

        return response.json;
      },
    },

    /** Disallow certain IP address ranges from signing up. */
    ipBlocks: {
      /**
       * List all IP blocks
       * Show information about all blocked IP ranges.
       * @see {@link https://docs.joinmastodon.org/methods/admin/ip_blocks/#get}
       */
      getIpBlocks: (params?: AdminGetIpBlocksParams) =>
        client.paginatedGet('/api/v1/admin/ip_blocks', { params }, adminIpBlockSchema),

      /**
       * Get a single IP block
       * Show information about a single IP block.
       * @see {@link https://docs.joinmastodon.org/methods/admin/ip_blocks/#get-one}
       */
      getIpBlock: async (ipBlockId: string) => {
        const response = await client.request(`/api/v1/admin/ip_blocks/${ipBlockId}`);

        return v.parse(adminIpBlockSchema, response.json);
      },

      /**
       * Block an IP address range from signing up
       * Add an IP address range to the list of IP blocks.
       * @see {@link https://docs.joinmastodon.org/methods/admin/ip_blocks/#create}
       */
      createIpBlock: async (params: AdminCreateIpBlockParams) => {
        const response = await client.request('/api/v1/admin/ip_blocks', {
          method: 'POST',
          body: params,
        });

        return v.parse(adminIpBlockSchema, response.json);
      },

      /**
       * Update a domain block
       * Change parameters for an existing IP block.
       * @see {@link https://docs.joinmastodon.org/methods/admin/ip_blocks/#update}
       */
      updateIpBlock: async (ipBlockId: string, params: AdminUpdateIpBlockParams) => {
        const response = await client.request(`/api/v1/admin/ip_blocks/${ipBlockId}`, {
          method: 'PUT',
          body: params,
        });

        return v.parse(adminIpBlockSchema, response.json);
      },

      /**
       * Delete an IP block
       * Lift a block against an IP range.
       * @see {@link https://docs.joinmastodon.org/methods/admin/ip_blocks/#delete}
       */
      deleteIpBlock: async (ipBlockId: string) => {
        const response = await client.request<EmptyObject>(`/api/v1/admin/ip_blocks/${ipBlockId}`, {
          method: 'DELETE',
        });

        return response.json;
      },
    },

    /** Obtain quantitative metrics about the server. */
    measures: {
      /**
       * Get measurable data
       * Obtain quantitative metrics about the server.
       * @see {@link https://docs.joinmastodon.org/methods/admin/measures/#get}
       */
      getMeasures: async (
        keys: AdminMeasureKey[],
        start_at: string,
        end_at: string,
        params?: AdminGetMeasuresParams,
      ) => {
        const response = await client.request('/api/v1/admin/measures', {
          method: 'POST',
          params: { ...params, keys, start_at, end_at },
        });

        return v.parse(filteredArray(adminMeasureSchema), response.json);
      },
    },

    /** Show retention data over time. */
    retention: {
      /**
       * Calculate retention data
       *
       * Generate a retention data report for a given time period and bucket.
       * @see {@link https://docs.joinmastodon.org/methods/admin/retention/#create}
       */
      getRetention: async (start_at: string, end_at: string, frequency: 'day' | 'month') => {
        const response = await client.request('/api/v1/admin/retention', {
          method: 'POST',
          params: { start_at, end_at, frequency },
        });

        return v.parse(filteredArray(adminCohortSchema), response.json);
      },
    },

    announcements: {
      /**
       * List announcements
       *
       * Requires features{@link Features.pleromaAdminAnnouncements}.
       * @see {@link https://docs.pleroma.social/backend/development/API/admin_api/#get-apiv1pleromaadminannouncements}
       */
      getAnnouncements: async (
        params?: AdminGetAnnouncementsParams,
      ): Promise<PaginatedResponse<AdminAnnouncement>> => {
        const response = await client.request('/api/v1/pleroma/admin/announcements', { params });

        const items = v.parse(filteredArray(adminAnnouncementSchema), response.json);

        return new PaginatedResponse(items, {
          next: items.length
            ? () =>
                category.announcements.getAnnouncements({
                  ...params,
                  offset: (params?.offset || 0) + items.length,
                })
            : null,
          partial: false,
        });
      },

      /**
       * Display one announcement
       *
       * Requires features{@link Features.pleromaAdminAnnouncements}.
       * @see {@link https://docs.pleroma.social/backend/development/API/admin_api/#get-apiv1pleromaadminannouncementsid}
       */
      getAnnouncement: async (announcementId: string) => {
        const response = await client.request(
          `/api/v1/pleroma/admin/announcements/${announcementId}`,
        );

        return v.parse(adminAnnouncementSchema, response.json);
      },

      /**
       * Create an announcement
       *
       * Requires features{@link Features.pleromaAdminAnnouncements}.
       * @see {@link https://docs.pleroma.social/backend/development/API/admin_api/#post-apiv1pleromaadminannouncements}
       */
      createAnnouncement: async (params: AdminCreateAnnouncementParams) => {
        const response = await client.request('/api/v1/pleroma/admin/announcements', {
          method: 'POST',
          body: params,
        });

        return v.parse(adminAnnouncementSchema, response.json);
      },

      /**
       * Change an announcement
       *
       * Requires features{@link Features.pleromaAdminAnnouncements}.
       * @see {@link https://docs.pleroma.social/backend/development/API/admin_api/#patch-apiv1pleromaadminannouncementsid}
       */
      updateAnnouncement: async (announcementId: string, params: AdminUpdateAnnouncementParams) => {
        const response = await client.request(
          `/api/v1/pleroma/admin/announcements/${announcementId}`,
          { method: 'PATCH', body: params },
        );

        return v.parse(adminAnnouncementSchema, response.json);
      },

      /**
       * Delete an announcement
       *
       * Requires features{@link Features.pleromaAdminAnnouncements}.
       * @see {@link https://docs.pleroma.social/backend/development/API/admin_api/#delete-apiv1pleromaadminannouncementsid}
       */
      deleteAnnouncement: async (announcementId: string) => {
        const response = await client.request<EmptyObject>(
          `/api/v1/pleroma/admin/announcements/${announcementId}`,
          { method: 'DELETE' },
        );

        return response.json;
      },
    },

    domains: {
      /**
       * List of domains
       *
       * Requires features{@link Features.domains}.
       */
      getDomains: async () => {
        const response = await client.request('/api/v1/pleroma/admin/domains');

        return v.parse(filteredArray(adminDomainSchema), response.json);
      },

      /**
       * Create a domain
       *
       * Requires features{@link Features.domains}.
       */
      createDomain: async (params: AdminCreateDomainParams) => {
        const response = await client.request('/api/v1/pleroma/admin/domains', {
          method: 'POST',
          body: params,
        });

        return v.parse(adminDomainSchema, response.json);
      },

      /**
       * Change domain publicity
       *
       * Requires features{@link Features.domains}.
       */
      updateDomain: async (domainId: string, isPublic: boolean) => {
        const response = await client.request(`/api/v1/pleroma/admin/domains/${domainId}`, {
          method: 'PATCH',
          body: { public: isPublic },
        });

        return v.parse(adminDomainSchema, response.json);
      },

      /**
       * Delete a domain
       *
       * Requires features{@link Features.domains}.
       */
      deleteDomain: async (domainId: string) => {
        const response = await client.request<EmptyObject>(
          `/api/v1/pleroma/admin/domains/${domainId}`,
          {
            method: 'DELETE',
          },
        );

        return response.json;
      },
    },

    moderationLog: {
      /**
       * Get moderation log
       *
       * Requires features{@link Features.pleromaAdminModerationLog}.
       * @see {@link https://docs.pleroma.social/backend/development/API/admin_api/#get-apiv1pleromaadminmoderation_log}
       */
      getModerationLog: async ({ limit, ...params }: AdminGetModerationLogParams = {}): Promise<
        PaginatedResponse<AdminModerationLogEntry>
      > => {
        const response = await client.request('/api/v1/pleroma/admin/moderation_log', {
          params: { page_size: limit, ...params },
        });

        const items = v.parse(filteredArray(adminModerationLogEntrySchema), response.json.items);

        return new PaginatedResponse(items, {
          previous:
            params.page && params.page > 1
              ? () => category.moderationLog.getModerationLog({ ...params, page: params.page! - 1 })
              : null,
          next:
            response.json.total > (params.page || 1) * (limit || 50)
              ? () =>
                  category.moderationLog.getModerationLog({
                    ...params,
                    page: (params.page || 1) + 1,
                  })
              : null,
          partial: response.status === 206,
        });
      },
    },

    relays: {
      /**
       * List Relays
       *
       * Requires features{@link Features.pleromaAdminRelays} or features{@link Features.iceshrimpAdmin} or features{@link Features.adminRelaySubscriptions}.
       * @see {@link https://docs.pleroma.social/backend/development/API/admin_api/#get-apiv1pleromaadminrelay}
       */
      getRelays: async () => {
        let response;

        if (client.features.adminRelaySubscriptions) {
          response = await client.request('/api/v1/admin/relay_subscriptions');
        } else if (client.features.version.software === ICESHRIMP_NET) {
          await client.getIceshrimpAccessToken();
          response = await client.request('/api/iceshrimp/admin/relays');
        } else {
          response = await client.request('/api/v1/pleroma/admin/relay');
          response.json = response.json.relays;
        }

        return v.parse(filteredArray(adminRelaySchema), response.json);
      },

      /**
       * Follow a Relay
       *
       * Requires features{@link Features.pleromaAdminRelays} or features{@link Features.iceshrimpAdmin} or features{@link Features.adminRelaySubscriptions}.
       * @see {@link https://docs.pleroma.social/backend/development/API/admin_api/#post-apiv1pleromaadminrelay}
       */
      followRelay: async (relayActorUri: string, params?: AdminUpdateRelaySubscriptionParams) => {
        let response;

        if (client.features.adminRelaySubscriptions) {
          response = await client.request('/api/v1/admin/relay_subscriptions', {
            method: 'POST',
            body: { ...params, relay_actor_uri: relayActorUri },
          });
        } else if (client.features.version.software === ICESHRIMP_NET) {
          await client.getIceshrimpAccessToken();
          response = await client.request('/api/iceshrimp/admin/relays', {
            method: 'POST',
            body: { inbox: relayActorUri },
          });
        } else {
          response = await client.request('/api/v1/pleroma/admin/relay', {
            method: 'POST',
            body: { relay_url: relayActorUri },
          });
        }

        return v.parse(v.optional(adminRelaySchema), response.json);
      },

      /**
       * Unfollow a Relay
       *
       * Requires features{@link Features.pleromaAdminRelays} or features{@link Features.iceshrimpAdmin} or features{@link Features.adminRelaySubscriptions}.
       * @see {@link https://docs.pleroma.social/backend/development/API/admin_api/#delete-apiv1pleromaadminrelay}
       */
      unfollowRelay: async (subscriptionId: string, force = false) => {
        let response;

        if (client.features.adminRelaySubscriptions) {
          response = await client.request(`/api/v1/admin/relay_subscriptions/${subscriptionId}`, {
            method: 'DELETE',
          });
        } else if (client.features.version.software === ICESHRIMP_NET) {
          await client.getIceshrimpAccessToken();
          response = await client.request(`/api/iceshrimp/admin/relays/${subscriptionId}`, {
            method: 'DELETE',
          });
        } else {
          response = await client.request('/api/v1/pleroma/admin/relay', {
            method: 'DELETE',
            body: { relay_url: subscriptionId, force },
          });
        }

        return v.parse(v.optional(adminRelaySchema), response.json);
      },

      /**
       * View relay subscription with the given ID.
       *
       * Requires features{@link Features.adminRelaySubscriptions}.
       * @see {@link https://docs.gotosocial.org/en/latest/api/swagger/}
       */
      getRelay: async (subscriptionId: string) => {
        const response = await client.request(
          `/api/v1/admin/relay_subscriptions/${subscriptionId}`,
        );

        return v.parse(adminRelaySchema, response.json);
      },

      /**
       * Update a relay subscription.
       *
       * Requires features{@link Features.adminRelaySubscriptions}.
       * @see {@link https://docs.gotosocial.org/en/latest/api/swagger/}
       */
      updateRelay: async (subscriptionId: string, params: AdminUpdateRelaySubscriptionParams) => {
        const response = await client.request(
          `/api/v1/admin/relay_subscriptions/${subscriptionId}`,
          { method: 'PUT', body: params },
        );

        return v.parse(adminRelaySchema, response.json);
      },

      /**
       * Add a relay matcher to a relay subscription.
       *
       * Requires features{@link Features.adminRelaySubscriptions}.
       * @see {@link https://docs.gotosocial.org/en/latest/api/swagger/}
       */
      createRelayMatcher: async (subscriptionId: string, params: AdminRelayMatcherParams) => {
        const response = await client.request(
          `/api/v1/admin/relay_subscriptions/${subscriptionId}/matchers`,
          { method: 'POST', body: params },
        );

        return v.parse(adminRelaySchema, response.json);
      },

      /**
       * Remove a relay matcher from a relay subscription.
       *
       * Requires features{@link Features.adminRelaySubscriptions}.
       * @see {@link https://docs.gotosocial.org/en/latest/api/swagger/}
       */
      deleteRelayMatcher: async (subscriptionId: string, matcherId: string) => {
        const response = await client.request(
          `/api/v1/admin/relay_subscriptions/${subscriptionId}/matchers/${matcherId}`,
          { method: 'DELETE' },
        );

        return v.parse(adminRelaySchema, response.json);
      },

      /**
       * Update a relay matcher on a relay subscription.
       *
       * Requires features{@link Features.adminRelaySubscriptions}.
       * @see {@link https://docs.gotosocial.org/en/latest/api/swagger/}
       */
      updateRelayMatcher: async (
        subscriptionId: string,
        matcherId: string,
        params: AdminRelayMatcherParams,
      ) => {
        const response = await client.request(
          `/api/v1/admin/relay_subscriptions/${subscriptionId}/matchers/${matcherId}`,
          { method: 'PUT', body: params },
        );

        return v.parse(adminRelaySchema, response.json);
      },
    },

    rules: {
      /**
       * List rules
       *
       * Requires features{@link Features.adminRules}.
       * @see {@link https://docs.pleroma.social/backend/development/API/admin_api/#get-apiv1pleromaadminrules}
       */
      getRules: async () => {
        const response = await client.request(
          client.features.version.software === GOTOSOCIAL
            ? '/api/v1/admin/instance/rules'
            : '/api/v1/pleroma/admin/rules',
        );

        return v.parse(filteredArray(adminRuleSchema), response.json);
      },

      /**
       * Create a rule
       *
       * Requires features{@link Features.adminRules}.
       * @see {@link https://docs.pleroma.social/backend/development/API/admin_api/#post-apiv1pleromaadminrules}
       */
      createRule: async (params: AdminCreateRuleParams) => {
        const response = await client.request(
          client.features.version.software === GOTOSOCIAL
            ? '/api/v1/admin/instance/rules'
            : '/api/v1/pleroma/admin/rules',
          { method: 'POST', body: params },
        );

        return v.parse(adminRuleSchema, response.json);
      },

      /**
       * Update a rule
       *
       * Requires features{@link Features.adminRules}.
       * @see {@link https://docs.pleroma.social/backend/development/API/admin_api/#patch-apiv1pleromaadminrulesid}
       */
      updateRule: async (ruleId: string, params: AdminUpdateRuleParams) => {
        const response = await client.request(
          `/api/v1/${client.features.version.software === GOTOSOCIAL ? 'admin/instance' : 'pleroma/admin'}/rules/${ruleId}`,
          { method: 'PATCH', body: params },
        );

        return v.parse(adminRuleSchema, response.json);
      },

      /**
       * Delete a rule
       *
       * Requires features{@link Features.adminRules}.
       * @see {@link https://docs.pleroma.social/backend/development/API/admin_api/#delete-apiv1pleromaadminrulesid}
       */
      deleteRule: async (ruleId: string) => {
        const response = await client.request<EmptyObject>(
          `/api/v1/${client.features.version.software === GOTOSOCIAL ? 'admin/instance' : 'pleroma/admin'}/rules/${ruleId}`,
          { method: 'DELETE' },
        );

        return response.json;
      },
    },

    config: {
      /**
       * Requires features{@link Features.pleromaAdminConfig}.
       * @see {@link https://docs.pleroma.social/backend/development/API/admin_api/#get-apiv1pleromaadminconfigdescriptions}
       */
      getPleromaConfigDescriptions: async () => {
        const response = await client.request('/api/v1/pleroma/admin/config/descriptions');

        return v.parse(v.array(pleromaConfigDescriptionSchema), response.json);
      },

      /**
       * Requires features{@link Features.pleromaAdminConfig}.
       * @see {@link https://docs.pleroma.social/backend/development/API/admin_api/#get-apiv1pleromaadminconfig}
       */
      getPleromaConfig: async () => {
        const response = await client.request('/api/v1/pleroma/admin/config');

        return v.parse(pleromaConfigSchema, response.json);
      },

      /**
       * Requires features{@link Features.pleromaAdminConfig}.
       * @see {@link https://docs.pleroma.social/backend/development/API/admin_api/#post-apiv1pleromaadminconfig}
       */
      updatePleromaConfig: async (params: PleromaConfig['configs']) => {
        const response = await client.request('/api/v1/pleroma/admin/config', {
          method: 'POST',
          body: { configs: params },
        });

        return v.parse(pleromaConfigSchema, response.json);
      },
    },

    customEmojis: {
      /**
       * View local and remote emojis available to/known by this instance.
       *
       * Requires features{@link Features.adminCustomEmojis}.
       * @see {@link https://docs.gotosocial.org/en/latest/api/swagger/}
       */
      getCustomEmojis: (params: AdminGetCustomEmojisParams) =>
        client.paginatedGet('/api/v1/admin/custom_emojis', { params }, adminCustomEmojiSchema),

      /**
       * Get a list of existing custom emoji categories.
       *
       * Requires features{@link Features.adminCustomEmojiCategories}.
       * @see {@link https://docs.gotosocial.org/en/latest/api/swagger/}
       */
      getCustomEmojiCategories: async () => {
        const response = await client.request('/api/v1/admin/custom_emojis/categories');

        return v.parse(filteredArray(adminCustomEmojiCategorySchema), response.json);
      },

      /**
       * Get the admin view of a single emoji.
       *
       * Requires features{@link Features.adminCustomEmojis}.
       * @see {@link https://docs.gotosocial.org/en/latest/api/swagger/}
       */
      getCustomEmoji: async (emojiId: string) => {
        const response = await client.request(`/api/v1/admin/custom_emojis/${emojiId}`);

        return v.parse(adminCustomEmojiSchema, response.json);
      },

      /**
       * Get the admin view of a single emoji.
       *
       * Requires features{@link Features.adminCustomEmojis}.
       * @see {@link https://docs.gotosocial.org/en/latest/api/swagger/}
       */
      createCustomEmoji: async (params: AdminCreateCustomEmojiParams) => {
        const response = await client.request('/api/v1/admin/custom_emojis', {
          method: 'POST',
          body: params,
          formData: true,
        });

        return v.parse(adminCustomEmojiSchema, response.json);
      },

      updateCustomEmoji: async (emojiId: string, params: AdminUpdateCustomEmojiParams) => {
        const response = await client.request(`/api/v1/admin/custom_emojis/${emojiId}`, {
          method: 'PATCH',
          body: params,
          formData: true,
        });

        return v.parse(adminCustomEmojiSchema, response.json);
      },

      /**
       * Delete a **local** emoji with the given ID from the instance.
       *
       * Requires features{@link Features.adminCustomEmojis}.
       * @see {@link https://docs.gotosocial.org/en/latest/api/swagger/}
       */
      deleteCustomEmoji: async (emojiId: string) => {
        const response = await client.request(`/api/v1/admin/custom_emojis/${emojiId}`, {
          method: 'DELETE',
        });

        return v.parse(adminCustomEmojiSchema, response.json);
      },
    },

    /** Manage user invite tokens. */
    invites: {
      /**
       * List invite tokens.
       *
       * Requires features{@link Features.pleromaAdminInvites}.
       * @see {@link https://docs.pleroma.social/backend/development/API/admin_api/#get-apiv1pleromaadminusersinvites}
       */
      getInvites: async () => {
        const response = await client.request('/api/v1/pleroma/admin/users/invites');

        return v.parse(filteredArray(adminInviteSchema), response.json?.invites);
      },

      /**
       * Create an invite token.
       *
       * Requires features{@link Features.pleromaAdminInvites} or features{@link Features.iceshrimpAdmin}.
       * @see {@link https://docs.pleroma.social/backend/development/API/admin_api/#post-apiv1pleromaadminusersinvite_token}
       */
      createInviteToken: async (params: AdminCreateInviteTokenParams = {}) => {
        if (client.features.iceshrimpAdmin) {
          await client.getIceshrimpAccessToken();
          const response = await client.request('/api/iceshrimp/admin/invites/generate', {
            method: 'POST',
          });

          return v.parse(adminInviteSchema, { token: response.json.code });
        }

        const response = await client.request('/api/v1/pleroma/admin/users/invite_token', {
          method: 'POST',
          body: params,
        });

        return v.parse(adminInviteSchema, response.json);
      },

      /**
       * Revoke an invite token.
       *
       * Requires features{@link Features.pleromaAdminInvites} or features{@link Features.iceshrimpAdmin}.
       * @see {@link https://docs.pleroma.social/backend/development/API/admin_api/#post-apiv1pleromaadminusersrevoke_invite}
       */
      revokeInviteToken: async (token: string) => {
        if (client.features.iceshrimpAdmin) {
          await client.getIceshrimpAccessToken();
          return client.request<EmptyObject>(`/api/iceshrimp/admin/invites/${token}/revoke`, {
            method: 'POST',
          });
        }

        return client.request<EmptyObject>('/api/v1/pleroma/admin/users/revoke_invite', {
          method: 'POST',
          body: { token },
        });
      },

      /**
       * Send a registration invite via email.
       *
       * Requires features{@link Features.pleromaAdminInvites}.
       * @see {@link https://docs.pleroma.social/backend/development/API/admin_api/#post-apiv1pleromaadminusersemail_invite}
       */
      emailInvite: async (params: AdminEmailInviteParams) => {
        await client.request('/api/v1/pleroma/admin/users/email_invite', {
          method: 'POST',
          body: params,
        });
      },
    },

    domainLimits: {
      /**
       * View domain limits currently in place.
       *
       * Requires features{@link Features.adminDomainLimits}.
       * @see {@link https://docs.gotosocial.org/en/latest/api/swagger/}
       */
      getDomainLimits: (params?: AdminGetDomainLimitsParams) =>
        client.paginatedGet('/api/v1/admin/domain_limits', { params }, adminDomainLimitSchema),

      /**
       * Create a domain limit.
       *
       * Requires features{@link Features.adminDomainLimits}.
       * @see {@link https://docs.gotosocial.org/en/latest/api/swagger/}
       */
      createDomainLimit: async (params: AdminCreateDomainLimitParams) => {
        const response = await client.request('/api/v1/admin/domain_limits', {
          method: 'POST',
          body: params,
        });

        return v.parse(adminDomainLimitSchema, response.json);
      },

      /**
       * Update a domain limit.
       *
       * Requires features{@link Features.adminDomainLimits}.
       * @see {@link https://docs.gotosocial.org/en/latest/api/swagger/}
       */
      updateDomainLimit: async (domainLimitId: string, params: AdminUpdateDomainLimitParams) => {
        const response = await client.request(`/api/v1/admin/domain_limits/${domainLimitId}`, {
          method: 'PUT',
          body: params,
        });

        return v.parse(adminDomainLimitSchema, response.json);
      },

      /**
       * Delete domain limit with the given ID.
       *
       * Requires features{@link Features.adminDomainLimits}.
       * @see {@link https://docs.gotosocial.org/en/latest/api/swagger/}
       */
      deleteDomainLimit: async (domainLimitId: string) => {
        const response = await client.request(`/api/v1/admin/domain_limits/${domainLimitId}`, {
          method: 'DELETE',
        });

        return v.parse(adminDomainLimitSchema, response.json);
      },
    },

    domainPermissionDrafts: {
      /**
       * View domain permission drafts.
       *
       * Requires features{@link Features.adminDomainPermissionSubscriptions}.
       * @see {@link https://docs.gotosocial.org/en/latest/api/swagger/}
       */
      getDomainPermissionDrafts: (params?: AdminGetDomainPermissionDraftsParams) =>
        client.paginatedGet(
          '/api/v1/admin/domain_permission_drafts',
          { params },
          adminDomainPermissionSchema,
        ),

      /**
       * Get domain permission draft with the given ID.
       *
       * Requires features{@link Features.adminDomainPermissionSubscriptions}.
       * @see {@link https://docs.gotosocial.org/en/latest/api/swagger/}
       */
      getDomainPermissionDraft: async (draftId: string) => {
        const response = await client.request(`/api/v1/admin/domain_permission_drafts/${draftId}`);

        return v.parse(adminDomainPermissionSchema, response.json);
      },

      /**
       * Create a domain permission draft with the given parameters.
       *
       * Requires features{@link Features.adminDomainPermissionSubscriptions}.
       * @see {@link https://docs.gotosocial.org/en/latest/api/swagger/}
       */
      createDomainPermissionDraft: async (params: AdminCreateDomainPermissionDraftParams) => {
        const response = await client.request('/api/v1/admin/domain_permission_drafts', {
          method: 'POST',
          body: params,
        });

        return v.parse(adminDomainPermissionSchema, response.json);
      },

      /**
       * Accept a domain permission draft, turning it into an enforced domain permission.
       *
       * Requires features{@link Features.adminDomainPermissionSubscriptions}.
       * @see {@link https://docs.gotosocial.org/en/latest/api/swagger/}
       */
      acceptDomainPermissionDraft: async (draftId: string, overwrite?: boolean) => {
        const response = await client.request(
          `/api/v1/admin/domain_permission_drafts/${draftId}/accept`,
          { method: 'POST', body: { overwrite } },
        );

        return v.parse(adminDomainPermissionSchema, response.json);
      },

      /**
       * Remove a domain permission draft, optionally ignoring all future drafts targeting the given domain.
       *
       * Requires features{@link Features.adminDomainPermissionSubscriptions}.
       * @see {@link https://docs.gotosocial.org/en/latest/api/swagger/}
       */
      removeDomainPermissionDraft: async (draftId: string, excludeTarget?: boolean) => {
        const response = await client.request(
          `/api/v1/admin/domain_permission_drafts/${draftId}/remove`,
          { method: 'POST', body: { exclude_target: excludeTarget } },
        );

        return v.parse(adminDomainPermissionSchema, response.json);
      },
    },

    domainPermissionExcludes: {
      /**
       * View domain permission excludes.
       *
       * Requires features{@link Features.adminDomainPermissionSubscriptions}.
       * @see {@link https://docs.gotosocial.org/en/latest/api/swagger/}
       */
      getDomainPermissionExcludes: (params?: AdminGetDomainPermissionExcludesParams) =>
        client.paginatedGet(
          '/api/v1/admin/domain_permission_excludes',
          { params },
          adminDomainPermissionSchema,
        ),

      /**
       * Get domain permission exclude with the given ID.
       *
       * Requires features{@link Features.adminDomainPermissionSubscriptions}.
       * @see {@link https://docs.gotosocial.org/en/latest/api/swagger/}
       */
      getDomainPermissionExclude: async (excludeId: string) => {
        const response = await client.request(
          `/api/v1/admin/domain_permission_excludes/${excludeId}`,
        );

        return v.parse(adminDomainPermissionSchema, response.json);
      },

      /**
       * Create a domain permission exclude with the given parameters.
       *
       * Requires features{@link Features.adminDomainPermissionSubscriptions}.
       * @see {@link https://docs.gotosocial.org/en/latest/api/swagger/}
       */
      createDomainPermissionExclude: async (params: AdminCreateDomainPermissionExcludeParams) => {
        const response = await client.request('/api/v1/admin/domain_permission_excludes', {
          method: 'POST',
          body: params,
        });

        return v.parse(adminDomainPermissionSchema, response.json);
      },

      /**
       * Remove a domain permission exclude.
       *
       * Requires features{@link Features.adminDomainPermissionSubscriptions}.
       * @see {@link https://docs.gotosocial.org/en/latest/api/swagger/}
       */
      deleteDomainPermissionExclude: async (excludeId: string) => {
        const response = await client.request(
          `/api/v1/admin/domain_permission_excludes/${excludeId}`,
          { method: 'DELETE' },
        );

        return v.parse(adminDomainPermissionSchema, response.json);
      },
    },

    domainPermissionSubscriptions: {
      /**
       * View domain permission subscriptions.
       *
       * Requires features{@link Features.adminDomainPermissionSubscriptions}.
       * @see {@link https://docs.gotosocial.org/en/latest/api/swagger/}
       */
      getDomainPermissionSubscriptions: (params?: AdminGetDomainPermissionSubscriptionsParams) =>
        client.paginatedGet(
          '/api/v1/admin/domain_permission_subscriptions',
          { params },
          adminDomainPermissionSubscriptionSchema,
        ),

      /**
       * View all domain permission subscriptions of the given permission type, in priority order (highest to lowest).
       *
       * Requires features{@link Features.adminDomainPermissionSubscriptions}.
       * @see {@link https://docs.gotosocial.org/en/latest/api/swagger/}
       */
      getDomainPermissionSubscriptionsPreview: async (permissionType: 'block' | 'allow') => {
        const response = await client.request(
          '/api/v1/admin/domain_permission_subscriptions/preview',
          { params: { permission_type: permissionType } },
        );

        return v.parse(filteredArray(adminDomainPermissionSubscriptionSchema), response.json);
      },

      /**
       * Get domain permission subscription with the given ID.
       *
       * Requires features{@link Features.adminDomainPermissionSubscriptions}.
       * @see {@link https://docs.gotosocial.org/en/latest/api/swagger/}
       */
      getDomainPermissionSubscription: async (subscriptionId: string) => {
        const response = await client.request(
          `/api/v1/admin/domain_permission_subscriptions/${subscriptionId}`,
        );

        return v.parse(adminDomainPermissionSubscriptionSchema, response.json);
      },

      /**
       * Create a domain permission subscription with the given parameters.
       *
       * Requires features{@link Features.adminDomainPermissionSubscriptions}.
       * @see {@link https://docs.gotosocial.org/en/latest/api/swagger/}
       */
      createDomainPermissionSubscription: async (
        params: AdminCreateDomainPermissionSubscriptionParams,
      ) => {
        const response = await client.request('/api/v1/admin/domain_permission_subscriptions', {
          method: 'POST',
          body: params,
        });

        return v.parse(adminDomainPermissionSubscriptionSchema, response.json);
      },

      /**
       * Update a domain permission subscription with the given parameters.
       *
       * Requires features{@link Features.adminDomainPermissionSubscriptions}.
       * @see {@link https://docs.gotosocial.org/en/latest/api/swagger/}
       */
      updateDomainPermissionSubscription: async (
        subscriptionId: string,
        params: AdminUpdateDomainPermissionSubscriptionParams,
      ) => {
        const response = await client.request(
          `/api/v1/admin/domain_permission_subscriptions/${subscriptionId}`,
          { method: 'PATCH', body: params },
        );

        return v.parse(adminDomainPermissionSubscriptionSchema, response.json);
      },

      /**
       * Test one domain permission subscription by making your instance fetch and parse it *without creating permissions*.
       *
       * Requires features{@link Features.adminDomainPermissionSubscriptions}.
       * @see {@link https://docs.gotosocial.org/en/latest/api/swagger/}
       */
      testDomainPermissionSubscription: async (subscriptionId: string) => {
        const response = await client.request(
          `/api/v1/admin/domain_permission_subscriptions/${subscriptionId}/test`,
          { method: 'POST' },
        );

        return v.parse(filteredArray(adminDomainPermissionSchema), response.json);
      },

      /**
       * Remove a domain permission subscription.
       *
       * Requires features{@link Features.adminDomainPermissionSubscriptions}.
       * @see {@link https://docs.gotosocial.org/en/latest/api/swagger/}
       */
      removeDomainPermissionSubscription: async (
        subscriptionId: string,
        removeChildren?: boolean,
      ) => {
        const response = await client.request(
          `/api/v1/admin/domain_permission_subscriptions/${subscriptionId}/remove`,
          { method: 'POST', body: { remove_children: removeChildren } },
        );

        return v.parse(adminDomainPermissionSubscriptionSchema, response.json);
      },
    },

    headerFilters: {
      /**
       * Get all "allow" header filters currently in place.
       *
       * Requires features{@link Features.adminHeaderFilters}.
       * @see {@link https://docs.gotosocial.org/en/latest/api/swagger/}
       */
      getHeaderAllows: async () => {
        const response = await client.request('/api/v1/admin/header_allows');

        return v.parse(filteredArray(adminHeaderFilterSchema), response.json);
      },

      /**
       * Get "allow" header filter with the given ID.
       *
       * Requires features{@link Features.adminHeaderFilters}.
       * @see {@link https://docs.gotosocial.org/en/latest/api/swagger/}
       */
      getHeaderAllow: async (headerFilterId: string) => {
        const response = await client.request(`/api/v1/admin/header_allows/${headerFilterId}`);

        return v.parse(adminHeaderFilterSchema, response.json);
      },

      /**
       * Create new "allow" HTTP request header filter.
       *
       * Requires features{@link Features.adminHeaderFilters}.
       * @see {@link https://docs.gotosocial.org/en/latest/api/swagger/}
       */
      createHeaderAllow: async (params: AdminCreateHeaderFilterParams) => {
        const response = await client.request('/api/v1/admin/header_allows', {
          method: 'POST',
          body: params,
        });

        return v.parse(adminHeaderFilterSchema, response.json);
      },

      /**
       * Delete the "allow" header filter with the given ID.
       *
       * Requires features{@link Features.adminHeaderFilters}.
       * @see {@link https://docs.gotosocial.org/en/latest/api/swagger/}
       */
      deleteHeaderAllow: async (headerFilterId: string) => {
        const response = await client.request<EmptyObject>(
          `/api/v1/admin/header_allows/${headerFilterId}`,
          { method: 'DELETE' },
        );

        return response.json;
      },

      /**
       * Get all "block" header filters currently in place.
       *
       * Requires features{@link Features.adminHeaderFilters}.
       * @see {@link https://docs.gotosocial.org/en/latest/api/swagger/}
       */
      getHeaderBlocks: async () => {
        const response = await client.request('/api/v1/admin/header_blocks');

        return v.parse(filteredArray(adminHeaderFilterSchema), response.json);
      },

      /**
       * Get "block" header filter with the given ID.
       *
       * Requires features{@link Features.adminHeaderFilters}.
       * @see {@link https://docs.gotosocial.org/en/latest/api/swagger/}
       */
      getHeaderBlock: async (headerFilterId: string) => {
        const response = await client.request(`/api/v1/admin/header_blocks/${headerFilterId}`);

        return v.parse(adminHeaderFilterSchema, response.json);
      },

      /**
       * Create new "block" HTTP request header filter.
       *
       * Requires features{@link Features.adminHeaderFilters}.
       * @see {@link https://docs.gotosocial.org/en/latest/api/swagger/}
       */
      createHeaderBlock: async (params: AdminCreateHeaderFilterParams) => {
        const response = await client.request('/api/v1/admin/header_blocks', {
          method: 'POST',
          body: params,
        });

        return v.parse(adminHeaderFilterSchema, response.json);
      },

      /**
       * Delete the "block" header filter with the given ID.
       *
       * Requires features{@link Features.adminHeaderFilters}.
       * @see {@link https://docs.gotosocial.org/en/latest/api/swagger/}
       */
      deleteHeaderBlock: async (headerFilterId: string) => {
        const response = await client.request<EmptyObject>(
          `/api/v1/admin/header_blocks/${headerFilterId}`,
          { method: 'DELETE' },
        );

        return response.json;
      },
    },

    instances: {
      /**
       * Show admin view of instances.
       *
       * Requires features{@link Features.adminInstances}.
       * @see {@link https://docs.gotosocial.org/en/latest/api/swagger/}
       */
      getInstances: (params?: AdminGetInstancesParams) =>
        client.paginatedGet('/api/v1/admin/instances', { params }, adminInstanceSchema),

      /**
       * Show admin view of one instance.
       *
       * Requires features{@link Features.adminInstances}.
       * @see {@link https://docs.gotosocial.org/en/latest/api/swagger/}
       */
      getInstance: async (instanceId: string) => {
        const response = await client.request(`/api/v1/admin/instances/${instanceId}`);

        return v.parse(adminInstanceSchema, response.json);
      },

      /**
       * Clear delivery errors for instance with given ID.
       *
       * Requires features{@link Features.adminInstances}.
       * @see {@link https://docs.gotosocial.org/en/latest/api/swagger/}
       */
      clearInstanceDeliveryErrors: async (instanceId: string) => {
        const response = await client.request(
          `/api/v1/admin/instances/${instanceId}/clear_delivery_errors`,
          { method: 'POST' },
        );

        return v.parse(adminInstanceSchema, response.json);
      },
    },

    /** Perform media moderation and housekeeping actions. */
    media: {
      /**
       * Clean up remote media older than the specified number of days.
       *
       * Requires features{@link Features.adminMediaModeration}.
       * @see {@link https://docs.gotosocial.org/en/latest/api/swagger/}
       */
      cleanupMedia: async (params?: AdminMediaCleanupParams) => {
        const response = await client.request<EmptyObject>('/api/v1/admin/media_cleanup', {
          method: 'POST',
          params,
        });

        return response.json;
      },

      /**
       * Purge all media (attachments, avatars, headers, emojis) from the given domain, completely removing them from storage.
       *
       * Requires features{@link Features.adminMediaModeration}.
       * @see {@link https://docs.gotosocial.org/en/latest/api/swagger/}
       */
      purgeMedia: async (domain?: string) => {
        const response = await client.request<EmptyObject>('/api/v1/admin/media_purge', {
          method: 'POST',
          params: { domain },
        });

        return response.json;
      },

      /** Refetch media specified in the database but missing from storage.
       *
       * Requires features{@link Features.adminMediaModeration}.
       * @see {@link https://docs.gotosocial.org/en/latest/api/swagger/}
       */
      refetchMedia: async (domain?: string) => {
        const response = await client.request<EmptyObject>('/api/v1/admin/media_refetch', {
          method: 'POST',
          params: { domain },
        });

        return response.json;
      },
    },

    email: {
      /**
       * Send a generic test email to a specified email address.
       *
       * Requires features{@link Features.adminEmailTest}.
       * @see {@link https://docs.gotosocial.org/en/latest/api/swagger/}
       */
      sendTestEmail: async (email: string, message?: string) => {
        const response = await client.request<EmptyObject>('/api/v1/admin/email/test', {
          method: 'POST',
          body: { email, message },
          formData: true,
        });

        return response.json;
      },
    },

    policies: {
      /**
       * Requires features{@link Features.iceshrimpAdmin}.
       */
      getPolicies: async () => {
        await client.getIceshrimpAccessToken();
        const response = await client.request<Array<string>>('/api/iceshrimp/admin/policy');

        return response.json;
      },

      /**
       * Requires features{@link Features.iceshrimpAdmin}.
       */
      getPolicy: async (policyName: string) => {
        await client.getIceshrimpAccessToken();
        const response = await client.request<{ enabled: boolean } & Record<string, unknown>>(
          `/api/iceshrimp/admin/policy/${policyName}`,
        );

        return response.json;
      },

      /**
       * Requires features{@link Features.iceshrimpAdmin}.
       */
      setPolicy: async (policyName: string, params: Record<string, unknown>) => {
        await client.getIceshrimpAccessToken();
        const response = await client.request<EmptyObject>(
          `/api/iceshrimp/admin/policy/${policyName}`,
          {
            method: 'PUT',
            body: params,
          },
        );

        return response.json;
      },
    },
  };
  return category;
};

export { admin };
