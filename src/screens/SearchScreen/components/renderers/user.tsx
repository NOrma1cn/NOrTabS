import React from 'react';
import UserListItem from '../../../../components/search/UserListItem';
import { stripHtml, normalizeUrl } from '../../utils';
import { formatCount } from '../../../../utils/searchHelpers';

export const UserRenderer: React.FC<{ item: any; searchedKeyword: string }> = ({ item, searchedKeyword }) => {
  const kw = searchedKeyword.trim();
  const mid = item?.mid || item?.uid || item?.id;

  const openAvatar = () => {
    const m = typeof mid === 'number' ? mid : (typeof mid === 'string' ? Number(mid) : NaN);
    if (Number.isFinite(m) && m > 0) {
      try {
        require('react-navigation/native').useNavigation().push('UserSpace', { mid: m });
        return;
      } catch {}
    }
  };

  const open = () => {
    const m = typeof mid === 'number' ? mid : (typeof mid === 'string' ? Number(mid) : NaN);
    if (Number.isFinite(m) && m > 0) {
      try {
        require('react-navigation/native').useNavigation().push('UserSpace', { mid: m });
        return;
      } catch {}
    }
    const url = `https://search.bilibili.com/upuser?keyword=${encodeURIComponent(kw)}`;
    require('react-native').Linking.openURL(url).catch(() => {});
  };

  const nameHtml = String(item?.uname || item?.name || item?.title || '');
  const avatarUrl = normalizeUrl(item?.upic || item?.pic || item?.face || '');
  const bio = stripHtml(item?.usign || item?.desc || '');

  const levelText = (() => {
    const lv = item?.level ?? item?.lv;
    if (typeof lv === 'number' && lv > 0) return `LV ${lv}`;
    if (typeof lv === 'string' && lv.trim()) return `LV ${lv.trim()}`;
    return '';
  })();

  const verified = (() => {
    const typeRaw = item?.official_verify?.type ?? item?.official?.type;
    const typeNum = typeof typeRaw === 'number' ? typeRaw : (typeof typeRaw === 'string' ? Number(typeRaw) : NaN);
    if (typeNum === 0 || typeNum === 1) return true;

    const desc = String(item?.official_verify?.desc ?? item?.official?.desc ?? '').trim();
    const title = String(item?.official_verify?.title ?? '').trim();
    const hint = (desc || title).trim();
    if (!hint) return false;
    if (/未认证|暂无|无认证|无/i.test(hint)) return false;
    return true;
  })();

  const fansNum = Number(item?.fans ?? item?.follower ?? item?.fans_count ?? item?.fansNum ?? 0) || 0;
  const likesNum = Number(item?.like_num ?? item?.like ?? item?.likes ?? item?.praise ?? item?.praise_num ?? item?.likeNum ?? 0) || 0;
  const videosNum = Number(item?.videos ?? item?.archive_count ?? item?.video_count ?? item?.archives ?? item?.archiveCount ?? 0) || 0;

  return (
    <UserListItem
      avatarUrl={avatarUrl || undefined}
      nameHtml={nameHtml}
      levelText={levelText || undefined}
      verified={verified}
      bio={bio || undefined}
      fansText={fansNum > 0 ? formatCount(fansNum) : undefined}
      likesText={likesNum > 0 ? formatCount(likesNum) : undefined}
      videosText={videosNum > 0 ? String(videosNum) : undefined}
      onPressAvatar={openAvatar}
      onPress={open}
      onPressFollow={open}
    />
  );
};
