import crypto from "crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export const PROFILE_IMAGES_BUCKET = "profile-images";
export const SIGNED_URL_EXPIRES_IN = 3600;

function getSupabaseUrl(): string | undefined {
  return process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
}

function getSupabaseServiceKey(): string | undefined {
  return process.env.SUPABASE_SERVICE_ROLE_KEY;
}

export function isSupabaseStorageConfigured(): boolean {
  return Boolean(getSupabaseUrl() && getSupabaseServiceKey());
}

export function getSupabaseAdminClient(): SupabaseClient {
  const url = getSupabaseUrl();
  const serviceKey = getSupabaseServiceKey();
  if (!url || !serviceKey) {
    throw new Error(
      "Supabase storage is not configured. Please set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY."
    );
  }
  return createClient(url, serviceKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

export function buildProfileImagePath(collegeId: number, userId: number): string {
  return `${collegeId}/${userId}/${crypto.randomUUID()}.webp`;
}

export async function createSignedProfileImageUrl(
  path: string | null | undefined
): Promise<string | null> {
  if (!path || !isSupabaseStorageConfigured()) return null;
  try {
    const supabase = getSupabaseAdminClient();
    const { data, error } = await supabase.storage
      .from(PROFILE_IMAGES_BUCKET)
      .createSignedUrl(path, SIGNED_URL_EXPIRES_IN);
    if (error || !data?.signedUrl) {
      return null;
    }
    return data.signedUrl;
  } catch {
    return null;
  }
}

export async function createSignedProfileImageUrls(
  paths: Array<string | null | undefined>
): Promise<Record<string, string>> {
  const uniquePaths = Array.from(
    new Set(paths.filter((p): p is string => typeof p === "string" && p.trim().length > 0))
  );
  if (uniquePaths.length === 0 || !isSupabaseStorageConfigured()) {
    return {};
  }

  try {
    const supabase = getSupabaseAdminClient();
    const { data, error } = await supabase.storage
      .from(PROFILE_IMAGES_BUCKET)
      .createSignedUrls(uniquePaths, SIGNED_URL_EXPIRES_IN);

    if (error || !data) {
      return {};
    }

    const urlMap: Record<string, string> = {};
    for (const item of data) {
      if (item.path && item.signedUrl && !item.error) {
        urlMap[item.path] = item.signedUrl;
      }
    }
    return urlMap;
  } catch {
    return {};
  }
}
