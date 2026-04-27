import { useEffect } from 'react';
import { Platform, StatusBar as RNStatusBar } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as NavigationBar from 'expo-navigation-bar';
import RootNavigator from './src/navigation/RootNavigator';
import GlobalErrorBoundary from './src/components/GlobalErrorBoundary';
import { ThemeProvider } from './src/theme/ThemeContext';
import { AuthProvider } from './src/auth/AuthContext';
import { AppProvider } from './src/context/AppContext';
import { PreloadProvider } from './src/context/PreloadCacheContext';
import { GlobalIslandProvider } from './src/context/GlobalIslandContext';

export default function App() {
  useEffect(() => {
    RNStatusBar.setHidden(true, 'fade');
    if (Platform.OS === 'android') {
      NavigationBar.setVisibilityAsync('hidden').catch(() => {});
    }
  }, []);

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: '#050608' }}>
      <SafeAreaProvider style={{ flex: 1, backgroundColor: '#050608' }}>
        <ThemeProvider>
          <AuthProvider>
            <GlobalIslandProvider>
              <AppProvider>
                <PreloadProvider>
                  <StatusBar style="light" hidden />
                  <GlobalErrorBoundary>
                    <RootNavigator />
                  </GlobalErrorBoundary>
                </PreloadProvider>
              </AppProvider>
            </GlobalIslandProvider>
          </AuthProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
