import React from 'react';
import BangumiListItem, { buildBangumiUpdateInfo } from '../../../../components/search/BangumiListItem';
import { stripHtml, normalizeUrl, extractYear } from '../../utils';

export const BangumiRenderer: React.FC<{ item: any; searchedKeyword: string }> = ({ item, searchedKeyword }) => {
  const kw = searchedKeyword.trim();
  const url = item?.url || item?.goto_url;
  const open = () => {
    const u = url || `https://search.bilibili.com/bangumi?keyword=${encodeURIComponent(kw)}`;
    require('react-native').Linking.openURL(u).catch(() => {});
  };

  const scoreRaw = item?.media_score?.score ?? item?.score ?? item?.rating;
  const score = typeof scoreRaw === 'number' ? scoreRaw : (typeof scoreRaw === 'string' ? Number(scoreRaw) : null);
  const scoreText = typeof score === 'number' && Number.isFinite(score) ? score.toFixed(1).replace(/\.0$/, '') : '';

  const yearText = extractYear(item?.pubtime || item?.pub_time || item?.pubdate);
  const areaText = stripHtml(item?.areas || '');
  const tags = (() => {
    const stylesText = String(item?.styles || item?.style || '').trim();
    if (!stylesText) return [] as string[];
    return stylesText
      .split(/\s*[\/、,，|]\s*/g)
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 8);
  })();

  const cornerBadgeText = String(item?.badge || item?.badge_info?.text || '').trim() || undefined;
  const bottomBadgeText =
    String(item?.index_show || item?.index || '').trim() ||
    (typeof item?.total_count === 'number' && item.total_count > 0 ? `全${item.total_count}话` : '') ||
    undefined;

  return (
    <BangumiListItem
      coverUrl={normalizeUrl(item?.cover || item?.pic || '')}
      cornerBadgeText={cornerBadgeText}
      bottomBadgeText={bottomBadgeText}
      titleHtml={String(item?.title || item?.name || '')}
      scoreText={scoreText || undefined}
      yearText={yearText || undefined}
      areaText={areaText || undefined}
      tags={tags}
      desc={stripHtml(item?.desc || item?.desc_text || '') || undefined}
      updateInfo={buildBangumiUpdateInfo(item) || undefined}
      onPress={open}
      onPressFav={open}
    />
  );
};
