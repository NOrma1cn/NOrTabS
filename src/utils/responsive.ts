import { useWindowDimensions, PixelRatio } from 'react-native';

/**
 * BALANCED BASELINE: 1000dp
 * On S10+ (1133dp): scale ~1.1x (Slightly larger)
 * On 8.8" (800dp): scale ~0.8x (Compact)
 */
const GUIDELINE_BASE_WIDTH = 1000;

export const useResponsive = () => {
  const { width, height } = useWindowDimensions();
  const isLandscape = width > height;
  const longDimension = isLandscape ? width : height;
  
  const scale = (size: number) => (longDimension / GUIDELINE_BASE_WIDTH) * size;
  
  const moderateScale = (size: number, factor = 0.5) => 
    size + (scale(size) - size) * factor;

  return {
    scale,
    moderateScale,
    vw: (p: number) => (width * p) / 100,
    vh: (p: number) => (height * p) / 100,
    isLandscape,
    width,
    height
  };
};
