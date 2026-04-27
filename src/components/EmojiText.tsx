import React, { useMemo } from 'react';
import { Text, View } from 'react-native';
import SmartImage from '@components/SmartImage';
import { colors } from '../theme/colors';
import { type BiliEmojiMap, parseBiliEmojiText, useBiliEmojiMap } from '../utils/biliEmoji';

type Props = {
  text: string;
  textStyle: any;
  atStyle?: any;
  emojiSize?: number;
  numberOfLines?: number;
  emojiMap?: BiliEmojiMap;
};

export const EmojiText: React.FC<Props> = ({ text, textStyle, atStyle, emojiSize, numberOfLines, emojiMap }) => {
  const { map } = useBiliEmojiMap();

  const mergedMap = useMemo(() => {
    const base = (map || {}) as any;
    const extra = emojiMap as any;
    if (!extra) return base;
    const keys = Object.keys(extra);
    if (keys.length === 0) return base;

    // Avoid copying the full global emoji map for every EmojiText instance.
    // Use a prototype chain so per-reply overrides still win.
    const layered = Object.create(base);
    for (const k of keys) layered[k] = extra[k];
    return layered as BiliEmojiMap;
  }, [map, emojiMap]);

  const segs = useMemo(() => parseBiliEmojiText(text || '', mergedMap), [mergedMap, text]);

  const size =
    typeof emojiSize === 'number' && emojiSize > 0
      ? emojiSize
      : typeof textStyle?.fontSize === 'number'
      ? Math.max(12, Math.floor(textStyle.fontSize * 1.15))
      : 16;

  if (!segs.length) {
    return (
      <Text style={textStyle} numberOfLines={numberOfLines}>
        {text || ''}
      </Text>
    );
  }

  const resolvedAtStyle = atStyle || { color: colors.accent, fontWeight: '600' };

  return (
    <Text style={textStyle} numberOfLines={numberOfLines}>
      {segs.map((s, idx) => {
        if (s.type === 'emoji') {
          return (
            <Text key={`e_${idx}`}>
              <SmartImage uri={s.url} variant="cover" style={{ width: size, height: size, marginHorizontal: 1, marginVertical: -2 }}
                resizeMode="contain"
              />
            </Text>
          );
        }
        if (s.type === 'at') {
          return (
            <Text key={`a_${idx}`} style={resolvedAtStyle}>
              {s.text}
            </Text>
          );
        }
        return <Text key={`t_${idx}`}>{s.text}</Text>;
      })}
    </Text>
  );
};
