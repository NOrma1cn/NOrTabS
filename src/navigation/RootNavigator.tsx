import React from 'react';
import { NavigationContainer, DefaultTheme, Theme } from '@react-navigation/native';
import { enableScreens } from 'react-native-screens';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { View, StyleSheet } from 'react-native';
import { VideoCard } from '../types/video';
import { useTheme } from '../theme/ThemeContext';
import SplashScreen from '../screens/SplashScreen';
import MainScreen from '../screens/MainScreen';
import LoginScreen from '../screens/LoginScreen';
import { VideoDetailScreen } from '../screens/VideoDetail';
import { LiveRoomScreen } from '../screens/LiveRoom/LiveRoomScreen';
import ArticleScreen from '../screens/ArticleScreen';
import UserSpaceScreen from '../screens/UserSpaceScreen';
import BangumiDetailScreen from '../screens/BangumiDetailScreen';
import TestPad from '../../TestPad';

export type SourceLayout = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type RootStackParamList = {
  Splash: undefined;
  Main: undefined;
  TestPad: undefined;
  VideoDetail: { video: VideoCard; sourceLayout?: SourceLayout };
  LiveRoom: { roomid: number };
  Article: { cvId: number };
  UserSpace: { mid: number };
  BangumiDetail: { season_id?: number; ep_id?: number };
  Account: undefined;
};

enableScreens();

const RootStack = createNativeStackNavigator<RootStackParamList>();

export default function RootNavigator() {
  const { colors } = useTheme();

  const navigationTheme: Theme = {
    ...DefaultTheme,
    colors: {
      ...DefaultTheme.colors,
      background: colors.background,
      card: colors.surface,
      border: colors.borderSoft,
      text: colors.textPrimary,
      primary: colors.accent,
    },
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <NavigationContainer theme={navigationTheme}>
        <RootStack.Navigator
          initialRouteName="Splash"
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.background },
            animation: 'fade',
          }}
        >
          <RootStack.Screen
            name="Splash"
            component={SplashScreen}
            options={{ animation: 'none' }}
          />
          <RootStack.Screen name="Main" component={MainScreen} />
          <RootStack.Screen name="TestPad" component={TestPad} />
          <RootStack.Screen
            name="VideoDetail"
            component={VideoDetailScreen}
          />
          <RootStack.Screen name="LiveRoom" component={LiveRoomScreen} />
          <RootStack.Screen name="Article" component={ArticleScreen} />
          <RootStack.Screen name="UserSpace" component={UserSpaceScreen} />
          <RootStack.Screen name="BangumiDetail" component={BangumiDetailScreen} />
          <RootStack.Screen name="Account" component={LoginScreen} />
        </RootStack.Navigator>
      </NavigationContainer>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#050608',
  },
});
