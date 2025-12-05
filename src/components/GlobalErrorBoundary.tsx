import React from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { colors } from '../theme/colors';

interface State {
  hasError: boolean;
  error?: Error | null;
  info?: { componentStack?: string } | null;
}

export default class GlobalErrorBoundary extends React.Component<React.PropsWithChildren<{}>, State> {
  state: State = {
    hasError: false,
    error: null,
    info: null,
  };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error, info: null };
  }

  componentDidCatch(error: Error, info: { componentStack: string }) {
    console.error('GlobalErrorBoundary caught error', error, info);
    this.setState({ error, info });
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <View style={styles.container}>
        <Text style={styles.title}>应用发生错误</Text>
        <Text style={styles.subtitle}>请截图或复制下面的调试信息发给开发者</Text>
        <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
          <Text selectable style={styles.errorText}>
            {this.state.error?.toString()}
            {'\n\n'}
            {this.state.info?.componentStack}
          </Text>
        </ScrollView>
      </View>
    );
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    paddingHorizontal: 24,
    paddingVertical: 32,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    color: colors.textSecondary,
    marginBottom: 16,
  },
  scroll: {
    flex: 1,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    backgroundColor: colors.surface,
  },
  scrollContent: {
    padding: 16,
  },
  errorText: {
    fontSize: 12,
    color: colors.textPrimary,
  },
});
