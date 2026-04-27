import React, { useEffect, useRef, useState, useCallback } from 'react';
import { View, StyleSheet, ActivityIndicator, Platform, Text } from 'react-native';
import {
  fetchBgmCriticismCard,
  fetchBgmCriticismCardExtend,
  fetchBgmDetail,
  fetchBgmRecommendList,
  fetchVideoDetail,
  fetchVideoPlayDashAudioUrl,
  searchVideos,
} from '../../../api/bilibili';
import { extractReplyEmojiMap } from '../../../utils/biliEmoji';

interface NativeMusicPlayerProps {
  aid: number;
  cid: number;
  bgmTagName?: string;
  bgmMusicId?: string;
  bgmJumpUrl?: string;
  onPlayingChange?: (playing: boolean) => void;
  onBack?: () => void;
}

interface MusicTrack {
  audioUrl: string;
  coverUrl?: string;
  title?: string;
  artist?: string;
  aid?: number;
  cid?: number;
}

interface MusicComment {
  id: number;
  uname: string;
  avatar?: string;
  message: string;
  like?: number;
  time?: string;
}

interface MusicRating {
  average?: number;
  count?: number;
  hottestReply?: string;
  aiCriticism?: string;
}

const MusicPlayerNative: any =
  Platform.OS === 'android'
    ? (() => {
        try {
          // eslint-disable-next-line @typescript-eslint/no-var-requires
          const mod = require('expo-music-player');
          return mod?.default ?? mod?.MusicPlayer ?? mod;
        } catch {
          return null;
        }
      })()
    : null;

export const NativeMusicPlayer: React.FC<NativeMusicPlayerProps> = ({
  aid,
  cid,
  bgmTagName,
  bgmMusicId,
  bgmJumpUrl,
  onPlayingChange,
}) => {
  const nativeRef = useRef<any>(null); // 修改为 any 以便访问 Ref 方法

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // ... (state definitions)

  // 组件卸载时释放原生资源
  useEffect(() => {
    return () => {
      if (nativeRef.current?.release) {
        console.log('[MusicPlayer] Component unmounting, releasing resources');
        nativeRef.current.release();
      }
    };
  }, []);

  const [audioUrl, setAudioUrl] = useState('');
  const [coverUrl, setCoverUrl] = useState('');
  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState('');
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playlist, setPlaylist] = useState<MusicTrack[]>([]);
  const [comments, setComments] = useState<MusicComment[]>([]);
  const [rating, setRating] = useState<MusicRating>({});

  const formatTimeStr = (ts: number) => {
    try {
      const d = new Date(ts * 1000);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const dd = String(d.getDate()).padStart(2, '0');
      return `${y}-${m}-${dd}`;
    } catch {
      return '';
    }
  };

  const normalizeTitle = (s: string) => {
    let x = String(s || '').trim();
    x = x.replace(/^《(.+)》$/, '$1').trim();
    x = x.replace(/[\u0000-\u001f]/g, '').trim();
    return x;
  };

  useEffect(() => {
    let cancelled = false;
    const init = async () => {
      setLoading(true);
      setError(null);

      try {
        // 解析 JumpUrl (Level 2 官方源核心)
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
            return {};
          }
        };

        const official = parseAidCidFromJumpUrl(bgmJumpUrl);
        const musicId = (bgmMusicId || '').trim();

        let metaTitle = normalizeTitle(bgmTagName || '');
        let metaArtist = '';
        let metaCover = '';
        
        // 优先使用官方关联源 (Level 2)
        let chosenAid = official.aid || aid;
        let chosenCid = official.cid || cid;
        let chosenView: any | null = null;

        // 如果有 musicId，获取元数据（但不用于搜索 Level 1）
        if (musicId) {
          const detail = await fetchBgmDetail(musicId);
          if (cancelled) return;
          metaTitle = normalizeTitle(detail?.music_title || bgmTagName || '');
          metaArtist = normalizeTitle(detail?.origin_artist_list || detail?.origin_artist || '');
          metaCover = String(detail?.mv_cover || '').trim();
        }

        // 补全 chosenView 和 cid
        if (chosenAid) {
          try {
            const vd = await fetchVideoDetail(undefined, chosenAid);
            chosenView = vd;
            if (!chosenCid) chosenCid = vd?.pages?.[0]?.cid || 0;
          } catch {}
        }

        // 获取音频流
        const audio = await fetchVideoPlayDashAudioUrl({ 
          aid: chosenAid, 
          cid: (chosenCid || chosenView?.cid || 0), 
          qn: 80 
        });
        
        if (cancelled) return;

        const finalTitle = normalizeTitle(metaTitle || bgmTagName || chosenView?.title || '');
        const finalArtist = normalizeTitle(metaArtist || (chosenView?.owner?.name ? String(chosenView.owner.name) : '') || '');
        const finalCover = (metaCover || chosenView?.pic || '').trim();

        setTitle(finalTitle);
        setArtist(finalArtist || 'Bilibili');
        setCoverUrl(finalCover);
        setAudioUrl(audio || '');

        if (audio) {
          setPlaylist([{ audioUrl: audio, coverUrl: finalCover, title: finalTitle, artist: finalArtist, aid: chosenAid, cid: chosenCid }]);
        }

        // 加载评论
        if (musicId) {
          try {
            const [sum, ext] = await Promise.all([
              fetchBgmCriticismCard(musicId), 
              fetchBgmCriticismCardExtend({ musicId, mode: 3 })
            ]);
            if (!cancelled) {
              setRating({ average: sum?.average_mark || ext?.average_mark || 0, count: sum?.total_mark_people || ext?.total_mark_people || 0, hottestReply: sum?.hottest_reply || '', aiCriticism: sum?.ai_criticism || '' });
              const items = (ext?.reply_list?.replies || []).map((r: any) => ({
                id: r?.rpid,
                uname: r?.member?.uname || '匿名用户',
                avatar: r?.member?.avatar || r?.member?.face || '',
                message: r?.content?.message || '',
                like: typeof r?.like === 'number' ? r.like : 0,
                time: formatTimeStr(r?.ctime || 0),
              }));
              setComments(items);
            }
          } catch {}
        }
      } catch (e: any) {
        if (!cancelled) setError(e?.message || '加载失败');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    init();
    return () => { cancelled = true; };
  }, [aid, cid, bgmTagName, bgmJumpUrl, bgmMusicId]);

  const handlePlay = useCallback(() => { setIsPlaying(true); onPlayingChange?.(true); }, [onPlayingChange]);
  const handlePause = useCallback(() => { setIsPlaying(false); onPlayingChange?.(false); }, [onPlayingChange]);
  const handleProgress = useCallback((time: number, dur: number) => { setCurrentTime(time); setDuration(dur); }, []);

  if (loading) return <View style={styles.loadingContainer}><ActivityIndicator size="large" color="#FB7299" /></View>;
  if (error) return <View style={styles.loadingContainer}><Text style={styles.fallbackText}>{error}</Text></View>;
  if (!MusicPlayerNative) return <View style={styles.loadingContainer}><Text style={styles.fallbackText}>当前构建未包含 ExpoMusicPlayer 原生模块</Text></View>;

  return (
    <MusicPlayerNative
      ref={nativeRef as any}
      style={styles.container}
      audioUrl={audioUrl}
      coverUrl={coverUrl}
      title={title}
      artist={artist}
      isPlaying={isPlaying}
      currentTime={currentTime}
      duration={duration}
      playlist={playlist}
      currentIndex={0}
      comments={comments}
      rating={rating}
      showComments={true}
      onPlay={handlePlay}
      onPause={handlePause}
      onSeek={(pos: number) => setCurrentTime(pos)}
      onProgress={handleProgress}
      onEnd={handlePause}
      onError={(err: string) => console.error('[MusicPlayer] Error:', err)}
    />
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: 'transparent' },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: 'transparent' },
  fallbackText: { marginTop: 8, fontSize: 12, color: 'rgba(255,255,255,0.8)' },
});
