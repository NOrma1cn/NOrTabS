import React from 'react';
import { View } from 'react-native';
import LiveListItem from '../../../../components/search/LiveListItem';
import { stripHtml, normalizeUrl } from '../../utils';
import { formatCount } from '../../../../utils/searchHelpers';

interface LiveRendererProps {
  item: any;
  searchedKeyword: string;
  cardWidth: number;
}

export const LiveRenderer: React.FC<LiveRendererProps> = ({ item, searchedKeyword, cardWidth }) => {
  const kw = searchedKeyword.trim();
  const roomid = item?.roomid || item?.room_id || item?.roomId || item?.id;
  const uid = item?.uid || item?.mid || item?.user_id || item?.userId;
  const open = () => {
    const rid = typeof roomid === 'number' ? roomid : (typeof roomid === 'string' ? Number(roomid) : NaN);
    if (Number.isFinite(rid) && rid > 0) {
      try {
        require('react-navigation/native').useNavigation().push('LiveRoom', { roomid: rid });
        return;
      } catch {}
    }
    const url = roomid ? `https://live.bilibili.com/${roomid}` : `https://search.bilibili.com/live?keyword=${encodeURIComponent(kw)}`;
    require('react-native').Linking.openURL(url).catch(() => {});
  };

  const titleHtml = String(item?.title || item?.room_title || item?.roomTitle || '');
  const username = stripHtml(item?.uname || item?.username || item?.user_name || item?.up_name || item?.upName || item?.anchor || '');
  const category = stripHtml(item?.area_name || item?.areaName || item?.cate_name || item?.category || item?.parent_name || '');

  const coverUrl = normalizeUrl(item?.cover || item?.pic || item?.keyframe || item?.room_cover || item?.roomCover || '');
  const avatarUrl = normalizeUrl(item?.face || item?.avatar || item?.uface || item?.upic || '');

  const onlineNum = Number(item?.online ?? item?.watching ?? item?.watched_show ?? item?.watch ?? item?.viewer ?? item?.viewer_count ?? 0) || 0;
  const viewersText = onlineNum > 0 ? `${formatCount(onlineNum)} 观众` : undefined;

  const tags = (() => {
    const raw = item?.tags ?? item?.tag ?? item?.live_tag ?? item?.liveTag;
    if (Array.isArray(raw)) return raw.map((x: any) => stripHtml(x)).filter(Boolean);
    const s = String(raw || '').trim();
    if (!s) return [] as string[];
    return s
      .split(/\s*[\/、,，|]\s*/g)
      .map((x) => x.trim())
      .filter(Boolean);
  })();

  return (
    <View style={{ width: cardWidth }}>
      <LiveListItem
        coverUrl={coverUrl || undefined}
        liveBadgeText="LIVE"
        viewersText={viewersText}
        avatarUrl={avatarUrl || undefined}
        titleHtml={titleHtml}
        username={username || (uid ? `UID ${uid}` : undefined)}
        category={category || undefined}
        tags={tags}
        onPress={open}
      />
    </View>
  );
};
