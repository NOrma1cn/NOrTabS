import React, { memo, useCallback, useMemo, useState } from 'react';
import { type ImageProps } from 'react-native';
import { Image as ExpoImage } from 'expo-image';
import { useSettingsSelector } from '../config/useSettings';
import { getBiliImageUrlByQuality } from '../utils/biliImage';

type Variant = 'raw' | 'cover' | 'avatar' | 'article';

type Props = Omit<ImageProps, 'source'> & {
  uri?: string;
  variant?: Variant;
  fallbackUri?: string;
  contentFit?: 'cover' | 'contain' | 'fill' | 'none' | 'scale-down';
  onLoad?: (event: any) => void;
};

const DEFAULT_FALLBACKS: Record<Variant, string> = {
  raw: 'https://i0.hdslb.com/bfs/face/member/noface.jpg',
  avatar: 'https://i0.hdslb.com/bfs/face/member/noface.jpg',
  cover: 'https://i0.hdslb.com/bfs/archive/121008544c092661c94411135293d052d96c1410.jpg',
  article: 'https://i0.hdslb.com/bfs/archive/121008544c092661c94411135293d052d96c1410.jpg',
};

type Attempt = 'auto' | 'high' | 'fallback';

const SmartImageInner = memo(function SmartImageInner({
  uri,
  variant = 'raw',
  fallbackUri,
  imageQuality,
  ...props
}: Props & { imageQuality: 'low' | 'medium' | 'high' }) {
  const [attempt, setAttempt] = useState<Attempt>('auto');

  const finalUri = useMemo(() => {
    const primary = (uri || '').trim();
    const fallback = (fallbackUri || DEFAULT_FALLBACKS[variant]).trim();
    const chosen = attempt === 'fallback' || !primary ? fallback : primary;
    if (!chosen) return chosen;
    if (variant === 'raw') return chosen;

    const q = attempt === 'high' ? 'high' : imageQuality;
    return getBiliImageUrlByQuality(chosen, q, variant);
  }, [uri, variant, fallbackUri, attempt, imageQuality]);

  const handleError = useCallback(() => {
    setAttempt((prev) => {
      if (prev === 'auto') return 'high';
      return 'fallback';
    });
  }, []);

  if (!finalUri) return null;
  return (
    <ExpoImage
      style={props.style as any}
      source={finalUri}
      contentFit={props.contentFit || 'cover'}
      transition={200}
      onError={handleError}
      onLoad={props.onLoad}
    />
  );
});

const SmartImageWithSettings = memo(function SmartImageWithSettings(props: Props) {
  const imageQuality = useSettingsSelector((s) => s.imageQuality);
  return <SmartImageInner {...props} imageQuality={imageQuality} />;
});

const SmartImageRaw = memo(function SmartImageRaw(props: Props) {
  return <SmartImageInner {...props} imageQuality="high" />;
});

export default memo(function SmartImage(props: Props) {
  if ((props.variant || 'raw') === 'raw') return <SmartImageRaw {...props} />;
  return <SmartImageWithSettings {...props} />;
});