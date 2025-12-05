import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { colors } from '../theme/colors';

export default function TopBar() {
  const navigation = useNavigation();

  const handleGoSearch = () => {
    // 切换到底部 Search Tab
    // 强制断言以绕过导航类型推断问题
    navigation.navigate('Search' as never);
  };

  return (
    <View style={styles.container}>
      <View style={styles.brandContainer}>
        <View style={styles.brandDot} />
        <Text style={styles.brandText}>Bilibili Pad</Text>
      </View>
      <Pressable style={styles.searchButton} android_ripple={{ color: 'rgba(255,255,255,0.06)', borderless: true }} onPress={handleGoSearch}>
        <Text style={styles.searchText}>搜索视频</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    height: 64,
    paddingHorizontal: 24,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.borderSoft,
  },
  brandContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  brandDot: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: colors.accent,
    marginRight: 8,
  },
  brandText: {
    fontSize: 20,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  searchButton: {
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  searchText: {
    fontSize: 14,
    color: colors.textSecondary,
  },
});
