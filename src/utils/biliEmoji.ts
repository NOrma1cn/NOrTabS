import { useMemo, useSyncExternalStore } from 'react';
import { fetchEmojiMap } from '../api/bilibili';
import { storage, Keys } from '../config/storage';

export type BiliEmojiMap = Record<string, string>;

export function extractReplyEmojiMap(reply: any): BiliEmojiMap {
  try {
    const out: BiliEmojiMap = {};
    const em = reply?.content?.emote || reply?.content?.emotes || (reply as any)?.emote || (reply as any)?.emotes;
    if (!em || typeof em !== 'object') return out;

    const put = (text: any, url: any) => {
      if (typeof text !== 'string' || !text) return;
      if (typeof url !== 'string' || !url) return;
      const key = text.startsWith('[') && text.endsWith(']') ? text : `[${text}]`;
      out[key] = url;
    };

    const handleOne = (k: any, v: any) => {
      const url = v?.url || v?.gif_url || v?.static_url || v?.icon || v?.img || v?.src;
      const text = v?.text || v?.meta?.text || v?.meta?.title || v?.name || k;
      put(text, url);
      const alias = v?.meta?.alias;
      if (typeof alias === 'string' && alias) put(alias, url);
    };

    if (Array.isArray(em)) {
      em.forEach((v: any, idx: number) => handleOne(String(idx), v));
    } else {
      Object.keys(em).forEach((k) => handleOne(k, (em as any)[k]));
    }
    return out;
  } catch {
    return {};
  }
}

const STORAGE_KEY = Keys.emojiMap;
const STORAGE_TS_KEY = Keys.emojiMapTs;
const STALE_MS = 12 * 60 * 60 * 1000;

let memMap: BiliEmojiMap | null = null;
let memTs = 0;
let memPromise: Promise<BiliEmojiMap> | null = null;

function safeJsonParse<T>(raw: string | undefined): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export async function getBiliEmojiMap(options?: { force?: boolean }): Promise<BiliEmojiMap> {
  const force = !!options?.force;
  const now = Date.now();
  if (!force && memMap && now - memTs < STALE_MS) return memMap;
  if (!force && memPromise) return memPromise;

  memPromise = (async () => {
    try {
      if (!force) {
        const rawMap = storage.getString(STORAGE_KEY);
        const rawTs = storage.getString(STORAGE_TS_KEY);
        const cached = safeJsonParse<BiliEmojiMap>(rawMap);
        const ts = rawTs ? Number(rawTs) : 0;
        if (cached && typeof cached === 'object' && now - (ts || 0) < STALE_MS) {
          memMap = cached;
          memTs = ts || now;
          return cached;
        }
      }

      const fresh = await fetchEmojiMap('reply');
      memMap = fresh;
      memTs = now;
      storage.set(STORAGE_KEY, JSON.stringify(fresh));
      storage.set(STORAGE_TS_KEY, String(now));
      return fresh;
    } catch {
      if (memMap) return memMap;
      return {};
    } finally {
      memPromise = null;
    }
  })();

  return memPromise;
}

export type EmojiSegment =
  | { type: 'text'; text: string }
  | { type: 'at'; text: string }
  | { type: 'emoji'; code: string; url: string };

export function parseBiliEmojiText(text: string, map: BiliEmojiMap): EmojiSegment[] {
  const content = typeof text === 'string' ? text : '';
  if (!content) return [];

  const re = /(\[[^\[\]]+?\]|@[0-9A-Za-z_\-\u4e00-\u9fa5]+)/g;
  const out: EmojiSegment[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(content)) !== null) {
    const start = m.index;
    const token = m[0];
    if (start > last) {
      out.push({ type: 'text', text: content.slice(last, start) });
    }
    if (token.startsWith('@')) {
      out.push({ type: 'at', text: token });
    } else if (token.startsWith('[') && token.endsWith(']')) {
      const url = map?.[token];
      if (typeof url === 'string' && url) out.push({ type: 'emoji', code: token, url });
      else out.push({ type: 'text', text: token });
    } else {
      out.push({ type: 'text', text: token });
    }
    last = start + token.length;
  }
  if (last < content.length) {
    out.push({ type: 'text', text: content.slice(last) });
  }
  return out;
}

type EmojiSnapshot = { map: BiliEmojiMap; ready: boolean };

let emojiStarted = false;
let emojiSnapshot: EmojiSnapshot = { map: {}, ready: false };
const emojiListeners = new Set<() => void>();

function emitEmojiChange() {
  emojiListeners.forEach((l) => l());
}

function startEmojiStore() {
  if (emojiStarted) return;
  emojiStarted = true;

  (async () => {
    try {
      const res = await getBiliEmojiMap();
      emojiSnapshot = { map: res || {}, ready: true };
      emitEmojiChange();
    } catch {
      // Even if we fail, consider it "ready" to avoid per-component spinners/retries.
      emojiSnapshot = { map: memMap || {}, ready: true };
      emitEmojiChange();
    }
  })();
}

function subscribeEmoji(listener: () => void) {
  startEmojiStore();
  emojiListeners.add(listener);
  return () => {
    emojiListeners.delete(listener);
  };
}

function getEmojiSnapshot(): EmojiSnapshot {
  startEmojiStore();
  return emojiSnapshot;
}

export function useBiliEmojiMap() {
  const snap = useSyncExternalStore(subscribeEmoji, getEmojiSnapshot, getEmojiSnapshot);
  const stable = useMemo(() => snap.map || {}, [snap.map]);
  return { map: stable, ready: snap.ready };
}
