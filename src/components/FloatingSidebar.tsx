import React, { useEffect, useState } from 'react';
import { View, StyleSheet, Pressable, Image } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors } from '../theme/colors';

export type FloatingTarget = 'home' | 'search' | 'dev' | 'account' | 'favorites' | 'history' | 'settings';

interface FloatingSidebarProps {
  onNavigate: (target: FloatingTarget) => void;
  activeTarget?: FloatingTarget;
  theme?: 'dark' | 'light';
  loggedIn?: boolean;
}

export const FloatingSidebar: React.FC<FloatingSidebarProps> = ({ onNavigate, activeTarget = 'home', theme = 'dark', loggedIn = false }) => {
  const [userMode, setUserMode] = useState(false);

  const isDark = theme === 'dark';
  const inactiveIcon = isDark ? '#AAAAAA' : '#757575';
  const userTargets: FloatingTarget[] = ['account', 'favorites', 'history', 'settings'];
  const activeAvatar = userMode || userTargets.includes(activeTarget);

  useEffect(() => {
    if (!loggedIn) {
      setUserMode(false);
    }
  }, [loggedIn]);

  const MenuButton: React.FC<{
    icon: string;
    active?: boolean;
    disabled?: boolean;
    onPress?: () => void;
  }> = ({ icon, active, disabled, onPress }) => (
    <View style={styles.navItem}>
      <Pressable
        onPress={onPress}
        android_ripple={{ color: 'rgba(0,0,0,0.06)', borderless: true }}
        style={[styles.navLink, active && styles.navLinkActive, disabled && styles.navLinkDisabled]}
        disabled={!!disabled}
      >
        <MaterialCommunityIcons name={icon as any} size={22} color={disabled ? '#555555' : (active ? '#fff' : inactiveIcon)} />
      </Pressable>
    </View>
  );

  return (
    <View style={styles.sidebarFloat}>
      <View style={styles.viewport}>
        {!userMode ? (
          <View style={styles.menuGroup}>
            <MenuButton icon="home-variant" active={activeTarget === 'home'} onPress={() => { setUserMode(false); onNavigate('home'); }} />
            <MenuButton icon="television-classic" onPress={() => { setUserMode(false); onNavigate('search'); }} />
            <MenuButton icon="gamepad-variant" onPress={() => { setUserMode(false); onNavigate('dev'); }} />
            <MenuButton icon="weather-windy" onPress={() => { setUserMode(false); onNavigate('home'); }} />
          </View>
        ) : (
          <View style={styles.menuGroup}>
            <MenuButton icon="account-circle-outline" active={activeTarget === 'account'} disabled={!loggedIn} onPress={() => { if (loggedIn) { setUserMode(true); onNavigate('account'); } }} />
            <MenuButton icon="star-outline" active={activeTarget === 'favorites'} disabled={!loggedIn} onPress={() => { if (loggedIn) { setUserMode(true); onNavigate('favorites'); } }} />
            <MenuButton icon="history" active={activeTarget === 'history'} disabled={!loggedIn} onPress={() => { if (loggedIn) { setUserMode(true); onNavigate('history'); } }} />
            <MenuButton icon="cog" active={activeTarget === 'settings'} disabled={!loggedIn} onPress={() => { if (loggedIn) { setUserMode(true); onNavigate('settings'); } }} />
          </View>
        )}
      </View>

      <View style={styles.userSection}>
        <Pressable
          onPress={() => {
            if (!loggedIn) {
              // 未登录：按头像仅切换 dock 视觉与路由（登录页）
              setUserMode((m) => {
                const next = !m;
                onNavigate(next ? 'account' : 'home');
                return next;
              });
              return;
            }
            // 已登录：头像点击作为 dock 开关
            setUserMode((m) => {
              const next = !m;
              onNavigate(next ? 'account' : 'home');
              return next;
            });
          }}
        >
          <View style={[styles.avatarWrap, activeAvatar && styles.avatarWrapActive]}>
            <Image
              source={{ uri: 'https://i0.hdslb.com/bfs/face/member/noface.jpg' }}
              style={styles.avatar}
            />
          </View>
        </Pressable>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  sidebarFloat: {
    width: 80,
    height: '90%',
    backgroundColor: '#141416',
    borderRadius: 40,
    alignSelf: 'center',
    marginLeft: 16,
    marginRight: 16,
    paddingVertical: 24,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
    elevation: 12,
  },
  viewport: {
    width: '100%',
    flexGrow: 1,
    alignItems: 'center',
  },
  menuGroup: {
    gap: 12,
    alignItems: 'center',
  },
  navItem: {
    width: 50,
    height: 50,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  navLink: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
  },
  navLinkActive: {
    backgroundColor: '#FB7299',
  },
  navLinkDisabled: {
    opacity: 0.35,
  },
  submenuBox: {
    position: 'absolute',
    left: 64,
    top: 0,
    width: 140,
    backgroundColor: '#1a1a1a',
    borderRadius: 16,
    paddingVertical: 8,
    paddingHorizontal: 8,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
    elevation: 10,
  },
  submenuItem: {
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 8,
  },
  submenuText: {
    fontSize: 13,
    color: '#CCCCCC',
  },
  userSection: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#2a2a2a',
    paddingTop: 10,
    width: '60%',
    alignItems: 'center',
  },
  avatarWrap: {
    padding: 2,
    borderRadius: 28,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  avatarWrapActive: {
    borderColor: '#FB7299',
    backgroundColor: 'rgba(251,114,153,0.12)',
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 2,
    borderColor: '#202020',
  },
});
