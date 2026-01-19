import React from 'react';
import MovieListItem from '../../../../components/search/MovieListItem';
import { stripHtml, normalizeUrl, extractYear } from '../../utils';

export const MovieRenderer: React.FC<{ item: any; searchedKeyword: string }> = ({ item, searchedKeyword }) => {
  const kw = searchedKeyword.trim();
  const url = item?.url || item?.goto_url;
  const open = () => {
    const u = url || `https://search.bilibili.com/pgc?keyword=${encodeURIComponent(kw)}`;
    require('react-native').Linking.openURL(u).catch(() => {});
  };

  const titleHtml = String(item?.title || item?.name || '');
  const titlePlain = stripHtml(titleHtml);
  const yearText = extractYear(item?.pubtime || item?.pub_time || item?.pubdate);

  const subtitle = (() => {
    const org = stripHtml(item?.org_title || item?.original_title || item?.subtitle || '');
    const y = yearText ? ` (${yearText})` : '';
    if (org) return `${org}${y}`;
    if (y) return `${titlePlain}${y}`;
    return '';
  })();

  const scoreRaw = item?.media_score?.score ?? item?.score ?? item?.rating;
  const scoreNum = typeof scoreRaw === 'number' ? scoreRaw : (typeof scoreRaw === 'string' ? Number(scoreRaw) : null);
  const ratingText = typeof scoreNum === 'number' && Number.isFinite(scoreNum) ? scoreNum.toFixed(1).replace(/\.0$/, '') : '';

  const tags = (() => {
    const stylesText = String(item?.styles || item?.style || '').trim();
    if (!stylesText) return [] as string[];
    return stylesText
      .split(/\s*[\/、,，|]\s*/g)
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 8);
  })();

  const metaText = (() => {
    const parts: string[] = [];
    const duration = stripHtml(item?.duration || '');
    const area = stripHtml(item?.areas || '');
    const staff = stripHtml(item?.staff || item?.director || '');
    if (duration) parts.push(duration);
    if (area) parts.push(area);
    if (staff) parts.push(staff);
    if (!parts.length) return '';
    return `· ${parts.join(' · ')}`;
  })();

  const badgeText = String(item?.badge || item?.badge_info?.text || '').trim();
  const badge = (() => {
    const t = badgeText;
    if (!t) return null;
    const isVip = /vip|会员/i.test(t);
    const is4k = /4k/i.test(t);
    if (isVip) return { text: t, bg: '#E50914', fg: '#fff' };
    if (is4k) return { text: t, bg: '#FFD700', fg: '#000' };
    return { text: t, bg: '#FFD700', fg: '#000' };
  })();

  return (
    <MovieListItem
      coverUrl={normalizeUrl(item?.cover || item?.pic || '')}
      badgeText={badge?.text}
      badgeColor={badge?.bg}
      badgeTextColor={badge?.fg}
      titleHtml={titleHtml}
      subtitle={subtitle || undefined}
      ratingText={ratingText || undefined}
      ratingLabel={String(item?.media_score?.type || '').trim() || undefined}
      tags={tags}
      metaText={metaText || undefined}
      desc={stripHtml(item?.desc || item?.desc_text || '') || undefined}
      primaryLabel="立即播放"
      secondaryLabel="加入片单"
      onPress={open}
      onPressPrimary={open}
      onPressSecondary={open}
    />
  );
};
