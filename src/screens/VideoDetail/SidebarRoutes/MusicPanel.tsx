import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, StyleSheet, Pressable, ActivityIndicator, ScrollView, Image, Linking } from 'react-native';
import { WebView } from 'react-native-webview';
import { colors } from '../../../theme/colors';
import { extractReplyEmojiMap, getBiliEmojiMap } from '../../../utils/biliEmoji';
import { AppIcon } from '../../../components/icons/AppIcon';
import {
  fetchBgmCriticismCard,
  fetchBgmCriticismCardExtend,
  fetchBgmDetail,
  fetchBgmRecommendList,
  fetchVideoDetail,
  fetchVideoPlayDashAudioUrl,
  searchVideos,
} from '../../../api/bilibili';

function hash32(str: string): number {
  let h = 2166136261;
  const s = String(str || '');
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function genThemeColors(seedStr: string): [string, string, string] {
  const h = hash32(seedStr);
  const hue1 = h % 360;
  const hue2 = (hue1 + 70 + (h % 40)) % 360;
  const hue3 = (hue2 + 90 + ((h >>> 8) % 50)) % 360;
  return [`hsl(${hue1}, 72%, 52%)`, `hsl(${hue2}, 76%, 50%)`, `hsl(${hue3}, 78%, 48%)`];
}

interface MusicPanelProps {
  aid: number;
  cid: number;
  bgmTagName?: string;
  bgmMusicId?: string;
  bgmJumpUrl?: string;
  onBack: () => void;
  onPlayingChange?: (playing: boolean) => void;
}

export const MusicPanel: React.FC<MusicPanelProps> = ({ aid, cid, bgmTagName, bgmMusicId, bgmJumpUrl, onBack, onPlayingChange }) => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [title, setTitle] = useState<string>('');
  const [artist, setArtist] = useState<string>('');
  const [cover, setCover] = useState<string>('');
  const [audioUrl, setAudioUrl] = useState<string>('');
  const [matched, setMatched] = useState<{ aid: number; cid: number; bvid?: string; sourceTitle?: string } | null>(null);
  const [candidates, setCandidates] = useState<
    Array<{ aid: number; cid?: number; bvid?: string; title: string; duration?: number; cover?: string; play?: number; score: number; reason: string }>
  >([]);
  const [showCandidates, setShowCandidates] = useState(false);
  const webRef = useRef<WebView>(null);
  const bgmMusicIdRef = useRef<string>('');
  const emojiMapRef = useRef<Record<string, string>>({});

  const updateWebComments = useCallback((type: 'set' | 'append', payload: any) => {
    const safe = JSON.stringify({ type, payload }).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
    try {
      webRef.current?.injectJavaScript(`
        (function(){
          try {
            var p = JSON.parse('${safe}');
            if (window.__musicPanel && typeof window.__musicPanel.onComments === 'function') {
              window.__musicPanel.onComments(p);
            }
          } catch (e) {}
        })();
        true;
      `);
    } catch {}
  }, []);

  const updateWebEmojiMap = useCallback((map: Record<string, string>) => {
    const safe = JSON.stringify(map || {}).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
    try {
      webRef.current?.injectJavaScript(`
        (function(){
          try {
            var m = JSON.parse('${safe}');
            if (window.__musicPanel && typeof window.__musicPanel.setEmojiMap === 'function') {
              window.__musicPanel.setEmojiMap(m);
            }
          } catch (e) {}
        })();
        true;
      `);
    } catch {}
  }, []);

  const updateWebMedia = useCallback((next: { audioUrl?: string; cover?: string; title?: string; artist?: string }) => {
    const au = typeof next.audioUrl === 'string' ? next.audioUrl : '';
    const cv = typeof next.cover === 'string' ? next.cover : '';
    const tt = typeof next.title === 'string' ? next.title : '';
    const ar = typeof next.artist === 'string' ? next.artist : '';
    const cl = genThemeColors(`${tt}|${ar}|${cv}`);
    const payload = JSON.stringify({ au, cv, tt, ar, cl }).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
    try {
      webRef.current?.injectJavaScript(`
        (function(){
          try {
            var p = JSON.parse('${payload}');
            if (window.__musicPanel && typeof window.__musicPanel.setMedia === 'function') {
              window.__musicPanel.setMedia(p);
            }
          } catch (e) {}
        })();
        true;
      `);
    } catch {}
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    setMatched(null);
    setCandidates([]);
    bgmMusicIdRef.current = '';
    (async () => {
      try {
        try {
          const em = await getBiliEmojiMap();
          if (!cancelled) {
            emojiMapRef.current = em || {};
            updateWebEmojiMap(emojiMapRef.current);
          }
        } catch {}

        const parseAidCidFromJumpUrl = (u?: string): { aid?: number; cid?: number } => {
          if (!u) return {};
          try {
            const raw = String(u);
            const normalized = raw.startsWith('//') ? `https:${raw}` : raw;
            const url = new URL(normalized);
            const a = Number(url.searchParams.get('aid') || url.searchParams.get('avid') || 0) || 0;
            const c = Number(url.searchParams.get('cid') || 0) || 0;
            return { aid: a > 0 ? a : undefined, cid: c > 0 ? c : undefined };
          } catch {
            // 有的 jumpUrl 可能没有协议或不是标准 URL：退回正则
            try {
              const s = String(u);
              const ma = s.match(/[?&]aid=(\d+)/i) || s.match(/[?&]avid=(\d+)/i);
              const mc = s.match(/[?&]cid=(\d+)/i);
              const a = ma ? Number(ma[1]) : 0;
              const c = mc ? Number(mc[1]) : 0;
              return { aid: a > 0 ? a : undefined, cid: c > 0 ? c : undefined };
            } catch {
              return {};
            }
          }
        };

        const parseMusicIdFromJumpUrl = (u?: string): string | undefined => {
          if (!u) return undefined;
          try {
            const raw = String(u);
            const normalized = raw.startsWith('//') ? `https:${raw}` : raw;
            const url = new URL(normalized);
            const mid = url.searchParams.get('music_id') || url.searchParams.get('musicId');
            return mid ? String(mid) : undefined;
          } catch {
            try {
              const s = String(u);
              const mm = s.match(/[?&]music_id=([^&#]+)/i);
              return mm ? String(mm[1]) : undefined;
            } catch {
              return undefined;
            }
          }
        };

        const keyword = (bgmTagName || '').trim();

        const tokenize = (s: string) =>
          String(s || '')
            .toLowerCase()
            .replace(/<[^>]+>/g, '')
            .replace(/[\s\-_/|()（）【】\[\]{}]+/g, ' ')
            .split(' ')
            .map((x) => x.trim())
            .filter(Boolean)
            .slice(0, 6);

        const titleScore = (t: string, kwTokens: string[]) => {
          const tt = String(t || '').toLowerCase();
          if (!kwTokens.length) return 0;
          let hit = 0;
          kwTokens.forEach((k) => {
            if (k && tt.includes(k)) hit += 1;
          });
          return hit / kwTokens.length;
        };

        const official = parseAidCidFromJumpUrl(bgmJumpUrl);
        const musicId = (bgmMusicId || parseMusicIdFromJumpUrl(bgmJumpUrl) || '').trim();
        bgmMusicIdRef.current = musicId;

        const normalizeTitle = (s: string) => {
          let x = String(s || '').trim();
          x = x.replace(/^《(.+)》$/, '$1').trim();
          x = x.replace(/[\u0000-\u001f]/g, '').trim();
          return x;
        };

        const toTokens = (s: string) =>
          normalizeTitle(s)
            .toLowerCase()
            .replace(/<[^>]+>/g, '')
            .replace(/[\s\-_/|()（）【】\[\]{}·•:：,，.。!?！？"“”'’]+/g, ' ')
            .split(' ')
            .map((x) => x.trim())
            .filter(Boolean)
            .slice(0, 10);

        const scoreTitle = (t: string, kwTokens: string[]) => {
          if (!kwTokens.length) return 0;
          const tt = String(t || '').toLowerCase();
          let hit = 0;
          kwTokens.forEach((k) => {
            if (k && tt.includes(k)) hit += 1;
          });
          return hit / kwTokens.length;
        };

        const scoreDuration = (d?: number) => {
          const dur = typeof d === 'number' ? d : 0;
          if (dur <= 0) return 0;
          if (dur < 30 || dur > 900) return 0;
          const target = 240;
          return Math.max(0, 1 - Math.min(1, Math.abs(dur - target) / target));
        };

        const scorePlay = (p?: number) => {
          const play = typeof p === 'number' ? p : 0;
          if (play <= 0) return 0;
          // log10 归一化：1e0..1e6 映射到 0..1
          const v = Math.log10(play + 1) / 7;
          return Math.max(0, Math.min(1, v));
        };

        let chosenAid = official.aid || aid;
        let chosenCid = official.cid || cid;
        let chosenView: any | null = null;

        let metaTitle = '';
        let metaArtist = '';
        let metaCover = '';

        let pickedFrom: { aid: number; cid: number; bvid?: string; title?: string; duration?: number; cover?: string; score?: number; reason?: string } | null = null;

        if (musicId) {
          const [detail, rec] = await Promise.all([fetchBgmDetail(musicId), fetchBgmRecommendList(musicId)]);
          if (cancelled) return;

          const list = Array.isArray(rec) ? rec : [];

          metaTitle = normalizeTitle(detail?.music_title ? String(detail.music_title) : '') || normalizeTitle(bgmTagName || '');
          metaArtist = normalizeTitle(
            (detail?.origin_artist_list ? String(detail.origin_artist_list) : '') ||
              (detail?.origin_artist ? String(detail.origin_artist) : '') ||
              ''
          );
          metaCover = String(detail?.mv_cover || '').trim();

          const kwTokens = toTokens([metaTitle, metaArtist].filter(Boolean).join(' '));

          const containsAny = (text: string, words: string[]) => {
            const t = String(text || '').toLowerCase();
            return words.some((w) => w && t.includes(w.toLowerCase()));
          };

          const scoreKeywordBonus = (t0: string) => {
            const t = String(t0 || '');
            let s = 0;
            if (containsAny(t, ['官方', 'official', '完整版', 'full', 'mv', 'ed', 'op', '片尾曲', '片头曲'])) s += 0.18;
            if (containsAny(t, ['live', '现场', '演唱会'])) s += 0.05;
            if (containsAny(t, ['翻唱', 'cover', '改编', 'remix', '混剪', 'mad', 'amv', '唢呐', '钢琴', '吉他', '古筝', '口琴', '演奏', '伴奏', '8bit'])) s -= 0.25;
            if (containsAny(t, ['纯音乐', '纯音频', '无损', 'hi-res', 'flac'])) s += 0.06;
            return s;
          };

          // 主选择策略：用“官方元数据 + 站内搜索（加官方/完整版等关键词）”挑最相关
          const searchQuery = [metaTitle, metaArtist].filter(Boolean).join(' ').trim();
          const searchKw = searchQuery || metaTitle;

          let searchResults: any[] = [];
          if (searchKw) {
            try {
              searchResults = await searchVideos(searchKw);
            } catch {
              searchResults = [];
            }
          }

          const searchScored = (searchResults || [])
            .slice(0, 15)
            .map((v: any) => {
              const a0 = typeof v?.aid === 'number' ? v.aid : 0;
              const t0 = v?.title ? String(v.title) : '';
              const d0 = typeof v?.duration === 'number' ? v.duration : 0;
              const p0 = typeof v?.play === 'number' ? v.play : 0;
              const sTitle = scoreTitle(t0, kwTokens);
              const sDur = scoreDuration(d0);
              const sKey = scoreKeywordBonus(t0);
              const sPlay = scorePlay(p0);
              const playAdj = p0 >= 1000000 ? 0.06 : p0 >= 200000 ? 0.03 : p0 >= 50000 ? -0.02 : -0.14;
              const score = sTitle * 0.46 + sDur * 0.12 + sPlay * 0.30 + sKey * 0.12 + playAdj;
              const reason = `search title=${sTitle.toFixed(2)} dur=${sDur.toFixed(2)} play=${sPlay.toFixed(2)} adj=${playAdj.toFixed(2)} kw=${sKey.toFixed(2)}`;
              return {
                aid: a0,
                cid: undefined,
                bvid: v?.bvid,
                title: t0,
                duration: d0,
                cover: v?.cover,
                play: p0,
                score,
                reason,
              };
            })
            .filter((x: any) => x.aid > 0 && scoreDuration(x.duration) > 0)
            .sort((a: any, b: any) => b.score - a.score)
            .slice(0, 12);

          // recommend_list 仅补充“换流候选”
          const recScored = list
            .map((x: any) => {
              const a0 = x && typeof x.aid === 'number' ? x.aid : 0;
              const c0 = x && typeof x.cid === 'number' ? x.cid : undefined;
              const t0 = x && x.title ? String(x.title) : '';
              const d0 = x && typeof x.duration === 'number' ? x.duration : 0;
              const p0 = x && typeof x.play === 'number' ? x.play : 0;
              const isTop = !!(x && x.is_top);
              const sTitle = scoreTitle(t0, kwTokens);
              const sDur = scoreDuration(d0);
              const sKey = scoreKeywordBonus(t0);
              const sPlay = scorePlay(p0);
              const playAdj = p0 >= 1000000 ? 0.04 : p0 >= 200000 ? 0.02 : p0 >= 50000 ? -0.01 : -0.10;
              const score = sTitle * 0.42 + sDur * 0.12 + sPlay * 0.28 + (isTop ? 0.08 : 0) + sKey * 0.10 + playAdj;
              const reason = `rec title=${sTitle.toFixed(2)} dur=${sDur.toFixed(2)} play=${sPlay.toFixed(2)} adj=${playAdj.toFixed(2)} top=${isTop ? 1 : 0} kw=${sKey.toFixed(2)}`;
              return { aid: a0, cid: c0, bvid: x?.bvid, title: t0, duration: d0, cover: x?.cover, play: p0, score, reason };
            })
            .filter((x: any) => x.aid > 0)
            .sort((a: any, b: any) => b.score - a.score)
            .slice(0, 12);

          // 候选来源策略：
          // - 第一个：仅用 search 的 best（用于默认播放）
          // - 其余：全部来自 recommend_list（用于换流）
          const bestSearch = searchScored.find((x: any) => typeof x.aid === 'number' && x.aid > 0) || null;
          const restRec = recScored.filter((x: any) => !bestSearch || x.aid !== bestSearch.aid);

          const merged: any[] = [];
          if (bestSearch) merged.push(bestSearch);
          merged.push(...restRec);

          // 预取 top 6 的 cid（包含第一个 search best + 若干 recommend）
          const prefetched = await Promise.all(
            merged.slice(0, 6).map(async (x: any) => {
              if (typeof x.cid === 'number' && x.cid > 0) return x;
              try {
                const vd = await fetchVideoDetail(undefined, x.aid);
                const firstCid = Array.isArray(vd?.pages) ? vd.pages?.[0]?.cid : undefined;
                return { ...x, cid: typeof firstCid === 'number' ? firstCid : undefined };
              } catch {
                return x;
              }
            })
          );
          const cidByAid = new Map<number, number>();
          prefetched.forEach((x: any) => {
            if (x && typeof x.aid === 'number' && typeof x.cid === 'number' && x.cid > 0) cidByAid.set(x.aid, x.cid);
          });
          const finalList = merged.map((x: any) => ({ ...x, cid: cidByAid.get(x.aid) || x.cid }));
          setCandidates(finalList);

          const first = finalList[0];
          if (first && typeof first.aid === 'number' && first.aid > 0 && typeof first.cid === 'number' && first.cid > 0) {
            chosenAid = first.aid;
            chosenCid = first.cid;
            pickedFrom = first;
            setMatched({ aid: chosenAid, cid: chosenCid, bvid: first.bvid, sourceTitle: first.title || 'search_best' });
          }
        }

        if (!musicId && official.aid && official.cid) {
          try {
            chosenView = await fetchVideoDetail(undefined, official.aid);
            setMatched({ aid: chosenAid, cid: chosenCid, bvid: chosenView?.bvid, sourceTitle: 'official_jumpUrl' });
          } catch {
            chosenView = null;
          }
        }

        if (!musicId && !chosenView && keyword) {
          const kwTokens = tokenize(keyword);
          const results = await searchVideos(keyword);
          const candidates = (results || []).slice(0, 8);

          // 过滤掉明显不是歌曲的视频：太短/太长（歌曲通常 1~10 分钟）
          const filtered = candidates.filter((v) => {
            const d = typeof v?.duration === 'number' ? v.duration : 0;
            return d >= 30 && d <= 900;
          });

          let best: { aid: number; score: number; duration?: number; title?: string } | null = null;
          for (const v of filtered) {
            if (!v || typeof v.aid !== 'number' || v.aid <= 0) continue;
            const d = typeof v.duration === 'number' ? v.duration : 0;
            const sTitle = titleScore(v.title || '', kwTokens);
            const target = 240; // 歌曲时长大致中心值（4min），仅用于粗排
            const sDur = d > 0 ? Math.max(0, 1 - Math.min(1, Math.abs(d - target) / target)) : 0;
            const score = sTitle * 0.75 + sDur * 0.25;
            if (!best || score > best.score) best = { aid: v.aid, score, duration: d, title: v.title };
          }

          if (best) {
            const vDetail = await fetchVideoDetail(undefined, best.aid);
            const firstPageCid = Array.isArray(vDetail?.pages) ? vDetail.pages?.[0]?.cid : undefined;
            if (typeof firstPageCid === 'number' && firstPageCid > 0) {
              chosenAid = best.aid;
              chosenCid = firstPageCid;
              chosenView = vDetail;
              setMatched({ aid: chosenAid, cid: chosenCid, bvid: vDetail?.bvid, sourceTitle: best.title });
            }
          }
        }

        // 2) 回退：用当前视频（至少能播）
        if (!chosenView) {
          chosenView = await fetchVideoDetail(undefined, chosenAid);
        }

        const audio = await fetchVideoPlayDashAudioUrl({ aid: chosenAid, cid: chosenCid, qn: 80 });
        if (cancelled) return;

        const finalTitle = normalizeTitle(metaTitle || bgmTagName || chosenView?.title || '');
        const finalArtist = normalizeTitle(metaArtist || (chosenView?.owner?.name ? String(chosenView.owner.name) : '') || '');
        const finalCover = (metaCover || chosenView?.pic || '').trim();

        setTitle(finalTitle);
        setArtist(finalArtist || 'Bilibili');
        setCover(finalCover);
        setAudioUrl(audio || '');

        updateWebMedia({ audioUrl: audio || '', cover: finalCover, title: finalTitle, artist: finalArtist || 'Bilibili' });

        if (!pickedFrom && chosenAid && chosenCid) {
          setMatched((prev) => prev || { aid: chosenAid, cid: chosenCid, bvid: chosenView?.bvid, sourceTitle: String(chosenView?.title || 'fallback') });
        }
      } catch (e: any) {
        if (cancelled) return;
        setError(e?.message || '加载失败');
      } finally {
        if (cancelled) return;
        setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [aid, cid, bgmTagName, bgmJumpUrl, bgmMusicId, updateWebMedia]);

  const formatDuration = useCallback((seconds?: number) => {
    const s = typeof seconds === 'number' && isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0;
    const m = Math.floor(s / 60);
    const ss = s % 60;
    return `${m}:${ss < 10 ? '0' : ''}${ss}`;
  }, []);

  const html = useMemo(() => {
    const esc = (s: string) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const escJs = (s: string) => String(s || '').replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$/g, '\\$');
    const t = escJs(title);
    const a = escJs(artist);
    const c = escJs(cover);
    const u = escJs(audioUrl);
    const jump = escJs(bgmJumpUrl || '');

    const cl = genThemeColors(`${title}|${artist}|${cover}`);
    const cl1 = escJs(cl[0]);
    const cl2 = escJs(cl[1]);
    const cl3 = escJs(cl[2]);

    return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <meta name="referrer" content="origin" />
  <title>Music</title>
  <style>
    :root {
      --primary-text: #ffffff;
      --secondary-text: rgba(255, 255, 255, 0.6);
      --bg-color-1: ${cl1};
      --bg-color-2: ${cl2};
      --bg-color-3: ${cl3};
    }
    * { box-sizing: border-box; margin: 0; padding: 0; user-select: none; -webkit-tap-highlight-color: transparent; }
    html, body { width: 100%; height: 100%; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", sans-serif;
      width: 100%;
      height: 100%;
      min-height: 100%;
      overflow: hidden;
      background: #050505;
      color: var(--primary-text);
      position: relative;
      z-index: 0;
    }
    .aw-bg-layer {
      position: fixed;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      z-index: 0;
      overflow: hidden;
      background: #000;
    }
    .aw-spinner {
      position: absolute;
      top: -50%;
      left: -50%;
      width: 200%;
      height: 200%;
      background-size: cover;
      background-position: center;
      filter: blur(80px) saturate(280%) brightness(0.7);
      animation: spinBackground 90s linear infinite;
      opacity: 0.85;
      will-change: transform;
      transform-origin: 50% 50%;
    }
    @keyframes spinBackground {
      0% { transform: rotate(0deg) scale(1); }
      50% { transform: rotate(180deg) scale(1.1); }
      100% { transform: rotate(360deg) scale(1); }
    }
    .noise-overlay {
      position: fixed; top: 0; left: 0; width: 100%; height: 100%; z-index: 1;
      opacity: 0.06; pointer-events: none;
      background-image: url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIyMDAiIGhlaWdodD0iMjAwIj48ZmlsdGVyIGlkPSJnoiPjxmZVR1cmJ1bGVuY2UgdHlwZT0iZnJhY3RhbE5vaXNlIiBiYXNlRnJlcXVlbmN5PSIwLjY1IiBudW1PY3RhdmVzPSIzIiBzdGl0Y2hUaWxlcz0ic3RpdGNoIi8+PC9maWx0ZXI+PHJlY3Qgd2lkdGg9IjEwMCUiIGhlaWdodD0iMTAwJSIgZmlsdGVyPSJ1cmwoI2cpIiBvcGFjaXR5PSIxIi8+PC9zdmc+');
    }
    body.is-playing .aw-spinner { filter: blur(80px) saturate(300%) brightness(0.78); }

    .pager {
      position: relative;
      z-index: 2;
      width: 200%;
      height: 100%;
      display: flex;
      flex-direction: row;
      transform: translate3d(0px, 0px, 0px);
      will-change: transform;
      touch-action: pan-y;
    }

    .page {
      width: 50%;
      height: 100%;
      min-height: 100vh;
      position: relative;
      overflow: hidden;
    }

    .player-container { width: 100%; max-width: 420px; height: 100%; min-height: 100vh; display: flex; flex-direction: column; padding: 20px 32px 16px 32px; position: relative; margin: 0 auto; }
    .grab-bar { width: 36px; height: 5px; background: rgba(255,255,255,0.2); border-radius: 100px; margin: 10px auto 24px auto; }

    .artwork-wrapper { width: 100%; aspect-ratio: 1/1; margin-bottom: 24px; position: relative; cursor: pointer; transition: transform 0.4s cubic-bezier(0.34, 1.56, 0.64, 1); }
    .artwork-image { width: 100%; height: 100%; border-radius: 14px; background-size: cover; background-position: center; box-shadow: 0 20px 50px rgba(0,0,0,0.4); }
    .artwork-overlay { position: absolute; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.2); opacity: 0; transition: opacity 0.3s; display: flex; align-items: center; justify-content: center; border-radius: 14px; }
    .artwork-wrapper.paused .artwork-overlay { opacity: 1; }
    .play-btn-circle { width: 70px; height: 70px; background: rgba(255, 255, 255, 0.25); backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px); border-radius: 50%; display: flex; align-items: center; justify-content: center; color: #fff; }

    .song-info { margin-bottom: 16px; text-align: left; }
    .song-title { font-size: 22px; font-weight: 700; margin-bottom: 6px; }
    .artist-name { font-size: 14px; color: var(--secondary-text); }

    .bottom-stack { margin-top: auto; padding-bottom: 18px; }
    .progress-area { margin-top: 0; margin-bottom: 14px; }
    .slider-container { width: 100%; height: 20px; display: flex; align-items: center; position: relative; cursor: pointer; }
    .track-bg { width: 100%; height: 4px; background: rgba(255,255,255,0.15); border-radius: 2px; overflow: hidden; }
    .track-fill { height: 100%; background: #fff; width: var(--progress, 0%); }
    input[type=range] { position: absolute; width: 100%; height: 100%; opacity: 0; cursor: pointer; z-index: 2; }
    .time-labels { display: flex; justify-content: space-between; font-size: 12px; color: var(--secondary-text); margin-top: 8px; font-variant-numeric: tabular-nums; }

    .bottom-utils { display: flex; justify-content: space-between; align-items: center; padding: 0 5px; margin-top: 18px; }
    .icon-btn { background: rgba(255,255,255,0.1); width: 44px; height: 44px; border-radius: 50%; border: none; color: var(--secondary-text); display: flex; align-items: center; justify-content: center; }
    .hidden { display: none; }

    .progress-toolbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 10px;
      padding: 0 2px;
    }

    .btn-action {
      width: 46px;
      height: 46px;
      border-radius: 23px;
      background: rgba(255,255,255,0.12);
      backdrop-filter: blur(10px);
      -webkit-backdrop-filter: blur(10px);
      border: 1px solid rgba(255,255,255,0.10);
      display: flex;
      align-items: center;
      justify-content: center;
      color: #fff;
      flex: 0 0 auto;
    }

    .page-indicator {
      position: fixed;
      left: 50%;
      bottom: calc(10px + env(safe-area-inset-bottom, 0px));
      transform: translateX(-50%);
      z-index: 6;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      pointer-events: none;
      opacity: 0.9;
    }

    .pi-dot {
      width: 7px;
      height: 7px;
      border-radius: 999px;
      background: rgba(255,255,255,0.22);
      box-shadow: 0 0 0 rgba(255,255,255,0);
      transition: transform 180ms ease, background 180ms ease, box-shadow 180ms ease;
    }

    .pi-dot.active {
      background: rgba(255,255,255,0.78);
      transform: scale(1.12);
      box-shadow: 0 0 10px rgba(255,255,255,0.22);
    }

    .comments-page {
      width: 100%;
      height: 100%;
      padding: 18px 18px 24px 18px;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .comments-title {
      font-size: 14px;
      font-weight: 900;
      letter-spacing: 0.2px;
      padding-top: 6px;
    }

    .comment-summary {
      padding: 10px 12px;
      border: 1px solid rgba(255,255,255,0.08);
      border-radius: 14px;
      background: rgba(10,10,10,0.62);
      backdrop-filter: blur(16px);
      -webkit-backdrop-filter: blur(16px);
    }
    .summary-line1 { display: flex; align-items: baseline; gap: 8px; }
    .summary-score { font-size: 18px; font-weight: 900; }
    .summary-meta { font-size: 12px; color: rgba(255,255,255,0.65); }
    .summary-hot { margin-top: 8px; font-size: 12px; line-height: 16px; color: rgba(255,255,255,0.82); }
    .summary-ai { margin-top: 8px; font-size: 12px; line-height: 16px; color: rgba(255,255,255,0.72); opacity: 0.95; }
    .comments-scroll {
      flex: 1;
      overflow-y: auto;
      -webkit-overflow-scrolling: touch;
      padding: 4px 2px 18px 2px;
    }
    .comment-item { display: flex; gap: 10px; padding: 10px 0; border-bottom: 1px solid rgba(255,255,255,0.06); }
    .comment-avatar { width: 28px; height: 28px; border-radius: 14px; background: rgba(255,255,255,0.10); flex: 0 0 auto; }
    .comment-main { flex: 1; min-width: 0; }
    .comment-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
    .comment-name { font-size: 12px; color: rgba(255,255,255,0.90); max-width: 68%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .comment-like { font-size: 11px; color: rgba(255,255,255,0.55); flex: 0 0 auto; display: flex; align-items: center; gap: 4px; }
    .comment-like svg { width: 12px; height: 12px; opacity: 0.75; display: block; }
    .emoji-inline { width: 16px; height: 16px; vertical-align: -3px; display: inline-block; }
    .comment-msg { margin-top: 4px; font-size: 12px; line-height: 16px; color: rgba(255,255,255,0.80); word-break: break-word; white-space: pre-wrap; }
    .comment-foot { margin-top: 6px; font-size: 10px; color: rgba(255,255,255,0.45); }
    .comment-loading { padding: 12px 0; text-align: center; font-size: 12px; color: rgba(255,255,255,0.60); }
  </style>
</head>
<body id="body">
  <div class="aw-bg-layer">
    <div id="bg-spinner" class="aw-spinner"></div>
  </div>
  <div class="noise-overlay"></div>

  <div id="page-indicator" class="page-indicator">
    <div class="pi-dot pi-dot-0 active"></div>
    <div class="pi-dot pi-dot-1"></div>
  </div>

  <div id="pager" class="pager">
    <div class="page page-player">
      <div class="player-container">
        <div class="grab-bar"></div>

        <div id="artwork-wrapper" class="artwork-wrapper paused">
          <div id="artwork-img" class="artwork-image"></div>
          <div class="artwork-overlay">
            <div class="play-btn-circle">
              <svg class="play-icon" width="30" height="30" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>
              <svg class="pause-icon hidden" width="30" height="30" viewBox="0 0 24 24" fill="currentColor"><path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/></svg>
            </div>
          </div>
        </div>

        <div class="song-info">
          <div id="title" class="song-title">${esc(t)}</div>
          <div id="artist" class="artist-name">${esc(a)}</div>
        </div>

        <div class="bottom-stack">
          <div class="progress-toolbar">
            <button class="btn-action" id="btn-open" aria-label="open">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M14 3h7v7h-2V6.41l-9.29 9.3-1.42-1.42 9.3-9.29H14V3z"/><path d="M5 5h6V3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2v-6h-2v6H5V5z"/></svg>
            </button>
            <button class="btn-action" id="btn-list" aria-label="playlist">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M3 13h2v-2H3v2zm0 4h2v-2H3v2zm0-8h2V7H3v2zm4 4h14v-2H7v2zm0 4h14v-2H7v2zM7 7v2h14V7H7z"/></svg>
            </button>
          </div>
          <div class="progress-area">
            <div class="slider-container">
              <input type="range" id="progress" value="0" min="0" max="100" step="0.1">
              <div class="track-bg"><div class="track-fill" id="track-fill"></div></div>
            </div>
            <div class="time-labels">
              <span id="current-time">0:00</span>
              <span id="duration">--:--</span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div class="page page-comments">
      <div class="comments-page">
        <div class="comments-title">乐评</div>
        <div class="comment-summary">
          <div class="summary-line1">
            <div id="summary-score" class="summary-score">--</div>
            <div id="summary-meta" class="summary-meta">暂无评分</div>
          </div>
          <div id="summary-hot" class="summary-hot"></div>
          <div id="summary-ai" class="summary-ai"></div>
        </div>
        <div id="comments-scroll" class="comments-scroll">
          <div id="comments-list"></div>
          <div id="comments-loading" class="comment-loading hidden">加载中...</div>
          <div id="comments-end" class="comment-loading hidden">没有更多了</div>
        </div>
      </div>
    </div>
  </div>

  <audio id="audio" src=""></audio>

  <script>
    const body = document.getElementById('body');
    const audio = document.getElementById('audio');
    const artworkWrapper = document.getElementById('artwork-wrapper');
    const artworkImg = document.getElementById('artwork-img');
    const progress = document.getElementById('progress');
    const trackFill = document.getElementById('track-fill');
    const currTimeEl = document.getElementById('current-time');
    const durTimeEl = document.getElementById('duration');
    const playIcon = document.querySelector('.play-icon');
    const pauseIcon = document.querySelector('.pause-icon');
    const bgSpinner = document.getElementById('bg-spinner');

    let spinAnim = null;
    try {
      if (bgSpinner && bgSpinner.animate) {
        bgSpinner.style.animation = 'none';
        spinAnim = bgSpinner.animate(
          [
            { transform: 'rotate(0deg) scale(1)' },
            { transform: 'rotate(180deg) scale(1.1)' },
            { transform: 'rotate(360deg) scale(1)' },
          ],
          { duration: 90000, iterations: Infinity, easing: 'linear' }
        );
        spinAnim.playbackRate = 0.6;
      }
    } catch (e) {
      spinAnim = null;
    }

    function setSpinSpeed(isFast) {
      try {
        if (spinAnim) spinAnim.playbackRate = isFast ? 1.2 : 0.6;
      } catch (e) {}
    }

    function hash32(str) {
      let h = 2166136261;
      for (let i = 0; i < str.length; i++) {
        h ^= str.charCodeAt(i);
        h = Math.imul(h, 16777619);
      }
      return (h >>> 0);
    }

    function genColors(seedStr) {
      const h = hash32(String(seedStr || ''));
      const hue1 = (h % 360);
      const hue2 = ((hue1 + 70 + (h % 40)) % 360);
      const hue3 = ((hue2 + 90 + ((h >>> 8) % 50)) % 360);
      return [
        'hsl(' + hue1 + ', 72%, 52%)',
        'hsl(' + hue2 + ', 76%, 50%)',
        'hsl(' + hue3 + ', 78%, 48%)',
      ];
    }

    function updateBackgroundColors(colors) {
      try {
        const root = document.documentElement;
        if (!colors || colors.length < 3) return;
        root.style.setProperty('--bg-color-1', colors[0]);
        root.style.setProperty('--bg-color-2', colors[1]);
        root.style.setProperty('--bg-color-3', colors[2]);
      } catch (e) {}
    }

    const srcUrl = \`${u}\`;
    const coverUrl = \`${c}\`;
    const jumpUrl = \`${jump}\`;

    window.__musicPanel = {
      setMedia: function(p) {
        try {
          if (p && typeof p.tt === 'string') document.getElementById('title').innerText = p.tt;
          if (p && typeof p.ar === 'string') document.getElementById('artist').innerText = p.ar;
          if (p && typeof p.cv === 'string') {
            artworkImg.style.backgroundImage = p.cv ? ('url(' + p.cv + ')') : '';
            if (bgSpinner) bgSpinner.style.backgroundImage = p.cv ? ('url(' + p.cv + ')') : '';
          }
          if (p && typeof p.au === 'string') {
            var wasPlaying = !audio.paused;
            audio.pause();
            audio.src = p.au;
            audio.load();
            if (wasPlaying) {
              audio.play().catch(function(){});
            }
          }
        } catch (e) {}
      },
      setEmojiMap: function(m) {
        try {
          emojiMap = (m && typeof m === 'object') ? m : {};
        } catch (e) {}
      },
      onComments: function(p) {
        try {
          if (!p || !p.type) return;
          if (p.type === 'set') {
            const st = p.payload || {};
            const sum = st.summary || {};
            renderSummary(sum);
            renderComments(st.items || [], false);
            commentsNext = (st && typeof st.next === 'number') ? st.next : null;
            setCommentsLoading(false);
            setCommentsEnd(!!st.isEnd);
          }
          if (p.type === 'append') {
            const st = p.payload || {};
            renderComments(st.items || [], true);
            commentsNext = (st && typeof st.next === 'number') ? st.next : null;
            setCommentsLoading(false);
            setCommentsEnd(!!st.isEnd);
          }
        } catch (e) {
          setCommentsLoading(false);
        }
      }
    };

    let isPlaying = false;

    function post(type, payload) {
      try {
        if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
          window.ReactNativeWebView.postMessage(JSON.stringify({ type, payload }));
        }
      } catch (e) {}
    }

    const pager = document.getElementById('pager');
    const commentsScroll = document.getElementById('comments-scroll');
    const commentsListEl = document.getElementById('comments-list');
    const commentsLoadingEl = document.getElementById('comments-loading');
    const commentsEndEl = document.getElementById('comments-end');
    const summaryScoreEl = document.getElementById('summary-score');
    const summaryMetaEl = document.getElementById('summary-meta');
    const summaryHotEl = document.getElementById('summary-hot');
    const summaryAiEl = document.getElementById('summary-ai');

    let commentsLoadedOnce = false;
    let commentsLoading = false;
    let commentsNext = null;
    let commentsIsEnd = false;

    var emojiMap = {};

    function setCommentsLoading(v) {
      commentsLoading = !!v;
      if (commentsLoadingEl) commentsLoadingEl.classList.toggle('hidden', !commentsLoading);
    }

    function setCommentsEnd(v) {
      commentsIsEnd = !!v;
      if (commentsEndEl) commentsEndEl.classList.toggle('hidden', !commentsIsEnd);
    }

    function fmtTime(ts) {
      const t = typeof ts === 'number' ? ts : 0;
      if (!t) return '';
      try {
        const d = new Date(t * 1000);
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const dd = String(d.getDate()).padStart(2, '0');
        return y + '-' + m + '-' + dd;
      } catch (e) {
        return '';
      }
    }

    function renderSummary(sum) {
      try {
        const avg = sum && typeof sum.average_mark === 'number' ? sum.average_mark : null;
        const cnt = sum && typeof sum.total_mark_people === 'number' ? sum.total_mark_people : null;
        const hottest = sum && typeof sum.hottest_reply === 'string' ? sum.hottest_reply : '';
        const ai = sum && typeof sum.ai_criticism === 'string' ? sum.ai_criticism : '';
        if (summaryScoreEl) summaryScoreEl.innerText = avg !== null ? avg.toFixed(1) : '--';
        if (summaryMetaEl) summaryMetaEl.innerText = avg !== null && cnt !== null ? (cnt + ' 人评分') : '暂无评分';
        if (summaryHotEl) summaryHotEl.innerHTML = hottest ? ('热评：' + replaceEmojiHtml(escapeHtml(hottest))) : '';
        if (summaryAiEl) summaryAiEl.innerHTML = ai ? ('AI短评：' + replaceEmojiHtml(escapeHtml(ai))) : '';
      } catch (e) {}
    }

    function renderComments(items, append) {
      try {
        const list = Array.isArray(items) ? items : [];
        if (!commentsListEl) return;
        if (!append) commentsListEl.innerHTML = '';
        list.forEach(function(x){
          const row = document.createElement('div');
          row.className = 'comment-item';

          const av = document.createElement('img');
          av.className = 'comment-avatar';
          av.src = (x && x.avatar) ? String(x.avatar) : '';
          av.alt = '';

          const main = document.createElement('div');
          main.className = 'comment-main';

          const head = document.createElement('div');
          head.className = 'comment-head';

          const name = document.createElement('div');
          name.className = 'comment-name';
          name.innerText = (x && x.uname) ? String(x.uname) : '匿名用户';

          const like = document.createElement('div');
          like.className = 'comment-like';
          if (x && typeof x.like === 'number') {
            const icon = document.createElement('span');
            icon.innerHTML = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M9 11V8.5c0-.6.2-1.2.6-1.7L12.5 3.5c.4-.4 1-.6 1.6-.4.6.2 1 .8 1 1.4V8h4c.9 0 1.7.7 1.7 1.6 0 .2 0 .4-.1.6l-1.8 7.2c-.2.8-.9 1.4-1.8 1.4H9.8c-.4 0-.8-.2-1.1-.4l-2.6-2.2c-.4-.3-.6-.8-.6-1.3V11h3.5Zm-5.5 0H6v7H3.5c-.6 0-1-.4-1-1v-5c0-.6.4-1 1-1Z"/></svg>';
            const num = document.createElement('span');
            num.innerText = String(x.like);
            like.appendChild(icon);
            like.appendChild(num);
          }

          head.appendChild(name);
          head.appendChild(like);

          const msg = document.createElement('div');
          msg.className = 'comment-msg';
          msg.innerHTML = (x && x.message) ? replaceEmojiHtml(escapeHtml(String(x.message)), x && x.emoteMap) : '';

          const foot = document.createElement('div');
          foot.className = 'comment-foot';
          foot.innerText = fmtTime(x && x.ctime);

          main.appendChild(head);
          main.appendChild(msg);
          main.appendChild(foot);

          row.appendChild(av);
          row.appendChild(main);

          commentsListEl.appendChild(row);
        });
      } catch (e) {}
    }

    function requestInitComments() {
      if (commentsLoadedOnce) return;
      commentsLoadedOnce = true;
      setCommentsLoading(true);
      setCommentsEnd(false);
      post('music_comments_init', {});
    }

    function escapeHtml(str) {
      return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    }

    function replaceEmojiHtml(escapedText, localMap) {
      try {
        return String(escapedText || '').replace(/\[[^\[\]]+?\]/g, function(token){
          var u = '';
          if (localMap && typeof localMap === 'object' && localMap[token]) u = localMap[token];
          if (!u && emojiMap && emojiMap[token]) u = emojiMap[token];
          if (!u) return token;
          return '<img class="emoji-inline" src="' + u + '" alt="' + token + '" />';
        });
      } catch (e) {
        return String(escapedText || '');
      }
    }

    function requestMoreComments() {
      if (commentsLoading) return;
      if (commentsIsEnd) return;
      if (commentsNext === null || commentsNext === undefined) return;
      setCommentsLoading(true);
      post('music_comments_load_more', { next: commentsNext });
    }

    let pageIndex = 0;
    let pagerX = 0;

    function vw() { return window.innerWidth || 360; }

    function applyPagerX(x, animate) {
      if (!pager) return;
      pagerX = x;
      pager.style.transition = animate ? 'transform 260ms ease' : 'none';
      pager.style.transform = 'translate3d(' + x + 'px, 0px, 0px)';
    }

    function updateIndicator(i) {
      try {
        const d0 = document.querySelector('.pi-dot-0');
        const d1 = document.querySelector('.pi-dot-1');
        if (d0) d0.classList.toggle('active', i === 0);
        if (d1) d1.classList.toggle('active', i === 1);
      } catch (e) {}
    }

    function setPage(i, animate) {
      pageIndex = i === 1 ? 1 : 0;
      applyPagerX(-pageIndex * vw(), animate);
      updateIndicator(pageIndex);
      if (pageIndex === 1) {
        requestInitComments();
      }
    }

    setTimeout(function(){
      applyPagerX(-pageIndex * vw(), false);
      updateIndicator(pageIndex);
    }, 0);

    window.addEventListener('resize', function(){
      applyPagerX(-pageIndex * vw(), false);
    });

    (function bindSwipe(){
      if (!pager) return;
      let startX = 0;
      let startY = 0;
      let startOffset = 0;
      let tracking = false;
      let lock = null;

      function clamp(x){
        const min = -vw();
        const max = 0;
        if (x < min) return min - (Math.abs(x - min) * 0.22);
        if (x > max) return max + (Math.abs(x - max) * 0.22);
        return x;
      }

      pager.addEventListener('touchstart', function(e){
        try {
          const t = e.touches && e.touches[0];
          if (!t) return;
          tracking = true;
          lock = null;
          startX = t.clientX;
          startY = t.clientY;
          startOffset = -pageIndex * vw();
          applyPagerX(startOffset, false);
        } catch (err) {}
      }, { passive: true });

      pager.addEventListener('touchmove', function(e){
        if (!tracking) return;
        const t = e.touches && e.touches[0];
        if (!t) return;
        const dx = t.clientX - startX;
        const dy = t.clientY - startY;
        if (!lock) {
          if (Math.abs(dx) > Math.abs(dy) + 6) lock = 'h';
          else if (Math.abs(dy) > Math.abs(dx) + 6) lock = 'v';
        }
        if (lock !== 'h') return;
        try { e.preventDefault(); } catch (err) {}
        const nextX = clamp(startOffset + dx);
        applyPagerX(nextX, false);
      }, { passive: false });

      pager.addEventListener('touchend', function(){
        if (!tracking) return;
        tracking = false;
        const x = pagerX;
        const w = vw();
        const threshold = w * 0.33;
        if (pageIndex === 0) {
          if (x < -threshold) setPage(1, true);
          else setPage(0, true);
        } else {
          if (x > -(w - threshold)) setPage(0, true);
          else setPage(1, true);
        }
      }, { passive: true });
    })();

    function formatTime(seconds) {
      if (!isFinite(seconds)) return '0:00';
      const min = Math.floor(seconds / 60);
      const sec = Math.floor(seconds % 60);
      return min + ':' + (sec < 10 ? '0' : '') + sec;
    }

    function playSong() {
      isPlaying = true;
      body.classList.add('is-playing');
      artworkWrapper.classList.remove('paused');
      playIcon.classList.add('hidden');
      pauseIcon.classList.remove('hidden');
      setSpinSpeed(true);
      audio.play().catch(() => {});
    }

    function pauseSong() {
      isPlaying = false;
      body.classList.remove('is-playing');
      artworkWrapper.classList.add('paused');
      playIcon.classList.remove('hidden');
      pauseIcon.classList.add('hidden');
      setSpinSpeed(false);
      audio.pause();
    }

    function togglePlay() {
      isPlaying ? pauseSong() : playSong();
    }

    function updateProgress() {
      const duration = audio.duration;
      const currentTime = audio.currentTime;
      if (!isFinite(duration)) return;
      if (document.activeElement !== progress) {
        progress.max = duration;
        progress.value = currentTime;
        trackFill.style.width = ((currentTime / duration) * 100) + '%';
        currTimeEl.innerText = formatTime(currentTime);
        durTimeEl.innerText = '-' + formatTime(duration - currentTime);
      }
    }

    artworkImg.style.backgroundImage = coverUrl ? 'url(' + coverUrl + ')' : '';
    if (bgSpinner) bgSpinner.style.backgroundImage = coverUrl ? 'url(' + coverUrl + ')' : '';
    if (srcUrl) audio.src = srcUrl;

    setSpinSpeed(false);

    audio.crossOrigin = 'anonymous';

    audio.addEventListener('loadedmetadata', function(){
      post('audio_event', { name: 'loadedmetadata', duration: audio.duration, readyState: audio.readyState, networkState: audio.networkState, src: audio.currentSrc });
    });
    audio.addEventListener('canplay', function(){
      post('audio_event', { name: 'canplay', duration: audio.duration, readyState: audio.readyState, networkState: audio.networkState });
    });
    audio.addEventListener('playing', function(){
      post('audio_event', { name: 'playing', currentTime: audio.currentTime, duration: audio.duration });
    });
    audio.addEventListener('pause', function(){
      post('audio_event', { name: 'pause', currentTime: audio.currentTime, duration: audio.duration });
    });
    audio.addEventListener('ended', function(){
      post('audio_event', { name: 'ended', currentTime: audio.currentTime, duration: audio.duration });
    });
    audio.addEventListener('stalled', function(){
      post('audio_event', { name: 'stalled', currentTime: audio.currentTime, readyState: audio.readyState, networkState: audio.networkState });
    });
    audio.addEventListener('waiting', function(){
      post('audio_event', { name: 'waiting', currentTime: audio.currentTime, readyState: audio.readyState, networkState: audio.networkState });
    });
    audio.addEventListener('error', function(){
      var err = audio.error;
      post('audio_event', { name: 'error', code: err && err.code, message: err && err.message, src: audio.currentSrc, readyState: audio.readyState, networkState: audio.networkState });
    });
    post('audio_event', { name: 'init', hasSrc: !!srcUrl, src: srcUrl, readyState: audio.readyState, networkState: audio.networkState });

    artworkWrapper.addEventListener('click', () => togglePlay());
    audio.addEventListener('timeupdate', updateProgress);

    progress.addEventListener('input', function() {
      const duration = audio.duration;
      if (!isFinite(duration)) return;
      trackFill.style.width = ((this.value / duration) * 100) + '%';
      currTimeEl.innerText = formatTime(this.value);
      durTimeEl.innerText = '-' + formatTime(duration - this.value);
    });

    progress.addEventListener('change', function() {
      audio.currentTime = this.value;
      if (!isPlaying) playSong();
    });

    document.getElementById('btn-open').addEventListener('click', () => {
      if (!jumpUrl) return;
      if (window.ReactNativeWebView) {
        window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'open_url', url: jumpUrl }));
      } else {
        window.open(jumpUrl);
      }
    });

    document.getElementById('btn-list').addEventListener('click', () => {
      if (window.ReactNativeWebView) {
        window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'toggle_candidates' }));
      }
    });

    if (commentsScroll) {
      commentsScroll.addEventListener('scroll', function(){
        try {
          const el = commentsScroll;
          const dist = el.scrollHeight - el.scrollTop - el.clientHeight;
          if (dist < 220) {
            requestMoreComments();
          }
        } catch (e) {}
      });
    }

  </script>
</body>
</html>`;
  }, [artist, audioUrl, bgmJumpUrl, cover, title]);

  if (loading) {
    return (
      <View style={styles.root}>
        <View style={styles.center}>
          <ActivityIndicator color={colors.accent} />
          <Text style={styles.hint}>加载中...</Text>
        </View>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.root}>
        <View style={styles.center}>
          <Text style={styles.hint}>{error}</Text>
        </View>
      </View>
    );
  }

  if (!audioUrl) {
    return (
      <View style={styles.root}>
        <View style={styles.center}>
          <Text style={styles.hint}>暂无可用音频源</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      {showCandidates && candidates.length > 0 && (
        <View style={styles.overlayWrap} pointerEvents="box-none">
          <Pressable style={styles.overlayBackdrop} onPress={() => setShowCandidates(false)} />
          <View style={styles.overlayCard}>
            <View style={styles.overlayHeader}>
              <Text style={styles.overlayTitle}>换流</Text>
              <Pressable style={styles.overlayCloseBtn} onPress={() => setShowCandidates(false)} android_ripple={{ color: 'rgba(255,255,255,0.06)' }}>
                <AppIcon name="close" set="bili" size={18} color={colors.textPrimary} />
              </Pressable>
            </View>
            <ScrollView contentContainerStyle={styles.overlayList}>
              {candidates.slice(0, 10).map((x) => {
                const isActive = matched?.aid === x.aid && (typeof x.cid !== 'number' || matched?.cid === x.cid);
                return (
                  <Pressable
                    key={`${x.aid}_${x.cid || 0}`}
                    style={[styles.overlayItem, isActive ? styles.overlayItemActive : null]}
                    onPress={() => {
                      // eslint-disable-next-line @typescript-eslint/no-floating-promises
                      (async () => {
                        try {
                          let cidToUse = typeof x.cid === 'number' ? x.cid : 0;
                          if (!cidToUse) {
                            const vd = await fetchVideoDetail(undefined, x.aid);
                            const firstCid = Array.isArray(vd?.pages) ? vd.pages?.[0]?.cid : 0;
                            cidToUse = typeof firstCid === 'number' ? firstCid : 0;
                          }
                          if (!cidToUse) return;

                          setMatched({ aid: x.aid, cid: cidToUse, bvid: x.bvid, sourceTitle: x.title });

                          const u2 = await fetchVideoPlayDashAudioUrl({ aid: x.aid, cid: cidToUse, qn: 80 });
                          if (!u2) return;
                          setAudioUrl(u2);
                          updateWebMedia({ audioUrl: u2 });
                        } catch {}
                      })();
                    }}
                  >
                    <Image
                      style={styles.overlayCover}
                      source={x.cover ? { uri: String(x.cover) } : undefined}
                      resizeMode="cover"
                    />
                    <View style={styles.overlayItemMain}>
                      <Text style={styles.overlayItemTitle} numberOfLines={1}>{x.title || `av${x.aid}`}</Text>
                      <Text style={styles.overlayItemMeta} numberOfLines={1}>
                        {`${formatDuration(x.duration)} · ${(typeof x.play === 'number' ? x.play : 0).toLocaleString()} 播放`}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        </View>
      )}

      <WebView
        ref={webRef}
        style={styles.web}
        originWhitelist={['*']}
        source={{ html, baseUrl: 'https://www.bilibili.com' }}
        javaScriptEnabled
        allowsInlineMediaPlayback
        mediaPlaybackRequiresUserAction
        sharedCookiesEnabled
        thirdPartyCookiesEnabled
        userAgent="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36"
        onMessage={(e) => {
          try {
            const raw = e?.nativeEvent?.data;
            const msg = raw ? JSON.parse(raw) : null;
            if (!msg) return;
            if (msg.type === 'open_url' && msg.url) {
              Linking.openURL(String(msg.url)).catch(() => {});
            }
            if (msg.type === 'back') {
              onBack && onBack();
            }
            if (msg.type === 'copy' && msg.payload) {
              // eslint-disable-next-line @typescript-eslint/no-floating-promises
              (async () => {
                try {
                  const Clipboard = require('@react-native-clipboard/clipboard').default;
                  Clipboard.setString(JSON.stringify(msg.payload));
                } catch {}
              })();
            }
            if (msg.type === 'audio_event') {
              console.log('[MUSIC_PANEL][audio_event]', msg.payload);
              const name = msg?.payload?.name;
              if (name === 'playing') onPlayingChange && onPlayingChange(true);
              if (name === 'pause' || name === 'ended' || name === 'error') onPlayingChange && onPlayingChange(false);
            }
            if (msg.type === 'toggle_candidates') {
              setShowCandidates((v) => !v);
            }

            if (msg.type === 'music_comments_init') {
              const mid = String(bgmMusicIdRef.current || '').trim();
              if (!mid) {
                updateWebComments('set', { summary: null, items: [], next: null, isEnd: true });
                return;
              }
              // eslint-disable-next-line @typescript-eslint/no-floating-promises
              (async () => {
                try {
                  const [sum, ext] = await Promise.all([
                    fetchBgmCriticismCard(mid),
                    fetchBgmCriticismCardExtend({ musicId: mid, mode: 3 }),
                  ]);
                  const cursor = ext?.reply_list?.cursor;
                  const replies = Array.isArray(ext?.reply_list?.replies) ? ext.reply_list.replies : [];
                  const items = replies.map((r: any) => ({
                    id: r?.rpid,
                    uname: r?.member?.uname || '匿名用户',
                    avatar: r?.member?.avatar || r?.member?.face || '',
                    message: r?.content?.message || '',
                    emoteMap: extractReplyEmojiMap(r),
                    like: typeof r?.like === 'number' ? r.like : 0,
                    ctime: typeof r?.ctime === 'number' ? r.ctime : 0,
                  }));
                  const next = cursor && cursor.is_end ? null : typeof cursor?.next === 'number' ? cursor.next : null;
                  updateWebComments('set', {
                    summary: sum || ext || null,
                    items,
                    next,
                    isEnd: !!(cursor && cursor.is_end),
                  });
                } catch {
                  updateWebComments('set', { summary: null, items: [], next: null, isEnd: true });
                }
              })();
            }

            if (msg.type === 'music_comments_load_more') {
              const mid = String(bgmMusicIdRef.current || '').trim();
              const nextParam = msg?.payload?.next;
              const nextNum = typeof nextParam === 'number' ? nextParam : 0;
              if (!mid || !nextNum) {
                updateWebComments('append', { items: [], next: null, isEnd: true });
                return;
              }
              // eslint-disable-next-line @typescript-eslint/no-floating-promises
              (async () => {
                try {
                  const ext = await fetchBgmCriticismCardExtend({ musicId: mid, mode: 3, next: nextNum });
                  const cursor = ext?.reply_list?.cursor;
                  const replies = Array.isArray(ext?.reply_list?.replies) ? ext.reply_list.replies : [];
                  const items = replies.map((r: any) => ({
                    id: r?.rpid,
                    uname: r?.member?.uname || '匿名用户',
                    avatar: r?.member?.avatar || r?.member?.face || '',
                    message: r?.content?.message || '',
                    emoteMap: extractReplyEmojiMap(r),
                    like: typeof r?.like === 'number' ? r.like : 0,
                    ctime: typeof r?.ctime === 'number' ? r.ctime : 0,
                  }));
                  const next = cursor && cursor.is_end ? null : typeof cursor?.next === 'number' ? cursor.next : null;
                  updateWebComments('append', {
                    items,
                    next,
                    isEnd: !!(cursor && cursor.is_end),
                  });
                } catch {
                  updateWebComments('append', { items: [], next: null, isEnd: true });
                }
              })();
            }
          } catch {}
        }}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  hint: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  candidatesBox: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.surface,
    backgroundColor: 'rgba(255,255,255,0.03)',
    gap: 8,
  },
  candidatesTitle: {
    fontSize: 12,
    color: colors.textPrimary,
    fontWeight: '700',
  },
  candidateRow: {
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  candidateMain: {
    flex: 1,
    minWidth: 0,
  },
  candidateText: {
    fontSize: 12,
    color: colors.textPrimary,
  },
  candidateMeta: {
    marginTop: 4,
    fontSize: 10,
    color: colors.textSecondary,
  },
  overlayWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    zIndex: 50,
    justifyContent: 'flex-end',
  },
  overlayBackdrop: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  overlayCard: {
    marginHorizontal: 12,
    marginBottom: 12,
    borderRadius: 16,
    backgroundColor: 'rgba(15,15,15,0.92)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    overflow: 'hidden',
    maxHeight: 420,
  },
  overlayHeader: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.06)',
  },
  overlayTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  overlayCloseBtn: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  overlayCloseText: {
    fontSize: 18,
    color: colors.textPrimary,
    lineHeight: 18,
  },
  overlayList: {
    padding: 12,
    gap: 10,
  },
  overlayItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 10,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  overlayItemActive: {
    borderColor: 'rgba(255,255,255,0.18)',
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  overlayCover: {
    width: 54,
    height: 54,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  overlayItemMain: {
    flex: 1,
    minWidth: 0,
  },
  overlayItemTitle: {
    fontSize: 12,
    color: colors.textPrimary,
    fontWeight: '700',
  },
  overlayItemMeta: {
    marginTop: 4,
    fontSize: 11,
    color: colors.textSecondary,
  },
  web: {
    flex: 1,
    backgroundColor: 'transparent',
  },
});
