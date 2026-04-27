import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, Pressable, ActivityIndicator, ScrollView } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { fetchUserFolders, updateVideoFavorite } from '../../api/bilibili';
import { useAuth } from '../../auth/AuthContext';

interface Props {
  aid: number;
  onSelected: (folderTitle: string) => void;
}

export const FolderSelector: React.FC<Props> = ({ aid, onSelected }) => {
  const [folders, setFolders] = useState<Array<{id: number, title: string}>>([]);
  const [loading, setLoading] = useState(true);
  const [selecting, setSelecting] = useState(false);
  const { authInfo } = useAuth();

  useEffect(() => {
    (async () => {
      try {
        console.log('[FolderSelector] authInfo:', JSON.stringify(authInfo));
        if (!authInfo?.mid) {
          // Do not throw, just stop loading
          setLoading(false);
          return;
        }
        const list = await fetchUserFolders(authInfo.mid);
        console.log('[FolderSelector] Fetched folders:', list.length);
        setFolders(list);
      } catch (e) {
        console.warn('[FolderSelector] fetch failed:', e);
      } finally {
        setLoading(false);
      }
    })();
  }, [authInfo]);

  const handleSelect = async (folderId: number, title: string) => {
    if (selecting) return; // 防止重复点击
    setSelecting(true);
    try {
      await updateVideoFavorite({
        aid,
        addIds: [folderId],
        delIds: [],
      });
      onSelected(title);
    } catch (e) {
      console.warn('[FolderSelector] updateVideoFavorite failed:', e);
      setSelecting(false);
    }
  };

  if (!authInfo?.mid) {
    return (
      <View style={styles.center}>
        <Text style={{color:'#888'}}>请先登录</Text>
      </View>
    );
  }

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color="#F3A034" />
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      {selecting && (
        <View style={styles.loadingOverlay}>
          <ActivityIndicator color="#F3A034" size="large" />
          <Text style={styles.loadingText}>正在移动...</Text>
        </View>
      )}
      {folders.map((f, i) => (
        <Pressable
          key={f.id}
          style={({pressed}) => [styles.item, pressed && styles.itemPressed, selecting && styles.itemDisabled]}
          onPress={() => handleSelect(f.id, f.title)}
          disabled={selecting}
        >
          <MaterialCommunityIcons name={i === 0 ? "folder-star" : "folder-outline"} size={20} color="#BBB" />
          <Text style={styles.text} numberOfLines={1}>{f.title}</Text>
        </Pressable>
      ))}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
  },
  loadingText: {
    color: '#FFF',
    fontSize: 14,
    marginTop: 12,
    fontWeight: '600',
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 8,
    gap: 12,
  },
  itemPressed: { backgroundColor: 'rgba(255,255,255,0.1)' },
  itemDisabled: { opacity: 0.5 },
  text: { color: '#EEE', fontSize: 14, fontWeight: '500' },
});
