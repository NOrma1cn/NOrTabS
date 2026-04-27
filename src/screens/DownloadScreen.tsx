import React, {
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
} from "react";
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  ScrollView,
  Alert,
  TextInput,
  Animated,
} from "react-native";
import { DeviceEventEmitter } from "react-native";
import Svg, {
  Path,
  Line,
  Circle,
  Defs,
  LinearGradient,
  Stop,
} from "react-native-svg";
import { LinearGradient as ExpoLinearGradient } from "expo-linear-gradient";
import { Image as ExpoImage } from "expo-image";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useColors } from "../theme/ThemeContext";
import { useGlobalPlayerActions } from "../context/GlobalPlayerContext";
import { useSettings } from "../config/useSettings";
import { fetchPopularVideos } from "../api/bilibili";
import type { VideoCard } from "../types/video";
import {
  DOWNLOADS_CHANGED_EVENT,
  enqueueDownload,
  getDownloadsState,
  pauseDownload,
  removeDownloaded as removeDownloadedItem,
  removeTask as removeDownloadTask,
  resumeDownload,
  downloadedToVideoCard,
} from "../downloads/downloadManager";
import type { DownloadTask, DownloadedVideoItem } from "../downloads/types";
import * as RNFS from "react-native-fs";
import {
  getZoneInfo,
  getZoneDisplayName,
  MAIN_ZONES,
} from "../utils/videoZone";

// ============ UTILITY FUNCTIONS ============
function formatQualityLabel(qn: number): string {
  switch (qn) {
    case 127:
      return "8K";
    case 120:
      return "4K";
    case 116:
      return "1080P60";
    case 112:
      return "1080P+";
    case 80:
      return "1080P";
    case 74:
      return "720P60";
    case 64:
      return "720P";
    case 32:
      return "480P";
    case 16:
      return "360P";
    default:
      return `${qn}`;
  }
}

function formatFileSize(bytes?: number): string {
  if (!bytes) return "--";
  if (bytes >= 1073741824) return (bytes / 1073741824).toFixed(1) + " GB";
  if (bytes >= 1048576) return (bytes / 1048576).toFixed(0) + " MB";
  if (bytes >= 1024) return (bytes / 1024).toFixed(0) + " KB";
  return bytes + " B";
}

function formatDuration(seconds: number): string {
  if (!seconds || seconds <= 0) return "00:00";
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  const mm = String(m).padStart(2, "0");
  const ss = String(s).padStart(2, "0");
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

function formatTimeAgo(timestamp: number): string {
  const diff = Date.now() - timestamp;
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);

  if (days > 0) return `${days}天前`;
  if (hours > 0) return `${hours}小时前`;
  if (minutes > 0) return `${minutes}分钟前`;
  return "刚刚";
}

// ============ LOCAL STYLES ============
const localStyles = StyleSheet.create({
  libWrapper: { flex: 1, flexDirection: "row" },
  subSidebar: { width: 220, borderRightWidth: 1, padding: 15 },
  subSidebarHeader: {
    fontSize: 10,
    fontWeight: "bold",
    letterSpacing: 1,
    marginBottom: 20,
    marginLeft: 10,
  },
  subSidebarBtn: {
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
    borderRadius: 12,
    marginBottom: 4,
  },
  subSidebarIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  subSidebarBtnText: { fontSize: 14, fontWeight: "600" },
  subSidebarBadge: {
    marginLeft: "auto",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 10,
  },
  subSidebarBadgeText: { color: "#000", fontSize: 10, fontWeight: "bold" },
  libContainer: { flex: 1 },
  libContent: { paddingHorizontal: 30, paddingBottom: 40 },
  listLayout: { gap: 12 },
  downloadRow: {
    flexDirection: "row",
    padding: 14,
    borderRadius: 18,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#1A1A1A",
    backgroundColor: "#111",
  },
  rowIconContainer: {
    width: 56,
    height: 56,
    borderRadius: 8,
    marginRight: 16,
    position: "relative",
  },
  fallbackIcon: {
    width: "100%",
    height: "100%",
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  statusBadge: {
    position: "absolute",
    bottom: -4,
    right: -4,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: "#D4FF58",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "#111",
  },
  rowTitle: { fontSize: 14, fontWeight: "bold", flex: 1, color: "#EEE" },
  newProgBg: {
    flex: 1,
    height: 6,
    backgroundColor: "#080808",
    borderRadius: 3,
    overflow: "hidden",
  },
  newProgFill: { height: "100%", borderRadius: 3 },
  rowMetaText: { fontSize: 10, fontWeight: "bold", color: "#666" },
  rowActionGroup: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#080808",
    borderRadius: 10,
    paddingHorizontal: 4,
  },
  rowActionBtn: { padding: 8 },
  addBtn: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    gap: 6,
  },
  addBtnText: { fontSize: 13, fontWeight: "600" },
  gridLayout: { flexDirection: "row", flexWrap: "wrap", gap: 20 },
  libCard: {
    width: "23%",
    borderRadius: 16,
    padding: 12,
    borderBottomWidth: 2,
    borderBottomColor: "#1A1A1A",
  },
  libCardThumb: {
    width: "100%",
    aspectRatio: 1.6,
    borderRadius: 10,
    marginBottom: 12,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  durationBadge: {
    position: "absolute",
    right: 6,
    bottom: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    fontSize: 11,
    fontWeight: "500",
    color: "#fff",
  },
  libCardTitle: {
    fontSize: 13,
    fontWeight: "bold",
    marginBottom: 6,
    lineHeight: 18,
  },
  libCardMeta: { fontSize: 11 },
  cardActionBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyText: { fontSize: 14, textAlign: "center", marginTop: 100 },
  zoneChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "transparent",
  },
  zoneChipText: { fontSize: 12, fontWeight: "500" },
});

// ============ SPEED CHART COMPONENT ============
// Frontend-only speed computation: derive bytes/sec from downloadedBytes deltas.
const SpeedLineChart = ({
  mini,
  colors,
  downloadTasks,
}: {
  mini?: boolean;
  colors: any;
  downloadTasks: DownloadTask[];
}) => {
  // 基于增量的实时速度计算，避免平均值被长时间平摊为 0
  const prevBytesRef = useRef<Record<string, { bytes: number; ts: number }>>(
    {},
  );
  const tasksRef = useRef<DownloadTask[]>(downloadTasks);
  const hadDownloadingRef = useRef(false);

  // 重要：下载任务更新频率可能高于 1s（native 约 500ms 一次）。
  // 如果定时器 effect 依赖 downloadTasks，会导致 interval 在触发前被频繁清理，表现为“始终 0.0”。
  // 这里用 ref 持有最新值，让 interval 只创建一次。
  useEffect(() => {
    tasksRef.current = downloadTasks;

    // If we just transitioned from downloading -> not downloading, drop speed immediately
    // (don't wait for the 1s sampling tick).
    const hasDownloading = downloadTasks.some(
      (t) => t.status === "downloading",
    );
    if (!hasDownloading && hadDownloadingRef.current) {
      prevBytesRef.current = {};
      setCurrentSpeed(0);
      setSpeedHistory((prev) => {
        const history = prev.length > 0 ? prev : Array(60).fill(0);
        return [...history.slice(1), 0];
      });
    }
    hadDownloadingRef.current = hasDownloading;
  }, [downloadTasks]);

  const getRealTimeSpeed = useCallback(() => {
    const nextTasks = tasksRef.current;
    const tasks = nextTasks;

    const downloadingTasks = tasks.filter((t) => t.status === "downloading");
    if (downloadingTasks.length === 0) {
      // Paused/queued => should not keep the previous speed.
      prevBytesRef.current = {};
      return 0;
    }

    // 退化到前端增量计算
    const nowTs = Date.now();
    let totalBytesPerSec = 0;
    const nextPrev: Record<string, { bytes: number; ts: number }> = {};

    downloadingTasks.forEach((task) => {
      const progress = Number.isFinite(task.progress)
        ? Number(task.progress)
        : 0;
      const total = Number.isFinite(task.totalBytes)
        ? Number(task.totalBytes)
        : 0;
      const bytesFromProgress = total > 0 ? (total * progress) / 100 : 0;
      const bytes = Number.isFinite(task.downloadedBytes)
        ? Number(task.downloadedBytes)
        : bytesFromProgress;

      const prev = prevBytesRef.current[task.id];
      if (prev && bytes >= prev.bytes) {
        const dt = (nowTs - prev.ts) / 1000;
        if (dt > 0.2) {
          const delta = bytes - prev.bytes;
          totalBytesPerSec += delta / dt;
        }
      }
      nextPrev[task.id] = { bytes, ts: nowTs };
    });

    prevBytesRef.current = nextPrev;
    const mbPerSec = totalBytesPerSec / (1024 * 1024);
    const speed = Number.isFinite(mbPerSec) ? mbPerSec : 0;

    return speed;
  }, []);

  const [speedHistory, setSpeedHistory] = useState<number[]>(Array(60).fill(0));
  const [currentSpeed, setCurrentSpeed] = useState(0);

  // 定时更新速度
  useEffect(() => {
    const timer = setInterval(() => {
      const realSpeed = getRealTimeSpeed();
      setCurrentSpeed(realSpeed);
      setSpeedHistory((prev) => {
        const history = prev.length > 0 ? prev : Array(60).fill(0);
        const newHistory = [...history.slice(1), realSpeed];
        return newHistory;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [getRealTimeSpeed]);

  const width = 1000;
  const height = mini ? 150 : 200;
  const data = speedHistory.length > 0 ? speedHistory : [0];
  const dataMax = Math.max(...data, 1); // 至少为 1，避免除零
  const yAxisMax = Math.ceil(dataMax / 10) * 10;

  const getPath = () => {
    const points = data.length > 1 ? data : [0, 0];
    const firstY = height - (points[0] / yAxisMax) * height;
    let d = `M 0 ${Number.isFinite(firstY) ? firstY : height}`;
    const step = points.length > 1 ? width / (points.length - 1) : width;
    for (let i = 0; i < points.length - 1; i++) {
      const x1 = i * step;
      const y1 = height - (points[i] / yAxisMax) * height;
      const x2 = (i + 1) * step;
      const y2 = height - (points[i + 1] / yAxisMax) * height;
      const cx = (x1 + x2) / 2;
      d += ` C ${cx} ${Number.isFinite(y1) ? y1 : height}, ${cx} ${Number.isFinite(y2) ? y2 : height}, ${x2} ${Number.isFinite(y2) ? y2 : height}`;
    }
    return d;
  };

  const areaPath = `${getPath()} L ${width} ${height} L 0 ${height} Z`;
  const linePath = getPath();
  const lastX = width;
  const lastY = height - ((data[data.length - 1] || 0) / yAxisMax) * height;

  const yAxisSteps = [1, 0.75, 0.5, 0.25, 0].map((p) => ({
    value: Math.round(yAxisMax * p),
    isMajor: p === 0 || p === 0.5 || p === 1,
  }));

  const speedInteger = Math.floor(currentSpeed);
  const speedDecimal = (currentSpeed % 1).toFixed(1).substring(1);

  return (
    <View
      style={{ marginTop: mini ? 0 : 15, height: height + 10, marginRight: 15 }}
    >
      {mini && (
        <View
          pointerEvents="none"
          style={{ position: "absolute", top: 10, right: 40, zIndex: -1 }}
        >
          <Text
            style={{
              color: colors.accent,
              fontSize: 120,
              fontWeight: "900",
              opacity: 0.2,
              textAlign: "right",
            }}
          >
            {speedInteger}
            <Text style={{ fontSize: 80 }}>{speedDecimal}</Text>
          </Text>
        </View>
      )}
      <View style={{ flexDirection: "row", height: height + 10 }}>
        <View
          style={{ width: 45, justifyContent: "space-between", height: height }}
        >
          {yAxisSteps.map((item, idx) => (
            <Text
              key={idx}
              style={{
                color: item.isMajor ? "#666" : "#333",
                fontSize: item.isMajor ? 11 : 9,
                fontWeight: item.isMajor ? "bold" : "normal",
                textAlign: "right",
                paddingRight: 8,
              }}
            >
              {item.value}
            </Text>
          ))}
        </View>
        <View style={{ flex: 1 }}>
          <Svg
            height={height}
            width="100%"
            viewBox={`0 0 ${width + 10} ${height}`}
            style={{ overflow: "visible" }}
          >
            <Defs>
              <LinearGradient id="areaGradient" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={colors.accent} stopOpacity="0.2" />
                <Stop offset="1" stopColor={colors.accent} stopOpacity="0" />
              </LinearGradient>
            </Defs>
            <Path d={areaPath} fill="url(#areaGradient)" />
            <Path
              d={linePath}
              fill="none"
              stroke={colors.accent}
              strokeWidth={3}
              strokeLinecap="round"
            />
            <Circle cx={lastX} cy={lastY} r="5" fill={colors.accent} />
            <Line
              x1="0"
              y1="0"
              x2="0"
              y2={height}
              stroke="#222"
              strokeWidth="1"
            />
          </Svg>
        </View>
      </View>
    </View>
  );
};

// ============ DOWNLOAD ROW COMPONENT ============
const ActiveDownloadRow = ({
  item,
  colors,
  onPause,
  onResume,
  onRemove,
}: any) => {
  const isError = item.status === "error";
  const isPaused = item.status === "paused";
  const isWaiting = item.status === "queued";
  const isDownloading = item.status === "downloading";

  // Animation for the sliding thumb
  const slideAnim = useRef(new Animated.Value(isDownloading ? 1 : 0)).current;

  // Animation for the shimmer (left-to-right pulse)
  const shimmerAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.spring(slideAnim, {
      toValue: isDownloading ? 1 : 0,
      useNativeDriver: true,
      friction: 7,
      tension: 40
    }).start();
  }, [isDownloading, slideAnim]);

  useEffect(() => {
    if (isDownloading) {
      shimmerAnim.setValue(0);
      const animation = Animated.loop(
        Animated.sequence([
          Animated.timing(shimmerAnim, {
            toValue: 1,
            duration: 1500,
            useNativeDriver: true,
          }),
          Animated.timing(shimmerAnim, {
            toValue: 0,
            duration: 0,
            useNativeDriver: true,
          }),
        ])
      );
      animation.start();
      return () => {
        animation.stop();
        shimmerAnim.setValue(0);
      };
    }
  }, [isDownloading, shimmerAnim]);

  const getStatusConfig = () => {
    switch (item.status) {
      case "downloading":
        const bytesFromProgress =
          typeof item.totalBytes === "number" &&
          typeof item.progress === "number"
            ? (item.totalBytes * item.progress) / 100
            : 0;
        const bytes =
          typeof item.downloadedBytes === "number"
            ? item.downloadedBytes
            : bytesFromProgress;
        const dt = Math.max((item.updatedAt - item.createdAt) / 1000, 0.1);
        const avgSpeed = bytes / dt;
        const speed = formatFileSize(avgSpeed || 0);
        return { color: colors.accent, label: speed, icon: "arrow-down", statusText: "下载中" };
      case "paused":
        return { color: "#888", label: "已暂停", icon: "pause", statusText: "暂停" };
      case "queued":
        return { color: "#A855F7", label: "排队中", icon: "clock-outline", statusText: "队列中" };
      case "error":
        return {
          color: colors.danger || "#FF6B6B",
          label: "下载失败",
          icon: "alert-circle-outline",
          statusText: "错误"
        };
      default:
        return { color: "#444", label: "未知", icon: "help", statusText: "未知" };
    }
  };

  const config = getStatusConfig();
  const progressPercent = Math.round(item.progress);

  // Layout Constants for sliding rail
  const RAIL_WIDTH = 90;
  const THUMB_WIDTH = 44;
  const TRAVEL_DIST = RAIL_WIDTH - THUMB_WIDTH;

  const thumbTranslateX = slideAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, TRAVEL_DIST]
  });

  const shimmerTranslateX = shimmerAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-100, 100]
  });

  return (
    <View
      style={[
        localStyles.downloadRow,
        { overflow: "hidden", padding: 0, borderWidth: 0, backgroundColor: "#111" },
        isError && { borderColor: "rgba(255, 107, 107, 0.3)", borderWidth: 1 },
      ]}
    >
      {/* --- BACKGROUND PROGRESS LAYER --- */}
      <View
        style={{
          position: "absolute",
          top: 0, bottom: 0, left: 0,
          width: `${item.progress}%`,
          backgroundColor: isError ? (colors.danger || "#FF6B6B") : config.color,
          opacity: isDownloading ? 0.2 : 0.1,
          zIndex: 0,
          overflow: "hidden"
        }}
      >
        {/* Shimmer Effect (Only when downloading) */}
        {isDownloading && (
          <Animated.View
            style={{
              position: "absolute",
              top: 0, bottom: 0,
              left: 0,
              right: 0,
              transform: [{ translateX: shimmerTranslateX }]
            }}
          >
            <ExpoLinearGradient
              colors={["transparent", "transparent", "rgba(255,255,255,0.5)", "transparent", "transparent"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              locations={[0, 0.3, 0.5, 0.7, 1]}
              style={{ flex: 1 }}
            />
          </Animated.View>
        )}
      </View>

      {/* --- CONTENT CONTAINER --- */}
      <View style={{ flexDirection: "row", alignItems: "center", padding: 12, zIndex: 1 }}>

        {/* Icon / Cover Area */}
        <View style={localStyles.rowIconContainer}>
          {item.cover ? (
            <View style={{ width: "100%", height: "100%", backgroundColor: "#222", borderRadius: 8, overflow: "hidden" }}>
              <ExpoImage
                source={{ uri: item.cover }}
                style={{ width: "100%", height: "100%" }}
                contentFit="cover"
                transition={200}
              />
            </View>
          ) : (
            <View style={[
              localStyles.fallbackIcon,
              { backgroundColor: isError ? "rgba(255, 107, 107, 0.1)" : "rgba(255,255,255,0.05)" }
            ]}>
              <MaterialCommunityIcons
                name="movie-outline"
                size={24}
                color={isError ? (colors.danger || "#FF6B6B") : (isPaused ? "#444" : colors.accent)}
              />
            </View>
          )}
          {isDownloading && (
            <View style={localStyles.statusBadge}>
              <MaterialCommunityIcons name="arrow-down" size={10} color="#000" />
            </View>
          )}
        </View>

        {/* Content Area */}
        <View style={{ flex: 1, marginRight: 15, justifyContent: "center" }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 4 }}>
            <Text style={[localStyles.rowTitle, isPaused && { color: "#888" }]} numberOfLines={1}>
              {item.title}
            </Text>
          </View>

          {/* Combined Meta & Status Info */}
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              {isDownloading ? (
                <Text style={{ color: colors.accent, fontSize: 12, fontWeight: "bold", fontFamily: "monospace" }}>
                  {config.label}
                </Text>
              ) : (
                <Text style={{ color: config.color, fontSize: 11, fontWeight: "bold" }}>
                  {config.statusText}
                </Text>
              )}
              <Text style={{ color: "#666", fontSize: 11 }}>|</Text>
              <Text style={{ color: "#888", fontSize: 11 }}>{formatFileSize(item.totalBytes)}</Text>
            </View>

            <Text style={{
              color: isDownloading ? colors.accent : (isPaused ? "#666" : "#EEE"),
              fontSize: 14,
              fontWeight: "900",
              opacity: isDownloading ? 1 : 0.5
            }}>
              {progressPercent}%
            </Text>
          </View>
        </View>

        {/* Sliding Action Rail */}
        <View style={{
          width: RAIL_WIDTH,
          height: 40,
          borderRadius: 20,
          backgroundColor: "rgba(0,0,0,0.3)",
          justifyContent: "center",
          borderWidth: 1,
          borderColor: "rgba(255,255,255,0.1)",
          overflow: "hidden"
        }}>

          {/* Delete Button (Fixed on the Right) */}
          <Pressable
            onPress={() => onRemove(item.id)}
            style={{
              position: "absolute",
              right: 0,
              width: THUMB_WIDTH,
              height: "100%",
              alignItems: "center",
              justifyContent: "center",
              zIndex: 1
            }}
          >
            <MaterialCommunityIcons name="trash-can-outline" size={20} color={colors.danger || "#FF6B6B"} />
          </Pressable>

          {/* The Sliding Thumb */}
          <Animated.View style={{
            width: THUMB_WIDTH,
            height: "100%",
            borderRadius: 20,
            backgroundColor: isError ? (colors.danger || "#FF6B6B") : (isDownloading ? colors.accent : "#333"),
            transform: [{ translateX: thumbTranslateX }],
            zIndex: 10,
            borderWidth: 2,
            borderColor: "#111",
            shadowColor: "#000",
            shadowOffset: { width: 0, height: 2 },
            shadowOpacity: 0.5,
            shadowRadius: 3,
            elevation: 3
          }}>
            <Pressable
              style={{ flex: 1, alignItems: "center", justifyContent: "center" }}
              onPress={() => {
                if (isError || isPaused || isWaiting) {
                  onResume(item.id);
                } else {
                  onPause(item.id);
                }
              }}
            >
              <MaterialCommunityIcons
                name={isError ? "refresh" : (isDownloading ? "pause" : "play")}
                size={20}
                color={isDownloading ? "#000" : "#FFF"}
              />
            </Pressable>
          </Animated.View>

        </View>
      </View>
    </View>
  );
};

// ============ COMPLETED CARD COMPONENT ============
const CompletedGridCard = ({ item, colors, onPress, onDelete }: any) => (
  <View style={[localStyles.libCard, { backgroundColor: colors.surface }]}>
    <Pressable style={{ flex: 1 }} onPress={() => onPress(item)}>
      <View
        style={[
          localStyles.libCardThumb,
          { backgroundColor: colors.surfaceMuted },
        ]}
      >
        <MaterialCommunityIcons
          name="movie-outline"
          size={32}
          color={colors.textSecondary}
        />
        <Text
          style={[
            localStyles.durationBadge,
            { backgroundColor: "rgba(0,0,0,0.75)" },
          ]}
        >
          {formatDuration(item.duration)}
        </Text>
        {/* 分区标签 */}
        {item.tname && (
          <View
            style={{
              position: "absolute",
              top: 4,
              right: 4,
              backgroundColor: "rgba(0,0,0,0.6)",
              paddingHorizontal: 6,
              paddingVertical: 2,
              borderRadius: 3,
            }}
          >
            <Text style={{ color: "#FFF", fontSize: 9 }}>{item.tname}</Text>
          </View>
        )}
      </View>
      <Text
        style={[localStyles.libCardTitle, { color: colors.textPrimary }]}
        numberOfLines={2}
      >
        {item.title}
      </Text>
      <Text style={[localStyles.libCardMeta, { color: colors.textSecondary }]}>
        {formatFileSize(item.bytes)} • {formatTimeAgo(item.downloadedAt)}
      </Text>
    </Pressable>
    <View style={{ flexDirection: "row", gap: 8, marginTop: 8 }}>
      <Pressable
        style={[
          localStyles.cardActionBtn,
          { backgroundColor: colors.surfaceMuted },
        ]}
        onPress={() => onDelete(item.id)}
      >
        <MaterialCommunityIcons
          name="delete-outline"
          size={16}
          color={colors.textSecondary}
        />
      </Pressable>
    </View>
  </View>
);

// ============ SUB SIDEBAR COMPONENT ============
const SubSidebarItem = ({
  active,
  onPress,
  icon,
  label,
  count,
  colors,
}: any) => (
  <Pressable
    style={[
      localStyles.subSidebarBtn,
      active && { backgroundColor: colors.surfaceMuted },
    ]}
    onPress={onPress}
  >
    <View
      style={[
        localStyles.subSidebarIconWrap,
        { backgroundColor: colors.surface },
      ]}
    >
      <MaterialCommunityIcons
        name={icon}
        size={20}
        color={active ? colors.accent : colors.textSecondary}
      />
    </View>
    <Text
      style={[
        localStyles.subSidebarBtnText,
        { color: active ? colors.textPrimary : colors.textSecondary },
      ]}
    >
      {label}
    </Text>
    {count !== undefined && count > 0 && (
      <View
        style={[
          localStyles.subSidebarBadge,
          { backgroundColor: colors.accent },
        ]}
      >
        <Text style={localStyles.subSidebarBadgeText}>{count}</Text>
      </View>
    )}
  </Pressable>
);

// ============ AVAILABLE VIDEO CARD ============
const AvailableVideoCard = ({ item, colors, onAdd, isAdded }: any) => (
  <View
    style={[
      localStyles.downloadRow,
      { backgroundColor: colors.surface, borderColor: colors.borderSoft },
    ]}
  >
    <View
      style={[
        localStyles.rowIconContainer,
        { backgroundColor: colors.surfaceMuted, marginRight: 12 },
      ]}
    >
      <MaterialCommunityIcons
        name="play-circle"
        size={22}
        color={colors.accent}
      />
    </View>

    <View style={{ flex: 1 }}>
      <Text
        style={[localStyles.rowTitle, { color: colors.textPrimary }]}
        numberOfLines={1}
      >
        {item.title}
      </Text>
      <Text style={[localStyles.rowMetaText, { marginTop: 4 }]}>
        {item.upName} • {formatDuration(item.duration)}
      </Text>
    </View>

    <Pressable
      style={[
        localStyles.addBtn,
        {
          backgroundColor: isAdded ? colors.surfaceMuted : colors.accent,
          opacity: isAdded ? 0.6 : 1,
        },
      ]}
      onPress={() => !isAdded && onAdd(item)}
      disabled={isAdded}
    >
      <MaterialCommunityIcons
        name={isAdded ? "check" : "download"}
        size={18}
        color={isAdded ? colors.textSecondary : "#000"}
      />
      <Text
        style={[
          localStyles.addBtnText,
          { color: isAdded ? colors.textSecondary : "#000" },
        ]}
      >
        {isAdded ? "已添加" : "下载"}
      </Text>
    </Pressable>
  </View>
);

// ============ MAIN SCREEN ============
type Props = {
  offline?: boolean;
};

type CategoryId = "dashboard" | "library" | "available";

export default function DownloadScreen({ offline = false }: Props) {
  const colors = useColors();
  const { openVideo } = useGlobalPlayerActions();
  const { settings } = useSettings();

  const [activeTab, setActiveTab] = useState<CategoryId>("dashboard");
  const [downloadedVideos, setDownloadedVideos] = useState<
    DownloadedVideoItem[]
  >([]);
  const [downloadTasks, setDownloadTasks] = useState<DownloadTask[]>([]);
  const [availableVideos, setAvailableVideos] = useState<VideoCard[]>([]);
  const [diskSpace, setDiskSpace] = useState<{
    total: number;
    free: number;
  } | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedZoneTid, setSelectedZoneTid] = useState(-1); // -1 表示"全部"

  // 过滤后的下载库视频
  const filteredCompletedTasks = useMemo(() => {
    let tasks = [...downloadedVideos];

    // 搜索过滤
    if (searchQuery.trim().length > 0) {
      const query = searchQuery.toLowerCase();
      tasks = tasks.filter(
        (v) =>
          v.title.toLowerCase().includes(query) ||
          (v.upName && v.upName.toLowerCase().includes(query)),
      );
    }

    // 分区过滤
    if (selectedZoneTid !== -1) {
      tasks = tasks.filter((v) => {
        const tid = v.tid ?? 0;
        const hasValidTname = v.tname && v.tname.length > 0;

        // 判断是否为未分类视频
        let isNoZone = false;
        if (!hasValidTname && tid <= 0) {
          isNoZone = true;
        } else if (tid > 0) {
          const mainZone = MAIN_ZONES.find((z) => z.tid === tid);
          const info = !mainZone ? getZoneInfo(tid) : null;
          if (!mainZone && !info?.main) {
            isNoZone = true;
          }
        }

        // 如果选中的是"其他"分区（tid=0），只显示未分类视频
        if (selectedZoneTid === 0) {
          return isNoZone;
        }

        // 如果是未分类视频，不匹配任何正常分区
        if (isNoZone) {
          return false;
        }

        // 正常分区匹配
        if (tid === selectedZoneTid) return true;
        const info = getZoneInfo(tid);
        return info?.main.tid === selectedZoneTid;
      });
    }

    return tasks;
  }, [downloadedVideos, searchQuery, selectedZoneTid]);

  // 获取有下载内容的分区列表
  const availableZones = useMemo(() => {
    const zones = new Map<number, string>(); // tid -> name
    let hasNoZone = false; // 是否有未分类视频

    for (const v of downloadedVideos) {
      const tid = v.tid ?? 0;
      const hasValidTname = v.tname && v.tname.length > 0;

      // 判断是否为未分类：没有有效tid和tname，或者tid无法映射到已知分区
      let isNoZone = false;

      if (!hasValidTname && tid <= 0) {
        // 完全没有分区信息
        isNoZone = true;
      } else if (tid > 0) {
        // 有tid，检查是否能映射到已知分区
        const mainZone = MAIN_ZONES.find((z) => z.tid === tid);
        const info = !mainZone ? getZoneInfo(tid) : null;

        if (!mainZone && !info?.main) {
          // tid存在但无法映射，归类为"其他"
          isNoZone = true;
        }
      }

      if (isNoZone) {
        hasNoZone = true;
        continue;
      }

      // 如果不是未分类，添加到对应的分区
      if (tid > 0) {
        const mainZone = MAIN_ZONES.find((z) => z.tid === tid);
        if (mainZone) {
          zones.set(mainZone.tid, mainZone.name);
        } else {
          const info = getZoneInfo(tid);
          if (info?.main) {
            zones.set(info.main.tid, info.main.name);
          }
        }
      }
      // 备用：使用 tname 匹配
      else if (hasValidTname) {
        const mainZone = MAIN_ZONES.find(
          (z) => z.name === v.tname || z.code === v.tname,
        );
        if (mainZone) {
          zones.set(mainZone.tid, mainZone.name);
        }
      }
    }

    // 返回按 tid 排序的数组
    const result = Array.from(zones.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([tid, name]) => ({ tid, name }));

    // 如果有未分类视频，添加"其他"选项（使用 0 作为特殊 tid）
    if (hasNoZone) {
      result.push({ tid: 0, name: "其他" });
    }

    return result;
  }, [downloadedVideos]);

  // 下载库总大小
  const totalLibrarySize = useMemo(() => {
    return filteredCompletedTasks.reduce((sum, v) => sum + (v.bytes || 0), 0);
  }, [filteredCompletedTasks]);

  // 清理缓存
  const handleClearCache = useCallback(async () => {
    Alert.alert("清理缓存", "确定要删除所有已下载视频吗？此操作不可恢复。", [
      { text: "取消", style: "cancel" },
      {
        text: "删除全部",
        style: "destructive",
        onPress: async () => {
          for (const v of downloadedVideos) {
            await removeDownloadedItem(v.bvid);
          }
        },
      },
    ]);
  }, [downloadedVideos]);

  // 加载数据
  const loadData = useCallback(async () => {
    let downloaded = [] as DownloadedVideoItem[];
    let tasks = [] as DownloadTask[];

    try {
      const st = await getDownloadsState();
      downloaded = st.downloaded || [];
      tasks = st.tasks || [];
      setDownloadedVideos(downloaded);
      setDownloadTasks(tasks);
      console.debug?.("[DownloadScreen] loadData tasks", tasks.length);
    } catch {
      setDownloadedVideos([]);
      setDownloadTasks([]);
    }

    if (!offline) {
      try {
        const videos = await fetchPopularVideos(1, 20);
        setAvailableVideos(videos);
      } catch (e) {
        console.warn("[DownloadScreen] load available videos failed:", e);
      }
    }

    // 获取磁盘空间信息（仅 Android）
    try {
      const freeSpace = await RNFS.getFSInfo();
      const totalSpace = freeSpace.totalSpace || 0;
      const freeSpaceBytes = freeSpace.freeSpace || 0;

      if (totalSpace > 0) {
        setDiskSpace({
          total: totalSpace,
          free: freeSpaceBytes,
        });
      } else {
        const estimatedTotal = 32 * 1024 * 1024 * 1024; // 假设 32GB
        const usedBytes = downloaded.reduce(
          (acc, v) => acc + (v.bytes || 0),
          0,
        );
        setDiskSpace({
          total: estimatedTotal,
          free: estimatedTotal - usedBytes,
        });
      }
    } catch (e) {
      console.warn("[DownloadScreen] get disk space failed:", e);
      const estimatedTotal = 32 * 1024 * 1024 * 1024;
      const usedBytes = downloaded.reduce((acc, v) => acc + (v.bytes || 0), 0);
      setDiskSpace({
        total: estimatedTotal,
        free: estimatedTotal - usedBytes,
      });
    }
  }, [offline]);

  useEffect(() => {
    loadData();
    const sub = DeviceEventEmitter.addListener(
      DOWNLOADS_CHANGED_EVENT,
      (next: any) => {
        setDownloadedVideos(
          Array.isArray(next?.downloaded) ? next.downloaded : [],
        );
        setDownloadTasks(Array.isArray(next?.tasks) ? next.tasks : []);
      },
    );
    return () => sub.remove();
  }, [loadData]);

  // 高对比度颜色池 - 精心挑选的易分辨颜色
  const DISTINCT_COLORS = [
    "#FF6B6B", // 红色
    "#4ECDC4", // 青色
    "#FFD93D", // 黄色
    "#A855F7", // 紫色
    "#FF8C42", // 橙色
    "#6BCF7F", // 绿色
    "#4E9CFF", // 蓝色
    "#FF6B9D", // 粉红
    "#F59E0B", // 琥珀色
    "#84CC16", // 青柠绿
    "#EC4899", // 玫瑰红
    "#8B5CF6", // 紫罗兰
    "#14B8A6", // 青绿色
    "#F97316", // 橙红色
    "#10B981", // 翠绿色
    "#3B82F6", // 天蓝色
    "#EF4444", // 鲜红色
    "#22D3EE", // 青蓝色
    "#FBBF24", // 金黄色
    "#A78BFA", // 淡紫色
    "#34D399", // 薄荷绿
    "#FB923C", // 浅橙色
    "#60A5FA", // 浅蓝色
    "#F472B6", // 粉色
  ];

  // 为分区分配颜色的缓存
  const zoneColorCache = useRef<Map<number, string>>(new Map());

  // 专区颜色映射 - 确保每个分区都有唯一且易分辨的颜色
  const getTidColor = useCallback((tid: number): string => {
    // "其他"分区固定为灰色
    if (tid === 0) {
      return "#888888";
    }

    // 检查缓存
    if (zoneColorCache.current.has(tid)) {
      return zoneColorCache.current.get(tid)!;
    }

    // 获取已使用的颜色
    const usedColors = new Set(Array.from(zoneColorCache.current.values()));

    // 从颜色池中找到第一个未使用的颜色
    let color = DISTINCT_COLORS.find((c) => !usedColors.has(c));

    // 如果颜色池用完了，使用基于 tid 的哈希生成颜色
    if (!color) {
      const hue = (tid * 137.508) % 360; // 黄金角度分布
      const saturation = 65 + (tid % 20); // 65-85%
      const lightness = 55 + (tid % 15); // 55-70%
      color = `hsl(${hue}, ${saturation}%, ${lightness}%)`;
    }

    // 缓存颜色
    zoneColorCache.current.set(tid, color);
    return color;
  }, []);

  // 按专区分组的统计数据（只统计已下载部分）- 按视频数量占比
  const statsByTid = useMemo(() => {
    const result: Record<
      string,
      { count: number; label: string; color: string }
    > = {};

    // 已下载视频按专区统计
    for (const v of downloadedVideos) {
      const tid = v.tid ?? 0;
      const hasValidTname = v.tname && v.tname.length > 0;
      let mainTid: number;
      let mainZoneName: string;

      // 判断是否为未分类并获取主分区信息
      if (!hasValidTname && tid <= 0) {
        // 完全没有分区信息
        mainTid = 0;
        mainZoneName = "其他";
      } else if (tid > 0) {
        // 有tid，尝试获取主分区
        const mainZone = MAIN_ZONES.find((z) => z.tid === tid);
        if (mainZone) {
          // 是主分区
          mainTid = mainZone.tid;
          mainZoneName = mainZone.name;
        } else {
          // 可能是子分区，查找映射
          const info = getZoneInfo(tid);
          if (info?.main) {
            mainTid = info.main.tid;
            mainZoneName = info.main.name;
          } else {
            // 无法映射，归类为"其他"
            mainTid = 0;
            mainZoneName = "其他";
          }
        }
      } else {
        // tid <= 0 但有 tname，尝试通过 tname 匹配
        const mainZone = MAIN_ZONES.find(
          (z) => z.name === v.tname || z.code === v.tname,
        );
        if (mainZone) {
          mainTid = mainZone.tid;
          mainZoneName = mainZone.name;
        } else {
          mainTid = 0;
          mainZoneName = "其他";
        }
      }

      const key = String(mainTid);

      if (!result[key]) {
        result[key] = {
          count: 0,
          label: mainZoneName,
          color: getTidColor(mainTid),
        };
      }
      result[key].count += 1;
    }

    return result;
  }, [downloadedVideos, downloadTasks, getTidColor]);

  // 预分配空间统计
  const preallocatedBytes = useMemo(() => {
    let bytes = 0;
    for (const t of downloadTasks) {
      if (
        t.status === "downloading" &&
        typeof t.preallocatedBytes === "number"
      ) {
        const downloaded =
          typeof t.totalBytes === "number"
            ? (t.totalBytes *
                (typeof t.progress === "number" ? t.progress : 0)) /
              100
            : 0;
        const remaining = t.preallocatedBytes - downloaded;
        if (remaining > 0) {
          bytes += remaining;
        }
      }
    }
    return bytes;
  }, [downloadTasks]);

  // 磁盘统计（总空间、已用、可用，包含预分配空间）
  const diskStats = useMemo(() => {
    let usedBytes = 0;

    // 已下载视频
    for (const v of downloadedVideos) {
      usedBytes += v.bytes || 0;
    }

    // 下载中任务已下载部分
    for (const t of downloadTasks) {
      if (t.status === "downloading" && typeof t.totalBytes === "number") {
        const downloaded =
          (t.totalBytes * (typeof t.progress === "number" ? t.progress : 0)) /
          100;
        usedBytes += downloaded;
      }
    }

    const totalSpace = diskSpace?.total;
    const freeSpace =
      diskSpace?.free ??
      (totalSpace ? totalSpace - usedBytes - preallocatedBytes : null);

    return {
      usedSpace: usedBytes,
      preallocatedSpace: preallocatedBytes,
      totalSpace:
        totalSpace ??
        Math.max(usedBytes + preallocatedBytes + (freeSpace ?? 0), 1),
      freeSpace: freeSpace ?? 0,
    };
  }, [downloadedVideos, downloadTasks, diskSpace, preallocatedBytes]);

  // 饼图/方格分布 - 显示专区视频数量占比
  const donutSegments = useMemo(() => {
    const entries = Object.entries(statsByTid).filter(([, v]) => v.count > 0);
    const total = entries.reduce((sum, [, v]) => sum + v.count, 0);
    if (total <= 0) return [];

    const segments: { percent: number; color: string; label: string }[] = [];

    for (const [, v] of entries) {
      segments.push({
        percent: v.count / total,
        color: v.color,
        label: v.label,
      });
    }

    return segments.sort((a, b) => b.percent - a.percent); // 按占比排序
  }, [statsByTid]);

  const squares: string[] = useMemo(() => {
    const arr: string[] = [];
    donutSegments.forEach((seg) => {
      const count = Math.max(1, Math.round(seg.percent * 100));
      for (let i = 0; i < count; i++) arr.push(seg.color);
    });
    // 保证 100 格，剩余用背景色填充
    while (arr.length < 100) arr.push("#222");
    return arr.slice(0, 100);
  }, [donutSegments]);

  const activeTasks = downloadTasks.filter((t) => t.status !== "completed");
  const completedTasks = downloadedVideos;

  // 轮询高亮索引
  const [activeZoneIndex, setActiveZoneIndex] = useState(0);

  useEffect(() => {
    if (donutSegments.length <= 0) return;
    const timer = setInterval(() => {
      setActiveZoneIndex((prev) => (prev + 1) % donutSegments.length);
    }, 3000);
    return () => clearInterval(timer);
  }, [donutSegments.length]);

  // 操作函数
  const handlePause = useCallback(async (taskId: string) => {
    await pauseDownload(taskId);
  }, []);

  const handleResume = useCallback(async (taskId: string) => {
    await resumeDownload(taskId);
  }, []);

  const handleRemoveTask = useCallback(async (taskId: string) => {
    Alert.alert("确认删除", "确定要删除此下载任务吗？", [
      { text: "取消", style: "cancel" },
      {
        text: "删除",
        style: "destructive",
        onPress: async () => {
          await removeDownloadTask(taskId);
        },
      },
    ]);
  }, []);

  const handlePlayVideo = useCallback(
    (item: DownloadedVideoItem) => {
      openVideo(downloadedToVideoCard(item));
    },
    [openVideo],
  );

  const handleDeleteDownloaded = useCallback(async (bvid: string) => {
    Alert.alert("确认删除", "确定要删除此已下载的视频吗？", [
      { text: "取消", style: "cancel" },
      {
        text: "删除",
        style: "destructive",
        onPress: async () => {
          await removeDownloadedItem(bvid);
        },
      },
    ]);
  }, []);

  const handleAddToDownload = useCallback(
    async (video: VideoCard) => {
      if (offline) return;
      try {
        const audioId = settings.audioQuality || 30280;
        await enqueueDownload(video, { qn: 80, audioId });
        setActiveTab("dashboard");
      } catch (e: any) {
        if (e.message?.includes("空间不足")) {
          Alert.alert("无法下载", e.message);
        } else {
          Alert.alert("下载失败", e.message || "添加下载任务失败");
        }
      }
    },
    [offline, settings.audioQuality],
  );

  // 检查视频是否已在下载队列或已下载
  const isVideoAdded = useCallback(
    (bvid: string) => {
      return (
        downloadTasks.some((t) => t.bvid === bvid) ||
        downloadedVideos.some((d) => d.bvid === bvid)
      );
    },
    [downloadTasks, downloadedVideos],
  );

  return (
    <View
      style={[localStyles.libWrapper, { backgroundColor: colors.background }]}
    >
      {/* 侧边栏 */}
      <View
        style={[
          localStyles.subSidebar,
          {
            backgroundColor: colors.background,
            borderRightColor: colors.borderSoft,
          },
        ]}
      >
        <Text
          style={[
            localStyles.subSidebarHeader,
            { color: colors.textSecondary },
          ]}
        >
          下载管理
        </Text>
        <SubSidebarItem
          active={activeTab === "dashboard"}
          onPress={() => setActiveTab("dashboard")}
          icon="view-dashboard-outline"
          label="控制台"
          count={activeTasks.length}
          colors={colors}
        />
        <SubSidebarItem
          active={activeTab === "library"}
          onPress={() => setActiveTab("library")}
          icon="check-circle-outline"
          label="下载库"
          colors={colors}
        />
        {!offline && (
          <SubSidebarItem
            active={activeTab === "available"}
            onPress={() => setActiveTab("available")}
            icon="plus-circle-outline"
            label="添加下载"
            colors={colors}
          />
        )}
        <View style={{ marginTop: "auto", paddingBottom: 40 }} />
      </View>

      {/* 主内容区 */}
      <View
        style={[
          localStyles.libContainer,
          { backgroundColor: colors.background },
        ]}
      >
        <ScrollView
          contentContainerStyle={[localStyles.libContent, { paddingTop: 30 }]}
          showsVerticalScrollIndicator={false}
        >
          {activeTab === "dashboard" && (
            <View>
              <View
                style={{
                  flexDirection: "row",
                  gap: 15,
                  marginBottom: 25,
                  alignItems: "flex-start",
                }}
              >
                {/* DISK SECTION */}
                <View
                  style={{ width: 320, paddingVertical: 20, paddingLeft: 5 }}
                >
                  <View style={{ marginBottom: 18 }}>
                    <Text
                      style={{
                        color: colors.textSecondary,
                        fontSize: 10,
                        letterSpacing: 1,
                        marginBottom: 2,
                        fontWeight: "bold",
                      }}
                    >
                      磁盘架构
                    </Text>
                    <View
                      style={{
                        flexDirection: "row",
                        justifyContent: "space-between",
                        alignItems: "baseline",
                      }}
                    >
                      <Text
                        style={{
                          color: colors.textPrimary,
                          fontSize: 24,
                          fontWeight: "900",
                        }}
                      >
                        {formatFileSize(diskStats.usedSpace)}{" "}
                        <Text
                          style={{ fontSize: 12, color: colors.textSecondary }}
                        >
                          已用
                        </Text>
                      </Text>
                      <Text
                        style={{
                          color: colors.textSecondary,
                          fontSize: 12,
                          fontWeight: "bold",
                        }}
                      >
                        {formatFileSize(diskStats.freeSpace)}{" "}
                        <Text style={{ fontSize: 9, color: "#444" }}>可用</Text>
                      </Text>
                    </View>
                  </View>
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      marginBottom: 22,
                    }}
                  >
                    {/* Donut */}
                    <View style={{ width: 70, height: 70, marginRight: 20 }}>
                      <Svg height="70" width="70" viewBox="0 0 70 70">
                        <Circle
                          cx="35"
                          cy="35"
                          r="28"
                          stroke={colors.surfaceMuted}
                          strokeWidth="6"
                          fill="none"
                        />
                        {(() => {
                          const circumference = 2 * Math.PI * 28;
                          let offset = 0;
                          return donutSegments.map((seg, index) => {
                            const isActive = index === activeZoneIndex;
                            const dashLen =
                              seg.percent * circumference - 6 * 1.2;
                            const rotation = offset * 360 - 90 + 4;
                            offset += seg.percent;
                            return (
                              <Circle
                                key={index}
                                cx="35"
                                cy="35"
                                r="28"
                                stroke={seg.color}
                                strokeWidth={6}
                                strokeDasharray={`${Math.max(1, dashLen)} ${circumference}`}
                                strokeLinecap="round"
                                fill="none"
                                transform={`rotate(${rotation}, 35, 35)`}
                                opacity={isActive ? 1 : 0.3}
                              />
                            );
                          });
                        })()}
                      </Svg>
                      <View
                        style={{
                          position: "absolute",
                          top: 0,
                          left: 0,
                          right: 0,
                          bottom: 0,
                          justifyContent: "center",
                          alignItems: "center",
                        }}
                      >
                        {donutSegments.length > 0 ? (
                          <>
                            <Text
                              style={{
                                color:
                                  donutSegments[activeZoneIndex]?.color ??
                                  colors.textPrimary,
                                fontSize: 12,
                                fontWeight: "900",
                              }}
                            >
                              {(
                                (donutSegments[activeZoneIndex]?.percent ?? 0) *
                                100
                              ).toFixed(0)}
                              %
                            </Text>
                            <Text
                              style={{
                                color: colors.textSecondary,
                                fontSize: 9,
                                marginTop: 2,
                              }}
                              numberOfLines={1}
                            >
                              {donutSegments[activeZoneIndex]?.label}
                            </Text>
                          </>
                        ) : (
                          <Text
                            style={{
                              color: colors.textPrimary,
                              fontSize: 12,
                              fontWeight: "900",
                            }}
                          >
                            0%
                          </Text>
                        )}
                      </View>
                    </View>
                    {/* Grid */}
                    <View
                      style={{
                        width: 200,
                        flexDirection: "row",
                        flexWrap: "wrap",
                        gap: 2,
                      }}
                    >
                      {squares.slice(0, 100).map((color, i) => (
                        <View
                          key={i}
                          style={{
                            width: 8,
                            height: 8,
                            backgroundColor: color,
                            borderRadius: 1.5,
                          }}
                        />
                      ))}
                    </View>
                  </View>
                  <View
                    style={{ flexDirection: "row", gap: 12, flexWrap: "wrap" }}
                  >
                    {donutSegments.map((item) => (
                      <View
                        key={item.label}
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 4,
                        }}
                      >
                        <View
                          style={{
                            width: 4,
                            height: 4,
                            borderRadius: 1,
                            backgroundColor: item.color,
                          }}
                        />
                        <Text
                          style={{
                            color: colors.textSecondary,
                            fontSize: 10,
                            fontWeight: "bold",
                          }}
                        >
                          {item.label}
                        </Text>
                      </View>
                    ))}
                  </View>
                </View>

                {/* DOWNLOAD TASKS SECTION */}
                <View
                  style={{ flex: 1, paddingVertical: 10, paddingRight: 20 }}
                >
                  <View
                    style={{
                      flexDirection: "row",
                      justifyContent: "space-between",
                      alignItems: "flex-end",
                      marginBottom: 15,
                    }}
                  >
                    <View>
                      <Text
                        style={{
                          color: colors.textSecondary,
                          fontSize: 10,
                          letterSpacing: 1,
                          marginBottom: 2,
                          fontWeight: "bold",
                        }}
                      >
                        实时速率
                      </Text>
                      <Text
                        style={{
                          color: colors.textSecondary,
                          fontSize: 12,
                          fontWeight: "bold",
                        }}
                      >
                        MB/s
                      </Text>
                    </View>
                    <View
                      style={{
                        backgroundColor: `${colors.accent}20`,
                        paddingHorizontal: 8,
                        paddingVertical: 4,
                        borderRadius: 6,
                      }}
                    >
                      <Text
                        style={{
                          color: colors.accent,
                          fontSize: 10,
                          fontWeight: "bold",
                        }}
                      >
                        {activeTasks.length} 项下载
                      </Text>
                    </View>
                  </View>
                  <SpeedLineChart
                    mini
                    colors={colors}
                    downloadTasks={downloadTasks}
                  />
                </View>
              </View>

              {/* 活动下载列表 */}
              <View style={{ marginTop: 10 }}>
                <View
                  style={{
                    flexDirection: "row",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginBottom: 20,
                    paddingHorizontal: 10,
                  }}
                >
                  <Text
                    style={{
                      color: colors.textPrimary,
                      fontSize: 18,
                      fontWeight: "bold",
                    }}
                  >
                    正在下载
                  </Text>
                  <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
                    {activeTasks.length} 个任务运行中
                  </Text>
                </View>
                <View style={localStyles.listLayout}>
                  {activeTasks.map((item) => (
                    <ActiveDownloadRow
                      key={item.id}
                      item={item}
                      colors={colors}
                      onPause={handlePause}
                      onResume={handleResume}
                      onRemove={handleRemoveTask}
                    />
                  ))}
                  {activeTasks.length === 0 && (
                    <View style={{ padding: 40, alignItems: "center" }}>
                      <MaterialCommunityIcons
                        name="download-off-outline"
                        size={48}
                        color={colors.surfaceMuted}
                      />
                      <Text
                        style={{ color: colors.textSecondary, marginTop: 10 }}
                      >
                        暂无活动任务
                      </Text>
                    </View>
                  )}
                </View>
              </View>
            </View>
          )}

          {activeTab === "library" && (
            <View>
              {/* 搜索栏 */}
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  marginBottom: 16,
                  gap: 12,
                }}
              >
                <View
                  style={{
                    flex: 1,
                    flexDirection: "row",
                    alignItems: "center",
                    backgroundColor: colors.surface,
                    borderRadius: 12,
                    paddingHorizontal: 12,
                    height: 40,
                  }}
                >
                  <MaterialCommunityIcons
                    name="magnify"
                    size={18}
                    color={colors.textSecondary}
                  />
                  <TextInput
                    style={{
                      flex: 1,
                      marginLeft: 8,
                      color: colors.textPrimary,
                      fontSize: 14,
                    }}
                    placeholder="搜索下载内容"
                    placeholderTextColor={colors.textSecondary}
                    value={searchQuery}
                    onChangeText={setSearchQuery}
                  />
                  {searchQuery.length > 0 && (
                    <Pressable onPress={() => setSearchQuery("")}>
                      <MaterialCommunityIcons
                        name="close-circle"
                        size={16}
                        color={colors.textSecondary}
                      />
                    </Pressable>
                  )}
                </View>
              </View>

              {/* 分区筛选 */}
              <View
                style={{
                  flexDirection: "row",
                  gap: 8,
                  marginBottom: 20,
                  flexWrap: "wrap",
                }}
              >
                <Pressable
                  style={[
                    localStyles.zoneChip,
                    selectedZoneTid === -1
                      ? { backgroundColor: colors.accent }
                      : { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.borderSoft },
                  ]}
                  onPress={() => setSelectedZoneTid(-1)}
                >
                  <Text
                    style={[
                      localStyles.zoneChipText,
                      selectedZoneTid === -1 ? { color: "#000" } : { color: colors.textSecondary },
                    ]}
                  >
                    全部
                  </Text>
                </Pressable>
                {availableZones.map((zone) => (
                  <Pressable
                    key={zone.tid}
                    style={[
                      localStyles.zoneChip,
                      selectedZoneTid === zone.tid
                        ? { backgroundColor: getTidColor(zone.tid) }
                        : { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.borderSoft },
                    ]}
                    onPress={() => setSelectedZoneTid(zone.tid)}
                  >
                    <Text
                      style={[
                        localStyles.zoneChipText,
                        selectedZoneTid === zone.tid ? { color: zone.tid === 0 ? "#FFF" : "#000" } : { color: colors.textSecondary },
                      ]}
                    >
                      {zone.name}
                    </Text>
                  </Pressable>
                ))}
              </View>

              {/* 存储信息 */}
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: 16,
                  paddingHorizontal: 4,
                }}
              >
                <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
                  共 {filteredCompletedTasks.length} 个视频 •{" "}
                  {formatFileSize(totalLibrarySize)}
                </Text>
                <Pressable
                  style={{ flexDirection: "row", alignItems: "center", gap: 4 }}
                  onPress={handleClearCache}
                >
                  <MaterialCommunityIcons
                    name="trash-can-outline"
                    size={14}
                    color={colors.danger || "#FF6B6B"}
                  />
                  <Text
                    style={{ color: colors.danger || "#FF6B6B", fontSize: 12 }}
                  >
                    清理缓存
                  </Text>
                </Pressable>
              </View>

              {/* 视频网格 */}
              <View style={localStyles.gridLayout}>
                {filteredCompletedTasks.map((item) => (
                  <CompletedGridCard
                    key={item.bvid}
                    item={item}
                    colors={colors}
                    onPress={handlePlayVideo}
                    onDelete={handleDeleteDownloaded}
                  />
                ))}
              </View>
              {filteredCompletedTasks.length === 0 && (
                <Text
                  style={[
                    localStyles.emptyText,
                    { color: colors.textSecondary },
                  ]}
                >
                  {searchQuery.length > 0 ? "未找到匹配内容" : "下载库空空如也"}
                </Text>
              )}
            </View>
          )}

          {activeTab === "available" && !offline && (
            <View>
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: 20,
                  paddingHorizontal: 10,
                }}
              >
                <Text
                  style={{
                    color: colors.textPrimary,
                    fontSize: 18,
                    fontWeight: "bold",
                  }}
                >
                  添加下载
                </Text>
                <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
                  热门推荐
                </Text>
              </View>
              <View style={localStyles.listLayout}>
                {availableVideos.map((item) => (
                  <AvailableVideoCard
                    key={item.bvid}
                    item={item}
                    colors={colors}
                    onAdd={handleAddToDownload}
                    isAdded={isVideoAdded(item.bvid)}
                  />
                ))}
                {availableVideos.length === 0 && (
                  <View style={{ padding: 40, alignItems: "center" }}>
                    <MaterialCommunityIcons
                      name="video-off-outline"
                      size={48}
                      color={colors.surfaceMuted}
                    />
                    <Text
                      style={{ color: colors.textSecondary, marginTop: 10 }}
                    >
                      暂无可下载内容
                    </Text>
                  </View>
                )}
              </View>
            </View>
          )}
        </ScrollView>
      </View>
    </View>
  );
}
