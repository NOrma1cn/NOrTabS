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

export default ComposeSandboxView;
