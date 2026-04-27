import { requireNativeViewManager } from 'expo-modules-core';
import * as React from 'react';
import { StyleProp, ViewStyle } from 'react-native';

export interface ComposeSandboxProps {
  title?: string;
  subtitle?: string;
  style?: StyleProp<ViewStyle>;
}

const NativeView = requireNativeViewManager('ExpoComposeSandbox');

export function ComposeSandboxView(props: ComposeSandboxProps) {
  return <NativeView {...props} />;
}

export interface SubtitleOverlayProps {
  subtitles: { from: number; to: number; content: string }[];
  currentTime: number;
  showSubtitle?: boolean;
  scale?: number;
  maxWidthPercent?: number;
  position?: 'bottom' | 'top' | 'bottom-left' | 'top-left';
  fontWeight?: number;
  isAnimating?: boolean;
  style?: StyleProp<ViewStyle>;
}

const NativeSubtitleOverlay = requireNativeViewManager('ExpoSubtitleOverlay');

export function SubtitleOverlayView(props: SubtitleOverlayProps) {
  return <NativeSubtitleOverlay {...props} />;
}

export default ComposeSandboxView;
