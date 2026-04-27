/**
 * 全屏右侧工具栏
 * 垂直排列：锁定、弹幕、画质、倍速
 */

import React, { memo, useCallback, useState, useRef } from 'react';
import { View, Text, Pressable, StyleSheet, Modal } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../constants';
import type { QualityOption } from '../../types';
import { useResponsive } from '../../../../utils/responsive';
import { WheelPicker } from './WheelPicker';

interface SideToolbarProps {
  isLocked: boolean;
  currentSpeed: number;
  qualityOptions: QualityOption[];
  currentQuality: number;
  onToggleLock: () => void;
  onSpeedChange: (speed: number) => void; // Updated to accept speed
  onQualityChange: (qn: number) => void;
  onResetHideTimer?: () => void;
}

const SPEED_OPTIONS = [
  { label: '2.0x', value: 2.0 },
  { label: '1.5x', value: 1.5 },
  { label: '1.25x', value: 1.25 },
  { label: '1.0x', value: 1.0 },
  { label: '0.75x', value: 0.75 },
  { label: '0.5x', value: 0.5 },
];

const getSpeedText = (speed: number): string => {
  if (speed === 1) return '1x';
  if (speed === 1.25) return '1.25';
  if (speed === 1.5) return '1.5';
  if (speed === 2) return '2x';
  return `${speed}x`;
};

const getQualityText = (qn: number, options: QualityOption[]): string => {
  const option = options.find(o => o.qn === qn);
  if (!option) return '画质';
  const text = option.text;
  if (text.includes('4K')) return '4K';
  if (text.includes('1080P60')) return '1080P60';
  if (text.includes('1080P+')) return '1080+';
  if (text.includes('1080P')) return '1080P';
  if (text.includes('720P60')) return '720P60';
  if (text.includes('720P')) return '720P';
  if (text.includes('480P')) return '480P';
  if (text.includes('360P')) return '360P';
  return text.slice(0, 4);
};

export const SideToolbar: React.FC<SideToolbarProps> = memo(({
  isLocked,
  currentSpeed,
  qualityOptions,
  currentQuality,
  onToggleLock,
  onSpeedChange,
  onQualityChange,
  onResetHideTimer,
}) => {
  const { moderateScale } = useResponsive();
  
  const [activePicker, setActivePicker] = useState<'none' | 'quality' | 'speed'>('none');
  const [anchorY, setAnchorY] = useState(0);
  
  const qualityBtnRef = useRef<View | null>(null);
  const speedBtnRef = useRef<View | null>(null);

  // Responsive constants
  const btnSize = moderateScale(44, 0.2);
  const iconSize = moderateScale(20, 0.2);
  const fontSize = moderateScale(11, 0.2);

  const handlePress = useCallback((action: () => void) => {
    onResetHideTimer?.();
    action();
  }, [onResetHideTimer]);

  const openPicker = (type: 'quality' | 'speed', ref: React.RefObject<View | null>) => {
    onResetHideTimer?.();
    ref.current?.measureInWindow((x, y, width, height) => {
      setAnchorY(y + height / 2);
      setActivePicker(type);
    });
  };

  const handleValueChange = (val: number) => {
    if (activePicker === 'quality') {
      onQualityChange(val);
    } else if (activePicker === 'speed') {
      onSpeedChange(val);
    }
    setActivePicker('none');
  };

  return (
    <View style={[styles.container, { gap: moderateScale(8, 0.2) }]}>
      <Pressable style={[styles.button, { width: btnSize, height: btnSize }]} onPress={() => handlePress(onToggleLock)}>
        <Ionicons name={isLocked ? 'lock-closed' : 'lock-open-outline'} size={iconSize} color={COLORS.TEXT_PRIMARY} />
      </Pressable>

      {/* Quality Button */}
      <View 
        ref={qualityBtnRef} 
        style={{ opacity: activePicker === 'quality' ? 0 : 1 }} // Hide when active
      >
        <Pressable 
          style={[styles.textButton, { minWidth: btnSize, height: btnSize }]} 
          onPress={() => openPicker('quality', qualityBtnRef)}
        >
          <Text style={[styles.buttonText, { fontSize }]}>{getQualityText(currentQuality, qualityOptions)}</Text>
        </Pressable>
      </View>

      {/* Speed Button */}
      <View 
        ref={speedBtnRef}
        style={{ opacity: activePicker === 'speed' ? 0 : 1 }} // Hide when active
      >
        <Pressable 
          style={[styles.textButton, { minWidth: btnSize, height: btnSize }]} 
          onPress={() => openPicker('speed', speedBtnRef)}
        >
          <Text style={[styles.buttonText, { fontSize }, currentSpeed !== 1 && styles.buttonTextActive]}>{getSpeedText(currentSpeed)}</Text>
        </Pressable>
      </View>

      <Modal 
        visible={activePicker !== 'none'} 
        transparent 
        animationType="fade"
        onRequestClose={() => setActivePicker('none')}
      >
        <WheelPicker
          options={
            activePicker === 'quality' 
              ? qualityOptions.map(q => ({ label: q.text, value: q.qn, tag: q.tag, disabled: q.disabled }))
              : SPEED_OPTIONS
          }
          selectedValue={activePicker === 'quality' ? currentQuality : currentSpeed}
          onValueChange={handleValueChange}
          onClose={() => setActivePicker('none')}
          anchorY={anchorY}
        />
      </Modal>
    </View>
  );
});

SideToolbar.displayName = 'SideToolbar';

const styles = StyleSheet.create({
  container: { alignItems: 'center' },
  button: { borderRadius: 22, backgroundColor: 'transparent', justifyContent: 'center', alignItems: 'center' },
  textButton: { borderRadius: 22, backgroundColor: 'transparent', justifyContent: 'center', alignItems: 'center', paddingHorizontal: 12 },
  buttonText: { color: COLORS.TEXT_PRIMARY, fontWeight: '600' },
  buttonTextActive: { color: COLORS.ACCENT },
});
