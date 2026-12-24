import { useQuery } from '@tanstack/react-query';
import { getProfile } from './profileService';

export const profileQueryKey = (userId: string) =>
  ['profile', userId] as const;

export function useProfile(userId: string) {
  return useQuery({
    queryKey: profileQueryKey(userId),
    queryFn: () => getProfile(userId),
    enabled: Boolean(userId),
  });
}
