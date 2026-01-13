import React from 'react';
import { MaterialCommunityIcons } from '@expo/vector-icons';

export type BiliIconName =
  | 'logo'
  | 'like'
  | 'coin'
  | 'favorite'
  | 'share'
  | 'danmaku'
  | 'playlist'
  | 'open'
  | 'close';

type Props = {
  name: BiliIconName;
  size?: number;
  color?: string;
  style?: any;
};

export const BiliIcon: React.FC<Props> = ({ name, size = 20, color = '#FFFFFF', style }) => {
  const mciName =
    name === 'close'
      ? 'close'
      : name === 'open'
      ? 'open-in-new'
      : name === 'share'
      ? 'share-variant'
      : name === 'favorite'
      ? 'star'
      : name === 'like'
      ? 'thumb-up'
      : name === 'coin'
      ? 'cash-multiple'
      : name === 'danmaku'
      ? 'message-text-outline'
      : name === 'playlist'
      ? 'playlist-play'
      : name === 'logo'
      ? 'alpha-b-circle'
      : 'help-circle-outline';

  return <MaterialCommunityIcons name={mciName as any} size={size} color={color} style={style} />;
};
