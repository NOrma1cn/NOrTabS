import React from 'react';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { BiliIcon, type BiliIconName } from './BiliIcon';

export type AppIconSet = 'mci' | 'bili';

export type AppIconName =
  | 'like'
  | 'coin'
  | 'favorite'
  | 'share'
  | 'danmaku'
  | 'playlist'
  | 'open'
  | 'close'
  | 'chevron_up'
  | 'chevron_down'
  | 'more'
  | 'history'
  | 'settings'
  | 'account'
  | 'search'
  | 'home';

type Props = {
  name: AppIconName;
  size?: number;
  color?: string;
  set?: AppIconSet;
  style?: any;
};

const mciMap: Record<AppIconName, string> = {
  like: 'thumb-up-outline',
  coin: 'cash-multiple',
  favorite: 'star-outline',
  share: 'share-variant',
  danmaku: 'message-text-outline',
  playlist: 'playlist-play',
  open: 'open-in-new',
  close: 'close',
  chevron_up: 'chevron-up',
  chevron_down: 'chevron-down',
  more: 'dots-horizontal',
  history: 'history',
  settings: 'cog',
  account: 'account-circle-outline',
  search: 'magnify',
  home: 'home-variant',
};

const biliMap: Partial<Record<AppIconName, BiliIconName>> = {
  like: 'like',
  coin: 'coin',
  favorite: 'favorite',
  share: 'share',
  danmaku: 'danmaku',
  playlist: 'playlist',
  open: 'open',
  close: 'close',
};

export const AppIcon: React.FC<Props> = ({ name, size = 20, color = '#fff', set = 'mci', style }) => {
  if (set === 'bili') {
    const bn = biliMap[name];
    if (bn) return <BiliIcon name={bn} size={size} color={color} style={style} />;
  }

  const mciName = mciMap[name];
  return <MaterialCommunityIcons name={mciName as any} size={size} color={color} style={style} />;
};
