import React, { useCallback, useMemo, useState } from 'react';
import { type ImageProps } from 'react-native';
import { Image as ExpoImage } from 'expo-image';
import { useSettings } from '../config/useSettings';
import { getBiliImageUrlByQuality } from '../utils/biliImage';

type Variant = 'raw' | 'cover' | 'avatar';

type Props = Omit<ImageProps, 'source'> & {
  uri?: string;
  variant?: Variant;
  fallbackUri?: string;
};

const DEFAULT_FALLBACKS: Record<Variant, string> = {
  raw: 'https://i0.hdslb.com/bfs/face/member/noface.jpg',
  avatar: 'https://i0.hdslb.com/bfs/face/member/noface.jpg',
  cover: 'https://i0.hdslb.com/bfs/archive/121008544c092661c94411135293d052d96c1410.jpg',
};

export default function SmartImage({ uri, variant = 'raw', fallbackUri, ...props }: Props) {
  const { settings } = useSettings();
  const [forceHighQuality, setForceHighQuality] = useState(false);
  const [useFallbackImage, setUseFallbackImage] = useState(false);

  const finalUri = useMemo(() => {
    const primary = (uri || '').trim();
    const fallback = (fallbackUri || DEFAULT_FALLBACKS[variant]).trim();
    const chosen = useFallbackImage || !primary ? fallback : primary;
    if (!chosen) return chosen;
    if (variant === 'raw') return chosen;

    // When a load error happens we retry with the original (untransformed) URL.
    const quality = forceHighQuality ? 'high' : settings.imageQuality;
    return getBiliImageUrlByQuality(chosen, quality, variant);
  }, [uri, variant, settings.imageQuality, forceHighQuality, useFallbackImage, fallbackUri]);

  const handleError = useCallback(() => {
    // First error: remove CDN resize params; second error: fall back to default avatar.
    setForceHighQuality((prev) => {
      if (!prev) return true;
      setUseFallbackImage(true);
      return true;
    });
  }, []);

  const rawFallback = useMemo(
    () => (fallbackUri || DEFAULT_FALLBACKS[variant]).trim() || undefined,
    [fallbackUri, variant]
  );

  if (!finalUri) return null;
  return (
    <ExpoImage
      style={props.style as any}
      source={finalUri}
      contentFit="cover"
      transition={200}
    />
  );
}
