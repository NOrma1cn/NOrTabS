import { createMMKV } from 'react-native-mmkv';

export const storage = createMMKV({
  id: 'bilibili-pad-storage',
  encryptionKey: 'bilibili-pad-secret-key',
});

export const Keys = {
  cookies: 'bili_cookies',
  refreshToken: 'bili_refresh_token',
  wbiKey: 'bili_wbi_key',
  wbiDate: 'bili_wbi_date',
  settings: 'app_settings',
  searchHistory: 'search_history',
  cache: 'app_cache',
  hotwords: 'hotwords_cache',
  emojiMap: 'bili_emoji_map_v1',
  emojiMapTs: 'bili_emoji_map_v1_ts',
  playerCache: 'player_preload_cache',
  downloads: 'downloads_v1',
};

export function getString(key: string): string | undefined {
  return storage.getString(key);
}

export function setString(key: string, value: string): void {
  storage.set(key, value);
}

export function getNumber(key: string): number | undefined {
  return storage.getNumber(key);
}

export function setNumber(key: string, value: number): void {
  storage.set(key, value);
}

export function getBoolean(key: string): boolean | undefined {
  return storage.getBoolean(key);
}

export function setBoolean(key: string, value: boolean): void {
  storage.set(key, value);
}

export function getObject<T>(key: string): T | undefined {
  const json = storage.getString(key);
  if (!json) return undefined;
  try {
    return JSON.parse(json) as T;
  } catch {
    return undefined;
  }
}

export function setObject<T>(key: string, value: T): void {
  storage.set(key, JSON.stringify(value));
}

export function remove(key: string): void {
  storage.remove(key);
}

export function clearAll(): void {
  storage.clearAll();
}
