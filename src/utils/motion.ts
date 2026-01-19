import { useMemo } from 'react';
import { useReducedMotion as useSystemReducedMotion } from 'react-native-reanimated';
import { useTheme } from '../theme/ThemeContext';

// Hook that merges app-level toggle with OS reduce-motion preference
export function useReducedMotionFlag() {
  const { reduceMotion } = useTheme();
  // useSystemReducedMotion may not be available in all environments
  const systemPrefersReduced = typeof useSystemReducedMotion === 'function'
    ? useSystemReducedMotion()
    : false;

  return useMemo(() => reduceMotion || systemPrefersReduced, [reduceMotion, systemPrefersReduced]);
}

// Helper to skip a timing animation when reduce motion is on
export function runTimingIfEnabled(
  enabled: boolean,
  run: () => void,
  fallback: () => void
) {
  if (enabled) {
    return run();
  }
  fallback();
}

// Helper to immediately set an Animated.Value when motion is reduced
export function setImmediateIfReducedMotion(value: any, toValue: any, shouldReduce: boolean) {
  if (shouldReduce && value?.setValue) {
    value.setValue(toValue);
    return true;
  }
  return false;
}
