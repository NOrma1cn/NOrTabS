import React, { useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { colors } from '../../theme/colors';
import FeedScreen from './FeedScreen';
import AccountHome from '../AccountHome';

export type UserRoute = 'feed' | 'account';

export default function UserRouter() {
  const [route, setRoute] = useState<UserRoute>('feed');

  return (
    <View style={styles.root}>
      <View style={styles.tabs}>
        <Pressable style={[styles.tab, route === 'feed' && styles.tabActive]} onPress={() => setRoute('feed')}>
          <Text style={[styles.tabText, route === 'feed' && styles.tabTextActive]}>动态</Text>
        </Pressable>
        <Pressable style={[styles.tab, route === 'account' && styles.tabActive]} onPress={() => setRoute('account')}>
          <Text style={[styles.tabText, route === 'account' && styles.tabTextActive]}>账户</Text>
        </Pressable>
      </View>

      <View style={styles.page}>
        {route === 'feed' && <FeedScreen />}
        {route === 'account' && <AccountHome />}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  tabs: { flexDirection: 'row', paddingHorizontal: 16, paddingTop: 10, paddingBottom: 6, borderBottomWidth: 1, borderBottomColor: colors.borderSoft },
  tab: { marginRight: 10, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.borderSoft },
  tabActive: { backgroundColor: colors.textPrimary },
  tabText: { color: colors.textSecondary, fontSize: 14 },
  tabTextActive: { color: colors.background, fontWeight: '600' },
  page: { flex: 1 },
});
