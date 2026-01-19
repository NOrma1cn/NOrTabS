import React from 'react';
import { StyleSheet, View } from 'react-native';
import { ComposeSandboxView } from './modules/expo-compose-sandbox';

export default function TestPad() {
  return (
    <View style={styles.container}>
      <ComposeSandboxView
        style={styles.compose}
        title="Jetpack Compose Subtitle Overlay"
        subtitle="Native Compose recreation of RN subtitles"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0B0E14',
  },
  compose: {
    flex: 1,
  },
});
