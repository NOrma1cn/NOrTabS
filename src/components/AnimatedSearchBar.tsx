import React, { useRef, useEffect } from 'react';
import { View, TextInput, StyleSheet, Animated, TextInputProps, Pressable } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useReducedMotionFlag } from '../utils/motion';

interface AnimatedSearchBarProps extends Omit<TextInputProps, 'style'> {
  value: string;
  onChangeText: (text: string) => void;
  isFocused?: boolean;
  onFocus?: () => void;
  onBlur?: () => void;
  onClear?: () => void;
}

export const AnimatedSearchBar: React.FC<AnimatedSearchBarProps> = ({
  value,
  onChangeText,
  isFocused = false,
  onFocus,
  onBlur,
  onClear,
  placeholder = '搜索视频、番剧、UP主…',
  ...props
}) => {
  const focusAnim = useRef(new Animated.Value(0)).current;
  const reduceMotion = useReducedMotionFlag();

  const hasContent = value.trim().length > 0;

  useEffect(() => {
    if (reduceMotion) {
      focusAnim.setValue(isFocused ? 1 : 0);
      return;
    }
    Animated.spring(focusAnim, {
      toValue: isFocused ? 1 : 0,
      friction: 8,
      tension: 40,
      useNativeDriver: false,
    }).start();
  }, [isFocused, focusAnim, reduceMotion]);

  const borderColor = focusAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['rgba(255,255,255,0.08)', '#FB7299'],
  });

  const backgroundColor = focusAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['rgba(255,255,255,0.03)', 'rgba(251,114,153,0.08)'],
  });

  const width = focusAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [320, 400],
  });

  const handleClear = () => {
    onChangeText('');
    onClear?.();
  };

  return (
    <Animated.View
      style={[
        styles.searchBox,
        {
          borderColor,
          backgroundColor,
          width,
        },
      ]}
    >
      {hasContent ? (
        <Pressable onPress={handleClear} hitSlop={8}>
          <MaterialCommunityIcons
            name="close"
            size={20}
            color="rgba(255,255,255,0.5)"
          />
        </Pressable>
      ) : (
        <MaterialCommunityIcons
          name="magnify"
          size={20}
          color={isFocused ? '#FB7299' : 'rgba(255,255,255,0.35)'}
        />
      )}
      <TextInput
        style={styles.input}
        placeholder={placeholder}
        placeholderTextColor="rgba(255,255,255,0.35)"
        value={value}
        onChangeText={onChangeText}
        onFocus={onFocus}
        onBlur={onBlur}
        {...props}
      />
      {isFocused && !hasContent && <View style={styles.cursorPoint} />}
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 48,
    borderRadius: 4,
    borderWidth: 1,
    paddingHorizontal: 18,
    gap: 10,
  },
  input: {
    flex: 1,
    color: '#fff',
    fontSize: 15,
    paddingVertical: 0,
  },
  cursorPoint: {
    width: 2,
    height: 18,
    backgroundColor: '#FB7299',
  },
});
