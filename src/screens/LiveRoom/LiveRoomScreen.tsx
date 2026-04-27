import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, StyleSheet, useWindowDimensions, Pressable } from 'react-native';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors } from '../../theme/colors';
import type { RootStackParamList } from '../../navigation/RootNavigator';
import { fetchLiveDanmuInfo, fetchLivePlayUrl, fetchLiveRoomInfo, fetchLiveRoomInit } from '../../api/bilibili';
import { LiveFocusPlayer } from './LiveFocusPlayer';
import { LiveDanmuClient } from '../../utils/liveDanmuClient';
import { FlashList, type ListRenderItemInfo } from '@shopify/flash-list';

type Route = RouteProp<RootStackParamList, 'LiveRoom'>;
type Navigation = NativeStackNavigationProp<RootStackParamList>;

export const LiveRoomScreen: React.FC = () => {
  const route = useRoute<Route>();
  const navigation = useNavigation<Navigation>();
  const { width } = useWindowDimensions();

  const roomid = Number(route.params?.roomid);
  const isNarrow = width < 1200;

  const webRef = useRef<any>(null);

  const [resolvedRoomId, setResolvedRoomId] = useState<number | null>(null);
  const [liveStatus, setLiveStatus] = useState<number | null>(null);
  const [roomTitle, setRoomTitle] = useState<string>('');
  const [streamUrl, setStreamUrl] = useState<string | null>(null);
  const [currentQn, setCurrentQn] = useState<number>(10000);
  const [qualities, setQualities] = useState<Array<{ qn: number; desc: string }>>([]);
  const [loadingText, setLoadingText] = useState<string>('加载中…');
  const [chatItems, setChatItems] = useState<Array<{ id: string; text: string }>>([]);
  const [popularity, setPopularity] = useState<number>(0);

  const danmuClientRef = useRef<LiveDanmuClient | null>(null);
  const chatListRef = useRef<any>(null);
  const chatPendingRef = useRef<Array<{ id: string; text: string }>>([]);
  const chatFlushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleWebLog = useCallback(
    (payload: any) => {
      try {
        const lvl = String(payload?.level || 'log');
        const msg = String(payload?.message || '');
        if (lvl === 'error') console.log('[LIVE_ROOM][web][error]', msg);
        else if (lvl === 'warn') console.log('[LIVE_ROOM][web][warn]', msg);
        else console.log('[LIVE_ROOM][web]', msg);
      } catch {
        console.log('[LIVE_ROOM][web]', payload);
      }
    },
    []
  );

  const headerTitle = useMemo(() => {
    const ridText = Number.isFinite(roomid) && roomid > 0 ? String(roomid) : '';
    const t = String(roomTitle || '').trim();
    if (t) return t;
    return ridText ? `直播间 ${ridText}` : '直播间';
  }, [roomTitle, roomid]);

  const refreshRoom = useCallback(
    async (rid: number) => {
      const info = await fetchLiveRoomInfo(rid);
      if (info) {
        const t = String(info?.title || info?.room_title || '').trim();
        if (t) setRoomTitle(t);
        const st = typeof info?.live_status === 'number' ? info.live_status : (typeof info?.liveStatus === 'number' ? info.liveStatus : null);
        if (st !== null) setLiveStatus(st);
      }
    },
    [setRoomTitle, setLiveStatus]
  );

  const refreshStream = useCallback(
    async (rid: number, qnOverride?: number) => {
      const qn = typeof qnOverride === 'number' && qnOverride > 0 ? qnOverride : currentQn;
      const play = await fetchLivePlayUrl({ roomId: rid, qn, platform: 'web' });
      const url = play?.url ? String(play.url).trim() : '';

      const nextQn =
        typeof play?.currentQuality === 'number' && play.currentQuality > 0
          ? play.currentQuality
          : qn;
      setCurrentQn(nextQn);
      setQualities(Array.isArray(play?.qualities) ? play!.qualities! : []);

      if (url) {
        setStreamUrl((prev) => (prev === url ? prev : url));
        try {
          webRef.current?.postMessage(
            JSON.stringify({
              type: 'set_url',
              url,
              force: true,
            })
          );
        } catch {}
      }
    },
    [setStreamUrl, currentQn]
  );

  useEffect(() => {
    try {
      console.log('[LIVE_ROOM] state', {
        roomid,
        resolvedRoomId,
        liveStatus,
        hasStreamUrl: !!streamUrl,
        streamHead: streamUrl ? String(streamUrl).slice(0, 120) : '',
        currentQn,
        loadingText,
      });
    } catch {}
  }, [roomid, resolvedRoomId, liveStatus, streamUrl, currentQn, loadingText]);

  useEffect(() => {
    return () => {
      if (chatFlushTimerRef.current) clearTimeout(chatFlushTimerRef.current);
      chatFlushTimerRef.current = null;
      chatPendingRef.current = [];
    };
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        setLoadingText('解析房间号…');
        const init = await fetchLiveRoomInit(roomid);
        const rid = init?.room_id;
        if (!mounted) return;
        if (!rid || rid <= 0) {
          setLoadingText('房间号无效');
          setResolvedRoomId(null);
          return;
        }
        setResolvedRoomId(rid);

        try {
          console.log('[LIVE_ROOM] init ok', init);
        } catch {}

        setLoadingText('获取直播信息…');
        await refreshRoom(rid);

        setLoadingText('获取直播流…');
        await refreshStream(rid);

        setLoadingText('');
      } catch (e: any) {
        if (!mounted) return;
        setLoadingText(String(e?.message || e || '加载失败'));
      }
    })();

    return () => {
      mounted = false;
    };
  }, [roomid, refreshRoom, refreshStream]);

  useEffect(() => {
    if (!resolvedRoomId) return;

    let canceled = false;
    const rid = resolvedRoomId;

    const tick = async () => {
      try {
        await refreshRoom(rid);
      } catch {}
    };

    tick();

    const infoTimer = setInterval(() => {
      if (canceled) return;
      tick();
    }, 30_000);

    return () => {
      canceled = true;
      clearInterval(infoTimer);
    };
  }, [resolvedRoomId, refreshRoom]);

  useEffect(() => {
    if (!resolvedRoomId) return;

    let canceled = false;
    const rid = resolvedRoomId;

    const start = async () => {
      try {
        const info = await fetchLiveDanmuInfo(rid);
        if (canceled) return;
        if (!info) {
          console.log('[LIVE_ROOM][danmu] getDanmuInfo empty');
          return;
        }

        const client = new LiveDanmuClient({
          roomId: rid,
          callbacks: {
            onLog: (msg, extra) => {
              try {
                console.log(msg, extra || '');
              } catch {}
            },
            onPopularity: (v) => {
              setPopularity(v);
            },
            onEvent: (ev) => {
              const text = String(ev?.text || '').trim();
              if (!text) return;
              const id = `${Date.now()}_${Math.random().toString(16).slice(2)}`;
              chatPendingRef.current.push({ id, text });
              if (chatFlushTimerRef.current) return;
              chatFlushTimerRef.current = setTimeout(() => {
                chatFlushTimerRef.current = null;
                const batch = chatPendingRef.current.splice(0, chatPendingRef.current.length);
                if (batch.length === 0) return;
                setChatItems((prev) => {
                  const next = [...prev, ...batch];
                  if (next.length > 200) next.splice(0, next.length - 200);
                  return next;
                });
              }, 100);
            },
          },
        });

        danmuClientRef.current = client;
        client.start(info);
      } catch (e) {
        console.log('[LIVE_ROOM][danmu] start error', e);
      }
    };

    start();

    return () => {
      canceled = true;
      try {
        danmuClientRef.current?.stop();
      } catch {}
      danmuClientRef.current = null;
    };
  }, [resolvedRoomId]);

  const statusBadge = useMemo(() => {
    if (liveStatus === 1) return { text: 'LIVE', color: '#eb0400' };
    if (liveStatus === 0) return { text: '未开播', color: 'rgba(255,255,255,0.16)' };
    return null;
  }, [liveStatus]);

  const renderChatItem = useCallback(({ item }: ListRenderItemInfo<{ id: string; text: string }>) => {
    return (
      <View style={styles.chatBubble}>
        <Text style={styles.chatText}>{item.text}</Text>
      </View>
    );
  }, []);

  return (
    <View style={[styles.root, isNarrow && styles.rootNarrow]}>
      <View style={[styles.mainStage, isNarrow && styles.mainStageNarrow]} pointerEvents="box-none">
        <View style={styles.topBar}>
          <Pressable onPress={() => navigation.goBack()} style={styles.backBtn}>
            <MaterialCommunityIcons name="chevron-left" size={26} color={colors.textPrimary} />
          </Pressable>
          <View style={styles.titleWrap}>
            <Text style={styles.title} numberOfLines={1}>
              {headerTitle}
            </Text>
          </View>
          {statusBadge ? (
            <View style={[styles.badge, { backgroundColor: statusBadge.color }]}>
              <Text style={styles.badgeText}>{statusBadge.text}</Text>
            </View>
          ) : (
            <View style={styles.badgePlaceholder} />
          )}
        </View>

        <View style={styles.videoContainer}>
          <LiveFocusPlayer
            ref={webRef}
            playUrl={streamUrl}
            qualities={qualities}
            currentQuality={currentQn}
            onLog={handleWebLog}
            onSelectQuality={(qn) => {
              if (!resolvedRoomId) return;
              setLoadingText('切换画质…');
              refreshStream(resolvedRoomId, qn)
                .catch(() => {})
                .finally(() => {
                  setLoadingText('');
                });
            }}
          />
          {loadingText ? (
            <View style={styles.loadingOverlay} pointerEvents="none">
              <Text style={styles.loadingText}>{loadingText}</Text>
            </View>
          ) : null}
        </View>

        <View style={styles.metaRow}>
          <Text style={styles.metaText} numberOfLines={1}>
            {resolvedRoomId ? `RoomID ${resolvedRoomId}` : ''}
          </Text>
          <View style={{ flex: 1 }} />
          <Pressable
            onPress={() => {
              if (resolvedRoomId) {
                refreshStream(resolvedRoomId).catch(() => {});
              }
            }}
            style={styles.refreshBtn}
          >
            <MaterialCommunityIcons name="refresh" size={18} color={colors.textPrimary} />
            <Text style={styles.refreshText}>刷新流</Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.sidebarColumn}>
        <View style={styles.sidebarHeader}>
          <Text style={styles.sidebarTitle}>Chat</Text>
          <Text style={styles.sidebarSub}>{popularity > 0 ? `人气 ${popularity}` : '直播消息流'}</Text>
        </View>
        <FlashList
          ref={(r) => {
            chatListRef.current = r;
          }}
          style={styles.sidebarScroll}
          contentContainerStyle={styles.sidebarContent}
          data={chatItems}
          keyExtractor={(it) => it.id}
          renderItem={renderChatItem}
          onContentSizeChange={() => {
            try {
              chatListRef.current?.scrollToEnd({ animated: true });
            } catch {}
          }}
          ListEmptyComponent={
            <View style={styles.chatBubble}>
              <Text style={styles.chatText}>连接中…（收到弹幕后会显示在这里）</Text>
            </View>
          }
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: colors.background,
  },
  rootNarrow: {
    flexDirection: 'column',
  },
  mainStage: {
    flex: 3,
    flexDirection: 'column',
  },
  mainStageNarrow: {
    flex: 0,
  },
  topBar: {
    height: 52,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
  },
  backBtn: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 10,
  },
  titleWrap: {
    flex: 1,
    paddingHorizontal: 8,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
  badge: {
    paddingHorizontal: 10,
    height: 26,
    borderRadius: 13,
    justifyContent: 'center',
    alignItems: 'center',
  },
  badgePlaceholder: {
    width: 64,
    height: 26,
  },
  badgeText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  videoContainer: {
    width: '100%',
    aspectRatio: 16 / 9,
    backgroundColor: '#000',
    position: 'relative',
  },
  loadingOverlay: {
    position: 'absolute',
    left: 0,
    top: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  loadingText: {
    color: 'rgba(255,255,255,0.92)',
    fontSize: 13,
    fontWeight: '600',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
  },
  metaText: {
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  refreshBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  refreshText: {
    marginLeft: 6,
    color: colors.textPrimary,
    fontSize: 12,
    fontWeight: '700',
  },
  sidebarColumn: {
    flex: 1,
    backgroundColor: colors.background,
    borderLeftWidth: 1,
    borderLeftColor: colors.borderSoft,
  },
  sidebarHeader: {
    paddingHorizontal: 14,
    paddingTop: 14,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
  },
  sidebarTitle: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '800',
  },
  sidebarSub: {
    marginTop: 4,
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  sidebarScroll: {
    flex: 1,
  },
  sidebarContent: {
    padding: 14,
  },
  chatBubble: {
    marginBottom: 10,
    padding: 12,
    borderRadius: 14,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  chatText: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 18,
  },
});
