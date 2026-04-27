import React, { useEffect, useState, useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View, Image, ActivityIndicator, Pressable } from 'react-native';
import { colors } from '../theme/colors';
import { fetchPopularVideos, fetchVideoSnapshot, type VideoShotResponse } from '../api/bilibili';

export default function DevScreen() {
  const [video, setVideo] = useState<any>(null);
  const [shotData, setShotData] = useState<VideoShotResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [time, setTime] = useState(0);

  // 1. Load first popular video
  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const popular = await fetchPopularVideos(1, 1);
        const first = popular[0];
        if (first) {
          setVideo(first);
          const shots = await fetchVideoSnapshot({ bvid: first.bvid });
          setShotData(shots);
        }
      } catch (e) {
        console.warn(e);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  // 3. Calculate current sprite info
  const currentSprite = useMemo(() => {
    if (!shotData || !shotData.image || !shotData.index) return null;
    
    // Find index
    let idx = 0;
    for (let i = 0; i < shotData.index.length; i++) {
      if (shotData.index[i] >= time) {
        idx = i;
        break;
      }
    }
    
    // Calculate coordinates
    const totalW = shotData.img_x_len; // columns
    const unitW = shotData.img_x_size;
    const unitH = shotData.img_y_size;
    
    const perSheet = shotData.img_x_len * shotData.img_y_len;
    const sheetIdx = Math.floor(idx / perSheet);
    const idxInSheet = idx % perSheet;
    
    const row = Math.floor(idxInSheet / totalW);
    const col = idxInSheet % totalW;
    
    return {
      uri: shotData.image[sheetIdx],
      x: -col * unitW,
      y: -row * unitH,
      w: unitW,
      h: unitH,
      idx,
      timestamp: shotData.index[idx],
    };
  }, [shotData, time]);

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Videoshot Test Pad</Text>
      
      {loading && <ActivityIndicator size="large" color={colors.accent} />}
      
      {video && (
        <View style={styles.card}>
          <Text style={styles.label}>Video: {video.title}</Text>
          <Text style={styles.desc}>{video.bvid} | Duration: {video.duration}s</Text>
        </View>
      )}

      {shotData && (
        <View style={styles.card}>
          <Text style={styles.label}>Snapshot Data</Text>
          <Text style={styles.desc}>
            Grid: {shotData.img_x_len}x{shotData.img_y_len} ({shotData.img_x_size}x{shotData.img_y_size}px)
            {'\n'}Sheets: {shotData.image.length} | Total Frames: {shotData.index.length}
          </Text>
        </View>
      )}

      <View style={styles.card}>
        <Text style={styles.label}>Time Controller: {time.toFixed(1)}s</Text>
        <View style={styles.btnRow}>
          <Pressable style={styles.btn} onPress={() => setTime(t => Math.max(0, t - 5))}><Text style={styles.btnText}>-5s</Text></Pressable>
          <Pressable style={styles.btn} onPress={() => setTime(t => Math.max(0, t - 1))}><Text style={styles.btnText}>-1s</Text></Pressable>
          <Pressable style={styles.btn} onPress={() => setTime(t => t + 1)}><Text style={styles.btnText}>+1s</Text></Pressable>
          <Pressable style={styles.btn} onPress={() => setTime(t => t + 5)}><Text style={styles.btnText}>+5s</Text></Pressable>
        </View>
      </View>

      {currentSprite && (
        <View style={styles.card}>
          <Text style={styles.label}>Preview (Crop)</Text>
          <Text style={styles.desc}>Frame #{currentSprite.idx} @ {currentSprite.timestamp}s</Text>
          <View style={{
            width: currentSprite.w,
            height: currentSprite.h,
            overflow: 'hidden',
            borderWidth: 1,
            borderColor: 'red',
            backgroundColor: '#000',
            marginTop: 10,
          }}>
            <Image
              source={{ uri: currentSprite.uri }}
              style={{
                width: currentSprite.w * shotData!.img_x_len,
                height: currentSprite.h * shotData!.img_y_len,
                position: 'absolute',
                left: currentSprite.x,
                top: currentSprite.y,
              }}
              resizeMode="cover"
            />
          </View>
        </View>
      )}
      
      {/* Raw Sheet Debug */}
      {currentSprite && (
        <View style={styles.card}>
          <Text style={styles.label}>Raw Sheet (Scaled Down)</Text>
          <Image 
            source={{ uri: currentSprite.uri }} 
            style={{ width: '100%', aspectRatio: 1, marginTop: 10 }} 
            resizeMode="contain" 
          />
        </View>
      )}

    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  content: { padding: 20, gap: 16 },
  title: { fontSize: 20, fontWeight: '700', color: colors.textPrimary },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  label: { fontSize: 16, fontWeight: '600', color: colors.textPrimary, marginBottom: 4 },
  desc: { fontSize: 12, color: colors.textSecondary },
  btnRow: { flexDirection: 'row', gap: 10, marginTop: 10 },
  btn: { backgroundColor: colors.accent, padding: 10, borderRadius: 8 },
  btnText: { color: '#fff', fontWeight: 'bold' },
});
