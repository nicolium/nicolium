import { startRegistration } from '@simplewebauthn/browser';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { useClient } from '@/hooks/use-client';
import { useFeatures } from '@/hooks/use-features';
import { useScopeUrl } from '@/hooks/use-scope-url';
import { scopedQueryKey, useAppQuery } from '@/queries/query';

import { queryKeys } from '../keys';

const useMfaConfig = () => {
  const client = useClient();
  const features = useFeatures();

  return useAppQuery({
    queryKey: queryKeys.settings.mfa,
    queryFn: () => client.settings.mfa.getMfaSettings(),
    enabled: features.manageMfa,
  });
};

const useConfirmMfa = () => {
  const client = useClient();
  const queryClient = useQueryClient();
  const scopeUrl = useScopeUrl();

  return useMutation({
    mutationKey: ['settings', 'mfa'],
    mutationFn: ({ code, password }: { code: string; password: string }) =>
      client.settings.mfa.confirmMfaSetup('totp', code, password),
    onSuccess: () => {
      queryClient.setQueryData(scopedQueryKey(queryKeys.settings.mfa, scopeUrl), (data) => ({
        settings: {
          enabled: true,
          totp: true,
          webauthn: !!data?.settings.webauthn,
        },
      }));
    },
  });
};

const useDisableMfa = () => {
  const client = useClient();
  const features = useFeatures();
  const queryClient = useQueryClient();
  const scopeUrl = useScopeUrl();

  return useMutation({
    mutationKey: ['settings', 'mfa'],
    mutationFn: (password: string) =>
      features.disableMfaWithCode
        ? client.settings.mfa.disableMfaWithCode(password)
        : client.settings.mfa.disableMfa('totp', password),
    onSuccess: () => {
      queryClient.setQueryData(scopedQueryKey(queryKeys.settings.mfa, scopeUrl), (data) => ({
        settings: {
          enabled: !!data?.settings.webauthn,
          totp: false,
          webauthn: !!data?.settings.webauthn,
        },
      }));
    },
  });
};

const useWebauthnCredentials = () => {
  const client = useClient();
  const features = useFeatures();

  return useAppQuery({
    queryKey: queryKeys.settings.webauthnCredentials,
    queryFn: () => client.settings.mfa.getWebauthnCredentials(),
    enabled: features.manageMfaWebauthn,
  });
};

const useAddPasskey = () => {
  const client = useClient();
  const queryClient = useQueryClient();
  const scopeUrl = useScopeUrl();

  return useMutation({
    mutationKey: ['settings', 'webauthnCredentials'],
    mutationFn: async ({ name, password }: { name: string; password: string }) => {
      const { options } = await client.settings.mfa.getWebauthnSetup();
      const credential = await startRegistration({ optionsJSON: options as any });
      return client.settings.mfa.confirmWebauthnSetup(credential, password, name || undefined);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: scopedQueryKey(queryKeys.settings.webauthnCredentials, scopeUrl),
      });
      queryClient.invalidateQueries({ queryKey: scopedQueryKey(queryKeys.settings.mfa, scopeUrl) });
    },
  });
};

const useRemovePasskey = () => {
  const client = useClient();
  const queryClient = useQueryClient();
  const scopeUrl = useScopeUrl();

  return useMutation({
    mutationKey: ['settings', 'webauthnCredentials'],
    mutationFn: ({ id, password }: { id: string; password: string }) =>
      client.settings.mfa.deleteWebauthnCredential(id, password),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: scopedQueryKey(queryKeys.settings.webauthnCredentials, scopeUrl),
      });
      queryClient.invalidateQueries({ queryKey: scopedQueryKey(queryKeys.settings.mfa, scopeUrl) });
    },
  });
};

export {
  useMfaConfig,
  useConfirmMfa,
  useDisableMfa,
  useWebauthnCredentials,
  useAddPasskey,
  useRemovePasskey,
};
