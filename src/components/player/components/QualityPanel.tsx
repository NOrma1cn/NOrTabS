/**
 * 画质选择面板组件
 * Material 3 无彩色风格
 */

import React from 'react';
import { View, Text, Pressable, TouchableWithoutFeedback } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { QualityPanelProps } from '../types';
import { qualityPanelStyles as styles } from '../styles';
import { COLORS } from '../constants';

export const QualityPanel: React.FC<QualityPanelProps> = ({
  options,
  currentQuality,
  onSelect,
  onClose,
}) => {
  return (
    <>
      {/* 背景遮罩 */}
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={styles.backdrop} />
      </TouchableWithoutFeedback>

      {/* 面板 */}
      <View style={styles.container}>
        {options.map((opt) => {
          const isActive = opt.qn === currentQuality;
          const isDisabled = opt.disabled;

          return (
            <Pressable
              key={opt.qn}
              style={[
                styles.item,
                isActive && styles.itemActive,
                isDisabled && styles.itemDisabled,
              ]}
              onPress={() => {
                if (!isDisabled) {
                  onSelect(opt.qn);
                }
              }}
              disabled={isDisabled}
            >
              <Text
                style={[
                  styles.itemText,
                  isActive && styles.itemTextActive,
                ]}
              >
                {opt.text}
              </Text>

              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                {opt.tag && (
                  <View style={[
                    styles.tag,
                    opt.tag === 'VIP' && styles.tagVip,
                  ]}>
                    <Text style={styles.tagText}>{opt.tag}</Text>
                  </View>
                )}

                <Ionicons
                  name="checkmark"
                  size={16}
                  color={COLORS.TEXT_PRIMARY}
                  style={[
                    styles.checkIcon,
                    isActive && styles.checkIconActive,
                  ]}
                />
              </View>
            </Pressable>
          );
        })}
      </View>
    </>
  );
};
