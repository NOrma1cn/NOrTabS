import React from 'react';
import ArticleListItem from '../../../../components/search/ArticleListItem';
import { stripHtml, normalizeUrl } from '../../utils';
import { formatCount } from '../../../../utils/searchHelpers';

export const ArticleRenderer: React.FC<{ item: any; searchedKeyword: string }> = ({ item, searchedKeyword }) => {
  const kw = searchedKeyword.trim();
  const url = item?.url || item?.goto_url || item?.arcurl || item?.jump_url;
  const open = () => {
    const rawId = item?.id ?? item?.aid ?? item?.cid;
    const idNum = typeof rawId === 'number' ? rawId : (typeof rawId === 'string' ? Number(rawId) : NaN);
    const u = String(url || '').trim();
    const cvMatch = u.match(/\/read\/cv(\d+)/i) || u.match(/\bcv(\d+)\b/i);
    const idMatch = u.match(/[?&]id=(\d+)/i);
    const cvId =
      Number.isFinite(idNum) && idNum > 0
        ? idNum
        : cvMatch && cvMatch[1]
          ? Number(cvMatch[1])
          : idMatch && idMatch[1]
            ? Number(idMatch[1])
            : NaN;

    if (Number.isFinite(cvId) && cvId > 0) {
      try {
        require('react-navigation/native').useNavigation().push('Article', { cvId });
        return;
      } catch {}
    }

    const fallback = `https://search.bilibili.com/article?keyword=${encodeURIComponent(kw)}`;
    const openUrl = u || fallback;
    require('react-native').Linking.openURL(openUrl).catch(() => {});
  };

  const titleHtml = String(item?.title || item?.name || '');
  const desc = stripHtml(item?.desc || item?.desc_text || item?.summary || item?.content || '') || undefined;

  const coverUrl = (() => {
    const u =
      item?.cover ||
      item?.pic ||
      item?.image ||
      item?.img ||
      (Array.isArray(item?.image_urls) && item.image_urls.length ? item.image_urls[0] : '') ||
      (Array.isArray(item?.imageUrls) && item.imageUrls.length ? item.imageUrls[0] : '') ||
      '';
    return normalizeUrl(u);
  })();

  const categoryText =
    stripHtml(item?.category_name || item?.categoryName || item?.category || item?.type_name || item?.typename || item?.tag || '') ||
    undefined;

  const authorName = stripHtml(item?.author || item?.uname || item?.up_name || item?.upName || item?.user_name || item?.userName || item?.user?.name || '') || undefined;
  const authorAvatarUrl = normalizeUrl(item?.upic || item?.face || item?.avatar || item?.author_face || item?.authorFace || item?.user?.face || item?.user?.avatar || '');

  const authorMidRaw =
    item?.mid ??
    item?.author_mid ??
    item?.authorMid ??
    item?.user_mid ??
    item?.userMid ??
    item?.user?.mid ??
    item?.owner?.mid;
  const authorMid = typeof authorMidRaw === 'number' ? authorMidRaw : (typeof authorMidRaw === 'string' ? Number(authorMidRaw) : NaN);
  const openAuthor = () => {
    if (Number.isFinite(authorMid) && authorMid > 0) {
      try {
        require('react-navigation/native').useNavigation().push('UserSpace', { mid: authorMid });
        return;
      } catch {}
    }
  };

  const dateText = (() => {
    const raw = item?.pub_time ?? item?.pubtime ?? item?.ctime ?? item?.timestamp ?? item?.date;
    const s = String(raw || '').trim();
    if (s.includes('前') || s.includes('刚刚')) return s;
    const n = typeof raw === 'number' ? raw : (typeof raw === 'string' && /^\d{10,13}$/.test(raw) ? Number(raw) : null);
    if (n && Number.isFinite(n)) {
      const ms = n > 1e12 ? n : n * 1000;
      const diff = Date.now() - ms;
      const min = Math.floor(diff / 60000);
      const hour = Math.floor(diff / 3600000);
      const day = Math.floor(diff / 86400000);
      if (day >= 1) return `${day}天前`;
      if (hour >= 1) return `${hour}小时前`;
      if (min >= 1) return `${min}分钟前`;
      return '刚刚';
    }
    return s || '';
  })();

  const like = Number(item?.like ?? item?.likes ?? item?.stat?.like ?? item?.stats?.like ?? 0) || 0;
  const reply = Number(item?.reply ?? item?.reply_count ?? item?.comment ?? item?.comments ?? item?.stat?.reply ?? item?.stat?.comment ?? 0) || 0;

  return (
    <ArticleListItem
      coverUrl={coverUrl || undefined}
      categoryText={categoryText}
      titleHtml={titleHtml}
      desc={desc}
      authorName={authorName}
      authorAvatarUrl={authorAvatarUrl || undefined}
      onPressAuthorAvatar={Number.isFinite(authorMid) && authorMid > 0 ? openAuthor : undefined}
      dateText={dateText || undefined}
      likeText={like > 0 ? formatCount(like) : undefined}
      replyText={reply > 0 ? formatCount(reply) : undefined}
      onPress={open}
    />
  );
};
