/**
 * 预加载播放器脚本到本地
 * 解决 CDN 加载延迟问题
 */

import * as FileSystem from 'expo-file-system';
import AsyncStorage from '@react-native-async-storage/async-storage';

const SCRIPT_VERSION = '1.0.0';
const CACHE_KEY = `player_scripts_${SCRIPT_VERSION}`;

const SCRIPTS = {
  flvjs: 'https://cdn.jsdelivr.net/npm/flv.js@1.6.2/dist/flv.min.js',
  dashjs: 'https://cdn.jsdelivr.net/npm/dashjs@4.7.3/dist/dash.all.min.js',
};

export async function preloadPlayerScripts(onProgress?: (progress: number) => void) {
  const cached = await AsyncStorage.getItem(CACHE_KEY);
  if (cached === 'loaded') {
    console.log('[Preload] Scripts already cached');
    return true;
  }

  console.log('[Preload] Starting script download...');

  try {
    const cacheDir = FileSystem.documentDirectory + 'player_scripts/';
    await FileSystem.makeDirectoryAsync(cacheDir, { intermediates: true });

    const scriptNames = Object.keys(SCRIPTS) as Array<keyof typeof SCRIPTS>;
    const total = scriptNames.length;
    let completed = 0;

    for (const name of scriptNames) {
      const url = SCRIPTS[name];
      const path = `${cacheDir}${name}.js`;

      console.log(`[Preload] Downloading ${name}...`);

      const result = await FileSystem.downloadAsync(url, path);

      if (result.status !== 200) {
        throw new Error(`Failed to download ${name}`);
      }

      completed++;
      onProgress?.(completed / total);
      console.log(`[Preload] ${name} downloaded (${completed}/${total})`);
    }

    await AsyncStorage.setItem(CACHE_KEY, 'loaded');
    console.log('[Preload] All scripts downloaded successfully');
    return true;
  } catch (error) {
    console.error('[Preload] Failed:', error);
    await AsyncStorage.removeItem(CACHE_KEY);
    return false;
  }
}

export async function getScriptUrl(name: keyof typeof SCRIPTS): Promise<string | null> {
  const path = FileSystem.documentDirectory + `player_scripts/${name}.js`;

  try {
    const info = await FileSystem.getInfoAsync(path);
    if (info.exists && info.uri) {
      return info.uri;
    }
  } catch (error) {
    console.error('[Preload] Script not found:', name, error);
  }

  // 回退到 CDN
  console.warn(`[Preload] Falling back to CDN for ${name}`);
  return SCRIPTS[name];
}

export async function clearScriptCache() {
  const cacheDir = FileSystem.documentDirectory + 'player_scripts/';

  try {
    await FileSystem.deleteAsync(cacheDir, { idempotent: true });
    await AsyncStorage.removeItem(CACHE_KEY);
    console.log('[Preload] Cache cleared');
  } catch (error) {
    console.error('[Preload] Failed to clear cache:', error);
  }
}

export async function isScriptsCached(): Promise<boolean> {
  return (await AsyncStorage.getItem(CACHE_KEY)) === 'loaded';
}
