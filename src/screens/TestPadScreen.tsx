import React, { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, Dimensions, Animated } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient as ExpoLinearGradient } from 'expo-linear-gradient';
import { Image as ExpoImage } from 'expo-image';
import Svg, { Path, Line, Circle, Polyline, Defs, LinearGradient, Stop } from 'react-native-svg';
import { useResponsive } from '../utils/responsive';

// --- THEME ---
const THEME = {
  bg: '#0D0D0D',
  card: '#141414',
  accent: '#D4FF58', // Lime
  coral: '#FF6B6B',
  fav: '#F3A034',   // Orange
  purple: '#A855F7',
  teal: '#2DD4BF',
  border: '#1A1A1A'
};

// --- MOCK DATA ---
const MOCK_TASKS = [
  { id: '1', title: '【4K】2024夏季新番导视', progress: 0.65, speed: '4.2 MB/s', status: 'downloading', size: '1.2 GB', type: 'video', cover: 'https://i0.hdslb.com/bfs/archive/00000000000000000000000000000000.jpg' },
  { id: '2', title: '周杰伦 - 晴天 (Hi-Res)', progress: 0.32, speed: '0 B/s', status: 'paused', size: '45 MB', type: 'audio', cover: null },
  { id: '3', title: 'Unity 3D 游戏开发实战教程', progress: 0.88, speed: '12.5 MB/s', status: 'downloading', size: '8.4 GB', type: 'video', cover: 'https://i0.hdslb.com/bfs/archive/11111111111111111111111111111111.jpg' },
  { id: '4', title: '赛博朋克 2077：往日之影', progress: 0.99, speed: '---', status: 'merging', size: '32.1 GB', type: 'video', cover: 'https://i0.hdslb.com/bfs/archive/22222222222222222222222222222222.jpg' },
  { id: '5', title: 'Top 100 Billboard 2025', progress: 0.0, speed: '0 B/s', status: 'waiting', size: '2.4 GB', type: 'audio', cover: null },
  { id: '6', title: '损坏的视频文件示例', progress: 0.45, speed: '---', status: 'error', size: '120 MB', type: 'video', cover: null },
  { id: '10', title: 'EVA 终 剧场版', progress: 1.0, status: 'completed', size: '4.2 GB', type: 'video', date: '2 小时前', cover: 'https://i0.hdslb.com/bfs/archive/33333333333333333333333333333333.jpg' },
];

const SpeedLineChart = ({ mini }: { mini?: boolean }) => {
  const [data, setData] = useState(Array(60).fill(0).map(() => 10 + Math.random() * 20));
  const [currentSpeed, setCurrentSpeed] = useState(15.0);

  useEffect(() => {
    const timer = setInterval(() => {
      const fluctuation = (Math.random() - 0.5) * 8;
      const nextSpeed = Math.max(1.0, Math.min(100, currentSpeed + fluctuation));
      setCurrentSpeed(nextSpeed);
      setData(prev => [...prev.slice(1), nextSpeed]);
    }, 1500);
    return () => clearInterval(timer);
  }, [currentSpeed]);

  const width = 1000;
  const height = mini ? 150 : 200;
  const dataMax = Math.max(...data, 10);
  const yAxisMax = Math.ceil(dataMax / 10) * 10;

  const getPath = () => {
    let d = `M 0 ${height - (data[0] / yAxisMax) * height}`;
    const step = width / (data.length - 1);
    for (let i = 0; i < data.length - 1; i++) {
      const x1 = i * step;
      const y1 = height - (data[i] / yAxisMax) * height;
      const x2 = (i + 1) * step;
      const y2 = height - (data[i + 1] / yAxisMax) * height;
      const cx = (x1 + x2) / 2;
      d += ` C ${cx} ${y1}, ${cx} ${y2}, ${x2} ${y2}`;
    }
    return d;
  };

  const areaPath = `${getPath()} L ${width} ${height} L 0 ${height} Z`;
  const linePath = getPath();
  const lastX = width;
  const lastY = height - (data[data.length - 1] / yAxisMax) * height;

  const yAxisSteps = [1, 0.75, 0.5, 0.25, 0].map(p => ({
    value: Math.round(yAxisMax * p),
    isMajor: p === 0 || p === 0.5 || p === 1
  }));

  const speedInteger = Math.floor(currentSpeed);
  const speedDecimal = (currentSpeed % 1).toFixed(1).substring(1);

  return (
    <View style={{marginTop: mini ? 0 : 15, height: height + 10, marginRight: 15}}>
      {mini && (
        <View pointerEvents="none" style={{ position: 'absolute', top: 10, right: 40, zIndex: -1 }}>
           <Text style={{ color: THEME.accent, fontSize: 120, fontWeight: '900', opacity: 0.2, textAlign: 'right' }}>
             {speedInteger}<Text style={{ fontSize: 80 }}>{speedDecimal}</Text>
           </Text>
        </View>
      )}
      <View style={{flexDirection: 'row', height: height + 10}}>
        <View style={{width: 45, justifyContent: 'space-between', height: height}}>
           {yAxisSteps.map((item, idx) => (
             <Text key={idx} style={{ color: item.isMajor ? '#666' : '#333', fontSize: item.isMajor ? 11 : 9, fontWeight: item.isMajor ? 'bold' : 'normal', textAlign: 'right', paddingRight: 8 }}>
               {item.value}
             </Text>
           ))}
        </View>
        <View style={{flex: 1}}>
          <Svg height={height} width="100%" viewBox={`0 0 ${width + 10} ${height}`} style={{overflow: 'visible'}}>
            <Defs>
              <LinearGradient id="areaGradient" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={THEME.accent} stopOpacity="0.2" />
                <Stop offset="1" stopColor={THEME.accent} stopOpacity="0" />
              </LinearGradient>
            </Defs>
            <Path d={areaPath} fill="url(#areaGradient)" />
            <Path d={linePath} fill="none" stroke={THEME.accent} strokeWidth={3} strokeLinecap="round" />
            <Circle cx={lastX} cy={lastY} r="5" fill={THEME.accent} />
            <Line x1="0" y1="0" x2="0" y2={height} stroke="#222" strokeWidth="1" />
          </Svg>
        </View>
      </View>
    </View>
  );
};

const ActiveDownloadRow = ({ item }: any) => {
  // Use local state to demonstrate interaction immediately without refactoring parent data flow
  const [status, setStatus] = useState(item.status);
  
  const isError = status === 'error';
  const isPaused = status === 'paused';
  const isWaiting = status === 'waiting';
  const isMerging = status === 'merging';
  const isDownloading = status === 'downloading';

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

    if (isDownloading) {
      Animated.loop(
        Animated.timing(shimmerAnim, {
          toValue: 1,
          duration: 1500,
          useNativeDriver: true,
          // Easing.linear is implied or can be imported, but default is fine for shimmer
        })
      ).start();
    } else {
      shimmerAnim.setValue(0);
    }
  }, [isDownloading]);

  const toggleStatus = () => {
    if (isDownloading) {
      setStatus('paused');
    } else if (isPaused || isWaiting) {
      setStatus('downloading');
    } else if (isError) {
      setStatus('downloading'); // Retry
    }
  };

  const handleDelete = () => {
    alert(`Delete: ${item.title}`);
  };

  const getStatusConfig = () => {
    switch(status) {
      case 'downloading': return { color: THEME.accent, label: item.speed, icon: 'arrow-down', statusText: '下载中' };
      case 'paused': return { color: '#888', label: '已暂停', icon: 'pause', statusText: '暂停' };
      case 'waiting': return { color: THEME.purple, label: '等待中', icon: 'clock-outline', statusText: '队列中' };
      case 'merging': return { color: THEME.teal, label: '合并中...', icon: 'layers-outline', statusText: '处理中' };
      case 'error': return { color: THEME.coral, label: '失败', icon: 'alert-circle-outline', statusText: '错误' };
      default: return { color: '#444', label: '未知', icon: 'help', statusText: '未知' };
    }
  };

  const config = getStatusConfig();
  const progressPercent = Math.round(item.progress * 100);

  // Layout Constants
  const RAIL_WIDTH = 90;
  const THUMB_WIDTH = 44;
  const TRAVEL_DIST = RAIL_WIDTH - THUMB_WIDTH;

  const thumbTranslateX = slideAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, TRAVEL_DIST]
  });

  const shimmerTranslateX = shimmerAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-300, 300] // Move across the component width
  });

  return (
    <View style={[
      styles.downloadRow, 
      { overflow: 'hidden', padding: 0, borderWidth: 0, backgroundColor: '#111' }, 
      isError && { borderColor: 'rgba(255, 107, 107, 0.3)', borderWidth: 1 }
    ]}>
      
      {/* --- BACKGROUND PROGRESS LAYER --- */}
      {/* 1. Base Progress Bar (Always visible) */}
      <View 
        style={{
          position: 'absolute',
          top: 0, bottom: 0, left: 0, 
          width: `${item.progress * 100}%`,
          backgroundColor: isError ? THEME.coral : config.color,
          opacity: isDownloading ? 0.2 : 0.1, // Visible but dim when paused
          zIndex: 0,
          overflow: 'hidden' // Clip the shimmer
        }}
      >
         {/* 2. Shimmer Effect (Only when downloading) - Nested inside to be clipped by progress width */}
         {isDownloading && (
            <Animated.View
              style={{
                position: 'absolute',
                top: 0, bottom: 0,
                width: '50%', // Width of the light beam
                transform: [{ translateX: shimmerTranslateX }]
              }}
            >
              <ExpoLinearGradient
                colors={['transparent', 'rgba(255,255,255,0.3)', 'transparent']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={{ flex: 1 }}
              />
            </Animated.View>
         )}
      </View>

      {/* --- CONTENT CONTAINER --- */}
      <View style={{ flexDirection: 'row', alignItems: 'center', padding: 12, zIndex: 1 }}>
        
        {/* Icon / Cover Area */}
        <View style={styles.rowIconContainer}>
          {item.cover ? (
            <View style={{width: '100%', height: '100%', backgroundColor: '#222', borderRadius: 8, overflow: 'hidden'}}>
              <ExpoImage source={{uri: item.cover}} style={{width: '100%', height: '100%'}} contentFit="cover" transition={200} />
            </View>
          ) : (
            <View style={[styles.fallbackIcon, { backgroundColor: isError ? 'rgba(255, 107, 107, 0.1)' : 'rgba(255,255,255,0.05)' }]}>
              <MaterialCommunityIcons 
                name={item.type === 'video' ? 'movie-outline' : 'music-note-eighth'} 
                size={24} 
                color={isError ? THEME.coral : (item.type === 'video' ? '#FFF' : THEME.teal)} 
              />
            </View>
          )}
          {isDownloading && (
            <View style={styles.statusBadge}>
              <MaterialCommunityIcons name="arrow-down" size={10} color="#000" />
            </View>
          )}
        </View>

        {/* Content Area */}
        <View style={{flex: 1, marginRight: 15, justifyContent: 'center'}}>
          <View style={{flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 4}}>
            <Text style={[styles.rowTitle, isPaused && { color: '#888' }]} numberOfLines={1}>{item.title}</Text>
          </View>

          {/* Combined Meta & Status Info */}
          <View style={{flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center'}}>
            <View style={{flexDirection: 'row', alignItems: 'center', gap: 8}}>
               {isDownloading ? (
                 <Text style={{color: THEME.accent, fontSize: 12, fontWeight: 'bold', fontFamily: 'monospace'}}>{config.label}</Text>
               ) : (
                 <Text style={{color: config.color, fontSize: 11, fontWeight: 'bold'}}>{config.statusText}</Text>
               )}
               <Text style={{color: '#666', fontSize: 11}}>|</Text>
               <Text style={{color: '#888', fontSize: 11}}>{item.size}</Text>
            </View>
            
            <Text style={{color: isDownloading ? THEME.accent : (isPaused ? '#666' : '#EEE'), fontSize: 14, fontWeight: '900', opacity: isDownloading ? 1 : 0.5}}>
              {progressPercent}%
            </Text>
          </View>
        </View>

        {/* Sliding Action Rail */}
        <View style={{ width: RAIL_WIDTH, height: 40, borderRadius: 20, backgroundColor: 'rgba(0,0,0,0.3)', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', overflow: 'hidden' }}>
            
            {/* Layer 1: Delete Button (Fixed on the Right) */}
            <Pressable 
              onPress={handleDelete}
              style={{ position: 'absolute', right: 0, width: THUMB_WIDTH, height: '100%', alignItems: 'center', justifyContent: 'center', zIndex: 1 }}
            >
               <MaterialCommunityIcons name="trash-can-outline" size={20} color={THEME.coral} />
            </Pressable>

            {/* Layer 3: The Sliding Thumb */}
            <Animated.View style={{ 
              width: THUMB_WIDTH, 
              height: '100%', // full height
              borderRadius: 20, 
              backgroundColor: isError ? THEME.coral : (isDownloading ? THEME.accent : '#333'), // Green when downloading, Dark when paused
              transform: [{ translateX: thumbTranslateX }],
              zIndex: 10,
              borderWidth: 2,
              borderColor: '#111', 
              shadowColor: "#000",
              shadowOffset: { width: 0, height: 2 },
              shadowOpacity: 0.5,
              shadowRadius: 3,
              elevation: 3
            }}>
               <Pressable 
                 style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}
                 onPress={toggleStatus}
               >
                  <MaterialCommunityIcons 
                    name={isError ? 'refresh' : (isDownloading ? 'pause' : 'play')} 
                    size={20} 
                    color={isDownloading ? '#000' : '#FFF'} 
                  />
               </Pressable>
            </Animated.View>

        </View>
      </View>
    </View>
  );
};

const CompletedGridCard = ({ item }: any) => (
  <View style={styles.libCard}>
    <View style={styles.libCardThumb}>
       <MaterialCommunityIcons name={item.type === 'video' ? 'movie-outline' : 'music'} size={32} color="#222" />
    </View>
    <Text style={styles.libCardTitle} numberOfLines={2}>{item.title}</Text>
    <Text style={styles.libCardMeta}>{item.size} • {item.date}</Text>
  </View>
);

const SubSidebarItem = ({ active, onPress, icon, label, count }: any) => (
  <Pressable style={[styles.subSidebarBtn, active && styles.subSidebarBtnActive]} onPress={onPress}>
    <View style={styles.subSidebarIconWrap}>
      <MaterialCommunityIcons name={icon} size={20} color={active ? THEME.fav : '#888'} />
    </View>
    <Text style={[styles.subSidebarBtnText, active && styles.subSidebarBtnTextActive]}>{label}</Text>
    {count !== undefined && count > 0 && (
      <View style={styles.subSidebarBadge}><Text style={styles.subSidebarBadgeText}>{count}</Text></View>
    )}
  </Pressable>
);

const Test3Screen = () => {
  const [tab, setTab] = useState<'dashboard' | 'library'>('dashboard');
  const [activeIndex, setActiveIndex] = useState(0);
  
  const data = [
    { percent: 0.40, color: THEME.accent, label: '视频' },
    { percent: 0.20, color: THEME.coral, label: '音频' },
    { percent: 0.15, color: THEME.fav, label: '缓存' },
    { percent: 0.15, color: THEME.purple, label: '番剧' },
    { percent: 0.10, color: THEME.teal, label: '音乐' },
  ];

  const gridData = [
    ...data.map(d => ({ count: Math.round(d.percent * 100 * 0.7), color: d.color })),
    { count: 20, color: '#FFF' }, { count: 10, color: '#333' }
  ];

  const squares: string[] = [];
  gridData.forEach(item => { for (let i = 0; i < item.count; i++) squares.push(item.color); });

  useEffect(() => {
    const timer = setInterval(() => { setActiveIndex(prev => (prev + 1) % data.length); }, 3000);
    return () => clearInterval(timer);
  }, []);

  const activeTasks = MOCK_TASKS.filter(t => t.status !== 'completed');
  const completedTasks = MOCK_TASKS.filter(t => t.status === 'completed');

  return (
    <View style={styles.libWrapper}>
      <View style={styles.subSidebar}>
        <Text style={styles.subSidebarHeader}>下载管理</Text>
        <SubSidebarItem active={tab === 'dashboard'} onPress={() => setTab('dashboard')} icon="view-dashboard-outline" label="控制台" count={activeTasks.length} />
        <SubSidebarItem active={tab === 'library'} onPress={() => setTab('library')} icon="check-circle-outline" label="下载库" />
        <View style={{marginTop: 'auto', paddingBottom: 40}} />
      </View>

      <View style={styles.libContainer}>
        <ScrollView contentContainerStyle={[styles.libContent, { paddingTop: 30 }]} showsVerticalScrollIndicator={false}>
          {tab === 'dashboard' && (
            <View>
              <View style={{flexDirection: 'row', gap: 15, marginBottom: 25, alignItems: 'flex-start'}}>
                <View style={{ width: 320, paddingVertical: 20, paddingLeft: 5 }}>
                  <View style={{marginBottom: 18}}>
                    <Text style={{color: '#666', fontSize: 10, letterSpacing: 1, marginBottom: 2, fontWeight: 'bold'}}>磁盘架构</Text>
                    <View style={{flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline'}}>
                      <Text style={{color: '#FFF', fontSize: 24, fontWeight: '900'}}>115.2 <Text style={{fontSize: 12, color: '#666'}}>GB 已用</Text></Text>
                      <Text style={{color: '#888', fontSize: 12, fontWeight: 'bold'}}>128 GB <Text style={{fontSize: 9, color: '#444'}}>总容量</Text></Text>
                    </View>
                  </View>
                  <View style={{flexDirection: 'row', alignItems: 'center', marginBottom: 22}}>
                    <View style={{width: 70, height: 70, marginRight: 20}}>
                       <Svg height="70" width="70" viewBox="0 0 70 70">
                          <Circle cx="35" cy="35" r="28" stroke="#111" strokeWidth="6" fill="none" />
                          {(() => {
                            let offset = 0;
                            return data.map((item, index) => {
                              const circumference = 2 * Math.PI * 28;
                              const isActive = index === activeIndex;
                              const dashLen = (item.percent * circumference) - (6 * 1.2);
                              const rotation = (offset * 360) - 90 + 4;
                              offset += item.percent;
                              return (
                                <Circle key={index} cx="35" cy="35" r="28" stroke={item.color} strokeWidth={6}
                                  strokeDasharray={`${Math.max(1, dashLen)} ${circumference}`} strokeLinecap="round" fill="none"
                                  transform={`rotate(${rotation}, 35, 35)`} opacity={isActive ? 1 : 0.3} />
                              );
                            });
                          })()}
                       </Svg>
                       <View style={{position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, justifyContent: 'center', alignItems: 'center'}}>
                          <Text style={{color: data[activeIndex].color, fontSize: 12, fontWeight: '900'}}>{(data[activeIndex].percent * 100).toFixed(0)}%</Text>
                       </View>
                    </View>
                    <View style={{width: 200, flexDirection: 'row', flexWrap: 'wrap', gap: 2}}>
                      {squares.slice(0, 100).map((color, i) => <View key={i} style={{width: 8, height: 8, backgroundColor: color, borderRadius: 1.5}} />)}
                    </View>
                  </View>
                  <View style={{flexDirection: 'row', gap: 12, flexWrap: 'wrap'}}>
                    {data.concat([{ label: '其他', color: '#FFF' } as any, { label: '剩余', color: '#333' } as any]).map(item => (
                      <View key={item.label} style={{flexDirection: 'row', alignItems: 'center', gap: 4}}>
                         <View style={{width: 4, height: 4, borderRadius: 1, backgroundColor: item.color}} />
                         <Text style={{color: '#AAA', fontSize: 10, fontWeight: 'bold'}}>{item.label}</Text>
                      </View>
                    ))}
                  </View>
                </View>

                <View style={{ flex: 1, paddingVertical: 10, paddingRight: 20 }}>
                   <View style={{flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 15}}>
                      <View>
                        <Text style={{color: '#666', fontSize: 10, letterSpacing: 1, marginBottom: 2, fontWeight: 'bold'}}>实时速率</Text>
                        <Text style={{color: '#444', fontSize: 12, fontWeight: 'bold'}}>MB/s</Text>
                      </View>
                      <View style={{backgroundColor: 'rgba(212, 255, 88, 0.1)', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6}}>
                        <Text style={{color: THEME.accent, fontSize: 10, fontWeight: 'bold'}}>{activeTasks.length} 项下载</Text>
                      </View>
                   </View>
                   <SpeedLineChart mini />
                </View>
              </View>

              <View style={{marginTop: 10}}>
                <View style={{flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20, paddingHorizontal: 10}}>
                   <Text style={{color: '#FFF', fontSize: 18, fontWeight: 'bold'}}>正在下载</Text>
                   <Text style={{color: '#666', fontSize: 12}}>{activeTasks.length} 个任务运行中</Text>
                </View>
                <View style={styles.listLayout}>
                  {activeTasks.map((item) => <ActiveDownloadRow key={item.id} item={item} />)}
                  {activeTasks.length === 0 && (
                    <View style={{padding: 40, alignItems: 'center'}}>
                      <MaterialCommunityIcons name="download-off-outline" size={48} color="#222" />
                      <Text style={{color: '#444', marginTop: 10}}>暂无活动任务</Text>
                    </View>
                  )}
                </View>
              </View>
            </View>
          )}

          {tab === 'library' && (
            <View style={styles.gridLayout}>
              {completedTasks.map((item, index) => <CompletedGridCard key={item.id} item={item} index={index} />)}
               {completedTasks.length === 0 && <Text style={styles.emptyText}>下载库空空如也</Text>}
            </View>
          )}
        </ScrollView>
      </View>
    </View>
  );
};

const Test4Screen = () => {
  const { scale, moderateScale } = useResponsive();
  const [activeCategory, setActiveCategory] = useState('全部');
  const categories = [
    { name: '全部', icon: 'view-grid-outline', activeIcon: 'view-grid' },
    { name: '视频', icon: 'movie-play-outline', activeIcon: 'movie-play' },
    { name: '专栏', icon: 'file-document-outline', activeIcon: 'file-document' },
    { name: '番剧', icon: 'television-classic', activeIcon: 'television-classic' },
    { name: '音频', icon: 'music-note-outline', activeIcon: 'music-note' },
  ];

  const liveUsers = [
    { id: 'u1', name: '嘉然今天吃什么', avatar: 'https://i0.hdslb.com/bfs/face/668a1ca89ef500060000000000000000.jpg', label: '直播中' },
    { id: 'u2', name: '贝拉Kira', avatar: 'https://i0.hdslb.com/bfs/face/00000000000000000000000000000000.jpg', label: '1.2万观看' },
    { id: 'u3', name: '向晚Ava', avatar: 'https://i0.hdslb.com/bfs/face/00000000000000000000000000000000.jpg', label: '直播中' },
    { id: 'u4', name: '乃琳Eileen', avatar: 'https://i0.hdslb.com/bfs/face/00000000000000000000000000000000.jpg', label: '休息中' },
    { id: 'u5', name: '珈乐Carol', avatar: 'https://i0.hdslb.com/bfs/face/00000000000000000000000000000000.jpg', label: '直播中' },
  ];

  const dynamics = [
    {
      id: 'd1',
      user: { name: '嘉然今天吃什么', avatar: 'https://i0.hdslb.com/bfs/face/668a1ca89ef500060000000000000000.jpg', isLive: true },
      time: '10 分钟前',
      content: '大家下午好呀！今天也要记得好好吃饭哦～ 🍓🍓 #嘉然今天吃什么# #ASOUL#',
      type: 'word',
      stat: { like: 12500, comment: 850, forward: 420 }
    },
    {
      id: 'd2',
      user: { name: '老番茄', avatar: 'https://i0.hdslb.com/bfs/face/00000000000000000000000000000000.jpg', isLive: false },
      time: '2 小时前',
      content: '新视频投稿！这次挑战在没有任何装备的情况下通关黑暗之魂3。真的太难了，差点心态搞崩溃。',
      type: 'video',
      video: { title: '【老番茄】史上最受苦的挑战：全裸通关魂3', cover: 'https://i0.hdslb.com/bfs/archive/00000000000000000000000000000000.jpg', duration: '15:20', views: '120.5万' },
      stat: { like: 85000, comment: 3200, forward: 1200 }
    },
    {
      id: 'd3',
      user: { name: '罗翔说刑法', avatar: 'https://i0.hdslb.com/bfs/face/00000000000000000000000000000000.jpg', isLive: false },
      time: '5 小时前',
      content: '关于“法外狂徒张三”的最新案例分析。我们不仅要学习法律，更要思考正义。法律的生命不在于逻辑，而在于经验。',
      type: 'article',
      article: { title: '论正义的本质与法律的局限性', cover: 'https://i0.hdslb.com/bfs/article/00000000000000000000000000000000.jpg', desc: '法律是道德的底线，但它往往无法涵盖所有的正义场景...' },
      stat: { like: 45000, comment: 1500, forward: 800 }
    },
  ];

  const DynamicCardV2 = ({ item }: { item: typeof dynamics[0] }) => {
    const [liked, setLiked] = useState(false);
    const likeAnim = useRef(new Animated.Value(1)).current;

    const handleLike = () => {
      setLiked(!liked);
      Animated.sequence([
        Animated.timing(likeAnim, { toValue: 1.4, duration: 100, useNativeDriver: true }),
        Animated.spring(likeAnim, { toValue: 1, friction: 3, useNativeDriver: true }),
      ]).start();
    };

    return (
      <View style={styles.dynCard}>
        <View style={styles.dynHeader}>
          <View style={styles.dynAvatarWrap}>
            <View style={[styles.dynAvatar, { backgroundColor: '#333' }]}>
               <Text style={{ fontSize: 20 }}>👤</Text>
            </View>
            {item.user.isLive && <View style={styles.dynLiveIndicator} />}
          </View>
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={styles.dynUserName}>{item.user.name}</Text>
            <Text style={styles.dynTime}>{item.time}</Text>
          </View>
          <Pressable style={styles.dynMoreBtn}>
            <MaterialCommunityIcons name="dots-horizontal" size={20} color="#666" />
          </Pressable>
        </View>

        <View style={styles.dynBody}>
          <Text style={styles.dynContent} numberOfLines={4}>
            {item.content}
          </Text>
          {item.type === 'video' && item.video && (
            <Pressable style={styles.dynVideoCard}>
              <View style={styles.dynVideoCover}>
                <View style={{ flex: 1, backgroundColor: '#222', borderRadius: 8 }} />
                <View style={styles.dynVideoDuration}>
                  <Text style={{ color: '#FFF', fontSize: 10 }}>{item.video.duration}</Text>
                </View>
                <View style={styles.dynVideoPlayBtn}>
                  <MaterialCommunityIcons name="play" size={24} color="#FFF" />
                </View>
              </View>
              <View style={styles.dynVideoInfo}>
                <Text style={styles.dynVideoTitle} numberOfLines={2}>{item.video.title}</Text>
                <Text style={styles.dynVideoMeta}>{item.video.views} 播放</Text>
              </View>
            </Pressable>
          )}
          {item.type === 'article' && item.article && (
            <Pressable style={styles.dynArticleCard}>
              <View style={styles.dynArticleInfo}>
                <Text style={styles.dynArticleTitle} numberOfLines={1}>{item.article.title}</Text>
                <Text style={styles.dynArticleDesc} numberOfLines={2}>{item.article.desc}</Text>
              </View>
              <View style={styles.dynArticleCover} />
            </Pressable>
          )}
        </View>

        <View style={styles.dynFooter}>
          <Pressable style={styles.dynActionBtn} onPress={handleLike}>
            <Animated.View style={{ transform: [{ scale: likeAnim }] }}>
              <MaterialCommunityIcons 
                name={liked ? "heart" : "heart-outline"} 
                size={20} 
                color={liked ? THEME.coral : "#888"} 
              />
            </Animated.View>
            <Text style={[styles.dynActionText, liked && { color: THEME.coral }]}>{item.stat.like + (liked ? 1 : 0)}</Text>
          </Pressable>
          <Pressable style={styles.dynActionBtn}>
            <MaterialCommunityIcons name="message-outline" size={20} color="#888" />
            <Text style={styles.dynActionText}>{item.stat.comment}</Text>
          </Pressable>
          <Pressable style={styles.dynActionBtn}>
            <MaterialCommunityIcons name="share-variant-outline" size={20} color="#888" />
            <Text style={styles.dynActionText}>{item.stat.forward}</Text>
          </Pressable>
        </View>
      </View>
    );
  };

  const LiveAvatar = ({ user }: { user: any }) => {
    const pulseAnim = useRef(new Animated.Value(1)).current;

    useEffect(() => {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 1.1, duration: 1000, useNativeDriver: true }),
          Animated.timing(pulseAnim, { toValue: 1, duration: 1000, useNativeDriver: true }),
        ])
      ).start();
    }, []);

    return (
      <View style={styles.liveUserItem}>
        <View style={styles.liveAvatarWrap}>
          <Animated.View style={[styles.liveAvatarPulse, { transform: [{ scale: pulseAnim }], opacity: pulseAnim.interpolate({ inputRange: [1, 1.1], outputRange: [0.5, 0] }) }]} />
          <View style={[styles.liveAvatar, { backgroundColor: '#222' }]} />
          <View style={styles.liveTag}><Text style={styles.liveTagText}>LIVE</Text></View>
        </View>
        <Text style={styles.liveUserName} numberOfLines={1}>{user.name}</Text>
        <Text style={styles.liveUserLabel}>{user.label}</Text>
      </View>
    );
  };

  const NavRailItem = ({ item }: { item: any }) => {
    const active = activeCategory === item.name;
    const indicatorAnim = useRef(new Animated.Value(active ? 1 : 0)).current;

    useEffect(() => {
      Animated.timing(indicatorAnim, {
        toValue: active ? 1 : 0,
        duration: 200,
        useNativeDriver: false
      }).start();
    }, [active]);

    const indicatorWidth = indicatorAnim.interpolate({
      inputRange: [0, 1],
      outputRange: [0, 56],
    });

    return (
      <Pressable style={styles.railItem} onPress={() => setActiveCategory(item.name)}>
        <View style={styles.railIconWrap}>
          <Animated.View style={[styles.railIndicator, { width: indicatorWidth, opacity: indicatorAnim }]} />
          <MaterialCommunityIcons 
            name={active ? item.activeIcon : item.icon} 
            size={24} 
            color={active ? '#000' : '#888'} 
          />
        </View>
        <Text style={[styles.railLabel, active && styles.railLabelActive]}>{item.name}</Text>
      </Pressable>
    );
  };

  return (
    <View style={styles.followingWrapper}>
      {/* Jetpack Navigation Rail */}
      <View style={styles.navRail}>
        <View style={styles.railTop}>
          <Pressable style={styles.railMenuBtn}>
            <MaterialCommunityIcons name="menu" size={24} color="#888" />
          </Pressable>
        </View>
        
        <View style={styles.railContent}>
          {categories.map(cat => (
            <NavRailItem key={cat.name} item={cat} />
          ))}
        </View>

        <View style={styles.railBottom}>
          <Pressable style={styles.railSearchBtnM3}>
            <MaterialCommunityIcons name="magnify" size={24} color="#888" />
          </Pressable>
        </View>
      </View>

      <View style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: 24 }} showsVerticalScrollIndicator={false}>
          {/* Live Section */}
          <View style={styles.liveSection}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <Text style={styles.sectionTitleM3}>正在直播</Text>
              <Pressable hitSlop={10}><Text style={{ color: THEME.fav, fontSize: 13, fontWeight: 'bold' }}>全部</Text></Pressable>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 20 }}>
              {liveUsers.map(user => (
                <LiveAvatar key={user.id} user={user} />
              ))}
            </ScrollView>
          </View>

          {/* Dynamic Feed */}
          <View style={styles.dynFeed}>
            <Text style={[styles.sectionTitleM3, { marginBottom: 20 }]}>关注动态</Text>
            {dynamics.map(item => (
              <DynamicCardV2 key={item.id} item={item} />
            ))}
          </View>
        </ScrollView>
      </View>

      {/* FAB - M3 Style */}
      <Pressable style={styles.fabM3}>
        <MaterialCommunityIcons name="plus" size={28} color="#000" />
      </Pressable>
    </View>
  );
};

// ... imports existing ...
import { useGlobalIsland } from '../context/GlobalIslandContext';

const BILI_PINK = '#FB7299';

// --- ISLAND DEMO COMPONENTS ---

const DemoButton = ({ label, icon, color, onPress }: any) => (
  <Pressable 
    style={({pressed}) => [
      { 
        backgroundColor: '#1A1A1A', 
        borderRadius: 16, 
        padding: 16, 
        width: '47%',
        height: 100,
        justifyContent: 'space-between',
        borderWidth: 1,
        borderColor: pressed ? color : '#222',
        opacity: pressed ? 0.8 : 1
      }
    ]} 
    onPress={onPress}
  >
    <MaterialCommunityIcons name={icon} size={28} color={color} />
    <Text style={{color: '#EEE', fontSize: 14, fontWeight: 'bold'}}>{label}</Text>
  </Pressable>
);

const IslandTestScreen = () => {
  const { showIsland } = useGlobalIsland();

  const triggerCoin = () => {
    showIsland({
      type: 'success',
      title: '投币成功',
      message: '经验值 +10',
      icon: 'copyright', // coin-like
      duration: 2000
    });
  };

  const triggerLoginError = () => {
    showIsland({
      type: 'error',
      title: '登录已失效',
      message: 'Token 过期，请重新登录',
      icon: 'account-alert',
      duration: 3000
    });
  };

  const triggerCache = () => {
    showIsland({
      type: 'download',
      title: '开始缓存',
      message: '【4K】凡人修仙传 第 72 话',
      actionLabel: '查看',
      onAction: () => console.log('View Downloads'),
      duration: 4000
    });
  };

  const triggerAudioMode = () => {
    showIsland({
      type: 'info',
      title: '后台播放中',
      renderPanel: () => (
        <View style={{flex: 1, padding: 10}}>
          <View style={{flexDirection: 'row', gap: 12, marginBottom: 15}}>
            <View style={{width: 50, height: 50, borderRadius: 8, backgroundColor: '#333', justifyContent: 'center', alignItems: 'center'}}>
              <Text style={{fontSize: 24}}>📺</Text>
            </View>
            <View style={{justifyContent: 'center', flex: 1}}>
              <Text style={{color: '#FFF', fontSize: 14, fontWeight: 'bold', marginBottom: 4}} numberOfLines={1}>2024 拜年纪单品：让子弹飞</Text>
              <Text style={{color: '#888', fontSize: 12}}>哔哩哔哩拜年纪</Text>
            </View>
          </View>
          
          <View style={{flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 20}}>
            <Text style={{color: '#666', fontSize: 10}}>04:20</Text>
            <View style={{flex: 1, height: 4, backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: 2}}>
              <View style={{width: '65%', height: '100%', backgroundColor: BILI_PINK, borderRadius: 2}} />
            </View>
            <Text style={{color: '#666', fontSize: 10}}>06:45</Text>
          </View>

          <View style={{flexDirection: 'row', justifyContent: 'space-evenly', alignItems: 'center'}}>
            <MaterialCommunityIcons name="rewind-10" size={28} color="#FFF" />
            <MaterialCommunityIcons name="pause" size={40} color="#FFF" />
            <MaterialCommunityIcons name="fast-forward-10" size={28} color="#FFF" />
          </View>
        </View>
      )
    });
  };

  const triggerLiveNotify = () => {
    showIsland({
      type: 'info',
      title: '特别关注',
      renderPanel: () => (
        <View style={{flex: 1, alignItems: 'center', justifyContent: 'space-between', paddingVertical: 5}}>
          <View style={{flexDirection: 'row', alignItems: 'center', width: '100%', gap: 12, marginBottom: 10, paddingHorizontal: 5}}>
            <View style={{width: 48, height: 48, borderRadius: 24, backgroundColor: '#FB7299', justifyContent: 'center', alignItems: 'center', borderWidth: 2, borderColor: '#FFF'}}>
               <Text style={{fontSize: 20}}>🍅</Text>
            </View>
            <View style={{flex: 1}}>
               <Text style={{color: '#FFF', fontSize: 15, fontWeight: 'bold'}}>老番茄</Text>
               <Text style={{color: '#EEE', fontSize: 13}} numberOfLines={1}>正在直播: 史上最骚的杀手 47</Text>
            </View>
          </View>
          
          <View style={{flexDirection: 'row', width: '100%', gap: 10}}>
            <Pressable style={{flex: 1, backgroundColor: 'rgba(255,255,255,0.1)', paddingVertical: 10, borderRadius: 20, alignItems: 'center'}}>
               <Text style={{color: '#BBB', fontWeight: '600'}}>忽略</Text>
            </Pressable>
            <Pressable style={{flex: 1, backgroundColor: BILI_PINK, paddingVertical: 10, borderRadius: 20, alignItems: 'center'}}>
               <Text style={{color: '#FFF', fontWeight: 'bold'}}>进入直播间</Text>
            </Pressable>
          </View>
        </View>
      )
    });
  };

  const triggerFavPanel = () => {
    showIsland({
      type: 'info',
      title: '添加到收藏夹',
      renderPanel: () => (
        <View style={{flex: 1, paddingVertical: 5}}>
          <ScrollView showsVerticalScrollIndicator={false} style={{flex: 1}}>
             {[
               { id: 1, title: '默认收藏夹', icon: 'folder-star', color: BILI_PINK },
               { id: 2, title: '稍后再看', icon: 'clock-outline', color: '#A855F7' },
               { id: 3, title: '游戏开发教程', icon: 'folder-outline', color: '#888' },
               { id: 4, title: '2024 新番', icon: 'folder-outline', color: '#888' },
             ].map((item, idx) => (
               <Pressable key={item.id} style={({pressed}) => ({
                 flexDirection: 'row', alignItems: 'center', padding: 12, borderRadius: 12,
                 backgroundColor: pressed ? 'rgba(255,255,255,0.1)' : 'transparent', gap: 12
               })}>
                 <MaterialCommunityIcons name={item.icon as any} size={22} color={item.color} />
                 <Text style={{color: '#EEE', fontSize: 14, fontWeight: '500'}}>{item.title}</Text>
                 {idx === 0 && <MaterialCommunityIcons name="check" size={18} color={BILI_PINK} style={{marginLeft: 'auto'}} />}
               </Pressable>
             ))}
          </ScrollView>
        </View>
      )
    });
  };

  const triggerExport = () => {
    showIsland({
      type: 'info',
      title: '正在导出片段',
      renderPanel: () => (
        <View style={{flex: 1, padding: 20, justifyContent: 'center', alignItems: 'center'}}>
           <View style={{width: 60, height: 60, borderRadius: 30, borderWidth: 4, borderColor: 'rgba(255,255,255,0.1)', borderTopColor: THEME.accent, justifyContent: 'center', alignItems: 'center', marginBottom: 12, transform: [{rotate: '-45deg'}]}}>
              <Text style={{color: '#FFF', fontSize: 14, fontWeight: 'bold'}}>45%</Text>
           </View>
           <Text style={{color: '#888', fontSize: 12, marginBottom: 2}}>High Quality • 1080P</Text>
           <Text style={{color: '#FFF', fontSize: 14, fontWeight: 'bold'}}>clip_20240520.mp4</Text>
        </View>
      )
    });
  };

  return (
    <ScrollView contentContainerStyle={{padding: 20, paddingBottom: 100}} showsVerticalScrollIndicator={false}>
      <Text style={[styles.subSidebarHeader, {marginLeft: 0, marginBottom: 15}]}>NOTIFICATIONS</Text>
      <View style={{flexDirection: 'row', flexWrap: 'wrap', gap: 15, marginBottom: 30}}>
        <DemoButton label="Coin Success" icon="currency-usd" color={BILI_PINK} onPress={triggerCoin} />
        <DemoButton label="Token Expired" icon="account-alert" color={THEME.coral} onPress={triggerLoginError} />
        <DemoButton label="Start Cache" icon="download-circle-outline" color={THEME.teal} onPress={triggerCache} />
        <DemoButton label="Watch Later" icon="clock-check-outline" color={THEME.purple} onPress={() => showIsland({ type: 'success', title: '已添加', message: '稍后再看', icon: 'check', duration: 1500 })} />
      </View>

      <Text style={[styles.subSidebarHeader, {marginLeft: 0, marginBottom: 15}]}>INTERACTIVE PANELS</Text>
      <View style={{flexDirection: 'row', flexWrap: 'wrap', gap: 15}}>
        <DemoButton label="Audio Mode" icon="music-box-outline" color={THEME.accent} onPress={triggerAudioMode} />
        <DemoButton label="Live Notify" icon="broadcast" color="#F3A034" onPress={triggerLiveNotify} />
        <DemoButton label="Add Favorite" icon="folder-plus-outline" color="#FFF" onPress={triggerFavPanel} />
        <DemoButton label="Export Clip" icon="export-variant" color="#4795EB" onPress={triggerExport} />
      </View>
    </ScrollView>
  );
};


const Test5Screen = () => {
  const { scale, moderateScale } = useResponsive();

  // --- SHARED STATE ---
  const [selectedRes, setSelectedRes] = useState('1080P');
  const [selectedAudio, setSelectedAudio] = useState('320k');
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState(0);

  const THEME_5 = {
    bg: '#0F1014',
    card: '#181A22',
    primary: '#FF6699', 
    text: '#FFFFFF',
    textSec: '#888888',
    border: '#2A2D3A',
    success: '#4ADE80'
  };

  // --- MOCK ICONS ---
  const MockIcon = ({ name, color, label }: any) => (
    <View style={{ alignItems: 'center', gap: 4, opacity: 0.6 }}>
       <View style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}>
         <MaterialCommunityIcons name={name} size={26} color={color || '#FFF'} />
       </View>
       <Text style={{ color: '#888', fontSize: 10 }}>{label}</Text>
    </View>
  );

  // --- REAL SOLUTION: Context-Aware Overlay Morph ---
  // This component sits in a layout flow but expands ABSOLUTELY to avoid pushing siblings
  const DownloadOverlayMorph = () => {
    const [expanded, setExpanded] = useState(false);
    const expandAnim = useRef(new Animated.Value(0)).current;
    
    // Animate open/close
    useEffect(() => {
        Animated.spring(expandAnim, {
            toValue: expanded ? 1 : 0,
            friction: 6,
            tension: 60,
            useNativeDriver: false // Layout props need JS driver usually, or ReAnimated
        }).start();
    }, [expanded]);

    const handleStart = () => {
        setExpanded(false);
        setIsDownloading(true);
        // Mock download
        let p = 0;
        const timer = setInterval(() => {
            p += 0.05;
            setDownloadProgress(p);
            if (p >= 1) {
                clearInterval(timer);
                setIsDownloading(false);
                setDownloadProgress(0);
            }
        }, 150);
    };

    // Interpolations
    const width = expandAnim.interpolate({ inputRange: [0, 1], outputRange: [40, 260] });
    const height = expandAnim.interpolate({ inputRange: [0, 1], outputRange: [40, 180] });
    const borderRadius = expandAnim.interpolate({ inputRange: [0, 1], outputRange: [20, 16] });
    // Shift position to center the expansion relative to the anchor, or grow upwards
    const translateX = expandAnim.interpolate({ inputRange: [0, 1], outputRange: [0, -110] }); // Shift left to center
    const translateY = expandAnim.interpolate({ inputRange: [0, 1], outputRange: [0, -140] }); // Shift up

    return (
      <View style={{ width: 40, height: 40, zIndex: expanded ? 999 : 1 }}>
         {/* The Morphing Container */}
         <Animated.View style={{
             position: 'absolute',
             width: width,
             height: height,
             borderRadius: borderRadius,
             transform: [{ translateX }, { translateY }],
             backgroundColor: expanded ? '#1E1E24' : (isDownloading ? '#111' : 'transparent'), // Transparent when collapsed to show button below? No, bg needed.
             // We need a bg in collapsed state if it's the button itself
             borderWidth: 1,
             borderColor: expanded ? '#333' : 'transparent',
             overflow: 'hidden',
             shadowColor: "#000",
             shadowOffset: { width: 0, height: 10 },
             shadowOpacity: expanded ? 0.5 : 0,
             shadowRadius: 20,
             elevation: expanded ? 10 : 0
         }}>
             
             {/* COLLAPSED STATE (The Trigger) */}
             <Pressable 
                onPress={() => setExpanded(!expanded)}
                style={{ 
                    position: 'absolute', bottom: 0, 
                    // When collapsed, it's at relative 0,0. When expanded, we shift the trigger to bottom right or keep relative?
                    // Simpler: The whole view moves. We place the trigger at the anchor point relative to the box.
                    // Actually, let's just Crossfade the content.
                    width: '100%', height: '100%',
                    opacity: expanded ? 0 : 1
                }}
                pointerEvents={expanded ? 'none' : 'auto'}
             >
                <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
                    {isDownloading ? (
                        <View>
                            <Svg width="36" height="36" viewBox="0 0 36 36">
                                <Circle cx="18" cy="18" r="16" stroke="#333" strokeWidth="3" fill="none" />
                                <Circle cx="18" cy="18" r="16" stroke={THEME_5.primary} strokeWidth="3" fill="none"
                                    strokeDasharray={`${2 * Math.PI * 16}`}
                                    strokeDashoffset={`${2 * Math.PI * 16 * (1 - downloadProgress)}`}
                                    transform="rotate(-90 18 18)"
                                />
                            </Svg>
                            <View style={{ ...StyleSheet.absoluteFillObject, justifyContent: 'center', alignItems: 'center' }}>
                                <View style={{ width: 8, height: 8, backgroundColor: THEME_5.primary, borderRadius: 1 }} />
                            </View>
                        </View>
                    ) : (
                        <MaterialCommunityIcons name="download-outline" size={26} color={THEME_5.text} />
                    )}
                </View>
             </Pressable>

             {/* EXPANDED STATE (The Panel) */}
             <Animated.View style={{ 
                 flex: 1, 
                 opacity: expandAnim,
                 padding: 16,
                 display: expanded ? 'flex' : 'none' // Opt out of layout when closed? No, animated opacity handles viz.
             }}>
                 {/* Header */}
                 <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                     <Text style={{ color: '#FFF', fontSize: 13, fontWeight: 'bold' }}>Download Options</Text>
                     <Pressable onPress={() => setExpanded(false)}>
                         <MaterialCommunityIcons name="close" size={18} color="#666" />
                     </Pressable>
                 </View>

                 {/* Options Grid */}
                 <View style={{ gap: 10 }}>
                     <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                         <Text style={{ color: '#666', fontSize: 11 }}>Quality</Text>
                         <View style={{ flexDirection: 'row', gap: 6 }}>
                             {['1080P', '4K'].map(res => (
                                 <Pressable key={res} onPress={() => setSelectedRes(res)} style={{ backgroundColor: selectedRes === res ? 'rgba(255, 102, 153, 0.1)' : '#333', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, borderWidth: 1, borderColor: selectedRes === res ? THEME_5.primary : 'transparent' }}>
                                     <Text style={{ color: selectedRes === res ? THEME_5.primary : '#AAA', fontSize: 10, fontWeight: 'bold' }}>{res}</Text>
                                 </Pressable>
                             ))}
                         </View>
                     </View>

                     <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                         <Text style={{ color: '#666', fontSize: 11 }}>Audio</Text>
                         <View style={{ flexDirection: 'row', gap: 6 }}>
                             {['320k', 'Hi-Res'].map(aud => (
                                 <Pressable key={aud} onPress={() => setSelectedAudio(aud)} style={{ backgroundColor: selectedAudio === aud ? 'rgba(74, 222, 128, 0.1)' : '#333', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, borderWidth: 1, borderColor: selectedAudio === aud ? THEME_5.success : 'transparent' }}>
                                     <Text style={{ color: selectedAudio === aud ? THEME_5.success : '#AAA', fontSize: 10, fontWeight: 'bold' }}>{aud}</Text>
                                 </Pressable>
                             ))}
                         </View>
                     </View>
                 </View>

                 {/* Footer Action */}
                 <Pressable onPress={handleStart} style={{ marginTop: 'auto', backgroundColor: THEME_5.primary, paddingVertical: 8, borderRadius: 20, alignItems: 'center' }}>
                     <Text style={{ color: '#FFF', fontSize: 12, fontWeight: 'bold' }}>Download Now</Text>
                 </Pressable>

             </Animated.View>

         </Animated.View>
         
         {/* Label for collapsed state (outside the morpher to stay put) */}
         <View style={{ position: 'absolute', bottom: -16, width: 40, alignItems: 'center', opacity: expanded ? 0 : 1 }}>
             <Text style={{ color: '#888', fontSize: 10 }}>Cache</Text>
         </View>
      </View>
    );
  };

  return (
    <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 100 }} showsVerticalScrollIndicator={false}>
      <Text style={{ color: '#FFF', fontSize: 24, fontWeight: '900', marginBottom: 10 }}>Space Constraints</Text>
      <Text style={{ color: '#888', fontSize: 14, marginBottom: 40 }}>Simulating the tight "Action Row" in the player.</Text>
      
      {/* --- SCENARIO 1: The crowded action row --- */}
      <View style={{ backgroundColor: '#1E1E24', padding: 20, borderRadius: 16 }}>
          <Text style={{ color: '#666', fontSize: 11, marginBottom: 20, fontWeight: 'bold', letterSpacing: 1 }}>PLAYER INFO BLOCK (MOCK)</Text>
          
          <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 20 }}>
              <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: '#333', marginRight: 12 }} />
              <View style={{ flex: 1 }}>
                  <View style={{ width: '60%', height: 14, backgroundColor: '#333', borderRadius: 4, marginBottom: 6 }} />
                  <View style={{ width: '40%', height: 10, backgroundColor: '#2A2A2A', borderRadius: 4 }} />
              </View>
              <View style={{ width: 60, height: 28, borderRadius: 14, backgroundColor: THEME_5.primary }} />
          </View>

          {/* THE TIGHT ROW */}
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 10, alignItems: 'flex-start', zIndex: 100 }}>
              <MockIcon name="thumb-up-outline" label="Like" />
              <MockIcon name="thumb-down-outline" label="Dislike" />
              <MockIcon name="copyright" color={THEME_5.primary} label="Coin" />
              <MockIcon name="star-outline" color="#F3A034" label="Fav" />
              <MockIcon name="share-outline" label="Share" />
              
              {/* THE HERO COMPONENT */}
              <DownloadOverlayMorph />
          </View>

          {/* Dummy content below to prove z-index overlay */}
          <View style={{ marginTop: 30, gap: 10, opacity: 0.3 }}>
              <View style={{ width: '100%', height: 12, backgroundColor: '#333', borderRadius: 4 }} />
              <View style={{ width: '90%', height: 12, backgroundColor: '#333', borderRadius: 4 }} />
              <View style={{ width: '95%', height: 12, backgroundColor: '#333', borderRadius: 4 }} />
          </View>
      </View>

      <View style={{ marginTop: 40, padding: 20, backgroundColor: 'rgba(255,255,255,0.03)', borderRadius: 12 }}>
         <Text style={{ color: '#666', fontSize: 12, marginBottom: 10, fontWeight: 'bold' }}>DEBUG STATE</Text>
         <View style={{ flexDirection: 'row', gap: 20 }}>
            <Text style={{ color: THEME_5.primary, fontSize: 14, fontWeight: 'bold' }}>{selectedRes}</Text>
            <Text style={{ color: THEME_5.success, fontSize: 14, fontWeight: 'bold' }}>{selectedAudio}</Text>
            {isDownloading && <Text style={{ color: '#FFF' }}>Downloading... {Math.round(downloadProgress*100)}%</Text>}
         </View>
      </View>
    </ScrollView>
  );
};

// ====================================================================

import QrStyleDemo from './TestPadAssets/QrStyleDemo';

// ====================================================================
export default function TestPadScreen() {
  const [activeTab, setActiveTab] = useState<'test1' | 'test2' | 'test3' | 'test4' | 'test5' | 'test6'>('test1');

  const TabItem = ({ id, label, icon }: { id: typeof activeTab, label: string, icon: string }) => (
    <Pressable style={[styles.topTabBtn, activeTab === id && styles.topTabBtnActive]} onPress={() => setActiveTab(id)}>
      <MaterialCommunityIcons name={icon as any} size={18} color={activeTab === id ? THEME.fav : '#666'} />
      <Text style={[styles.topTabBtnText, activeTab === id && styles.topTabBtnTextActive]}>{label}</Text>
    </Pressable>
  );

  return (
    <View style={styles.mainLayout}>
      <View style={styles.topTabBar}>
         <View style={styles.topTabHeader}>
            <MaterialCommunityIcons name="flask" size={20} color={THEME.fav} />
            <Text style={styles.topTabTitle}>TestPad</Text>
         </View>
         <View style={styles.topTabGroup}>
           <TabItem id="test1" label="Island" icon="island" />
           <TabItem id="test2" label="Recognize" icon="music-note-bluetooth" />
           <TabItem id="test3" label="Downloads" icon="download" />
           <TabItem id="test4" label="Following" icon="account-group-outline" />
           <TabItem id="test5" label="Web Design" icon="palette" />
           <TabItem id="test6" label="QR Art" icon="qrcode-scan" />
         </View>
      </View>
      <View style={styles.contentArea}>
        {activeTab === 'test1' && <IslandTestScreen />}
        {activeTab === 'test2' && <View style={styles.tabContent}><Text style={styles.header}>Recognize Test Content</Text></View>}
        {activeTab === 'test3' && <Test3Screen />}
        {activeTab === 'test4' && <Test4Screen />}
        {activeTab === 'test5' && <Test5Screen />}
        {activeTab === 'test6' && <QrStyleDemo />}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  mainLayout: { flex: 1, backgroundColor: THEME.bg },
  topTabBar: { flexDirection: 'row', alignItems: 'center', paddingTop: 50, paddingBottom: 10, paddingHorizontal: 20, backgroundColor: THEME.bg, borderBottomWidth: 1, borderBottomColor: '#1A1A1A', gap: 30 },
  contentArea: { flex: 1 },
  topTabHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  topTabTitle: { color: '#FFF', fontSize: 18, fontWeight: '900' },
  topTabGroup: { flexDirection: 'row', gap: 8 },
  topTabBtn: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6, paddingHorizontal: 12, borderRadius: 8, gap: 6, backgroundColor: '#111' },
  topTabBtnActive: { backgroundColor: 'rgba(243, 160, 52, 0.15)' },
  topTabBtnText: { color: '#666', fontSize: 13, fontWeight: '600' },
  topTabBtnTextActive: { color: THEME.fav, fontWeight: 'bold' },
  tabContent: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20 },
  header: { fontSize: 22, color: '#FFF', fontWeight: '900', marginBottom: 40 },
  libWrapper: { flex: 1, flexDirection: 'row' },
  subSidebar: { width: 220, backgroundColor: THEME.bg, borderRightWidth: 1, borderRightColor: '#1A1A1A', padding: 15 },
  subSidebarHeader: { color: '#444', fontSize: 10, fontWeight: 'bold', letterSpacing: 1, marginBottom: 20, marginLeft: 10 },
  subSidebarBtn: { flexDirection: 'row', alignItems: 'center', padding: 12, borderRadius: 12, marginBottom: 4 },
  subSidebarBtnActive: { backgroundColor: '#141414' },
  subSidebarIconWrap: { width: 32, height: 32, borderRadius: 8, backgroundColor: '#111', alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  subSidebarBtnText: { color: '#666', fontSize: 14, fontWeight: '600' },
  subSidebarBtnTextActive: { color: '#FFF' },
  subSidebarBadge: { marginLeft: 'auto', backgroundColor: THEME.fav, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 10 },
  subSidebarBadgeText: { color: '#000', fontSize: 10, fontWeight: 'bold' },
  libContainer: { flex: 1, backgroundColor: THEME.bg },
  libHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 30, paddingTop: 25, paddingBottom: 15 },
  libTitle: { color: '#FFF', fontSize: 28, fontWeight: '900' },
  libSearchBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#141414', alignItems: 'center', justifyContent: 'center' },
  libContent: { paddingHorizontal: 30, paddingBottom: 40 },
  dashboardCard: { backgroundColor: THEME.card, borderRadius: 20, padding: 20, borderWidth: 1, borderColor: '#1A1A1A' },
  listLayout: { gap: 12 },
  downloadRow: { flexDirection: 'row', backgroundColor: '#111', padding: 12, borderRadius: 16, alignItems: 'center', borderWidth: 1, borderColor: '#1A1A1A', marginBottom: 10 },
  rowIconContainer: { width: 56, height: 56, borderRadius: 8, marginRight: 16, position: 'relative' },
  fallbackIcon: { width: '100%', height: '100%', borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  statusBadge: { position: 'absolute', bottom: -4, right: -4, width: 16, height: 16, borderRadius: 8, backgroundColor: THEME.accent, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#161616' },
  rowTitle: { color: '#EEE', fontSize: 14, fontWeight: 'bold', flex: 1 },
  newProgBg: { flex: 1, height: 4, backgroundColor: '#080808', borderRadius: 2, overflow: 'hidden' },
  newProgFill: { height: '100%', borderRadius: 2, flexDirection: 'row', justifyContent: 'flex-end' },
  progGlow: { width: 10, height: '100%', backgroundColor: 'rgba(255,255,255,0.5)', opacity: 0.5 },
  rowMetaText: { color: '#666', fontSize: 10, fontWeight: 'bold' },
  rowActionGroup: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  actionBtnMain: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  actionBtnSub: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  rowActionBtn: { padding: 8 },
  gridLayout: { flexDirection: 'row', flexWrap: 'wrap', gap: 20 },
  libCard: { width: '23%', backgroundColor: THEME.card, borderRadius: 16, padding: 12, borderBottomWidth: 2, borderBottomColor: '#1A1A1A' },
  libCardThumb: { width: '100%', aspectRatio: 1.6, backgroundColor: '#111', borderRadius: 10, marginBottom: 12, alignItems: 'center', justifyContent: 'center' },
  libCardTitle: { color: '#EEE', fontSize: 13, fontWeight: 'bold', marginBottom: 6, lineHeight: 18 },
  libCardMeta: { color: '#444', fontSize: 11 },
  emptyText: { color: '#444', fontSize: 14, textAlign: 'center', marginTop: 100 },
  followingWrapper: { flex: 1, backgroundColor: THEME.bg, flexDirection: 'row' },
  navRail: { width: 80, backgroundColor: THEME.bg, borderRightWidth: 1, borderRightColor: '#1A1A1A', alignItems: 'center', paddingVertical: 20 },
  railTop: { marginBottom: 40 },
  railContent: { flex: 1, gap: 12 },
  railBottom: { marginTop: 'auto' },
  railMenuBtn: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  railItem: { width: 80, alignItems: 'center', gap: 4 },
  railIconWrap: { width: 56, height: 32, alignItems: 'center', justifyContent: 'center', position: 'relative' },
  railIndicator: { position: 'absolute', height: 32, borderRadius: 16, backgroundColor: THEME.fav },
  railLabel: { color: '#888', fontSize: 12, fontWeight: '500' },
  railLabelActive: { color: '#FFF', fontWeight: 'bold' },
  railSearchBtnM3: { width: 48, height: 48, borderRadius: 24, backgroundColor: '#141414', alignItems: 'center', justifyContent: 'center' },
  sectionTitleM3: { color: '#FFF', fontSize: 20, fontWeight: 'bold', letterSpacing: 0.5 },
  fabM3: { position: 'absolute', bottom: 32, right: 32, width: 64, height: 64, borderRadius: 16, backgroundColor: THEME.fav, justifyContent: 'center', alignItems: 'center', elevation: 6, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8 },
  dynCategoryBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 10, gap: 10, backgroundColor: THEME.bg, borderBottomWidth: 1, borderBottomColor: '#1A1A1A' },
  dynCategoryTab: { paddingHorizontal: 16, paddingVertical: 6, borderRadius: 20, backgroundColor: '#111' },
  dynCategoryTabActive: { backgroundColor: THEME.fav },
  dynCategoryText: { color: '#888', fontSize: 13, fontWeight: '600' },
  dynCategoryTextActive: { color: '#000', fontWeight: 'bold' },
  dynSearchBtn: { marginLeft: 'auto', width: 36, height: 36, borderRadius: 18, backgroundColor: '#111', alignItems: 'center', justifyContent: 'center' },
  liveSection: { marginBottom: 30 },
  sectionTitle: { color: '#FFF', fontSize: 16, fontWeight: 'bold' },
  liveUserItem: { alignItems: 'center', width: 80 },
  liveAvatarWrap: { position: 'relative', marginBottom: 8 },
  liveAvatarPulse: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: 30, borderWidth: 2, borderColor: THEME.fav },
  liveAvatar: { width: 60, height: 60, borderRadius: 30, borderWidth: 2, borderColor: THEME.fav },
  liveTag: { position: 'absolute', bottom: -2, alignSelf: 'center', backgroundColor: THEME.fav, paddingHorizontal: 6, paddingVertical: 1, borderRadius: 4 },
  liveTagText: { color: '#000', fontSize: 8, fontWeight: '900' },
  liveUserName: { color: '#EEE', fontSize: 11, textAlign: 'center', width: '100%' },
  liveUserLabel: { color: '#666', fontSize: 9, marginTop: 2 },
  dynFeed: { gap: 15 },
  dynCard: { backgroundColor: THEME.card, borderRadius: 20, padding: 15, borderWidth: 1, borderColor: '#1A1A1A' },
  dynHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  dynAvatarWrap: { position: 'relative' },
  dynAvatar: { width: 44, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center' },
  dynLiveIndicator: { position: 'absolute', top: -2, right: -2, width: 12, height: 12, borderRadius: 6, backgroundColor: THEME.coral, borderWidth: 2, borderColor: THEME.card },
  dynUserName: { color: '#FFF', fontSize: 15, fontWeight: 'bold' },
  dynTime: { color: '#666', fontSize: 11, marginTop: 2 },
  dynMoreBtn: { padding: 5 },
  dynBody: { marginBottom: 15 },
  dynContent: { color: '#EEE', fontSize: 14, lineHeight: 22, marginBottom: 12 },
  dynVideoCard: { flexDirection: 'row', backgroundColor: '#0D0D0D', borderRadius: 12, overflow: 'hidden', borderWidth: 1, borderColor: '#222' },
  dynVideoCover: { width: 140, height: 88, position: 'relative' },
  dynVideoDuration: { position: 'absolute', bottom: 4, right: 4, backgroundColor: 'rgba(0,0,0,0.7)', paddingHorizontal: 4, paddingVertical: 2, borderRadius: 4 },
  dynVideoPlayBtn: { position: 'absolute', top: '50%', left: '50%', marginLeft: -15, marginTop: -15, width: 30, height: 30, borderRadius: 15, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center' },
  dynVideoInfo: { flex: 1, padding: 10, justifyContent: 'space-between' },
  dynVideoTitle: { color: '#EEE', fontSize: 13, fontWeight: '500', lineHeight: 18 },
  dynVideoMeta: { color: '#666', fontSize: 11 },
  dynArticleCard: { flexDirection: 'row', backgroundColor: '#0D0D0D', borderRadius: 12, padding: 12, gap: 12, borderWidth: 1, borderColor: '#222' },
  dynArticleInfo: { flex: 1, justifyContent: 'space-between' },
  dynArticleTitle: { color: '#EEE', fontSize: 14, fontWeight: 'bold' },
  dynArticleDesc: { color: '#888', fontSize: 12, lineHeight: 18 },
  dynArticleCover: { width: 80, height: 60, borderRadius: 8, backgroundColor: '#222' },
  dynFooter: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: '#1A1A1A', paddingTop: 12, gap: 25 },
  dynActionBtn: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dynActionText: { color: '#888', fontSize: 12, fontWeight: '600' },
  fab: { position: 'absolute', bottom: 30, right: 30, width: 56, height: 56, borderRadius: 28, backgroundColor: THEME.fav, justifyContent: 'center', alignItems: 'center', elevation: 5, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 4 },
});