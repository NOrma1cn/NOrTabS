import React from 'react';
import { NavigationContainer, DefaultTheme, Theme } from '@react-navigation/native';
import { enableScreens } from 'react-native-screens';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { VideoCard } from '../types/video';
import { colors } from '../theme/colors';
import HomeScreen from '../screens/HomeScreen';
import SearchScreen from '../screens/SearchScreen';
import LoginScreen from '../screens/LoginScreen';
import { VideoDetailScreen } from '../screens/VideoDetail';
import DevScreen from '../screens/DevScreen';

export type RootStackParamList = {
  Home: undefined;
  Search: undefined;
  Account: undefined;
  Dev: undefined;
  VideoDetail: { video: VideoCard };
};

enableScreens();

const RootStack = createNativeStackNavigator<RootStackParamList>();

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

export default function RootNavigator() {
  return (
    <NavigationContainer theme={navigationTheme}>
      <RootStack.Navigator
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <RootStack.Screen name="Home" component={HomeScreen} />
        <RootStack.Screen name="Search" component={SearchScreen} />
        <RootStack.Screen name="Account" component={LoginScreen} />
        <RootStack.Screen name="Dev" component={DevScreen} />
        <RootStack.Screen name="VideoDetail" component={VideoDetailScreen} />
      </RootStack.Navigator>
    </NavigationContainer>
  );
}
