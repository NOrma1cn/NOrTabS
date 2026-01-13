import React, { useState, useRef, useCallback, useImperativeHandle, forwardRef } from 'react';
import {
  View,
  StyleSheet,
  ActivityIndicator,
  Text,
} from 'react-native';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { colors } from '../../../theme/colors';
import type { RootStackParamList } from '../../../navigation/RootNavigator';
import { fetchDynamicSpaceRaw } from '../../../api/bilibili';
import DynamicCard from './components/DynamicCard';
import DynamicDetail from './components/DynamicDetail';

type Route = RouteProp<RootStackParamList, 'UserSpace'>;
type Navigation = NativeStackNavigationProp<RootStackParamList>;

interface DynamicScreenProps {
  onSelectDynamic?: (item: any) => void;
}

export interface DynamicScreenRef {
  loadMore: () => void;
  selectedDynamic: any;
  setSelectedDynamic: (item: any) => void;
}

const DynamicScreen = forwardRef<DynamicScreenRef, DynamicScreenProps>(({ onSelectDynamic }, ref) => {
  const route = useRoute<Route>();
  const navigation = useNavigation<Navigation>();

  const mid = Number(route.params?.mid);
  const [dynamics, setDynamics] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedDynamic, setSelectedDynamic] = useState<any>(null);
  const offsetRef = useRef('');
  const hasMoreRef = useRef(true);

  const loadDynamics = useCallback(async () => {
    if (loading || !Number.isFinite(mid) || mid <= 0 || !hasMoreRef.current) return;

    setLoading(true);
    try {
      const result = await fetchDynamicSpaceRaw(mid, offsetRef.current);
      if (result?.items && result.items.length > 0) {
        setDynamics(prev => [...prev, ...result.items]);
        offsetRef.current = result.nextOffset || '';
        if (!result.nextOffset) hasMoreRef.current = false;
      } else {
        hasMoreRef.current = false;
      }
    } catch (e) {
      console.warn('fetch dynamic error', e);
    } finally {
      setLoading(false);
    }
  }, [mid, loading]);

  useImperativeHandle(ref, () => ({
    loadMore: loadDynamics,
    selectedDynamic,
    setSelectedDynamic,
  }));

  React.useEffect(() => {
    loadDynamics();
  }, []);

  return (
    <View style={styles.container}>
      {dynamics.length === 0 && !loading ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyText}>暂无动态</Text>
        </View>
      ) : (
        dynamics.map((item, idx) => (
          <DynamicCard
            key={item.id_str || idx}
            item={item}
            onPress={() => {
              setSelectedDynamic(item);
              onSelectDynamic?.(item);
            }}
          />
        ))
      )}

      {loading && (
        <View style={styles.loadingContainer}>
          <ActivityIndicator color={colors.accent} />
        </View>
      )}
    </View>
  );
});

export default DynamicScreen;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    paddingBottom: 40,
  },
  emptyContainer: {
    padding: 40,
    alignItems: 'center',
  },
  emptyText: {
    color: colors.textSecondary,
    fontSize: 14,
  },
  loadingContainer: {
    padding: 20,
    alignItems: 'center',
  },
});
