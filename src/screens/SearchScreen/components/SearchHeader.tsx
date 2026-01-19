import React from 'react';
import { View, StyleSheet } from 'react-native';
import { AnimatedSearchBar } from '../../../components/AnimatedSearchBar';

interface SearchHeaderProps {
  value: string;
  onChangeText: (text: string) => void;
  isFocused: boolean;
  onFocus: () => void;
  onBlur: () => void;
  placeholder?: string;
  onSubmitEditing: () => void;
  onClear?: () => void;
}

export const SearchHeader: React.FC<SearchHeaderProps> = ({
  value,
  onChangeText,
  isFocused,
  onFocus,
  onBlur,
  placeholder,
  onSubmitEditing,
  onClear,
}) => {
  return (
    <View style={styles.header}>
      <View style={styles.searchBarRow}>
        <AnimatedSearchBar
          value={value}
          onChangeText={onChangeText}
          isFocused={isFocused}
          onFocus={onFocus}
          onBlur={onBlur}
          placeholder={placeholder || '搜索视频、番剧、UP主...'}
          returnKeyType="search"
          onSubmitEditing={onSubmitEditing}
          onClear={onClear}
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: 24,
    paddingTop: 32,
    paddingBottom: 8,
  },
  searchBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});
