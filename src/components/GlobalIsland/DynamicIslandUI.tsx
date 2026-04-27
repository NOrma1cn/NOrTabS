import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import ReAnimated, { 
  useSharedValue, 
  useAnimatedStyle, 
  withSpring, 
  withTiming, 
  withDelay,
  Easing,
  interpolate,
} from 'react-native-reanimated';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { IslandConfig } from '../../context/GlobalIslandContext';

interface Props {
  config: IslandConfig;
  visible: boolean;
  onClose: () => void;
}

export const DynamicIslandUI: React.FC<Props> = ({ config, visible, onClose }) => {
  const mode = useSharedValue(0); // 0: Dot, 1: Toast, 2: Panel
  const opacity = useSharedValue(0);
  const iconScale = useSharedValue(0);
  const isDismissing = useSharedValue(0);

  useEffect(() => {
    if (visible) {
      isDismissing.value = 0;
      opacity.value = withTiming(1, { duration: 250 });
      iconScale.value = withSpring(1, { damping: 15, stiffness: 100 }); 
      mode.value = withDelay(300, withTiming(1, { duration: 400, easing: Easing.out(Easing.cubic) }));

      const timer = setTimeout(() => {
        if (mode.value === 1) handleDismiss();
      }, config.duration || 4000);

      return () => clearTimeout(timer);
    } else {
      handleDismiss();
    }
  }, [visible]);

  const handleDismiss = () => {
    isDismissing.value = 1;
    mode.value = withTiming(0, { duration: 300, easing: Easing.inOut(Easing.cubic) });
    opacity.value = withDelay(100, withTiming(0, { duration: 200 }));
    // Note: The parent clears the config after 600ms
  };

  const handleExpand = () => {
    if (config.renderPanel || config.onAction) {
      mode.value = withTiming(2, { duration: 400, easing: Easing.out(Easing.cubic) });
    }
  };

  const rContainerStyle = useAnimatedStyle(() => {
    const width = interpolate(mode.value, [0, 1, 2], [36, 220, 300]);
    const height = interpolate(mode.value, [0, 1, 2], [36, 36, 240]);
    const borderRadius = interpolate(mode.value, [0, 1, 2], [18, 18, 32]);
    const translateY = interpolate(opacity.value, [0, 1], [-40, 0]);
    return { width, height, borderRadius, opacity: opacity.value, transform: [{ translateY }] };
  });

  const rToastStyle = useAnimatedStyle(() => ({
    opacity: interpolate(mode.value, [0.8, 1, 1.2], [0, 1, 0]) * (1 - isDismissing.value),
    transform: [{ scale: interpolate(mode.value, [1, 2], [1, 0.9]) }],
    pointerEvents: (mode.value > 1.5 ? 'none' : 'auto') as any
  }));

  const rPanelStyle = useAnimatedStyle(() => ({
    opacity: interpolate(mode.value, [1.5, 2], [0, 1]),
    transform: [{ translateY: interpolate(mode.value, [1, 2], [20, 0]) }],
    pointerEvents: (mode.value < 1.5 ? 'none' : 'auto') as any
  }));

  const getIcon = () => {
    if (config.icon) return config.icon;
    switch (config.type) {
      case 'success': return 'star-face';
      case 'error': return 'alert-circle';
      case 'download': return 'download-circle';
      default: return 'information';
    }
  };

  const getIconColor = () => {
    switch (config.type) {
      case 'success': return '#F3A034';
      case 'error': return '#FF4D4F';
      case 'download': return '#4795EB';
      default: return '#FFF';
    }
  };

  return (
    <View style={styles.islandLayer} pointerEvents="box-none">
      <ReAnimated.View style={[styles.islandContainer, rContainerStyle]}>
        <BlurView intensity={50} tint="dark" style={StyleSheet.absoluteFill} />
        <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.5)' }]} />

        {/* --- TOAST MODE --- */}
        <ReAnimated.View style={[styles.toastLayer, rToastStyle]}>
          <Pressable style={styles.pressArea} onPress={handleExpand}>
            <View style={styles.innerLayout}>
              <MaterialCommunityIcons name={getIcon() as any} size={20} color={getIconColor()} />
              <View style={styles.contentRow}>
                <Text style={styles.msgText} numberOfLines={1}>{config.title}</Text>
                {config.actionLabel && (
                  <View style={styles.actionBtn}><Text style={styles.actionText}>{config.actionLabel}</Text></View>
                )}
              </View>
            </View>
          </Pressable>
        </ReAnimated.View>

        {/* --- PANEL MODE --- */}
        <ReAnimated.View style={[styles.panelLayer, rPanelStyle]}>
          <View style={styles.panelHeader}>
            <Text style={styles.panelTitle}>{config.title}</Text>
            <Pressable onPress={handleDismiss} hitSlop={10}>
              <MaterialCommunityIcons name="close-circle" size={22} color="#888" />
            </Pressable>
          </View>
          <View style={styles.panelContent}>
            {config.renderPanel ? config.renderPanel() : (
              <View style={styles.defaultPanel}>
                <Text style={styles.defaultPanelText}>{config.message}</Text>
                {config.onAction && (
                  <Pressable style={styles.confirmBtn} onPress={() => { config.onAction?.(); handleDismiss(); }}>
                    <Text style={styles.confirmBtnText}>{config.actionLabel || '确定'}</Text>
                  </Pressable>
                )}
              </View>
            )}
          </View>
        </ReAnimated.View>
      </ReAnimated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  islandLayer: { position: 'absolute', top: 60, width: '100%', alignItems: 'center', zIndex: 9999 },
  islandContainer: { overflow: 'hidden' },
  toastLayer: { ...StyleSheet.absoluteFillObject, justifyContent: 'center' },
  pressArea: { flex: 1, justifyContent: 'center' },
  innerLayout: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, height: '100%' },
  contentRow: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginLeft: 10 },
  msgText: { color: '#FFF', fontSize: 13, fontWeight: '600' },
  actionBtn: { paddingVertical: 4, paddingHorizontal: 10, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.2)' },
  actionText: { color: '#FFF', fontSize: 11, fontWeight: '600' },
  panelLayer: { ...StyleSheet.absoluteFillObject, padding: 20 },
  panelHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  panelTitle: { color: '#FFF', fontSize: 15, fontWeight: 'bold', opacity: 0.9 },
  panelContent: { flex: 1 },
  defaultPanel: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  defaultPanelText: { color: '#BBB', textAlign: 'center', marginBottom: 20 },
  confirmBtn: { backgroundColor: '#4795EB', paddingVertical: 8, paddingHorizontal: 24, borderRadius: 20 },
  confirmBtnText: { color: '#FFF', fontWeight: 'bold' },
});
