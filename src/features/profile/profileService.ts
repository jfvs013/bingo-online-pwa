import { getSupabaseClient } from '../../lib/supabase/client';
import { resizeAvatar } from './avatarImage';

export interface Profile {
  id: string;
  nickname: string;
  avatar_url: string | null;
  is_guest: boolean;
}

export async function getProfile(userId: string): Promise<Profile> {
  const { data, error } = await getSupabaseClient()
    .from('profiles')
    .select('id,nickname,avatar_url,is_guest')
    .eq('id', userId)
    .single();

  if (error) throw error;
  return data;
}

export async function updateNickname(
  userId: string,
  nickname: string,
): Promise<Profile> {
  const { data, error } = await getSupabaseClient()
    .from('profiles')
    .update({ nickname: nickname.trim() })
    .eq('id', userId)
    .select('id,nickname,avatar_url,is_guest')
    .single();

  if (error) throw error;
  return data;
}

export async function uploadAvatar(
  userId: string,
  image: File,
): Promise<Profile> {
  const jpeg = await resizeAvatar(image);
  const path = `${userId}/avatar.jpg`;
  const supabase = getSupabaseClient();
  const { error: uploadError } = await supabase.storage
    .from('avatars')
    .upload(path, jpeg, {
      contentType: 'image/jpeg',
      upsert: true,
    });

  if (uploadError) throw uploadError;

  const publicUrl = supabase.storage.from('avatars').getPublicUrl(path)
    .data.publicUrl;
  const versionedUrl = `${publicUrl}?v=${Date.now()}`;
  const { data, error } = await supabase
    .from('profiles')
    .update({ avatar_url: versionedUrl })
    .eq('id', userId)
    .select('id,nickname,avatar_url,is_guest')
    .single();

  if (error) throw error;
  return data;
}
