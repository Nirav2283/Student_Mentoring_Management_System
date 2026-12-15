import crypto from "crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export const PROFILE_IMAGES_BUCKET = "profile-images";
export const SIGNED_URL_EXPIRES_IN = 3600;
const SIGNED_URL_CACHE_TTL_MS = 45 * 60 * 1000;
const MAX_CACHE_ENTRIES = 2000;

const globalForSignedUrls = globalThis as unknown as {
  __mentoraSignedUrlCache?: Map<string, { url: string; expiresAt: number }>;
};

const signedUrlCache =
  globalForSignedUrls.__mentoraSignedUrlCache ||
  new Map<string, { url: string; expiresAt: number }>();

if (!globalForSignedUrls.__mentoraSignedUrlCache) {
  globalForSignedUrls.__mentoraSignedUrlCache = signedUrlCache;
}

function getCachedSignedUrl(path: string): string | null {
  const entry = signedUrlCache.get(path);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    signedUrlCache.delete(path);
    return null;
  }
  return entry.url;
}

function setCachedSignedUrl(path: string, url: string) {
  if (signedUrlCache.size >= MAX_CACHE_ENTRIES) {
    const firstKey = signedUrlCache.keys().next().value;
    if (firstKey) signedUrlCache.delete(firstKey);
  }
  signedUrlCache.set(path, {
    url,
    expiresAt: Date.now() + SIGNED_URL_CACHE_TTL_MS,
  });
}

function getSupabaseUrl(): string | undefined {
  return process.env.SUPABASE_URL || process.env.SUPABASE_URL;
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
      "Supabase storage is not configured. Please set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY."
    );
  }
  return createClient(url, serviceKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

export function buildProfileImagePath(collegeSid: string, userSid: string): string {
  return `${collegeSid}/${userSid}/${crypto.randomUUID()}.webp`;
}

export async function createSignedProfileImageUrl(
  path: string | null | undefined
): Promise<string | null> {
  if (!path || !isSupabaseStorageConfigured()) return null;
  const cached = getCachedSignedUrl(path);
  if (cached) return cached;

  try {
    const supabase = getSupabaseAdminClient();
    const { data, error } = await supabase.storage
      .from(PROFILE_IMAGES_BUCKET)
      .createSignedUrl(path, SIGNED_URL_EXPIRES_IN);
    if (error || !data?.signedUrl) {
      return null;
    }
    setCachedSignedUrl(path, data.signedUrl);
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

  const urlMap: Record<string, string> = {};
  const missingPaths: string[] = [];

  for (const path of uniquePaths) {
    const cached = getCachedSignedUrl(path);
    if (cached) {
      urlMap[path] = cached;
    } else {
      missingPaths.push(path);
    }
  }

  if (missingPaths.length === 0) {
    return urlMap;
  }

  try {
    const supabase = getSupabaseAdminClient();
    const { data, error } = await supabase.storage
      .from(PROFILE_IMAGES_BUCKET)
      .createSignedUrls(missingPaths, SIGNED_URL_EXPIRES_IN);

    if (error || !data) {
      return urlMap;
    }

    for (const item of data) {
      if (item.path && item.signedUrl && !item.error) {
        urlMap[item.path] = item.signedUrl;
        setCachedSignedUrl(item.path, item.signedUrl);
      }
    }
    return urlMap;
  } catch {
    return urlMap;
  }
}
